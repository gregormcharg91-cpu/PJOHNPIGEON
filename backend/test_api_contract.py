import tempfile
import unittest
from pathlib import Path

from autonomy_engine import StateStore
from api_contract import RuntimeAPI


class StubEngine:
    def __init__(self, store):
        self.store = store
        self.last_cycle = {
            "result": {
                "reflection": "I will check the facts first.",
                "speech": "Coo! Always check the facts.",
                "avatar_action": "idle",
                "world_action": "look_around",
                "world_target": None,
            },
            "citations": [],
        }
        self.autonomy_calls = []

    def run_cycle(self):
        return self.last_cycle

    def set_autonomy(self, enabled, *, interval_minutes=None, daily_limit=None):
        self.autonomy_calls.append((enabled, interval_minutes, daily_limit))
        return self.store.update_config(
            enabled=enabled,
            interval_minutes=interval_minutes,
            daily_limit=daily_limit,
        )


class RuntimeAPITests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.store = StateStore(Path(self.tmp.name) / "state.sqlite3")
        self.engine = StubEngine(self.store)
        self.chat_messages = []
        self.events = []
        self.world = {"place": "loft", "x": 0.0, "z": 0.0}

        def save_world(value):
            self.world = dict(value)

        self.api = RuntimeAPI(
            self.engine,
            lambda message: self.chat_messages.append(message) or f"Reply to: {message}",
            get_world_state=lambda: dict(self.world),
            set_world_state=save_world,
            record_world_event=self.events.append,
            get_brain_status=lambda: {"running": False, "last_error": ""},
        )

    def tearDown(self):
        self.tmp.cleanup()

    def dispatch(self, *args, **kwargs):
        kwargs.setdefault("authenticated", True)
        return self.api.dispatch(*args, **kwargs)

    def test_snapshot_matches_frontend_contract(self):
        status, payload = self.dispatch("GET", "/api/snapshot")
        self.assertEqual(status, 200)
        for key in (
            "counts", "autonomy", "life_state", "open_goals",
            "recent_cycles", "recent_sources", "reading_queue",
            "provider_usage", "world_state", "brain_status", "research_queue", "learning",
        ):
            self.assertIn(key, payload)
        self.assertEqual(payload["world_state"]["place"], "loft")

    def test_chat_uses_injected_existing_brain_and_returns_reply_shape(self):
        status, payload = self.dispatch(
            "POST", "/api/chat", {"message": "  Hello P John  "}
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload, {"reply": "Reply to: Hello P John"})
        self.assertEqual(self.chat_messages, ["Hello P John"])

    def test_existing_brain_chat_records_raw_visitor_message_before_ai(self):
        from types import SimpleNamespace
        from unittest.mock import patch
        import sys

        events = []
        fake_brain = SimpleNamespace(
            record=lambda speaker, message, metadata: events.append(
                ("record", speaker, message, metadata)
            ),
            ask_ai=lambda prompt, mode="conversation": (
                events.append(("ask", prompt, mode)) or "Hello from P. John"
            ),
            load_config=lambda: {},
        )
        with patch.dict(sys.modules, {"brain": fake_brain}):
            api = RuntimeAPI.from_existing_brain(self.engine)
            status, payload = api.dispatch(
                "POST", "/api/chat", {"message": "Hello P. John"}
            )

        self.assertEqual(status, 200)
        self.assertEqual(payload["reply"], "Hello from P. John")
        self.assertEqual(events[0], (
            "record", "VISITOR", "Hello P. John", {"source": "3d_viewer"}
        ))
        self.assertEqual(events[1], ("ask", "Hello P. John", "conversation"))

    def test_chat_includes_only_approved_relevant_knowledge(self):
        status, candidate = self.dispatch(
            "POST", "/api/learning/knowledge",
            {"topic": "Glasgow Subway", "summary": "The Subway has an inner and outer circle.",
             "sources": ["https://example.org/subway"]},
        )
        self.assertEqual(status, 201)
        self.dispatch(
            "POST", f"/api/learning/knowledge/{candidate['id']}/approve", {}
        )
        status, payload = self.dispatch(
            "POST", "/api/chat", {"message": "How does the Glasgow Subway work?"}
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["knowledge_used"], ["Glasgow Subway"])
        self.assertIn("reference material only", self.chat_messages[-1])
        self.assertIn("https://example.org/subway", self.chat_messages[-1])

    def test_chat_rejects_empty_or_oversized_messages(self):
        self.assertEqual(self.dispatch("POST", "/api/chat", {"message": " "})[0], 400)
        too_long = "x" * (RuntimeAPI.MAX_MESSAGE_CHARS + 1)
        self.assertEqual(self.dispatch("POST", "/api/chat", {"message": too_long})[0], 400)

    def test_cycle_response_is_nested_as_dashboard_expects(self):
        status, payload = self.dispatch("POST", "/api/cycle", {})
        self.assertEqual(status, 200)
        self.assertEqual(
            payload["result"]["result"]["reflection"],
            "I will check the facts first.",
        )

    def test_autonomy_requires_a_boolean_and_returns_config(self):
        status, payload = self.dispatch("POST", "/api/autonomy", {"enabled": True})
        self.assertEqual(status, 200)
        self.assertTrue(payload["autonomy"]["enabled"])
        self.assertEqual(self.engine.autonomy_calls, [(True, None, None)])
        self.assertEqual(self.dispatch("POST", "/api/autonomy", {"enabled": "yes"})[0], 400)

    def test_research_results_require_review_before_approval(self):
        item_id = self.store.queue_research_question("Check a Glasgow landmark", "cycle-review")
        claimed = self.store.claim_research_question()
        self.assertEqual(claimed["id"], item_id)
        self.store.finish_research_question(
            item_id,
            status="ready_for_review",
            results=[{
                "title": "Official archive",
                "url": "https://example.org/archive",
                "publisher": "Example Archive",
                "excerpt": "A source candidate."
            }],
        )
        status, payload = self.dispatch(
            "POST", f"/api/research/{item_id}/approve", {}
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["status"], "approved")
        self.assertEqual(
            self.store.approved_research_context()[0]["sources"][0]["title"],
            "Official archive",
        )
        self.assertEqual(
            self.dispatch("POST", f"/api/research/{item_id}/approve", {})[0],
            400,
        )

    def test_research_review_rejects_invalid_identifiers(self):
        self.assertEqual(
            self.dispatch("POST", "/api/research/not-a-uuid/approve", {})[0],
            400,
        )

    def test_learning_knowledge_requires_explicit_approval(self):
        status, candidate = self.dispatch(
            "POST", "/api/learning/knowledge",
            {
                "topic": "Glasgow history",
                "summary": "George Square is a civic space.",
                "sources": ["https://example.org/archive"],
            },
        )
        self.assertEqual(status, 201)
        self.assertEqual(candidate["status"], "candidate")
        item_id = candidate["id"]
        self.assertEqual(self.dispatch(
            "POST", f"/api/learning/knowledge/{item_id}/approve", {}
        )[0], 200)
        learning = self.dispatch("GET", "/api/snapshot")[1]["learning"]
        self.assertEqual(learning["approved_knowledge"][0]["topic"], "Glasgow history")

    def test_learning_assessment_and_training_routes(self):
        status, assessment = self.dispatch(
            "POST", "/api/learning/assessment",
            {"skill": "conversation", "score": 3,
             "evidence": "The response was concise and relevant."},
        )
        self.assertEqual(status, 201)
        self.assertEqual(
            self.dispatch(
                "POST", f"/api/learning/assessment/{assessment['id']}/approve", {}
            )[0],
            200,
        )
        status, example = self.dispatch(
            "POST", "/api/learning/training-example",
            {"prompt": "Say hello.", "response": "Hello there."},
        )
        self.assertEqual(status, 201)
        self.assertEqual(
            self.dispatch(
                "POST", f"/api/learning/training-example/{example['id']}/reject", {}
            )[0],
            200,
        )
        self.assertEqual(self.api.learning.export_approved_jsonl(), "")

    def test_runtime_api_wires_learning_callbacks_to_reflection_engine(self):
        self.assertTrue(callable(self.engine.learning_context))
        self.assertTrue(callable(self.engine.learning_retrieval))
        self.assertTrue(callable(self.engine.learning_curriculum))
        self.assertTrue(callable(self.engine.propose_learning_assessment))
        self.assertTrue(callable(self.engine.propose_training_example))

    def test_evaluation_feedback_route_creates_review_required_assessments(self):
        status, payload = self.dispatch(
            "POST", "/api/learning/evaluation",
            {"evaluation": {"results": [
                {"name": "concise_conversation", "passed": False}
            ]}},
        )
        self.assertEqual(status, 201)
        self.assertEqual(payload["status"], "review_required")
        self.assertEqual(len(payload["candidate_ids"]), 1)
        learning = self.api.learning.snapshot()
        self.assertEqual(learning["counts"]["skill_assessments"]["candidate"], 1)

    def test_private_project_study_route_is_review_gated(self):
        self.api.project_study_callback = lambda: {
            "scanned_files": 2, "candidate_ids": ["candidate-id"],
            "candidate_count": 1, "approval_required": True,
            "network_requests": 0,
        }
        status, payload = self.dispatch("POST", "/api/learning/study-project", {})
        self.assertEqual(status, 200)
        self.assertEqual(payload["candidate_count"], 1)
        self.assertTrue(payload["approval_required"])
        self.assertEqual(
            self.dispatch("GET", "/api/learning/study-project")[0], 405
        )

    def test_project_study_snapshot_is_attached_when_configured(self):
        self.api.project_study_snapshot_callback = lambda: {"files_studied": 7}
        status, payload = self.dispatch("GET", "/api/snapshot")
        self.assertEqual(status, 200)
        self.assertEqual(payload["project_self_study"]["files_studied"], 7)

    def test_city_desk_route_is_honest_without_live_provider(self):
        status, payload = self.dispatch(
            "POST", "/api/city/ask", {"question": "How busy is the M8?"}
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["status"], "not_configured")
        self.assertTrue(payload["sources"])

    def test_city_desk_rejects_wrong_method(self):
        self.assertEqual(self.dispatch("GET", "/api/city/ask")[0], 405)

    def test_world_state_is_validated_clamped_and_forwarded(self):
        status, payload = self.dispatch(
            "POST", "/api/world-state",
            {"place": "city", "x": 900, "z": -900},
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["world_state"], {"place": "city", "x": 22.5, "z": -18.5})
        self.assertEqual(self.world, payload["world_state"])

    def test_world_state_rejects_invalid_place_and_non_finite_values(self):
        self.assertEqual(
            self.dispatch("POST", "/api/world-state",
                              {"place": "Mars", "x": 0, "z": 0})[0],
            400,
        )
        self.assertEqual(
            self.dispatch("POST", "/api/world-state",
                              {"place": "loft", "x": float("nan"), "z": 0})[0],
            400,
        )

    def test_world_event_allowlist(self):
        self.assertEqual(
            self.dispatch("POST", "/api/world-event", {"event": "feed"})[0],
            200,
        )
        self.assertEqual(self.events, ["feed"])
        self.assertEqual(
            self.dispatch("POST", "/api/world-event", {"event": "publish"})[0],
            400,
        )

    def test_public_snapshot_is_safe_for_the_world_page(self):
        status, payload = self.dispatch("GET", "/api/public-snapshot")
        self.assertEqual(status, 200)
        self.assertIn("world_state", payload)
        self.assertIn("brain_status", payload)
        self.assertIn("autonomy", payload)
        self.assertIn("counts", payload)
        for private_key in (
            "open_goals", "recent_sources", "reading_queue", "research_queue",
            "learning", "project_self_study", "provider_usage",
        ):
            self.assertNotIn(private_key, payload)
        self.assertNotIn("reflection", payload.get("latest_public_action") or {})

    def test_private_snapshot_and_control_routes_fail_closed(self):
        self.assertEqual(self.api.dispatch("GET", "/api/snapshot")[0], 401)
        self.assertEqual(self.api.dispatch("POST", "/api/autonomy", {"enabled": True})[0], 401)
        status, payload = self.dispatch("GET", "/api/snapshot")
        self.assertEqual(status, 200)
        self.assertIn("learning", payload)

    def test_public_chat_is_rate_limited_per_client_key(self):
        for index in range(RuntimeAPI.PUBLIC_RATE_LIMITS["/api/chat"][0]):
            status, _ = self.dispatch(
                "POST", "/api/chat", {"message": f"Hello {index}"},
                client_key="visitor-one",
            )
            self.assertEqual(status, 200)
        status, payload = self.dispatch(
            "POST", "/api/chat", {"message": "One more"},
            client_key="visitor-one",
        )
        self.assertEqual(status, 429)
        self.assertIn("slow down", payload["error"])

    def test_dispatch_http_parses_json_and_rejects_oversized_body(self):
        status, payload = self.api.dispatch_http(
            "POST", "/api/chat", b'{"message":"Hello"}', client_key="http-test"
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["reply"], "Reply to: Hello")
        oversized = b"x" * (RuntimeAPI.MAX_REQUEST_BYTES + 1)
        self.assertEqual(
            self.api.dispatch_http(
                "POST", "/api/chat", oversized, client_key="http-test"
            )[0],
            413,
        )
        self.assertEqual(
            self.api.dispatch_http("POST", "/api/chat", b"{broken")[0],
            400,
        )

    def test_unknown_routes_and_wrong_methods_are_rejected(self):
        self.assertEqual(self.dispatch("GET", "/api/unknown")[0], 404)
        self.assertEqual(self.dispatch("POST", "/api/snapshot", {})[0], 405)

    def test_non_object_body_is_rejected(self):
        self.assertEqual(self.dispatch("POST", "/api/chat", "not-json")[0], 400)


if __name__ == "__main__":
    unittest.main()
