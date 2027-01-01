"""Translate failed regression checks into reviewable curriculum suggestions."""
from __future__ import annotations

from typing import Any

CASE_SKILLS = {
    "concise_conversation": "conversation",
    "source_honesty": "research_literacy",
    "safe_world_action": "world_navigation",
}


def learning_tasks_from_evaluation(result: dict[str, Any]) -> list[dict[str, str]]:
    """Suggest practice only; never writes a score or marks a skill as mastered."""
    tasks = []
    for case in result.get("results", []):
        if case.get("passed"):
            continue
        name = str(case.get("name", ""))
        skill = CASE_SKILLS.get(name)
        if not skill:
            continue
        tasks.append({
            "skill": skill,
            "source_case": name,
            "task": f"Practice and retest: {name.replace('_', ' ')}.",
            "status": "proposal_requires_human_review",
        })
    return tasks
