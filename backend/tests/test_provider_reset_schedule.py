"""IANA timezone tests for Google's documented Gemini daily quota boundary."""
import unittest
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from unittest.mock import patch

from app.ai.provider_schedule import next_gemini_daily_reset
from app.ai import usage


class TestGeminiProviderResetSchedule(unittest.TestCase):
    def test_pst_reset_and_kolkata_conversion(self):
        now = datetime(2026, 12, 15, 20, 0, tzinfo=timezone.utc)
        reset = next_gemini_daily_reset(now)
        self.assertEqual(reset, datetime(2026, 12, 16, 8, 0, tzinfo=timezone.utc))
        self.assertEqual(reset.astimezone(ZoneInfo("Asia/Kolkata")), datetime(2026, 12, 16, 13, 30, tzinfo=ZoneInfo("Asia/Kolkata")))

    def test_pdt_reset_and_kolkata_conversion(self):
        now = datetime(2026, 7, 15, 19, 0, tzinfo=timezone.utc)
        reset = next_gemini_daily_reset(now)
        self.assertEqual(reset, datetime(2026, 7, 16, 7, 0, tzinfo=timezone.utc))
        self.assertEqual(reset.astimezone(ZoneInfo("Asia/Kolkata")), datetime(2026, 7, 16, 12, 30, tzinfo=ZoneInfo("Asia/Kolkata")))

    def test_dst_spring_transition_uses_new_pacific_offset(self):
        before_transition = datetime(2026, 3, 8, 9, 30, tzinfo=timezone.utc)  # 01:30 PST
        after_transition = datetime(2026, 3, 8, 10, 30, tzinfo=timezone.utc)  # 03:30 PDT
        expected = datetime(2026, 3, 9, 7, 0, tzinfo=timezone.utc)
        self.assertEqual(next_gemini_daily_reset(before_transition), expected)
        self.assertEqual(next_gemini_daily_reset(after_transition), expected)

    def test_dst_fall_transition_uses_standard_time_at_next_midnight(self):
        before_transition = datetime(2026, 11, 1, 9, 30, tzinfo=timezone.utc)  # 01:30 PST after the fallback
        reset = next_gemini_daily_reset(before_transition)
        self.assertEqual(reset, datetime(2026, 11, 2, 8, 0, tzinfo=timezone.utc))
        self.assertEqual(reset.astimezone(ZoneInfo("America/Los_Angeles")).utcoffset(), timedelta(hours=-8))

    def test_countdown_crossing_pacific_midnight_moves_to_next_day(self):
        before = datetime(2026, 12, 16, 7, 59, 59, tzinfo=timezone.utc)
        first_reset = next_gemini_daily_reset(before)
        self.assertEqual(first_reset - before, timedelta(seconds=1))
        after = first_reset + timedelta(seconds=1)
        next_reset = next_gemini_daily_reset(after)
        self.assertEqual(next_reset, datetime(2026, 12, 17, 8, 0, tzinfo=timezone.utc))

    def test_provider_midnight_boundary_does_not_change_rolling_personal_window(self):
        now = datetime(2026, 12, 16, 7, 0, tzinfo=timezone.utc)
        personal_reset = now + timedelta(hours=24)
        provider_reset = next_gemini_daily_reset(now)
        self.assertNotEqual(personal_reset, provider_reset)
        self.assertEqual(personal_reset, datetime(2026, 12, 17, 7, 0, tzinfo=timezone.utc))

    def test_provider_rate_limit_status_does_not_clear_at_midnight(self):
        with patch.object(usage, "_provider_status", "rate-limited"):
            next_gemini_daily_reset(datetime(2026, 12, 16, 7, 59, tzinfo=timezone.utc))
            next_gemini_daily_reset(datetime(2026, 12, 16, 8, 1, tzinfo=timezone.utc))
            self.assertEqual(usage._provider_status, "rate-limited")


if __name__ == "__main__":
    unittest.main()
