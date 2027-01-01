"""Bounded source-discovery worker for P. John Pigeon's research queue.

The worker accepts an injected search function so the private host can use its
approved search provider. It stores source candidates for review; it never
turns snippets into approved memories or treats search results as verified facts.
"""
from __future__ import annotations

from typing import Any, Callable
from urllib.parse import urlparse


class ResearchWorker:
    MAX_RESULTS = 5
    MAX_BATCH = 3

    def __init__(self, store: Any, search: Callable[[str], list[dict[str, Any]]]) -> None:
        if not callable(search):
            raise TypeError("search must be callable")
        self.store = store
        self.search = search

    @staticmethod
    def _safe_result(item: Any) -> dict[str, str] | None:
        if not isinstance(item, dict):
            return None
        title = str(item.get("title", "")).strip()[:240]
        url = str(item.get("url", "")).strip()[:1000]
        publisher = str(item.get("publisher", "")).strip()[:120]
        excerpt = str(item.get("snippet", item.get("excerpt", ""))).strip()[:700]
        try:
            parsed = urlparse(url)
            if parsed.scheme not in {"http", "https"} or not parsed.netloc:
                return None
        except ValueError:
            return None
        if parsed.username or parsed.password:
            return None
        if not title or not url:
            return None
        return {"title": title, "url": url, "publisher": publisher, "excerpt": excerpt}

    def run_next(self) -> dict[str, Any]:
        question = self.store.claim_research_question()
        if not question:
            return {"status": "idle", "message": "No queued research questions."}

        question_id = question["id"]
        try:
            raw_results = self.search(question["question"])
            if not isinstance(raw_results, list):
                raise TypeError("Search provider must return a list of source results")

            sources = []
            seen = set()
            for candidate in raw_results[: self.MAX_RESULTS * 3]:
                safe = self._safe_result(candidate)
                if not safe or safe["url"] in seen:
                    continue
                seen.add(safe["url"])
                self.store.add_source(
                    safe["title"], safe["url"], safe["publisher"], safe["excerpt"]
                )
                sources.append(safe)
                if len(sources) >= self.MAX_RESULTS:
                    break

            status = "ready_for_review" if sources else "no_results"
            self.store.finish_research_question(
                question_id, status=status, results=sources
            )
            return {
                "status": status,
                "question": question["question"],
                "sources": sources,
            }
        except Exception as exc:
            message = f"{type(exc).__name__}: {exc}"[:500]
            self.store.finish_research_question(
                question_id, status="failed", error=message
            )
            return {
                "status": "failed",
                "question": question["question"],
                "error": "The research provider could not complete this question.",
            }

    def run_batch(self, limit: int = 1) -> list[dict[str, Any]]:
        count = max(1, min(self.MAX_BATCH, int(limit)))
        results = []
        for _ in range(count):
            result = self.run_next()
            if result["status"] == "idle":
                break
            results.append(result)
        return results
