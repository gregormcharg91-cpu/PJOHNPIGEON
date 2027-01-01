import tempfile
import unittest
from pathlib import Path

from autonomy_engine import StateStore
from learning_lab import LearningLab
from project_self_study import ProjectSelfStudy


class ProjectSelfStudyTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        (self.root / "backend").mkdir()
        (self.root / "index.html").write_text(
            """<!doctype html><html><head><title>P John</title></head>
            <body><nav><a>Overview</a><a>His world</a></nav>
            <main><section data-page="home"><h1>Meet P John</h1>
            <h2>Explore his world</h2><script src="app.js"></script>
            <form id="chat-form"></form></section></main></body></html>""",
            encoding="utf-8",
        )
        (self.root / "app.js").write_text(
            """async function askPJohn() {
                return fetch("/api/chat", {method: "POST"});
            }
            document.addEventListener("click", () => {});
            """,
            encoding="utf-8",
        )
        (self.root / "backend" / "autonomy_engine.py").write_text(
            """class AutonomyEngine:
                def run_cycle(self):
                    return "/api/cycle"
            """,
            encoding="utf-8",
        )
        (self.root / ".env").write_text("SECRET=do-not-read", encoding="utf-8")
        (self.root / "brain.py").write_text("API_KEY = 'private-key'", encoding="utf-8")

        self.store = StateStore(self.root / "state.sqlite3")
        self.lab = LearningLab(self.store)
        self.study = ProjectSelfStudy(
            self.root,
            self.lab,
            allowed_files=(
                "index.html", "app.js", "backend/autonomy_engine.py",
                ".env", "brain.py",
            ),
        )

    def tearDown(self):
        self.temp.cleanup()

    def test_studies_allowlisted_site_and_backend_structure(self):
        result = self.study.run()
        self.assertEqual(result["candidate_count"], 3)
        self.assertEqual(result["approval_required"], True)
        self.assertEqual(result["network_requests"], 0)
        candidates = self.lab.pending_review()
        summaries = " ".join(item.get("summary", "") for item in candidates)
        self.assertIn("home", summaries)
        self.assertIn("/api/chat", summaries)
        self.assertIn("AutonomyEngine", summaries)
        self.assertNotIn("private-key", summaries)
        self.assertNotIn("do-not-read", summaries)

    def test_candidate_facts_are_not_used_until_approved(self):
        result = self.study.run()
        self.assertEqual(self.lab.approved_knowledge(), [])
        first_id = result["candidate_ids"][0]
        self.lab.review_knowledge(first_id, True)
        self.assertEqual(len(self.lab.approved_knowledge()), 1)

    def test_unchanged_files_are_not_repeated_as_candidates(self):
        first = self.study.run()
        second = self.study.run()
        self.assertEqual(first["candidate_count"], 3)
        self.assertEqual(second["candidate_count"], 0)
        self.assertEqual(second["unchanged_files"], 3)
        self.assertEqual(len(self.lab.pending_review()), 3)

    def test_changed_file_creates_one_new_candidate(self):
        self.study.run()
        (self.root / "app.js").write_text(
            'async function askPJohn(){return fetch("/api/chat");}\n'
            'async function inspectWorld(){return fetch("/api/world-state");}',
            encoding="utf-8",
        )
        result = self.study.run()
        self.assertEqual(result["candidate_count"], 1)
        self.assertEqual(len(self.lab.pending_review()), 4)

    def test_only_https_repository_sources_are_used(self):
        self.study.run()
        for item in self.lab.pending_review():
            for source in item["sources"]:
                self.assertTrue(source.startswith("https://github.com/"))

    def test_snapshot_reports_files_studied(self):
        self.study.run()
        snapshot = self.study.snapshot()
        self.assertEqual(snapshot["files_studied"], 3)
        self.assertEqual(len(snapshot["recent_files"]), 3)


if __name__ == "__main__":
    unittest.main()
