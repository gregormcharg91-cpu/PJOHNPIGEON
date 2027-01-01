"""Human-reviewed learning, skill evaluation and fine-tuning data curation.

This module does not train model weights. It builds a private, auditable
curriculum and exports only explicitly approved, redaction-checked examples
for a future fine-tuning workflow.
"""
from __future__ import annotations

import json
import hashlib
import re
import sqlite3
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlparse
import uuid

from knowledge_retrieval import KnowledgeRetriever


SKILLS = {
    "glasgow_history": "Glasgow history and civic landmarks",
    "local_geography": "Glasgow geography and navigation",
    "pigeon_behaviour": "Pigeon biology and behaviour",
    "research_literacy": "Source evaluation and evidence handling",
    "conversation": "Concise, natural conversation",
    "world_navigation": "Safe movement and interaction in the 3D world",
    "project_self_knowledge": "Understanding the site's own pages, features and navigation",
    "software_architecture": "Understanding its own brain, APIs and runtime boundaries",
}

# Deliberately conservative patterns: false positives are preferable to
# exporting private identifiers into a training corpus.
SENSITIVE_PATTERNS = (
    re.compile(r"(?i)\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b"),
    re.compile(r"(?<!\d)(?:\+?\d[\d .()\-]{7,}\d)(?!\d)"),
    re.compile(r"(?i)\b(?:api[_ -]?key|access[_ -]?token|password|secret)\s*[:=]\s*\S+"),
    re.compile(r"\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,})\b"),
)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def contains_sensitive_text(value: str) -> bool:
    return any(pattern.search(value) for pattern in SENSITIVE_PATTERNS)


class LearningLab:
    """Learning records stored beside the private autonomy SQLite database."""

    def __init__(self, store: Any) -> None:
        self.store = store
        self.path = store.path
        self.retriever = KnowledgeRetriever()
        self._initialise()

    def _connect(self) -> sqlite3.Connection:
        db = sqlite3.connect(self.path, timeout=15)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys=ON")
        return db

    def _initialise(self) -> None:
        with self._connect() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS learning_knowledge (
                    id TEXT PRIMARY KEY, created_at TEXT NOT NULL,
                    topic TEXT NOT NULL, summary TEXT NOT NULL,
                    sources_json TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'candidate'
                      CHECK(status IN ('candidate','approved','rejected')),
                    reviewed_at TEXT
                );
                CREATE TABLE IF NOT EXISTS skill_assessments (
                    id TEXT PRIMARY KEY, created_at TEXT NOT NULL,
                    skill TEXT NOT NULL, score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 4),
                    evidence TEXT NOT NULL, cycle_id TEXT NOT NULL DEFAULT '',
                    status TEXT NOT NULL DEFAULT 'candidate'
                      CHECK(status IN ('candidate','approved','rejected')),
                    reviewed_at TEXT
                );
                CREATE TABLE IF NOT EXISTS training_examples (
                    id TEXT PRIMARY KEY, created_at TEXT NOT NULL,
                    prompt TEXT NOT NULL, response TEXT NOT NULL,
                    source_cycle_id TEXT NOT NULL DEFAULT '',
                    status TEXT NOT NULL DEFAULT 'candidate'
                      CHECK(status IN ('candidate','approved','rejected')),
                    reviewed_at TEXT
                );
            """)

    @staticmethod
    def _clean_text(value: Any, limit: int, field: str) -> str:
        if not isinstance(value, str):
            raise ValueError(f"{field} must be text")
        value = value.strip()
        if not value or len(value) > limit:
            raise ValueError(f"{field} must contain 1 to {limit} characters")
        if contains_sensitive_text(value):
            raise ValueError(f"{field} appears to contain private or credential-like data")
        return value

    @staticmethod
    def _validate_sources(sources: list[str]) -> list[str]:
        if not isinstance(sources, list) or not 1 <= len(sources) <= 8:
            raise ValueError("Provide between 1 and 8 source URLs")
        clean = []
        for value in sources:
            if not isinstance(value, str):
                raise ValueError("Source URLs must be text")
            parsed = urlparse(value.strip())
            if parsed.scheme not in {"http", "https"} or not parsed.netloc:
                raise ValueError("Only absolute HTTP(S) source URLs are accepted")
            if parsed.username or parsed.password:
                raise ValueError("Source URLs must not contain embedded credentials")
            clean.append(value.strip()[:1000])
        return list(dict.fromkeys(clean))

    def propose_knowledge(
        self, topic: str, summary: str, sources: list[str]
    ) -> str:
        topic = self._clean_text(topic, 100, "topic")
        summary = self._clean_text(summary, 1800, "summary")
        sources = self._validate_sources(sources)
        item_id = str(uuid.uuid4())
        with self._connect() as db:
            db.execute(
                """INSERT INTO learning_knowledge
                   (id,created_at,topic,summary,sources_json,status)
                   VALUES(?,?,?,?,?,'candidate')""",
                (item_id, utc_now(), topic, summary, json.dumps(sources)),
            )
        return item_id

    def review_knowledge(self, item_id: str, approve: bool) -> None:
        status = "approved" if approve else "rejected"
        with self._connect() as db:
            cur = db.execute(
                """UPDATE learning_knowledge SET status=?,reviewed_at=?
                   WHERE id=? AND status='candidate'""",
                (status, utc_now(), item_id),
            )
            if cur.rowcount != 1:
                raise ValueError("Knowledge candidate is not waiting for review")

    def approved_knowledge(self, limit: int = 30) -> list[dict[str, Any]]:
        with self._connect() as db:
            rows = db.execute(
                """SELECT topic,summary,sources_json,reviewed_at
                   FROM learning_knowledge WHERE status='approved'
                   ORDER BY reviewed_at DESC LIMIT ?""",
                (max(1, min(100, int(limit))),),
            ).fetchall()
        return [
            {
                "topic": row["topic"], "summary": row["summary"],
                "sources": json.loads(row["sources_json"]),
                "reviewed_at": row["reviewed_at"],
            }
            for row in rows
        ]

    def propose_assessment(
        self, skill: str, score: int, evidence: str, cycle_id: str = ""
    ) -> str:
        if skill not in SKILLS:
            raise ValueError("Unknown learning skill")
        if isinstance(score, bool) or not isinstance(score, int) or not 0 <= score <= 4:
            raise ValueError("score must be an integer from 0 to 4")
        evidence = self._clean_text(evidence, 600, "evidence")
        item_id = str(uuid.uuid4())
        with self._connect() as db:
            db.execute(
                """INSERT INTO skill_assessments
                   (id,created_at,skill,score,evidence,cycle_id,status)
                   VALUES(?,?,?,?,?,?,'candidate')""",
                (item_id, utc_now(), skill, score, evidence, str(cycle_id)[:80]),
            )
        return item_id

    def review_assessment(self, item_id: str, approve: bool) -> None:
        status = "approved" if approve else "rejected"
        with self._connect() as db:
            cur = db.execute(
                """UPDATE skill_assessments SET status=?,reviewed_at=?
                   WHERE id=? AND status='candidate'""",
                (status, utc_now(), item_id),
            )
            if cur.rowcount != 1:
                raise ValueError("Skill assessment is not waiting for review")

    def skill_profile(self) -> list[dict[str, Any]]:
        profile = []
        with self._connect() as db:
            for skill, label in SKILLS.items():
                rows = db.execute(
                    """SELECT score FROM skill_assessments
                       WHERE skill=? AND status='approved'
                       ORDER BY reviewed_at DESC LIMIT 5""",
                    (skill,),
                ).fetchall()
                scores = [int(row["score"]) for row in rows]
                profile.append({
                    "skill": skill, "label": label,
                    "assessments": len(scores),
                    "mastery": round(sum(scores) / len(scores) / 4, 3) if scores else None,
                    "recent_scores": scores,
                })
        return profile

    def curriculum(self) -> list[dict[str, Any]]:
        """Prioritise the least-evidenced skills; never claim untested mastery."""
        profile = self.skill_profile()
        ranked = sorted(
            profile,
            key=lambda item: (
                item["assessments"] > 0,
                item["mastery"] if item["mastery"] is not None else -1,
                item["assessments"],
            ),
        )
        return [
            {
                "skill": item["skill"], "subject": item["label"],
                "reason": (
                    "No approved assessment yet."
                    if item["assessments"] == 0
                    else "Lowest recent approved mastery score."
                ),
                "mastery": item["mastery"],
            }
            for item in ranked[:3]
        ]

    def propose_training_example(
        self, prompt: str, response: str, source_cycle_id: str = ""
    ) -> str:
        prompt = self._clean_text(prompt, 1600, "prompt")
        response = self._clean_text(response, 2400, "response")
        item_id = str(uuid.uuid4())
        with self._connect() as db:
            db.execute(
                """INSERT INTO training_examples
                   (id,created_at,prompt,response,source_cycle_id,status)
                   VALUES(?,?,?,?,?,'candidate')""",
                (item_id, utc_now(), prompt, response, str(source_cycle_id)[:80]),
            )
        return item_id

    def review_training_example(self, item_id: str, approve: bool) -> None:
        status = "approved" if approve else "rejected"
        with self._connect() as db:
            cur = db.execute(
                """UPDATE training_examples SET status=?,reviewed_at=?
                   WHERE id=? AND status='candidate'""",
                (status, utc_now(), item_id),
            )
            if cur.rowcount != 1:
                raise ValueError("Training example is not waiting for review")

    def export_approved_jsonl(self, limit: int = 500) -> str:
        """Return a clean JSONL string; no file is written by this method."""
        with self._connect() as db:
            rows = db.execute(
                """SELECT prompt,response FROM training_examples
                   WHERE status='approved' ORDER BY reviewed_at,id LIMIT ?""",
                (max(1, min(2000, int(limit))),),
            ).fetchall()
        output = []
        for row in rows:
            prompt, response = row["prompt"], row["response"]
            if contains_sensitive_text(prompt) or contains_sensitive_text(response):
                continue
            output.append(json.dumps({
                "messages": [
                    {"role": "user", "content": prompt},
                    {"role": "assistant", "content": response},
                ]
            }, ensure_ascii=False))
        return "\n".join(output)

    def pending_review(self, limit_per_type: int = 12) -> list[dict[str, Any]]:
        """Return bounded candidate records so a private dashboard can review them."""
        limit = max(1, min(30, int(limit_per_type)))
        items: list[dict[str, Any]] = []
        with self._connect() as db:
            knowledge = db.execute(
                """SELECT id,created_at,topic,summary,sources_json
                   FROM learning_knowledge WHERE status='candidate'
                   ORDER BY created_at DESC LIMIT ?""", (limit,)
            ).fetchall()
            assessments = db.execute(
                """SELECT id,created_at,skill,score,evidence,cycle_id
                   FROM skill_assessments WHERE status='candidate'
                   ORDER BY created_at DESC LIMIT ?""", (limit,)
            ).fetchall()
            examples = db.execute(
                """SELECT id,created_at,prompt,response,source_cycle_id
                   FROM training_examples WHERE status='candidate'
                   ORDER BY created_at DESC LIMIT ?""", (limit,)
            ).fetchall()
        for row in knowledge:
            items.append({
                "type": "knowledge", "id": row["id"],
                "created_at": row["created_at"], "topic": row["topic"],
                "summary": row["summary"],
                "sources": json.loads(row["sources_json"]),
                "review_path": f"/api/learning/knowledge/{row['id']}",
            })
        for row in assessments:
            items.append({
                "type": "assessment", "id": row["id"],
                "created_at": row["created_at"], "skill": row["skill"],
                "score": int(row["score"]), "evidence": row["evidence"],
                "cycle_id": row["cycle_id"],
                "review_path": f"/api/learning/assessment/{row['id']}",
            })
        for row in examples:
            items.append({
                "type": "training_example", "id": row["id"],
                "created_at": row["created_at"], "prompt": row["prompt"],
                "response": row["response"], "cycle_id": row["source_cycle_id"],
                "review_path": f"/api/learning/training-example/{row['id']}",
            })
        items.sort(key=lambda item: item["created_at"], reverse=True)
        return items

    def snapshot(self) -> dict[str, Any]:
        with self._connect() as db:
            counts = {}
            for table in ("learning_knowledge", "skill_assessments", "training_examples"):
                counts[table] = {
                    row["status"]: row["n"]
                    for row in db.execute(
                        f"SELECT status,COUNT(*) AS n FROM {table} GROUP BY status"
                    ).fetchall()
                }
        return {
            "counts": counts,
            "skills": self.skill_profile(),
            "curriculum": self.curriculum(),
            "approved_knowledge": self.approved_knowledge(limit=10),
            "review_queue": self.pending_review(limit_per_type=12),
        }


    def retrieve_knowledge(
        self, query: str, *, top_k: int = 5, max_chars: int = 4000
    ) -> list[dict[str, Any]]:
        """Retrieve only approved notes relevant to a user question."""
        return self.retriever.retrieve(
            query, self.approved_knowledge(limit=100),
            top_k=top_k, max_chars=max_chars,
        )

    def export_dataset_splits(self) -> dict[str, Any]:
        """Create deterministic train/validation/test JSONL from approved examples.

        Prompt hashes keep repeated prompts in one split. Exact duplicate pairs
        and any text that fails the sensitive-data screen are withheld.
        Nothing is written to disk by this method.
        """
        with self._connect() as db:
            rows = db.execute(
                """SELECT id,prompt,response FROM training_examples
                   WHERE status='approved' ORDER BY reviewed_at,id"""
            ).fetchall()

        splits: dict[str, list[str]] = {
            "train": [], "validation": [], "test": []
        }
        seen_pairs: set[tuple[str, str]] = set()
        prompt_split: dict[str, str] = {}
        withheld_sensitive = 0
        duplicates = 0
        exported = 0

        for row in rows:
            prompt = str(row["prompt"])
            response = str(row["response"])
            if contains_sensitive_text(prompt) or contains_sensitive_text(response):
                withheld_sensitive += 1
                continue
            pair = (" ".join(prompt.casefold().split()),
                    " ".join(response.casefold().split()))
            if pair in seen_pairs:
                duplicates += 1
                continue
            seen_pairs.add(pair)
            prompt_key = hashlib.sha256(pair[0].encode("utf-8")).hexdigest()
            if prompt_key not in prompt_split:
                bucket = int(prompt_key[:8], 16) % 1000
                prompt_split[prompt_key] = (
                    "test" if bucket < 100 else
                    "validation" if bucket < 250 else "train"
                )
            split = prompt_split[prompt_key]
            line = json.dumps({
                "messages": [
                    {"role": "user", "content": prompt},
                    {"role": "assistant", "content": response},
                ]
            }, ensure_ascii=False)
            splits[split].append(line)
            exported += 1

        jsonl = {name: "\n".join(lines) for name, lines in splits.items()}
        manifest = {
            "schema": "chat_messages_v1",
            "source": "approved_training_examples_only",
            "split_method": "stable_sha256_prompt_group",
            "counts": {name: len(lines) for name, lines in splits.items()},
            "exported": exported,
            "duplicates_removed": duplicates,
            "sensitive_records_withheld": withheld_sensitive,
            "sha256": {
                name: hashlib.sha256(value.encode("utf-8")).hexdigest()
                for name, value in jsonl.items()
            },
        }
        return {"splits": jsonl, "manifest": manifest}


    def record_evaluation_feedback(self, evaluation: dict[str, Any]) -> list[str]:
        """Convert failed benchmark cases into unapproved skill-assessment candidates."""
        from learning_feedback import learning_tasks_from_evaluation

        if not isinstance(evaluation, dict):
            raise ValueError("evaluation must be an object")
        ids = []
        for task in learning_tasks_from_evaluation(evaluation)[:6]:
            evidence = (
                f"Automated regression case '{task['source_case']}' failed. "
                f"{task['task']} This is a candidate assessment and needs human review."
            )
            ids.append(self.propose_assessment(task["skill"], 0, evidence))
        return ids
