import unittest

from app.learning.curriculum_builder import (
    build_curriculum,
    compute_adaptive_path,
    infer_default_experiment_kind,
    project_curriculum_to_concepts,
)
from app.learning.goal_analyzer import analyze_goal
from app.learning.schemas import CurriculumModule, CurriculumTopic
from app.learning.validator import iter_all_topics, validate_curriculum


class TestSubjectAwareLearningEngine(unittest.TestCase):
    def test_python_mastery_curriculum(self) -> None:
        goal = analyze_goal("I want to master Python.", use_ai=False)
        self.assertEqual(goal.domain_key, "programming_language")
        self.assertEqual(goal.implementation_language, "Python")
        self.assertFalse(goal.needs_clarification)

        curr = build_curriculum(goal, use_ai_for_unblueprinted=False)
        self.assertEqual(curr.completeness_status, "blueprint-verified")
        self.assertTrue(curr.validation_report.is_valid)
        self.assertTrue(curr.validation_report.verified_against_blueprint)
        self.assertEqual(curr.validation_report.duplicate_titles, [])
        self.assertEqual(curr.validation_report.prerequisite_cycles, [])
        self.assertEqual(curr.validation_report.broken_prerequisites, [])
        self.assertEqual(curr.validation_report.missing_essential_topics, [])

        core_slugs = {t.slug for t in iter_all_topics(curr.modules)}
        for expected in (
            "py-variables-types",
            "py-loops-iteration",
            "py-strings",
            "py-lists-tuples",
            "py-dicts-sets",
            "py-functions",
            "py-oop-core",
            "py-exceptions",
            "py-file-handling",
            "py-iterators-generators",
            "py-decorators",
            "py-context-managers",
            "py-testing-debugging",
        ):
            self.assertIn(expected, core_slugs)

        # Optional tracks must be separated from core mastery
        track_ids = {tr.id for tr in curr.tracks}
        self.assertIn("track-py-web", track_ids)
        self.assertIn("track-py-ml", track_ids)
        self.assertIn("track-py-ds", track_ids)
        self.assertIn("track-py-auto", track_ids)

    def test_dsa_in_c_curriculum(self) -> None:
        goal = analyze_goal("I want to master Data Structures and Algorithms using C.", use_ai=False)
        self.assertEqual(goal.domain_key, "dsa")
        self.assertEqual(goal.implementation_language, "C")
        self.assertFalse(goal.needs_clarification)

        curr = build_curriculum(goal, use_ai_for_unblueprinted=False)
        self.assertEqual(curr.completeness_status, "blueprint-verified")
        self.assertTrue(curr.validation_report.is_valid)
        self.assertEqual(curr.validation_report.missing_essential_topics, [])
        self.assertEqual(curr.validation_report.prerequisite_cycles, [])

        slugs = {t.slug for t in iter_all_topics(curr.modules)}
        # Individual sorting algorithms MUST be distinct accessible topics
        for sort_slug in (
            "dsa-bubble-sort",
            "dsa-selection-sort",
            "dsa-insertion-sort",
            "dsa-merge-sort",
            "dsa-quick-sort",
            "dsa-heap-sort",
            "dsa-counting-sort",
            "dsa-radix-sort",
        ):
            self.assertIn(sort_slug, slugs)
        self.assertIn("dsa-singly-linked-list", slugs)
        self.assertIn("dsa-stacks", slugs)
        self.assertIn("dsa-queues-deques", slugs)
        self.assertIn("dsa-binary-trees", slugs)
        self.assertIn("dsa-graph-rep-traversal", slugs)
        self.assertIn("dsa-dp", slugs)
        self.assertEqual(infer_default_experiment_kind(curr), "binary-search-lab")

    def test_calculus_curriculum(self) -> None:
        goal = analyze_goal("I want to learn calculus from the fundamentals.", use_ai=False)
        self.assertEqual(goal.domain_key, "mathematics")
        self.assertFalse(goal.needs_clarification)

        curr = build_curriculum(goal, use_ai_for_unblueprinted=False)
        self.assertEqual(curr.completeness_status, "blueprint-verified")
        self.assertTrue(curr.validation_report.is_valid)
        self.assertEqual(curr.validation_report.missing_essential_topics, [])

        slugs = {t.slug for t in iter_all_topics(curr.modules)}
        for calc_slug in (
            "calc-functions-graphs",
            "calc-limits-intuition",
            "calc-continuity",
            "calc-derivative-definition",
            "calc-diff-rules-basic",
            "calc-chain-rule",
            "calc-riemann-definite",
            "calc-ftc",
            "calc-u-sub",
            "calc-by-parts",
        ):
            self.assertIn(calc_slug, slugs)
        self.assertEqual(infer_default_experiment_kind(curr), "calculus-graph-lab")

    def test_adaptive_path_never_marks_skipped_as_mastered(self) -> None:
        goal = analyze_goal("I want to master Python.", use_ai=False)
        curr = build_curriculum(goal, use_ai_for_unblueprinted=False)
        path = compute_adaptive_path(curr)

        # First topic is ready because it has no prerequisites
        self.assertEqual(path["t-py-intro-execution"]["status"], "ready")
        # Second topic depends on first, so locked/not-started
        self.assertEqual(path["t-py-variables-types"]["status"], "not-started")

        # Mark first topic skipped with reason (NOT mastered!)
        path["t-py-intro-execution"]["status"] = "skipped"
        path["t-py-intro-execution"]["skip_reason"] = "Already know Python REPL"
        recomputed = compute_adaptive_path(curr, existing_path=path)

        self.assertEqual(recomputed["t-py-intro-execution"]["status"], "skipped")
        self.assertNotEqual(recomputed["t-py-intro-execution"]["status"], "mastered")
        self.assertEqual(recomputed["t-py-intro-execution"]["skip_reason"], "Already know Python REPL")
        # Downstream topic unlocks when prerequisite is skipped
        self.assertEqual(recomputed["t-py-variables-types"]["status"], "ready")

        concepts = project_curriculum_to_concepts(curr, recomputed)
        self.assertGreaterEqual(len(concepts), 6)

    def test_validator_catches_duplicates_cycles_and_broken_prereqs(self) -> None:
        bad_mods = [
            CurriculumModule(
                id="m1",
                slug="m1",
                title="Mod 1",
                description="Test module",
                order=1,
                topics=[
                    CurriculumTopic(
                        id="t1",
                        slug="a",
                        title="Topic Alpha",
                        short_label="Alpha",
                        description="Long enough description for topic alpha.",
                        prerequisites=["b", "missing-slug"],
                        learning_objectives=["Obj 1"],
                    ),
                    CurriculumTopic(
                        id="t2",
                        slug="b",
                        title="Topic Alpha",  # duplicate title
                        short_label="Beta",
                        description="Long enough description for topic beta.",
                        prerequisites=["a"],
                        learning_objectives=["Obj 2"],
                    ),
                ],
            )
        ]
        rep = validate_curriculum(bad_mods, verified_against_blueprint=False)
        self.assertFalse(rep.is_valid)
        self.assertEqual(len(rep.duplicate_titles), 1)
        self.assertEqual(len(rep.broken_prerequisites), 1)
        self.assertEqual(len(rep.prerequisite_cycles), 1)
        self.assertFalse(rep.verified_against_blueprint)


if __name__ == "__main__":
    unittest.main()
