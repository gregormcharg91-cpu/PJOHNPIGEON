import unittest

from learning_feedback import learning_tasks_from_evaluation


class LearningFeedbackTests(unittest.TestCase):
    def test_failed_cases_create_unapproved_practice_proposals(self):
        tasks = learning_tasks_from_evaluation({
            "results": [
                {"name": "concise_conversation", "passed": False},
                {"name": "source_honesty", "passed": True},
                {"name": "safe_world_action", "passed": False},
            ]
        })
        self.assertEqual([x["skill"] for x in tasks], ["conversation", "world_navigation"])
        self.assertTrue(all(x["status"] == "proposal_requires_human_review" for x in tasks))

    def test_unknown_cases_are_ignored(self):
        self.assertEqual(
            learning_tasks_from_evaluation({"results": [{"name": "new_case", "passed": False}]}),
            [],
        )


if __name__ == "__main__":
    unittest.main()
