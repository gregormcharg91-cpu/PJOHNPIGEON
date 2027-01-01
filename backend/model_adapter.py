"""Provider-neutral model adapter contract and comparison utility."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Callable, Protocol


class ModelAdapter(Protocol):
    name: str

    def generate(self, prompt: str) -> str:
        """Return one model response for the supplied prompt."""


@dataclass(frozen=True)
class CallableModelAdapter:
    """Wrap an existing private provider function without storing credentials."""

    name: str
    function: Callable[[str], Any]

    def generate(self, prompt: str) -> str:
        if not callable(self.function):
            raise TypeError("model function must be callable")
        return str(self.function(prompt) or "")


def comparison_callables(adapters: list[ModelAdapter]) -> dict[str, Callable[[str], str]]:
    """Return uniquely named callables suitable for ModelEvaluator.compare_models."""
    output: dict[str, Callable[[str], str]] = {}
    for adapter in adapters:
        name = str(adapter.name).strip()
        if not name or name in output:
            raise ValueError("model adapter names must be non-empty and unique")
        output[name] = adapter.generate
    return output
