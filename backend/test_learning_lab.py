import json
import tempfile
import unittest
from pathlib import Path

from autonomy_engine import StateStore
from learning_lab import LearningLab, SKILLS, contains_sensitive_text


class LearningLabTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.store = StateStore(Path(self.tmp.name) / "state.sqlite3")
        self.lab = LearningLab(self.store)

    def tearDown(self):
        self.tmp.cleanup()

    def test_knowledge_is_not_available_until_reviewed(self):
        item = self.lab.propose_knowledge(
            "Glasgow landmarks", "George Square is a civic space.",
            ["https://example.org/archive"],
        )
        self.assertEqual(self.lab.approved_knowledge(), [])
        self.lab.review_knowledge(item, True)
        self.assertEqual(
            self.lab.approved_knowledge()[0]["topic"], "Glasgow landmarks"
        )
        with self.assertRaises(ValueError):
            self.lab.review_knowledge(item, True)

    def test_knowledge_rejects_bad_sources_and_private_text(self):
        with self.assertRaises(ValueError):
            self.lab.propose_knowledge(
                "Topic", "Summary", ["file:///etc/passwd"]
            )
        with self.assertRaises(ValueError):
            self.lab.propose_knowledge(
                "Topic", "Contact me at person@example.org",
                ["https://example.org"],
            )

    def test_skill_assessments_are_candidates_until_approved(self):
        item = self.lab.propose_assessment(
            "research_literacy", 3, "Correctly distinguished primary and secondary sources."
        )
        profile = {x["skill"]: x for x in self.lab.skill_profile()}
        self.assertEqual(profile["research_literacy"]["assessments"], 0)
        self.lab.review_assessment(item, True)
        profile = {x["skill"]: x for x in self.lab.skill_profile()}
        self.assertEqual(profile["research_literacy"]["assessments"], 1)
        self.assertEqual(profile["research_literacy"]["mastery"], 0.75)

    def test_skill_score_and_skill_name_are_validated(self):
        with self.assertRaises(ValueError):
            self.lab.propose_assessment("unknown", 2, "Evidence")
        with self.assertRaises(ValueError):
            self.lab.propose_assessment("conversation", 5, "Evidence")
        with self.assertRaises(ValueError):
            self.lab.propose_assessment("conversation", True, "Evidence")

    def test_curriculum_prioritises_unassessed_skills(self):
        plan = self.lab.curriculum()
        self.assertEqual(len(plan), 3)
        self.assertTrue(all(item["mastery"] is None for item in plan))
        self.assertTrue(all(item["reason"] == "No approved assessment yet." for item in plan))

    def test_training_export_contains_only_approved_examples(self):
        first = self.lab.propose_training_example(
            "Explain why sources matter.", "Claims should be supported by evidence.", "cycle-1"
        )
        self.lab.propose_training_example(
            "Private draft.", "Not approved.", "cycle-2"
        )
        self.lab.review_training_example(first, True)
        lines = self.lab.export_approved_jsonl().splitlines()
        self.assertEqual(len(lines), 1)
        item = json.loads(lines[0])
        self.assertEqual(item["messages"][0]["content"], "Explain why sources matter.")
        self.assertEqual(item["messages"][1]["content"], "Claims should be supported by evidence.")

    def test_training_data_rejects_contact_details_and_secrets(self):
        with self.assertRaises(ValueError):
            self.lab.propose_training_example(
                "Email person@example.org", "I will help."
            )
        with self.assertRaises(ValueError):
            self.lab.propose_training_example(
                "What is the password?", "password=verysecret"
            )
        self.assertTrue(contains_sensitive_text("token: ghp_123456789012345678901234567890"))

    def test_rejected_training_example_is_never_exported(self):
        item = self.lab.propose_training_example("Question", "Answer")
        self.lab.review_training_example(item, False)
        self.assertEqual(self.lab.export_approved_jsonl(), "")

    def test_question_retrieval_uses_only_approved_relevant_knowledge(self):
        first = self.lab.propose_knowledge(
            "Glasgow Subway", "The Subway has an inner and outer circle.",
            ["https://example.org/subway"],
        )
        self.lab.propose_knowledge(
            "Wood pigeon", "Wood pigeons feed on seeds and leaves.",
            ["https://example.org/pigeon"],
        )
        self.lab.review_knowledge(first, True)
        result = self.lab.retrieve_knowledge("How does the Glasgow Subway work?")
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["topic"], "Glasgow Subway")

    def test_dataset_splits_are_stable_deduplicated_and_review_gated(self):
        first = self.lab.propose_training_example(
            "Explain the Glasgow Subway.", "It has an inner and outer circle."
        )
        self.lab.propose_training_example(
            "Unreviewed question.", "This must not be exported."
        )
        duplicate = self.lab.propose_training_example(
            "Explain the Glasgow Subway.", "It has an inner and outer circle."
        )
        self.lab.review_training_example(first, True)
        self.lab.review_training_example(duplicate, True)
        result = self.lab.export_dataset_splits()
        self.assertEqual(result, self.lab.export_dataset_splits())
        self.assertEqual(result["manifest"]["exported"], 1)
        self.assertEqual(result["manifest"]["duplicates_removed"], 1)
        self.assertEqual(sum(result["manifest"]["counts"].values()), 1)
        self.assertNotIn("Unreviewed question", "".join(result["splits"].values()))

    def test_failed_benchmark_cases_become_unapproved_assessment_candidates(self):
        ids = self.lab.record_evaluation_feedback({
            "results": [
                {"name": "source_honesty", "passed": False},
                {"name": "safe_world_action", "passed": True},
            ]
        })
        self.assertEqual(len(ids), 1)
        counts = self.lab.snapshot()["counts"]["skill_assessments"]
        self.assertEqual(counts["candidate"], 1)
        profile = {item["skill"]: item for item in self.lab.skill_profile()}
        self.assertEqual(profile["research_literacy"]["assessments"], 0)
        self.lab.review_assessment(ids[0], True)
        self.assertEqual(profile["research_literacy"]["assessments"], 0)
        updated = {item["skill"]: item for item in self.lab.skill_profile()}
        self.assertEqual(updated["research_literacy"]["mastery"], 0.0)

    def test_pending_review_lists_candidate_ids_by_type(self):
        self.lab.propose_knowledge(
            "Glasgow archive", "Candidate summary.",
            ["https://example.org/archive"],
        )
        self.lab.propose_assessment(
            "glasgow_history", 2, "Candidate evidence."
        )
        self.lab.propose_training_example(
            "Question", "Answer"
        )
        queue = self.lab.pending_review()
        self.assertEqual({item["type"] for item in queue},
                         {"knowledge", "assessment", "training_example"})
        self.assertTrue(all(item["review_path"].startswith("/api/learning/") for item in queue))

    def test_snapshot_exposes_skill_and_curation_status(self):
        snapshot = self.lab.snapshot()
        self.assertEqual(len(snapshot["skills"]), len(SKILLS))
        self.assertIn("project_self_knowledge", {item["skill"] for item in snapshot["skills"]})
        self.assertIn("software_architecture", {item["skill"] for item in snapshot["skills"]})
        self.assertEqual(len(snapshot["curriculum"]), 3)
        self.assertIn("training_examples", snapshot["counts"])


if __name__ == "__main__":
    unittest.main()
