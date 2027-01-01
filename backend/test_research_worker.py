import tempfile
import unittest
from pathlib import Path

from autonomy_engine import StateStore
from research_worker import ResearchWorker


class ResearchWorkerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.store = StateStore(Path(self.tmp.name) / "state.sqlite3")
        self.store.queue_research_question(
            "Which primary source documents the landmark?", "cycle-1"
        )

    def tearDown(self):
        self.tmp.cleanup()

    def test_only_http_sources_are_saved_for_review(self):
        def search(question):
            self.assertIn("landmark", question)
            return [
                {"title": "Official archive", "url": "https://example.org/archive",
                 "publisher": "Example Archive", "snippet": "Primary-source catalogue."},
                {"title": "Bad scheme", "url": "javascript:alert(1)"},
                {"title": "Duplicate", "url": "https://example.org/archive"},
                {"title": "No title", "url": "https://example.org/empty"},
            ]

        result = ResearchWorker(self.store, search).run_next()
        self.assertEqual(result["status"], "ready_for_review")
        self.assertEqual(len(result["sources"]), 1)
        queue = self.store.research_queue()
        self.assertEqual(queue[0]["status"], "ready_for_review")
        self.assertEqual(len(queue[0]["results"]), 1)
        snapshot = self.store.snapshot()
        self.assertEqual(len(snapshot["recent_sources"]), 1)
        self.assertEqual(snapshot["counts"]["memories"], 0)

    def test_no_results_are_kept_separate_from_memory(self):
        result = ResearchWorker(self.store, lambda question: []).run_next()
        self.assertEqual(result["status"], "no_results")
        self.assertEqual(self.store.research_queue()[0]["results"], [])
        self.assertEqual(self.store.snapshot()["counts"]["memories"], 0)

    def test_provider_failure_is_recorded_without_losing_the_question(self):
        def fail(question):
            raise TimeoutError("private provider detail")

        result = ResearchWorker(self.store, fail).run_next()
        self.assertEqual(result["status"], "failed")
        question = self.store.research_queue()[0]
        self.assertEqual(question["status"], "failed")
        self.assertEqual(question["attempts"], 1)
        self.assertTrue(question["last_error"].startswith("TimeoutError:"))
        self.assertNotIn("private provider detail", result["error"])

    def test_empty_queue_is_idle(self):
        empty = StateStore(Path(self.tmp.name) / "empty.sqlite3")
        result = ResearchWorker(empty, lambda question: []).run_next()
        self.assertEqual(result["status"], "idle")


if __name__ == "__main__":
    unittest.main()
