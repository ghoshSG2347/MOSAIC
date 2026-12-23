"""Two-account data isolation and persistence integration test against live Neon PostgreSQL.

Creates two temporary accounts (User A & User B), runs full CRUD + IDOR + session
lifecycle tests via FastAPI TestClient, and permanently deletes both accounts afterward.

Run from backend/:
    .venv/bin/python -m unittest tests/test_account_isolation.py -v
"""

import unittest
import uuid

from fastapi.testclient import TestClient

from app.main import app

ORIGIN_HEADERS = {"Origin": "http://localhost:5173"}


class TestMultiUserDataIsolation(unittest.TestCase):
    def test_full_two_account_isolation_and_persistence(self):
        unauth = TestClient(app)
        for method, path in [
            ("GET", "/api/spaces"),
            ("GET", "/api/activity"),
            ("GET", "/api/profile"),
            ("GET", "/api/preferences"),
            ("GET", "/api/account/export"),
        ]:
            r = unauth.request(method, path, headers=ORIGIN_HEADERS)
            self.assertEqual(r.status_code, 401, f"Expected 401 on {method} {path}, got {r.status_code}")

        suffix = uuid.uuid4().hex[:8]
        email_a = f"iso-a-{suffix}@example.com"
        email_b = f"iso-b-{suffix}@example.com"
        pwd_a = "IsoPassA!1234"
        pwd_a_new = "IsoPassA!5678"
        pwd_b = "IsoPassB!1234"

        client_a = TestClient(app)
        client_b = TestClient(app)

        try:
            # 1. Register User A & User B
            r_reg_a = client_a.post(
                "/api/auth/register",
                json={"full_name": "Alice Tester", "email": email_a, "password": pwd_a},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_reg_a.status_code, 201, r_reg_a.text)

            r_reg_b = client_b.post(
                "/api/auth/register",
                json={"full_name": "Bob Tester", "email": email_b, "password": pwd_b},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_reg_b.status_code, 201, r_reg_b.text)

            # 2. A creates Space A1 (DSA in C) and Space A2 (Python with optional tracks)
            r_a1 = client_a.post(
                "/api/spaces",
                json={
                    "title": "Alice DSA in C",
                    "subject": "Data Structures & Algorithms",
                    "goal": "I want to master Data Structures and Algorithms using C.",
                },
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_a1.status_code, 201, r_a1.text)
            a1 = r_a1.json()
            a1_id = a1["id"]
            a1_concept_id = a1["concepts"][0]["id"]
            a1_challenge = a1["challenges"][0]
            a1_challenge_id = a1_challenge["id"]
            a1_question_id = a1["assessments"][0]["id"]
            a1_first_topic_id = a1["curriculum"]["modules"][0]["topics"][0]["id"]
            a1_merge_topic_id = "t-dsa-merge-sort"

            r_a2 = client_a.post(
                "/api/spaces",
                json={
                    "title": "Alice Python Mastery",
                    "subject": "Programming",
                    "goal": "I want to master Python.",
                },
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_a2.status_code, 201, r_a2.text)
            a2 = r_a2.json()
            a2_id = a2["id"]
            r_a3 = client_a.post(
                "/api/spaces",
                json={"title": "Alice Third Space", "subject": "Programming", "goal": "Learn Rust"},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_a3.status_code, 403, r_a3.text)

            # 3. A sees A1 & A2; B sees empty list
            spaces_a = client_a.get("/api/spaces").json()
            self.assertEqual(len(spaces_a), 2)
            spaces_b = client_b.get("/api/spaces").json()
            self.assertEqual(spaces_b, [])

            # Generate one real Gemini response for A and verify provider metadata
            # is persisted into A's private usage report.
            r_ai_a = client_a.post(
                "/api/ai/explain",
                json={"topic": "What is a binary search tree?", "level": "beginner"},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_ai_a.status_code, 200, r_ai_a.text)
            usage_a = r_ai_a.json()["usage"]
            report_a = client_a.get("/api/ai/usage?period=today").json()
            self.assertEqual(report_a["today"]["requests"], 1)
            self.assertEqual(report_a["today"]["totalTokens"], usage_a["total_tokens"])
            self.assertEqual(report_a["today"]["inputTokens"], usage_a["prompt_tokens"])
            self.assertEqual(report_a["today"]["outputTokens"], usage_a["response_tokens"])
            self.assertEqual(client_b.get("/api/ai/usage?period=today").json()["today"]["requests"], 0)

            # 4. IDOR checks: B cannot read, update, delete, or touch nested resources of A1 or A2
            self.assertEqual(client_b.get(f"/api/spaces/{a1_id}").status_code, 404)
            self.assertEqual(
                client_b.patch(
                    f"/api/spaces/{a1_id}",
                    json={"title": "Hacked Title"},
                    headers=ORIGIN_HEADERS,
                ).status_code,
                404,
            )
            self.assertEqual(
                client_b.delete(f"/api/spaces/{a1_id}", headers=ORIGIN_HEADERS).status_code,
                404,
            )
            self.assertEqual(
                client_b.patch(
                    f"/api/spaces/{a1_id}/concepts/{a1_concept_id}",
                    json={"status": "completed"},
                    headers=ORIGIN_HEADERS,
                ).status_code,
                404,
            )
            self.assertEqual(
                client_b.post(
                    f"/api/spaces/{a1_id}/challenges/{a1_challenge_id}/attempts",
                    json={"response": "unauthorized attempt", "hintUsedCount": 0},
                    headers=ORIGIN_HEADERS,
                ).status_code,
                404,
            )
            self.assertEqual(
                client_b.post(
                    f"/api/spaces/{a1_id}/assessments/{a1_question_id}/answer",
                    json={"optionId": "opt-b"},
                    headers=ORIGIN_HEADERS,
                ).status_code,
                404,
            )
            # New nested learning-engine endpoint ownership checks
            self.assertEqual(
                client_b.get(f"/api/spaces/{a1_id}/topics/{a1_first_topic_id}/lesson").status_code,
                404,
            )
            self.assertEqual(
                client_b.post(
                    f"/api/spaces/{a1_id}/topics/{a1_merge_topic_id}/lesson",
                    json={"regenerate": False},
                    headers=ORIGIN_HEADERS,
                ).status_code,
                404,
            )
            self.assertEqual(
                client_b.patch(
                    f"/api/spaces/{a1_id}/topics/{a1_first_topic_id}/progress",
                    json={"status": "mastered"},
                    headers=ORIGIN_HEADERS,
                ).status_code,
                404,
            )
            self.assertEqual(
                client_b.patch(
                    f"/api/spaces/{a2_id}/track",
                    json={"trackId": "track-py-ml"},
                    headers=ORIGIN_HEADERS,
                ).status_code,
                404,
            )
            self.assertEqual(
                client_b.post(
                    f"/api/spaces/{a1_id}/curriculum/expand",
                    json={"instruction": "Unauthorized expansion attempt"},
                    headers=ORIGIN_HEADERS,
                ).status_code,
                404,
            )
            self.assertEqual(
                client_b.post(
                    f"/api/spaces/{a1_id}/tutor",
                    json={"message": "Show Alice's progress", "topicId": a1_first_topic_id},
                    headers=ORIGIN_HEADERS,
                ).status_code,
                404,
            )

            # 5. A updates concept status, adaptive topic progress (skipped != mastered),
            #    submits subject-specific challenge attempts (weak vs meaningful), and answers assessment
            r_c = client_a.patch(
                f"/api/spaces/{a1_id}/concepts/{a1_concept_id}",
                json={"status": "understood"},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_c.status_code, 200, r_c.text)
            self.assertEqual(r_c.json()["concepts"][0]["status"], "understood")

            r_skip = client_a.patch(
                f"/api/spaces/{a1_id}/topics/{a1_first_topic_id}/progress",
                json={"status": "skipped", "skipReason": "Already familiar with Big-O"},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_skip.status_code, 200, r_skip.text)
            skip_state = r_skip.json()["learningPath"][a1_first_topic_id]
            self.assertEqual(skip_state["status"], "skipped")
            self.assertNotEqual(skip_state["status"], "mastered")
            self.assertEqual(skip_state["skip_reason"], "Already familiar with Big-O")

            # Verify a vague/unrelated attempt is NOT falsely marked demonstrated
            r_att_weak = client_a.post(
                f"/api/spaces/{a1_id}/challenges/{a1_challenge_id}/attempts",
                json={"response": "This looks like a general idea.", "hintUsedCount": 0},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_att_weak.status_code, 201, r_att_weak.text)
            self.assertEqual(r_att_weak.json()["challenges"][0]["attempts"][0]["outcome"], "needs-revision")

            # Now submit a meaningful subject-specific response covering the actual challenge keywords
            required_keywords = a1_challenge.get("sampleKeywords") or []
            self.assertGreaterEqual(len(required_keywords), 2, "Generated challenge should define real topic keywords")
            meaningful_response = (
                "To analyze asymptotic bounds in C, we evaluate Big-O upper bounds, Big-Theta tight bounds, "
                "auxiliary space for recursion or heap allocations, and amortized cost for resizing arrays. "
                f"Key concepts addressed: {', '.join(required_keywords)}."
            )
            r_att = client_a.post(
                f"/api/spaces/{a1_id}/challenges/{a1_challenge_id}/attempts",
                json={
                    "response": meaningful_response,
                    "hintUsedCount": 1,
                },
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_att.status_code, 201, r_att.text)
            self.assertEqual(len(r_att.json()["challenges"][0]["attempts"]), 2)
            self.assertEqual(r_att.json()["challenges"][0]["attempts"][0]["outcome"], "demonstrated")

            r_ans = client_a.post(
                f"/api/spaces/{a1_id}/assessments/{a1_question_id}/answer",
                json={"optionId": "opt-b"},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_ans.status_code, 200, r_ans.text)
            self.assertEqual(r_ans.json()["completedAssessmentIds"][a1_question_id], "opt-b")

            # Select optional track on A2 (Python) and verify it persists without altering core curriculum
            r_track = client_a.patch(
                f"/api/spaces/{a2_id}/track",
                json={"trackId": "track-py-ml"},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_track.status_code, 200, r_track.text)
            self.assertEqual(r_track.json()["selectedTrackId"], "track-py-ml")
            self.assertEqual(r_track.json()["curriculum"]["validation_report"]["total_topics"], 23)

            # 6. A updates profile & preferences
            r_prof = client_a.patch(
                "/api/profile",
                json={"full_name": "Alice Updated", "bio": "Studying math", "interests": ["Math", "SQL"]},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_prof.status_code, 200, r_prof.text)
            self.assertEqual(r_prof.json()["fullName"], "Alice Updated")

            r_pref = client_a.patch(
                "/api/preferences",
                json={"theme": "dark", "density": "compact", "language": "Français"},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_pref.status_code, 200, r_pref.text)
            self.assertEqual(r_pref.json()["theme"], "dark")

            # 7. Verify B's profile, preferences, activity, and export have zero Alice data
            self.assertEqual(client_b.get("/api/profile").json()["fullName"], "Bob Tester")
            self.assertEqual(client_b.get("/api/preferences").json()["theme"], "light")
            self.assertEqual(client_b.get("/api/activity").json(), [])
            export_b = client_b.get("/api/account/export").json()
            self.assertEqual(export_b["learningSpaces"], [])
            self.assertEqual(export_b["challengeAttempts"], [])
            self.assertEqual(export_b["assessmentResponses"], [])

            # 8. A logs out -> old session rejected; logs back in -> all data intact
            self.assertEqual(
                client_a.post("/api/auth/logout", headers=ORIGIN_HEADERS).status_code, 204
            )
            self.assertEqual(client_a.get("/api/spaces").status_code, 401)

            r_login_a = client_a.post(
                "/api/auth/login",
                json={"email": email_a, "password": pwd_a},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_login_a.status_code, 200)
            a_reloaded = client_a.get(f"/api/spaces/{a1_id}").json()
            # Module 1 has a skipped topic + ready downstream topic, so projected map status is "ready"
            # (never falsely marked "understood" or "completed" just because a topic was skipped).
            self.assertEqual(a_reloaded["concepts"][0]["status"], "ready")
            self.assertEqual(len(a_reloaded["challenges"][0]["attempts"]), 2)
            self.assertEqual(a_reloaded["learningPath"][a1_first_topic_id]["status"], "skipped")
            self.assertEqual(a_reloaded["learningPath"][a1_first_topic_id]["skip_reason"], "Already familiar with Big-O")
            self.assertEqual(a_reloaded["completedAssessmentIds"][a1_question_id], "opt-b")
            self.assertEqual(a_reloaded["curriculum"]["validation_report"]["total_topics"], 34)
            a2_reloaded = client_a.get(f"/api/spaces/{a2_id}").json()
            self.assertEqual(a2_reloaded["selectedTrackId"], "track-py-ml")
            self.assertEqual(a2_reloaded["curriculum"]["validation_report"]["optional_tracks"], 4)
            self.assertEqual(client_a.get("/api/preferences").json()["theme"], "dark")
            self.assertTrue(len(client_a.get("/api/activity").json()) >= 4)

            # 9. A updates A1
            r_upd = client_a.patch(
                f"/api/spaces/{a1_id}",
                json={"title": "Alice Space A1 Renamed"},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_upd.status_code, 200)
            self.assertEqual(r_upd.json()["title"], "Alice Space A1 Renamed")

            # Rename is persisted for the authenticated owner after a fresh session.
            self.assertEqual(client_a.post("/api/auth/logout", headers=ORIGIN_HEADERS).status_code, 204)
            self.assertEqual(
                client_a.post(
                    "/api/auth/login",
                    json={"email": email_a, "password": pwd_a},
                    headers=ORIGIN_HEADERS,
                ).status_code,
                200,
            )
            self.assertEqual(client_a.get(f"/api/spaces/{a1_id}").json()["title"], "Alice Space A1 Renamed")

            # 10. B creates B1 -> only B sees B1; A only sees A1 & A2
            r_b1 = client_b.post(
                "/api/spaces",
                json={"title": "Bob Space B1", "subject": "Physics"},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_b1.status_code, 201)
            self.assertEqual([s["title"] for s in client_b.get("/api/spaces").json()], ["Bob Space B1"])
            r_ai_b = client_b.post(
                "/api/ai/explain",
                json={"topic": "What is a stack data structure?", "level": "beginner"},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_ai_b.status_code, 200, r_ai_b.text)
            self.assertEqual(client_b.get("/api/ai/usage?period=today").json()["today"]["requests"], 1)
            self.assertEqual(client_a.get("/api/ai/usage?period=today").json()["today"]["requests"], 1)
            a_titles = {s["title"] for s in client_a.get("/api/spaces").json()}
            self.assertEqual(a_titles, {"Alice Space A1 Renamed", "Alice Python Mastery"})

            # Delete the second space and verify it is gone after a fresh read;
            # another account cannot use the same endpoint to delete the first.
            self.assertEqual(client_a.delete(f"/api/spaces/{a2_id}", headers=ORIGIN_HEADERS).status_code, 204)
            self.assertEqual(client_a.get(f"/api/spaces/{a2_id}").status_code, 404)
            self.assertEqual([s["title"] for s in client_a.get("/api/spaces").json()], ["Alice Space A1 Renamed"])
            self.assertEqual(client_b.delete(f"/api/spaces/{a1_id}", headers=ORIGIN_HEADERS).status_code, 404)

            # 11. B clears all own spaces -> A's spaces are untouched
            self.assertEqual(client_b.delete("/api/spaces", headers=ORIGIN_HEADERS).status_code, 204)
            self.assertEqual(client_b.get("/api/spaces").json(), [])
            self.assertEqual(len(client_a.get("/api/spaces").json()), 1)

            # 12. B logs out & back in -> stays isolated
            self.assertEqual(
                client_b.post("/api/auth/logout", headers=ORIGIN_HEADERS).status_code, 204
            )
            self.assertEqual(
                client_b.post(
                    "/api/auth/login",
                    json={"email": email_b, "password": pwd_b},
                    headers=ORIGIN_HEADERS,
                ).status_code,
                200,
            )
            self.assertEqual(client_b.get("/api/spaces").json(), [])

            # 13. A changes password -> old password fails, new password works
            r_cp = client_a.post(
                "/api/auth/change-password",
                json={"current_password": pwd_a, "new_password": pwd_a_new},
                headers=ORIGIN_HEADERS,
            )
            self.assertEqual(r_cp.status_code, 200, r_cp.text)
            self.assertEqual(
                TestClient(app).post(
                    "/api/auth/login",
                    json={"email": email_a, "password": pwd_a},
                    headers=ORIGIN_HEADERS,
                ).status_code,
                401,
            )
            self.assertEqual(
                TestClient(app).post(
                    "/api/auth/login",
                    json={"email": email_a, "password": pwd_a_new},
                    headers=ORIGIN_HEADERS,
                ).status_code,
                200,
            )
        finally:
            # Clean up both temporary test accounts (cascade removes all owned rows)
            for c, em, pws in [
                (client_a, email_a, (pwd_a_new, pwd_a)),
                (client_b, email_b, (pwd_b,)),
            ]:
                if c.get("/api/auth/me").status_code != 200:
                    for pw in pws:
                        if c.post("/api/auth/login", json={"email": em, "password": pw}, headers=ORIGIN_HEADERS).status_code == 200:
                            break
                if c.get("/api/auth/me").status_code == 200:
                    c.delete("/api/account", headers=ORIGIN_HEADERS)


if __name__ == "__main__":
    unittest.main()
