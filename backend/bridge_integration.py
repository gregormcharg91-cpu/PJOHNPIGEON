"""Small HTTP adapter for the existing private P. John bridge.

The host keeps ownership of its listener, bind address, authentication and
rate-limit identity. This helper only handles /api/* requests and preserves
the existing static-file handler for every other path.
"""
from __future__ import annotations

import json
from typing import Any, Iterable
from urllib.parse import urlsplit


DEFAULT_ALLOWED_ORIGINS = frozenset({
    "https://gregormcharg91-cpu.github.io",
    "http://127.0.0.1:8765",
    "http://localhost:8765",
})


def _send_json(
    handler: Any,
    status: int,
    payload: dict[str, Any],
    *,
    origin: str | None = None,
) -> None:
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.send_header("Cache-Control", "no-store")
    if origin:
        handler.send_header("Access-Control-Allow-Origin", origin)
        handler.send_header("Vary", "Origin")
    handler.end_headers()
    handler.wfile.write(body)


def handle_bridge_api_request(
    runtime: Any,
    handler: Any,
    *,
    authenticated: bool = False,
    allowed_origins: Iterable[str] = DEFAULT_ALLOWED_ORIGINS,
    client_key: str | None = None,
) -> bool:
    """Handle one API request; return False for static-file paths.

    authenticated must come from the bridge's existing trusted auth check.
    This helper never grants private access based on loopback, Origin, or
    forwarded headers. For a public Funnel proxy, pass a stable client identity
    only when it comes from a trusted proxy; otherwise the socket peer is used.
    """
    path = urlsplit(str(getattr(handler, "path", "/"))).path
    if not path.startswith("/api/"):
        return False

    origin_header = handler.headers.get("Origin")
    origins = frozenset(allowed_origins)
    if origin_header and origin_header not in origins:
        _send_json(handler, 403, {"error": "Origin is not allowed"})
        return True

    cors_origin = origin_header if origin_header in origins else None
    method = str(getattr(handler, "command", "GET")).upper()

    if method == "OPTIONS":
        handler.send_response(204)
        if cors_origin:
            handler.send_header("Access-Control-Allow-Origin", cors_origin)
            handler.send_header("Vary", "Origin")
            handler.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            handler.send_header("Access-Control-Allow-Headers", "Content-Type")
            handler.send_header("Access-Control-Max-Age", "600")
        handler.send_header("Content-Length", "0")
        handler.end_headers()
        return True

    if method not in {"GET", "POST"}:
        _send_json(handler, 405, {"error": "Method not allowed"}, origin=cors_origin)
        return True

    raw_body = b""
    if method == "POST":
        try:
            content_length = int(handler.headers.get("Content-Length", "0"))
        except (TypeError, ValueError):
            _send_json(handler, 400, {"error": "Invalid Content-Length"}, origin=cors_origin)
            return True
        if content_length < 0 or content_length > runtime.api.MAX_REQUEST_BYTES:
            _send_json(handler, 413, {"error": "Request body is too large"}, origin=cors_origin)
            return True
        if content_length:
            raw_body = handler.rfile.read(content_length)
            if len(raw_body) != content_length:
                _send_json(handler, 400, {"error": "Incomplete request body"}, origin=cors_origin)
                return True

    peer = getattr(handler, "client_address", ("anonymous",))[0]
    trusted_client_key = client_key if client_key is not None else str(peer)
    status, payload = runtime.api.dispatch_http(
        method,
        str(getattr(handler, "path", path)),
        raw_body,
        authenticated=authenticated,
        client_key=trusted_client_key,
    )
    _send_json(handler, status, payload, origin=cors_origin)
    return True
