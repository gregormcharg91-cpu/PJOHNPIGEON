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

    def test_learning_retrieval_is_relevant_to_open_goals(self):
        lab = LearningLab(self.store)
        subway = lab.propose_knowledge(
            "Glasgow Subway", "It operates an inner and outer circle.",
            ["https://example.org/subway"],
        )
        lab.propose_knowledge(
            "Pigeon behaviour", "Wood pigeons forage for seeds and leaves.",
            ["https://example.org/pigeon"],
        )
        lab.review_knowledge(subway, True)
        self.store.add_goal_proposal(
            "Understand Glasgow Subway", "Study Glasgow transport and route geography.", 1
        )
        self.engine.learning_context = lab.approved_knowledge
        self.engine.learning_retrieval = lab.retrieve_knowledge
        prompt = self.engine._prompt()
        self.assertIn("Glasgow Subway", prompt)
        self.assertIn("inner and outer circle", prompt)
        self.assertNotIn("Wood pigeons forage", prompt)

    def test_cycle_creates_reviewable_assessment_and_training_candidates(self):
        lab = LearningLab(self.store)
        self.engine.propose_learning_assessment = lab.propose_assessment
        self.engine.propose_training_example = lab.propose_training_example
        self.engine.ask_model = lambda _prompt: json.dumps({
            "reflection": "I compared a source with a primary record.",
            "skill_assessments": [{
                "skill": "research_literacy", "score": 3,
                "evidence": "Compared a primary archive record with a secondary summary."
            }],
            "training_examples": [{
                "prompt": "How should I verify a Glasgow history claim?",
                "response": "Check a primary source and cite it."
            }]
        })
        result = self.engine.run_cycle()
        self.assertEqual(len(result["result"]["learning_candidates"]["assessments"]), 1)
        self.assertEqual(len(result["result"]["learning_candidates"]["training_examples"]), 1)
        snapshot = lab.snapshot()
        self.assertEqual(snapshot["counts"]["skill_assessments"]["candidate"], 1)
        self.assertEqual(snapshot["counts"]["training_examples"]["candidate"], 1)
        self.assertEqual(
            {item["skill"]: item for item in lab.skill_profile()}["research_literacy"]["assessments"],
            0,
        )
        self.assertEqual(lab.export_approved_jsonl(), "")

    def test_cycle_runs_self_study_and_reports_only_summary_counts(self):
        studies = []
        self.engine.project_study = lambda: (
            studies.append(True) or {
                "scanned_files": 4, "unchanged_files": 3,
                "candidate_count": 1, "approval_required": True,
                "candidate_ids": ["private-candidate-id"],
            }
        )
        result = self.engine.run_cycle()
        self.assertEqual(len(studies), 1)
        self.assertEqual(result["result"]["project_study"]["candidate_count"], 1)
        self.assertNotIn("private-candidate-id", json.dumps(result))

    def test_self_study_error_does_not_stop_reflection_cycle(self):
        self.engine.project_study = lambda: (_ for _ in ()).throw(OSError("local path unavailable"))
        result = self.engine.run_cycle()
        self.assertEqual(result["result"]["project_study"]["error"], "OSError")
        self.assertEqual(result["result"]["world_action"], "hop")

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
