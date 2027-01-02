import io
import json
import tempfile
import unittest
from pathlib import Path

from autonomy_engine import StateStore
from api_contract import RuntimeAPI
from bridge_integration import DEFAULT_ALLOWED_ORIGINS, handle_bridge_api_request


class StubEngine:
    def __init__(self, store):
        self.store = store


class FakeHandler:
    def __init__(self, method, path, *, headers=None, body=b"", peer="203.0.113.7"):
        self.command = method
        self.path = path
        self.headers = headers or {}
        self.rfile = io.BytesIO(body)
        self.wfile = io.BytesIO()
        self.client_address = (peer, 12345)
        self.status = None
        self.response_headers = {}
        self.ended = False

    def send_response(self, status):
        self.status = status

    def send_header(self, name, value):
        self.response_headers[name] = value

    def end_headers(self):
        self.ended = True

    def json_body(self):
        return json.loads(self.wfile.getvalue().decode("utf-8"))


class BridgeIntegrationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        store = StateStore(Path(self.tmp.name) / "state.sqlite3")
        self.runtime = type("Runtime", (), {})()
        self.runtime.api = RuntimeAPI(
            StubEngine(store),
            lambda message: "P. John says: " + message,
            get_brain_status=lambda: {"connected": True, "running": False},
        )

    def tearDown(self):
        self.tmp.cleanup()

    def test_non_api_path_remains_with_static_file_handler(self):
        handler = FakeHandler("GET", "/world.html")
        self.assertFalse(handle_bridge_api_request(self.runtime, handler))
        self.assertIsNone(handler.status)

    def test_allowed_public_get_has_exact_cors_origin(self):
        origin = "https://gregormcharg91-cpu.github.io"
        handler = FakeHandler(
            "GET", "/api/public-snapshot",
            headers={"Origin": origin},
        )
        self.assertTrue(handle_bridge_api_request(self.runtime, handler))
        self.assertEqual(handler.status, 200)
        self.assertEqual(handler.response_headers["Access-Control-Allow-Origin"], origin)
        self.assertNotEqual(handler.response_headers["Access-Control-Allow-Origin"], "*")
        payload = handler.json_body()
        self.assertIn("world_state", payload)

    def test_private_snapshot_stays_closed_without_host_authentication(self):
        handler = FakeHandler("GET", "/api/snapshot")
        self.assertTrue(handle_bridge_api_request(self.runtime, handler))
        self.assertEqual(handler.status, 401)
        self.assertIn("Authentication required", handler.json_body()["error"])

    def test_authenticated_private_snapshot_can_be_delegated_by_host(self):
        handler = FakeHandler("GET", "/api/snapshot")
        self.assertTrue(
            handle_bridge_api_request(self.runtime, handler, authenticated=True)
        )
        self.assertEqual(handler.status, 200)
        self.assertIn("learning", handler.json_body())

    def test_chat_post_is_bounded_and_uses_peer_rate_limit_key(self):
        body = b'{"message":"Hello"}'
        handler = FakeHandler(
            "POST", "/api/chat",
            headers={"Content-Length": str(len(body))},
            body=body,
        )
        self.assertTrue(handle_bridge_api_request(self.runtime, handler))
        self.assertEqual(handler.status, 200)
        self.assertEqual(handler.json_body()["reply"], "P. John says: Hello")

        oversized = FakeHandler(
            "POST", "/api/chat",
            headers={"Content-Length": str(self.runtime.api.MAX_REQUEST_BYTES + 1)},
        )
        handle_bridge_api_request(self.runtime, oversized)
        self.assertEqual(oversized.status, 413)

    def test_preflight_is_limited_to_approved_origins(self):
        origin = "https://gregormcharg91-cpu.github.io"
        handler = FakeHandler("OPTIONS", "/api/chat", headers={"Origin": origin})
        handle_bridge_api_request(self.runtime, handler)
        self.assertEqual(handler.status, 204)
        self.assertEqual(handler.response_headers["Access-Control-Allow-Origin"], origin)
        self.assertEqual(
            handler.response_headers["Access-Control-Allow-Methods"],
            "GET, POST, OPTIONS",
        )
        self.assertEqual(
            handler.response_headers["Access-Control-Allow-Headers"], "Content-Type"
        )

    def test_unapproved_origin_is_rejected_without_cors_permission(self):
        handler = FakeHandler(
            "GET", "/api/public-snapshot",
            headers={"Origin": "https://not-approved.example"},
        )
        handle_bridge_api_request(self.runtime, handler)
        self.assertEqual(handler.status, 403)
        self.assertNotIn("Access-Control-Allow-Origin", handler.response_headers)

    def test_default_origin_allowlist_is_explicit(self):
        self.assertEqual(
            DEFAULT_ALLOWED_ORIGINS,
            frozenset({
                "https://gregormcharg91-cpu.github.io",
                "http://127.0.0.1:8765",
                "http://localhost:8765",
            }),
        )


if __name__ == "__main__":
    unittest.main()
