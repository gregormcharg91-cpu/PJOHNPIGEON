"""Explicit bootstrap helper for the existing private P. John host.

This creates the autonomy engine and API adapter around the existing private
brain.py. It deliberately does not open a socket or change bind addresses,
CORS or authentication. A previously enabled autonomy setting may be resumed;
the bootstrap never enables autonomy by itself. The host must retain its
security controls and delegate API requests through bridge_integration.
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable

from api_contract import RuntimeAPI
from autonomy_engine import AutonomyEngine, StateStore
from city_services import CityIntelligence
from project_self_study import ProjectSelfStudy


@dataclass
class PrivateRuntime:
    engine: AutonomyEngine
    api: RuntimeAPI
    project_study: ProjectSelfStudy
    initial_study_result: dict[str, Any]
    autonomy_worker_started: bool = False

    def close(self) -> None:
        self.engine.close()


def build_private_runtime(
    *,
    store: StateStore | None = None,
    data_dir: str | Path | None = None,
    research_worker: Any | None = None,
    get_world_state: Callable[[], dict[str, Any]] | None = None,
    set_world_state: Callable[[dict[str, Any]], Any] | None = None,
    record_world_event: Callable[[str], Any] | None = None,
    get_brain_status: Callable[[], dict[str, Any]] | None = None,
    city_intelligence: CityIntelligence | None = None,
    project_root: str | Path | None = None,
    study_branch: str = "main",
    study_on_startup: bool = True,
    resume_enabled_autonomy: bool = True,
) -> PrivateRuntime:
    """Bind existing brain.py and callbacks without copying provider credentials.

    Pass either a prebuilt store or data_dir, not both. The existing bridge
    remains responsible for HTTP handling, authentication, origin checks and
    network binding.
    """
    if store is not None and data_dir is not None:
        raise ValueError("provide store or data_dir, not both")
    state = store or StateStore(data_dir)
    engine = AutonomyEngine.from_existing_brain(
        state, research_worker=research_worker
    )
    api = RuntimeAPI.from_existing_brain(
        engine,
        get_world_state=get_world_state,
        set_world_state=set_world_state,
        record_world_event=record_world_event,
        get_brain_status=get_brain_status,
        city_intelligence=city_intelligence,
    )
    root = (
        Path(project_root).expanduser().resolve()
        if project_root is not None
        else Path(__file__).resolve().parents[1]
    )
    project_study = ProjectSelfStudy(
        root, api.learning, branch=study_branch
    )
    api.project_study_callback = project_study.run
    api.project_study_snapshot_callback = project_study.snapshot
    engine.project_study = project_study.run
    initial_study_result = (
        project_study.run()
        if study_on_startup
        else {
            "scanned_files": 0, "unchanged_files": 0, "skipped_files": 0,
            "candidate_ids": [], "candidate_count": 0,
            "approval_required": True, "network_requests": 0,
            "disabled": True,
        }
    )
    # Resume only an autonomy setting already approved and stored by the owner.
    # No configuration is enabled or changed during bootstrap.
    autonomy_worker_started = False
    if resume_enabled_autonomy and bool(state.config().get("enabled")):
        engine.start_background_worker()
        autonomy_worker_started = True
    return PrivateRuntime(
        engine=engine, api=api, project_study=project_study,
        initial_study_result=initial_study_result,
        autonomy_worker_started=autonomy_worker_started,
    )
