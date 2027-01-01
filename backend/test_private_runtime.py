import sys
import tempfile
import types
import unittest
from pathlib import Path

from autonomy_engine import StateStore
from private_runtime import build_private_runtime


class PrivateRuntimeBootstrapTests(unittest.TestCase):
    def test_bootstrap_binds_existing_brain_without_opening_server(self):
        calls = []
        fake_brain = types.ModuleType("brain")
        fake_brain.ask_ai = lambda prompt, mode="conversation": (
            calls.append((prompt, mode)) or "P. John reply"
        )
        fake_brain.record = lambda speaker, text, metadata: None
        previous = sys.modules.get("brain")
        sys.modules["brain"] = fake_brain
        try:
            with tempfile.TemporaryDirectory() as temp:
                store = StateStore(Path(temp) / "state.sqlite3")
                runtime = build_private_runtime(store=store, project_root=temp, study_on_startup=True)
                status, payload = runtime.api.dispatch(
                    "POST", "/api/chat", {"message": "Hello P John"}
                )
                self.assertEqual(status, 200)
                self.assertEqual(payload["reply"], "P. John reply")
                self.assertEqual(calls[0][1], "conversation")
                self.assertTrue(callable(runtime.engine.learning_retrieval))
                self.assertFalse(runtime.engine.store.config()["enabled"])
                runtime.close()
        finally:
            if previous is None:
                sys.modules.pop("brain", None)
            else:
                sys.modules["brain"] = previous

    def test_bootstrap_runs_allowlisted_self_study_without_network(self):
        fake_brain = types.ModuleType("brain")
        fake_brain.ask_ai = lambda prompt, mode="conversation": "reply"
        fake_brain.record = lambda speaker, text, metadata: None
        previous = sys.modules.get("brain")
        sys.modules["brain"] = fake_brain
        try:
            with tempfile.TemporaryDirectory() as temp:
                root = Path(temp)
                (root / "index.html").write_text(
                    "<html><body><nav><a>Home</a></nav><h1>Meet P John</h1></body></html>",
                    encoding="utf-8",
                )
                store = StateStore(root / "state.sqlite3")
                runtime = build_private_runtime(
                    store=store, project_root=root, study_on_startup=True
                )
                self.assertEqual(runtime.initial_study_result["candidate_count"], 1)
                self.assertEqual(runtime.initial_study_result["network_requests"], 0)
                self.assertTrue(callable(runtime.engine.project_study))
                self.assertEqual(runtime.project_study.snapshot()["files_studied"], 1)
                runtime.close()
        finally:
            if previous is None:
                sys.modules.pop("brain", None)
            else:
                sys.modules["brain"] = previous

    def test_bootstrap_rejects_ambiguous_store_configuration(self):
        with tempfile.TemporaryDirectory() as temp:
            store = StateStore(Path(temp) / "state.sqlite3")
            with self.assertRaises(ValueError):
                build_private_runtime(store=store, data_dir=temp)


if __name__ == "__main__":
    unittest.main()
