"""Unit tests for Gemini client transient retry, error handling, and single-record usage tracking.

Run from backend/:
    .venv/bin/python -m unittest tests/test_ai_client_reliability.py -v
"""

from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock, patch
from uuid import uuid4

from fastapi import HTTPException

from app.ai import client as ai_client
from app.ai import orchestrator


class FakeAPIError(Exception):
    def __init__(self, code: int, message: str, headers: dict[str, str] | None = None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.response = SimpleNamespace(headers=headers or {}) if headers is not None else None


class TestGeminiClientReliability(unittest.TestCase):
    def _make_response(self, text: str, prompt: int = 10, resp: int = 20, total: int = 30):
        return SimpleNamespace(
            text=text,
            usage_metadata=SimpleNamespace(
                prompt_token_count=prompt,
                candidates_token_count=resp,
                total_token_count=total,
            ),
        )

    def test_retries_once_on_503_then_succeeds(self):
        fake_client = MagicMock()
        fake_client.models.generate_content.side_effect = [
            FakeAPIError(503, "503 UNAVAILABLE"),
            self._make_response("Recovered answer"),
        ]
        with patch.object(ai_client, "_get_genai_client", return_value=fake_client) as mock_get, \
             patch.object(ai_client.time, "sleep") as mock_sleep:
            text, usage = ai_client.generate_text("sys", "prompt")

        self.assertEqual(text, "Recovered answer")
        self.assertEqual(usage["total_tokens"], 30)
        self.assertEqual(fake_client.models.generate_content.call_count, 2)
        self.assertEqual(mock_sleep.call_count, 1)
        # Verify timeout is passed as bounded positive seconds
        for call in mock_get.call_args_list:
            self.assertLessEqual(call.kwargs["timeout_seconds"], 12.0)

    def test_retries_once_on_500_then_fails_cleanly(self):
        fake_client = MagicMock()
        fake_client.models.generate_content.side_effect = [
            FakeAPIError(500, "500 INTERNAL"),
            FakeAPIError(500, "500 INTERNAL"),
        ]
        with patch.object(ai_client, "_get_genai_client", return_value=fake_client), \
             patch.object(ai_client.time, "sleep") as mock_sleep:
            with self.assertRaises(HTTPException) as ctx:
                ai_client.generate_text("sys", "prompt")

        self.assertEqual(ctx.exception.status_code, 502)
        self.assertEqual(fake_client.models.generate_content.call_count, 2)
        self.assertEqual(mock_sleep.call_count, 1)

    def test_respects_retry_after_header_bounded(self):
        err_short = FakeAPIError(503, "unavailable", headers={"Retry-After": "1.5"})
        self.assertAlmostEqual(ai_client._extract_retry_delay_seconds(err_short), 1.5)

        err_huge = FakeAPIError(503, "unavailable", headers={"Retry-After": "120"})
        self.assertAlmostEqual(
            ai_client._extract_retry_delay_seconds(err_huge),
            ai_client.MAX_RETRY_DELAY_SECONDS,
        )

        err_body = FakeAPIError(503, '{"retryDelay": "2.2s"}')
        self.assertAlmostEqual(ai_client._extract_retry_delay_seconds(err_body), 2.2)

    def test_never_retries_non_transient_errors(self):
        cases = [
            (400, "400 INVALID_ARGUMENT malformed request", 400),
            (401, "401 UNAUTHENTICATED invalid API key", 502),
            (403, "403 PERMISSION_DENIED invalid API key", 502),
            (404, "404 NOT_FOUND model not found", 502),
            (429, "429 RESOURCE_EXHAUSTED quota exceeded", 429),
        ]
        for code, message, expected_http in cases:
            with self.subTest(code=code):
                fake_client = MagicMock()
                fake_client.models.generate_content.side_effect = FakeAPIError(code, message)
                with patch.object(ai_client, "_get_genai_client", return_value=fake_client), \
                     patch.object(ai_client.time, "sleep") as mock_sleep:
                    with self.assertRaises(HTTPException) as ctx:
                        ai_client.generate_text("sys", "prompt")

                self.assertEqual(ctx.exception.status_code, expected_http)
                self.assertEqual(fake_client.models.generate_content.call_count, 1)
                self.assertEqual(mock_sleep.call_count, 0)

    def test_sdk_client_disables_hidden_retries(self):
        with patch("google.genai.Client") as mock_client_cls, \
             patch.object(type(ai_client.ai_config), "api_key", new_callable=lambda: property(lambda self: "fake-key")):
            ai_client._get_genai_client(timeout_seconds=10.0)
            kwargs = mock_client_cls.call_args.kwargs
            self.assertEqual(kwargs["http_options"]["timeout"], 10000)
            self.assertEqual(kwargs["http_options"]["retry_options"], {"attempts": 1})

    def test_missing_usage_metadata_returns_none_not_zero(self):
        usage = ai_client._extract_usage(None)
        self.assertEqual(usage, {"prompt_tokens": None, "response_tokens": None, "total_tokens": None})

    def test_retry_creates_single_usage_record(self):
        fake_client = MagicMock()
        fake_client.models.generate_content.side_effect = [
            FakeAPIError(503, "503 UNAVAILABLE"),
            self._make_response("Recovered", prompt=12, resp=18, total=30),
        ]
        fake_db = MagicMock()
        user_id = str(uuid4())

        with patch.object(ai_client, "_get_genai_client", return_value=fake_client), \
             patch.object(ai_client.time, "sleep"):
            result = orchestrator.run_ai_task(user_id, "concept_explainer", "Explain 2+2", db=fake_db)

        self.assertEqual(result.content, "Recovered")
        self.assertEqual(fake_client.models.generate_content.call_count, 2)
        self.assertEqual(fake_db.add.call_count, 1)
        self.assertEqual(fake_db.commit.call_count, 1)
        record = fake_db.add.call_args.args[0]
        self.assertEqual(str(record.user_id), user_id)
        self.assertEqual(record.capability, "concept_explainer")
        self.assertEqual(record.outcome, "success")
        self.assertEqual(record.prompt_tokens, 12)
        self.assertEqual(record.response_tokens, 18)
        self.assertEqual(record.total_tokens, 30)

    def test_missing_usage_persists_null_in_db_zero_in_response(self):
        fake_db = MagicMock()
        user_id = str(uuid4())
        null_usage = {"prompt_tokens": None, "response_tokens": None, "total_tokens": None}

        with patch.object(orchestrator, "generate_text", return_value=("Answer", null_usage)):
            result = orchestrator.run_ai_task(user_id, "learning_guide", "Next step", db=fake_db)

        self.assertEqual(result.usage.prompt_tokens, 0)
        self.assertEqual(result.usage.response_tokens, 0)
        self.assertEqual(result.usage.total_tokens, 0)
        record = fake_db.add.call_args.args[0]
        self.assertIsNone(record.prompt_tokens)
        self.assertIsNone(record.response_tokens)
        self.assertIsNone(record.total_tokens)


if __name__ == "__main__":
    unittest.main()
