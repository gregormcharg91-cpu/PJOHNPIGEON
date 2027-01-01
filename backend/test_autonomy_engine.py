import json
import tempfile
import unittest
from pathlib import Path

from autonomy_engine import AutonomyEngine, StateStore
from learning_lab import LearningLab


class AutonomyEngineTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.store = StateStore(Path(self.tmp.name) / "state.sqlite3")
        self.calls = []

        def fake_model(prompt):
            self.calls.append(prompt)
            return json.dumps({
                "reflection": "I should learn more about the city and keep my notes grounded.",
                "speech": "Coo! There's always something new to discover.",
                "memory_candidates": [{
                    "topic": "Glasgow",
                    "content": "A candidate fact that needs human review.",
                    "evidence": []
                }],
                "goal_proposals": [{
                    "title": "Research a Glasgow landmark",
                    "rationale": "Find reliable sources before adding a fact.",
                    "priority": 2
                }],
                "research_questions": ["Which primary source documents the landmark?"],
                "world_action": "hop",
                "world_target": "George Square"
            })

        self.engine = AutonomyEngine(self.store, fake_model)

    def tearDown(self):
        self.engine.close()
        self.tmp.cleanup()

    def test_disabled_by_default(self):
        self.assertFalse(self.store.config()["enabled"])

    def test_fenced_json_response_is_parsed(self):
        fence = chr(96) * 3
        raw = " " + fence + "json\n" + '{"reflection":"A proper reflection","speech":"Coo!"}' + "\n" + fence + " "
        parsed = AutonomyEngine._parse(raw)
        self.assertEqual(parsed["reflection"], "A proper reflection")
        self.assertEqual(parsed["speech"], "Coo!")

    def test_prompt_uses_real_newlines_for_separated_context(self):
        self.assertIn("\n\nCONTEXT:\n", self.engine._prompt())

    def test_world_actions_match_the_existing_frontend(self):
        self.assertEqual(
            self.engine.SAFE_WORLD_ACTIONS,
            {"idle", "look_around", "flap", "hop", "fly"}
        )

    def test_cycle_persists_suggestions_for_review(self):
        result = self.engine.run_cycle()
        self.assertEqual(result["result"]["world_action"], "hop")
        snapshot = self.store.snapshot()
        self.assertEqual(snapshot["counts"]["cycles"], 1)
        self.assertEqual(snapshot["counts"]["drafts"], 2)
        self.assertEqual(snapshot["counts"]["memories"], 0)
        self.assertEqual(snapshot["open_goals"][0]["status"], "proposed")
        self.assertEqual(snapshot["research_queue"][0]["question"],
                         "Which primary source documents the landmark?")
        self.assertEqual(snapshot["research_queue"][0]["status"], "queued")
        self.assertTrue(snapshot["recent_cycles"][0]["id"])

    def test_research_results_enter_prompt_only_after_approval(self):
        item_id = self.store.queue_research_question("Check a Glasgow landmark", "cycle-approval")
        self.store.claim_research_question()
        self.store.finish_research_question(
            item_id,
            status="ready_for_review",
            results=[{
                "title": "Approved archive",
                "url": "https://example.org/archive",
                "publisher": "Example Archive",
                "excerpt": "Human-reviewed source excerpt."
            }],
        )
        self.assertNotIn("Approved archive", self.engine._prompt())
        self.store.approve_research_question(item_id)
        prompt = self.engine._prompt()
        self.assertIn("Approved archive", prompt)
        self.assertIn("Human-reviewed source excerpt.", prompt)

    def test_approved_learning_knowledge_enters_later_reflection_context(self):
        lab = LearningLab(self.store)
        self.engine.learning_context = lab.approved_knowledge
        item = lab.propose_knowledge(
            "Glasgow history", "The City Chambers is a civic building.",
            ["https://example.org/city-archive"],
        )
        self.assertNotIn("The City Chambers is a civic building.", self.engine._prompt())
        lab.review_knowledge(item, True)
        self.assertIn("The City Chambers is a civic building.", self.engine._prompt())

    def test_candidate_is_not_approved_automatically(self):
        self.engine.run_cycle()
        with self.store._connect() as db:
            row = db.execute("SELECT id,status FROM memories LIMIT 1").fetchone()
        self.assertEqual(row["status"], "candidate")
        self.store.approve_memory(row["id"])
        self.assertEqual(len(self.store.approved_memory_context()), 1)

    def test_daily_limit_stops_additional_calls(self):
        self.store.update_config(daily_limit=1)
        self.engine.run_cycle()
        with self.assertRaisesRegex(RuntimeError, "Daily autonomy cycle limit"):
            self.engine.run_cycle()
        self.assertEqual(len(self.calls), 1)

    def test_unsafe_world_action_is_replaced_with_idle(self):
        self.engine.ask_model = lambda prompt: json.dumps({
            "reflection": "No outside actions.",
            "world_action": "publish_post"
        })
        result = self.engine.run_cycle()
        self.assertEqual(result["result"]["world_action"], "idle")

    def test_source_urls_must_be_http_or_https(self):
        with self.assertRaises(ValueError):
            self.store.add_source("bad", "javascript:alert(1)")


if __name__ == "__main__":
    unittest.main()
