"""Unit coverage for request guards and provider-reported token accounting."""
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from uuid import uuid4

from fastapi import HTTPException

from app.ai import usage
from app.ai.client import _extract_usage
from app.models.models import User


class TestAIUsageAccounting(unittest.TestCase):
    def test_extracts_real_gemini_usage_and_optional_metadata(self):
        data = _extract_usage(SimpleNamespace(
            prompt_token_count=101,
            candidates_token_count=43,
            total_token_count=150,
            cached_content_token_count=4,
            thoughts_token_count=6,
        ))
        self.assertEqual(data["prompt_tokens"], 101)
        self.assertEqual(data["response_tokens"], 43)
        self.assertEqual(data["total_tokens"], 150)
        self.assertEqual(data["cached_content_tokens"], 4)
        self.assertEqual(data["thinking_tokens"], 6)

    def test_missing_usage_metadata_is_unavailable_not_estimated(self):
        self.assertIsNone(_extract_usage(None)["total_tokens"])

    def test_tracked_call_persists_provider_values_once(self):
        db = MagicMock()
        db.execute.side_effect = [
            SimpleNamespace(scalar_one=lambda: uuid4()),
            SimpleNamespace(scalar_one_or_none=lambda: None),
            SimpleNamespace(scalar_one=lambda: 0),
            MagicMock(),  # transaction scoped provider advisory lock
            SimpleNamespace(scalar_one=lambda: 0),
        ]
        user = User(id=uuid4(), plan="free")
        client = MagicMock()
        client.models.count_tokens.return_value.total_tokens = 20
        usage_data = {"prompt_tokens": 20, "response_tokens": 11, "total_tokens": 31,
                      "cached_content_tokens": 0, "thinking_tokens": 3}
        with patch.object(usage, "_provider_blocked_until", None), patch.object(
            usage, "_get_genai_client", return_value=client
        ), patch.object(usage, "generate_text", return_value=("Answer", usage_data)):
            answer, recorded = usage.tracked_text(db, user, "test", "system", "prompt")
        self.assertEqual(answer, "Answer")
        self.assertEqual(recorded["total_tokens"], 31)
        self.assertEqual(db.add.call_count, 1)
        row = db.add.call_args.args[0]
        self.assertEqual(row.prompt_tokens, 20)
        self.assertEqual(row.response_tokens, 11)
        self.assertEqual(row.total_tokens, 31)
        self.assertEqual(row.provider, "google-gemini")
        self.assertEqual(row.status, "success")
        self.assertEqual(row.usage_metadata["thinking_tokens"], 3)
        self.assertTrue(row.request_id)

    def test_over_limit_input_is_rejected_before_generation(self):
        db = MagicMock()
        db.execute.side_effect = [
            SimpleNamespace(scalar_one=lambda: uuid4()),
            SimpleNamespace(scalar_one_or_none=lambda: None),
        ]
        client = MagicMock()
        client.models.count_tokens.return_value.total_tokens = 20_000
        user = User(id=uuid4(), plan="free")
        with patch.object(usage, "_get_genai_client", return_value=client), patch.object(
            usage, "generate_text"
        ) as generate:
            with self.assertRaises(HTTPException) as raised:
                usage.tracked_text(db, user, "test", "system", "large prompt")
        self.assertEqual(raised.exception.status_code, 413)
        generate.assert_not_called()
        db.add.assert_not_called()

    def test_daily_allowance_is_rejected_before_generation(self):
        db = MagicMock()
        db.execute.side_effect = [
            SimpleNamespace(scalar_one=lambda: uuid4()),
            SimpleNamespace(scalar_one_or_none=lambda: None),
            SimpleNamespace(scalar_one=lambda: 100_000),
        ]
        client = MagicMock()
        client.models.count_tokens.return_value.total_tokens = 20
        user = User(id=uuid4(), plan="free")
        with patch.object(usage, "_get_genai_client", return_value=client), patch.object(
            usage, "generate_text"
        ) as generate:
            with self.assertRaises(HTTPException) as raised:
                usage.tracked_text(db, user, "test", "system", "prompt")
        self.assertEqual(raised.exception.status_code, 429)
        generate.assert_not_called()
        db.add.assert_not_called()

    def test_identical_recent_request_is_rejected_before_provider_call(self):
        db = MagicMock()
        db.execute.side_effect = [
            SimpleNamespace(scalar_one=lambda: uuid4()),
            SimpleNamespace(scalar_one_or_none=lambda: uuid4()),
        ]
        user = User(id=uuid4(), plan="free")
        with patch.object(usage, "generate_text") as generate:
            with self.assertRaises(HTTPException) as raised:
                usage.tracked_text(db, user, "test", "system", "same prompt")
        self.assertEqual(raised.exception.status_code, 409)
        generate.assert_not_called()

    def test_provider_429_marks_rate_limited_without_resetting_schedule(self):
        db = MagicMock()
        db.execute.side_effect = [
            SimpleNamespace(scalar_one=lambda: uuid4()),
            SimpleNamespace(scalar_one_or_none=lambda: None),
            SimpleNamespace(scalar_one=lambda: 0),
            MagicMock(),
            SimpleNamespace(scalar_one=lambda: 0),
        ]
        client = MagicMock()
        client.models.count_tokens.return_value.total_tokens = 20
        user = User(id=uuid4(), plan="free")
        with patch.object(usage, "_provider_status", "unknown"), patch.object(
            usage, "_provider_blocked_until", None
        ), patch.object(usage, "_get_genai_client", return_value=client), patch.object(
            usage, "generate_text", side_effect=HTTPException(status_code=429, detail="RESOURCE_EXHAUSTED")
        ):
            with self.assertRaises(HTTPException):
                usage.tracked_text(db, user, "test", "system", "prompt")
            self.assertEqual(usage._provider_status, "rate-limited")
        self.assertEqual(db.add.call_count, 1)


if __name__ == "__main__":
    unittest.main()
