"""Bounded retrieval over explicitly approved learning notes.

The default ranker is deterministic lexical relevance. A compatible embedder
may be injected later; no network or model provider is called here.
"""
from __future__ import annotations

import math
import re
from collections import Counter
from typing import Any, Callable

TOKEN_RE = re.compile(r"[a-z0-9]+")
STOP_WORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from",
    "how", "i", "in", "is", "it", "of", "on", "or", "that", "the",
    "this", "to", "was", "what", "when", "where", "which", "who",
    "with", "you", "your",
}


def tokens(value: str) -> list[str]:
    return [t for t in TOKEN_RE.findall(str(value).casefold()) if t not in STOP_WORDS]


def cosine(left: list[float], right: list[float]) -> float:
    if not left or len(left) != len(right):
        return 0.0
    dot = sum(a * b for a, b in zip(left, right))
    left_norm = math.sqrt(sum(a * a for a in left))
    right_norm = math.sqrt(sum(b * b for b in right))
    if not left_norm or not right_norm:
        return 0.0
    return max(0.0, dot / (left_norm * right_norm))


class KnowledgeRetriever:
    """Rank approved knowledge while bounding both result count and context."""

    def __init__(self, embedder: Callable[[str], list[float]] | None = None) -> None:
        self.embedder = embedder

    def retrieve(
        self,
        query: str,
        records: list[dict[str, Any]],
        *,
        top_k: int = 5,
        max_chars: int = 4000,
    ) -> list[dict[str, Any]]:
        query_terms = tokens(query)
        if not query_terms or not records:
            return []
        top_k = max(1, min(10, int(top_k)))
        max_chars = max(200, min(12000, int(max_chars)))

        docs = []
        document_frequency: Counter[str] = Counter()
        for record in records:
            topic = str(record.get("topic", ""))
            summary = str(record.get("summary", ""))
            terms = tokens(topic + " " + summary)
            counts = Counter(terms)
            docs.append((record, counts, len(terms)))
            document_frequency.update(set(terms))

        total_docs = max(1, len(docs))
        query_vector = None
        doc_vectors: list[list[float] | None] = [None] * len(docs)
        if self.embedder:
            try:
                query_vector = self.embedder(query)
                if not isinstance(query_vector, list) or not query_vector:
                    query_vector = None
                if query_vector is not None:
                    for index, (record, _, _) in enumerate(docs):
                        vector = self.embedder(
                            str(record.get("topic", "")) + ". " +
                            str(record.get("summary", ""))
                        )
                        if isinstance(vector, list) and len(vector) == len(query_vector):
                            doc_vectors[index] = vector
            except Exception:
                # A failing optional embedder never blocks deterministic retrieval.
                query_vector = None
                doc_vectors = [None] * len(docs)

        scored = []
        for index, (record, counts, length) in enumerate(docs):
            lexical = 0.0
            for term in set(query_terms):
                tf = counts.get(term, 0)
                if not tf:
                    continue
                idf = math.log(1 + (total_docs - document_frequency[term] + 0.5) /
                               (document_frequency[term] + 0.5))
                lexical += idf * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * length / 80))
            semantic = cosine(query_vector, doc_vectors[index]) if (
                query_vector is not None and doc_vectors[index] is not None
            ) else 0.0
            score = lexical + semantic * 1.5 if query_vector is not None else lexical
            if score > 0:
                scored.append((score, record))

        scored.sort(key=lambda pair: pair[0], reverse=True)
        output = []
        used_chars = 0
        for score, record in scored[:top_k]:
            remaining = max_chars - used_chars
            if remaining <= 0:
                break
            topic = str(record.get("topic", ""))[:100]
            if len(topic) > remaining:
                topic = topic[:remaining]
                summary = ""
            else:
                summary = str(record.get("summary", ""))[:remaining - len(topic)]
            item = {
                "topic": topic,
                "summary": summary,
                "sources": list(record.get("sources", []))[:8],
                "reviewed_at": str(record.get("reviewed_at", "")),
                "score": round(score, 4),
            }
            used_chars += len(topic) + len(summary)
            output.append(item)
        return output
