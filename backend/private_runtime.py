"""Explicit bootstrap helper for the existing private P. John host.

This creates the autonomy engine and API adapter around the existing private
brain.py. It deliberately does not open a socket, change bind addresses, alter
CORS/authentication, or start a scheduler. The existing host must keep its
current security controls and delegate only already-authenticated requests to
RuntimeAPI.dispatch().
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable

from api_contract import RuntimeAPI
from autonomy_engine import AutonomyEngine, StateStore
from city_services import CityIntelligence


@dataclass
class PrivateRuntime:
    engine: AutonomyEngine
    api: RuntimeAPI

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
    return PrivateRuntime(engine=engine, api=api)
