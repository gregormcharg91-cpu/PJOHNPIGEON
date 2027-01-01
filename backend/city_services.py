"""Safe city-information routing with explicit live-data provider injection.

No public camera image is scraped, stored, proxied or embedded. Traffic Scotland
camera imagery and data feeds require the relevant permission/registration.
The default is intentionally honest: link to official services until a licensed
provider has been configured by the private host.
"""
from __future__ import annotations

from typing import Any, Callable

CITY_SOURCES = {
    "traffic_cameras": {
        "title": "Traffic Scotland live camera map",
        "url": "https://www.traffic.gov.scot/traffic-cameras",
    },
    "traffic_status": {
        "title": "Traffic Scotland live traffic information",
        "url": "https://www.traffic.gov.scot/",
    },
    "traffic_data_access": {
        "title": "Traffic Scotland developer hub",
        "url": "https://www.traffic.gov.scot/traffic-scotland-developer-hub",
    },
    "subway": {
        "title": "Glasgow Subway and SPT travel information",
        "url": "https://www.spt.co.uk/travel-with-spt/glasgow-subway/",
    },
    "rail": {
        "title": "ScotRail live train times",
        "url": "https://www.scotrail.co.uk/plan-your-journey/live-train-times",
    },
    "stv": {"title": "STV News", "url": "https://news.stv.tv/"},
    "bbc": {"title": "BBC Scotland News", "url": "https://www.bbc.co.uk/news/scotland"},
}


class CityIntelligence:
    """Route a short user question to an optional, licensed data provider."""

    MAX_QUESTION_CHARS = 500

    def __init__(
        self,
        *,
        traffic_provider: Callable[[str], dict[str, Any]] | None = None,
        transit_provider: Callable[[str], dict[str, Any]] | None = None,
        news_provider: Callable[[str], dict[str, Any]] | None = None,
    ) -> None:
        self.providers = {
            "traffic": traffic_provider,
            "transit": transit_provider,
            "news": news_provider,
        }

    @staticmethod
    def classify(question: str) -> str:
        text = question.casefold()
        if any(word in text for word in ("traffic", "busy", "congestion", "road", "camera", "m8", "m74", "m77")):
            return "traffic"
        if any(word in text for word in ("subway", "train", "bus", "rail", "transport", "service")):
            return "transit"
        if any(word in text for word in ("news", "latest", "headline", "breaking", "story")):
            return "news"
        return "general"

    def answer(self, question: Any) -> dict[str, Any]:
        if not isinstance(question, str) or not question.strip():
            raise ValueError("question is required")
        question = question.strip()
        if len(question) > self.MAX_QUESTION_CHARS:
            raise ValueError(f"question must be {self.MAX_QUESTION_CHARS} characters or fewer")

        category = self.classify(question)
        if category == "general":
            category = "news"
        provider = self.providers.get(category)
        if provider:
            try:
                result = provider(question)
                if isinstance(result, dict) and str(result.get("summary", "")).strip():
                    return {
                        "status": "live",
                        "category": category,
                        "summary": str(result["summary"])[:1200],
                        "updated_at": str(result.get("updated_at", "")),
                        "sources": self._sources(result.get("sources", []), category),
                    }
            except Exception:
                # Do not leak provider, token or host details to the public.
                pass

        if category == "traffic":
            message = (
                "I can point you to the official Glasgow-area traffic and camera maps, "
                "but my approved live traffic data connection is not active yet. "
                "I won't guess how busy a road is."
            )
            keys = ["traffic_cameras", "traffic_status", "traffic_data_access"]
        elif category == "transit":
            message = (
                "I don't have a connected live transport feed yet. Check the official "
                "Subway and ScotRail service pages for current departures and disruption."
            )
            keys = ["subway", "rail"]
        else:
            message = (
                "My newsroom source connection is not active yet, so I can't claim "
                "these are the latest headlines. You can check the publishers directly."
            )
            keys = ["stv", "bbc"]

        return {
            "status": "not_configured",
            "category": category,
            "summary": message,
            "updated_at": "",
            "sources": [dict(CITY_SOURCES[key]) for key in keys],
        }

    @staticmethod
    def _sources(values: Any, category: str) -> list[dict[str, str]]:
        if not isinstance(values, list):
            values = []
        output = []
        for item in values[:8]:
            if not isinstance(item, dict):
                continue
            url = str(item.get("url", ""))
            if not url.startswith("https://"):
                continue
            output.append({
                "title": str(item.get("title", "Source"))[:120],
                "url": url[:1000],
            })
        if not output:
            fallback_keys = {
                "traffic": ["traffic_status"],
                "transit": ["subway", "rail"],
                "news": ["stv", "bbc"],
            }[category]
            output = [dict(CITY_SOURCES[key]) for key in fallback_keys]
        return output
