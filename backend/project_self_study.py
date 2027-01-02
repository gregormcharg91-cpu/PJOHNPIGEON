"""Read-only, allowlisted self-study of P. John's own site and AI code.

This module never crawls the public internet. It reads a short explicit list of
repository files from the configured local checkout, extracts structural facts,
and records them as *candidate* knowledge in the existing LearningLab. Every
candidate needs human approval before it can enter reflection or chat context.
Sensitive runtime/configuration files are deliberately outside the allowlist.
"""
from __future__ import annotations

import ast
import hashlib
from html.parser import HTMLParser
from contextlib import closing
from pathlib import Path
import re
import sqlite3
from typing import Any

DEFAULT_REPOSITORY = "gregormcharg91-cpu/PJOHNPIGEON"
MAX_FILE_BYTES = 256_000
MAX_FILES_PER_RUN = 24
MAX_CANDIDATES_PER_RUN = 18

# An exact allowlist, not a glob. In particular: brain.py, .env files,
# provider configuration, logs, voice files, journals and user data are excluded.
ALLOWED_FILES = (
    "index.html",
    "world.html",
    "app.js",
    "world.js",
    "styles.css",
    "glasgow-guide.html",
    "glasgow-guide.js",
    "glasgow-guide.css",
    "backend/autonomy_engine.py",
    "backend/learning_lab.py",
    "backend/api_contract.py",
    "backend/research_worker.py",
    "backend/model_evaluation.py",
    "backend/knowledge_retrieval.py",
    "backend/model_adapter.py",
    "backend/learning_feedback.py",
    "backend/city_services.py",
    "backend/private_runtime.py",
    "backend/API_CONTRACT.md",
    "backend/README.md",
)


class _PageStructure(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.page_ids: set[str] = set()
        self.headings: list[str] = []
        self.navigation: list[str] = []
        self.scripts: list[str] = []
        self.forms: list[str] = []
        self._heading_depth = 0
        self._nav_depth = 0
        self._heading_parts: list[str] = []
        self._nav_parts: list[str] = []

    @staticmethod
    def _short(value: str, limit: int = 100) -> str:
        return " ".join(value.split())[:limit]

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attributes = dict(attrs)
        page = attributes.get("data-page")
        if page:
            self.page_ids.add(self._short(page))
        if tag in {"h1", "h2", "h3"}:
            self._heading_depth = 1
            self._heading_parts = []
        if tag == "nav":
            self._nav_depth += 1
        if tag == "a" and self._nav_depth:
            self._nav_parts = []
        if tag == "script" and attributes.get("src"):
            self.scripts.append(self._short(attributes["src"] or ""))
        if tag == "form":
            self.forms.append(self._short(attributes.get("id") or attributes.get("aria-label") or "unnamed form"))

    def handle_endtag(self, tag: str) -> None:
        if tag in {"h1", "h2", "h3"} and self._heading_depth:
            value = self._short(" ".join(self._heading_parts))
            if value and value not in self.headings:
                self.headings.append(value)
            self._heading_depth = 0
        if tag == "a" and self._nav_depth:
            value = self._short(" ".join(self._nav_parts))
            if value and value not in self.navigation:
                self.navigation.append(value)
        if tag == "nav" and self._nav_depth:
            self._nav_depth -= 1

    def handle_data(self, data: str) -> None:
        if self._heading_depth:
            self._heading_parts.append(data)
        if self._nav_depth:
            self._nav_parts.append(data)


def _unique(values: list[str], limit: int = 8) -> list[str]:
    output: list[str] = []
    for value in values:
        clean = " ".join(str(value).split())[:120]
        if clean and clean not in output:
            output.append(clean)
        if len(output) >= limit:
            break
    return output


class ProjectSelfStudy:
    """Turn the local source structure into review-gated project knowledge."""

    def __init__(
        self,
        project_root: str | Path,
        learning_lab: Any,
        *,
        repository: str = DEFAULT_REPOSITORY,
        branch: str = "main",
        allowed_files: tuple[str, ...] = ALLOWED_FILES,
    ) -> None:
        self.root = Path(project_root).expanduser().resolve()
        self.learning = learning_lab
        self.repository = repository
        self.branch = branch
        self.allowed_files = tuple(path for path in allowed_files if path in ALLOWED_FILES)
        self._initialise()

    def _connect(self) -> sqlite3.Connection:
        db = sqlite3.connect(self.learning.path, timeout=15)
        db.row_factory = sqlite3.Row
        return db

    def _initialise(self) -> None:
        with self._connect() as db:
            db.execute("""
                CREATE TABLE IF NOT EXISTS project_study_state (
                    path TEXT PRIMARY KEY,
                    fingerprint TEXT NOT NULL,
                    knowledge_id TEXT NOT NULL,
                    studied_at TEXT NOT NULL
                )
            """)

    def _read_allowed(self, relative: str) -> tuple[Path, str] | None:
        if relative not in self.allowed_files:
            return None
        try:
            path = (self.root / relative).resolve(strict=True)
            path.relative_to(self.root)
            if not path.is_file() or path.stat().st_size > MAX_FILE_BYTES:
                return None
            # Only bounded UTF-8 source/document text is admitted.
            value = path.read_text(encoding="utf-8")
            return path, value
        except (OSError, UnicodeError, ValueError):
            return None

    def _source_url(self, relative: str) -> str:
        repo = self.repository.strip("/")
        branch = self.branch.strip("/")
        path = "/".join(relative.split("/"))
        return f"https://github.com/{repo}/blob/{branch}/{path}"

    def _study_html(self, relative: str, content: str) -> str:
        parser = _PageStructure()
        try:
            parser.feed(content)
            parser.close()
        except Exception:
            pass
        parts = [
            f"Own-site page source: {relative}.",
            "Extracted page identifiers: " + (", ".join(sorted(parser.page_ids)) or "none found") + ".",
            "Page headings: " + ("; ".join(_unique(parser.headings, 8)) or "none found") + ".",
            "Navigation labels: " + ("; ".join(_unique(parser.navigation, 8)) or "none found") + ".",
            "Local script references: " + (", ".join(_unique(parser.scripts, 8)) or "none found") + ".",
            f"Forms found: {len(parser.forms)}.",
        ]
        if parser.forms:
            parts.append("Form identifiers: " + ", ".join(_unique(parser.forms, 6)) + ".")
        return " ".join(parts)[:1750]

    def _study_javascript(self, relative: str, content: str) -> str:
        routes = _unique(re.findall(r"""["'\`](/api/[A-Za-z0-9_/?{}.-]+)["'\`]""", content), 12)
        fetch_routes = _unique(re.findall(
            r"""fetch\s*\(\s*["'\`](/api/[A-Za-z0-9_/?{}.-]+)["'\`]""", content
        ), 8)
        functions = _unique(re.findall(
            r"""(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(""", content
        ), 10)
        listeners = len(re.findall(r"\.addEventListener\s*\(", content))
        return (
            f"Own-site client module: {relative}. "
            f"API route strings: {', '.join(routes) if routes else 'none found'}. "
            f"Direct fetch routes: {', '.join(fetch_routes) if fetch_routes else 'none found'}. "
            f"Named functions: {', '.join(functions) if functions else 'none found'}. "
            f"Event listener registrations: {listeners}."
        )[:1750]

    def _study_python(self, relative: str, content: str) -> str:
        classes: list[str] = []
        functions: list[str] = []
        imports: list[str] = []
        routes = _unique(re.findall(r"""["'](/api/[A-Za-z0-9_/?{}.-]+)["']""", content), 14)
        syntax = "valid Python syntax"
        try:
            tree = ast.parse(content, filename=relative)
            for node in ast.walk(tree):
                if isinstance(node, ast.ClassDef):
                    classes.append(node.name)
                elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    functions.append(node.name)
                elif isinstance(node, ast.Import):
                    imports.extend(alias.name for alias in node.names)
                elif isinstance(node, ast.ImportFrom) and node.module:
                    imports.append(node.module)
        except SyntaxError:
            syntax = "Python syntax parse failed"
        return (
            f"Own AI/backend module: {relative}; {syntax}. "
            f"Classes: {', '.join(_unique(classes, 12)) or 'none found'}. "
            f"Functions and methods: {', '.join(_unique(functions, 18)) or 'none found'}. "
            f"Imports: {', '.join(_unique(imports, 10)) or 'none found'}. "
            f"API routes declared: {', '.join(routes) if routes else 'none found'}."
        )[:1750]

    def _study_markdown(self, relative: str, content: str) -> str:
        headings = _unique(re.findall(r"(?m)^#{1,3}[ \t]+(.+?)[ \t]*$", content), 12)
        return (
            f"Own project documentation: {relative}. "
            f"Document sections: {'; '.join(headings) if headings else 'no Markdown headings found'}."
        )[:1750]

    def _summarise(self, relative: str, content: str) -> str:
        suffix = Path(relative).suffix.casefold()
        if suffix == ".html":
            return self._study_html(relative, content)
        if suffix == ".js":
            return self._study_javascript(relative, content)
        if suffix == ".py":
            return self._study_python(relative, content)
        if suffix == ".md":
            return self._study_markdown(relative, content)
        if suffix == ".css":
            selectors = len(re.findall(r"(?m)^[^@{}\n][^{}\n]*[{]", content))
            breakpoints = _unique(re.findall(r"@media[ \t]*([^{]+)", content), 8)
            return (
                f"Own-site stylesheet: {relative}. "
                f"Approximate style rule count: {selectors}. "
                f"Responsive breakpoints: {', '.join(breakpoints) if breakpoints else 'none found'}."
            )
        return ""

    def _study_website_to_brain(self, contents: dict[str, str]) -> tuple[str, list[str], str] | None:
        """Cross-reference browser routes against the private API contract."""
        frontend_files = [
            path for path in ("app.js", "world.js")
            if path in contents
        ]
        backend_path = "backend/api_contract.py"
        if not frontend_files or backend_path not in contents:
            return None

        route_pattern = r"""["'\`](/api/[A-Za-z0-9_/?{}.-]+)["'\`]"""
        calls: dict[str, list[str]] = {}
        for path in frontend_files:
            for route in re.findall(route_pattern, contents[path]):
                calls.setdefault(route, []).append(path)

        contract = contents[backend_path]
        explicit = set(re.findall(route_pattern, contract))
        dynamic_prefixes = ("/api/learning/", "/api/research/")
        matched = sorted(
            route for route in calls
            if route in explicit or route.startswith(dynamic_prefixes)
        )
        unmatched = sorted(route for route in calls if route not in matched)
        page_modules: list[str] = []
        if "index.html" in contents:
            parser = _PageStructure()
            try:
                parser.feed(contents["index.html"])
                parser.close()
            except Exception:
                pass
            page_modules = _unique(parser.scripts, 10)

        summary = (
            "Website-to-brain architecture study. "
            f"Overview page identifiers: {', '.join(sorted(parser.page_ids)) if 'index.html' in contents else 'not scanned'}. "
            f"Script modules referenced by the overview: {', '.join(page_modules) if page_modules else 'not found'}. "
            f"Browser modules studied: {', '.join(frontend_files)}. "
            f"Distinct browser API routes found: {len(calls)}. "
            f"Routes with a matching exact or dynamic handler in backend/api_contract.py: "
            f"{', '.join(matched) if matched else 'none found'}. "
            f"Browser routes without a detected handler: {', '.join(unmatched) if unmatched else 'none detected'}. "
            "The private runtime adapter is wired through RuntimeAPI.from_existing_brain; "
            "the actual running host still has to delegate authenticated requests to RuntimeAPI.dispatch."
        )[:1750]

        source_paths = ["index.html"] if "index.html" in contents else []
        source_paths.extend(frontend_files)
        source_paths.append(backend_path)
        if "backend/private_runtime.py" in contents:
            source_paths.append("backend/private_runtime.py")
        source_paths = list(dict.fromkeys(source_paths))[:8]
        fingerprint_source = "\n".join(
            path + "\n" + hashlib.sha256(contents[path].encode("utf-8")).hexdigest()
            for path in source_paths
        )
        fingerprint = hashlib.sha256(fingerprint_source.encode("utf-8")).hexdigest()
        return summary, source_paths, fingerprint

    def run(self, *, force: bool = False) -> dict[str, Any]:
        """Study changed allowlisted files; all resulting facts remain candidates."""
        scanned = 0
        unchanged = 0
        skipped = 0
        candidate_ids: list[str] = []
        errors: list[str] = []
        contents: dict[str, str] = {}

        for relative in self.allowed_files[:MAX_FILES_PER_RUN]:
            item = self._read_allowed(relative)
            if item is None:
                skipped += 1
                continue
            _, content = item
            contents[relative] = content
            scanned += 1
            fingerprint = hashlib.sha256(content.encode("utf-8")).hexdigest()
            with closing(self._connect()) as db:
                previous = db.execute(
                    "SELECT fingerprint FROM project_study_state WHERE path=?",
                    (relative,),
                ).fetchone()
            if not force and previous and previous["fingerprint"] == fingerprint:
                unchanged += 1
                continue
            if len(candidate_ids) >= MAX_CANDIDATES_PER_RUN - 1:
                continue

            summary = self._summarise(relative, content)
            if not summary:
                skipped += 1
                continue
            topic = f"My own project: {relative}"[:100]
            try:
                knowledge_id = self.learning.propose_knowledge(
                    topic, summary, [self._source_url(relative)]
                )
                with closing(self._connect()) as db:
                    db.execute(
                        """INSERT INTO project_study_state(path,fingerprint,knowledge_id,studied_at)
                           VALUES(?,?,?,datetime('now'))
                           ON CONFLICT(path) DO UPDATE SET
                             fingerprint=excluded.fingerprint,
                             knowledge_id=excluded.knowledge_id,
                             studied_at=excluded.studied_at""",
                        (relative, fingerprint, knowledge_id),
                    )
                    db.commit()
                candidate_ids.append(knowledge_id)
            except Exception as exc:
                errors.append(f"{relative}:{type(exc).__name__}")

        integration_map_created = False
        integration = self._study_website_to_brain(contents)
        if integration:
            summary, source_paths, fingerprint = integration
            synthetic_path = "__website_to_brain_map__"
            with closing(self._connect()) as db:
                previous = db.execute(
                    "SELECT fingerprint FROM project_study_state WHERE path=?",
                    (synthetic_path,),
                ).fetchone()
            if (force or not previous or previous["fingerprint"] != fingerprint) and (
                len(candidate_ids) < MAX_CANDIDATES_PER_RUN
            ):
                try:
                    knowledge_id = self.learning.propose_knowledge(
                        "My own project: website-to-brain route map",
                        summary,
                        [self._source_url(path) for path in source_paths],
                    )
                    with closing(self._connect()) as db:
                        db.execute(
                            """INSERT INTO project_study_state(path,fingerprint,knowledge_id,studied_at)
                               VALUES(?,?,?,datetime('now'))
                               ON CONFLICT(path) DO UPDATE SET
                                 fingerprint=excluded.fingerprint,
                                 knowledge_id=excluded.knowledge_id,
                                 studied_at=excluded.studied_at""",
                            (synthetic_path, fingerprint, knowledge_id),
                        )
                        db.commit()
                    candidate_ids.append(knowledge_id)
                    integration_map_created = True
                except Exception as exc:
                    errors.append(f"website-to-brain-map:{type(exc).__name__}")
            elif previous and previous["fingerprint"] == fingerprint:
                unchanged += 1

        return {
            "scanned_files": scanned,
            "unchanged_files": unchanged,
            "skipped_files": skipped,
            "candidate_ids": candidate_ids,
            "candidate_count": len(candidate_ids),
            "errors": errors,
            "approval_required": True,
            "network_requests": 0,
            "integration_map_created": integration_map_created,
        }

    def snapshot(self) -> dict[str, Any]:
        with closing(self._connect()) as db:
            count = db.execute("SELECT COUNT(*) FROM project_study_state").fetchone()[0]
            rows = db.execute(
                """SELECT path,fingerprint,knowledge_id,studied_at
                   FROM project_study_state ORDER BY studied_at DESC LIMIT 24"""
            ).fetchall()
        return {"files_studied": int(count), "recent_files": [dict(row) for row in rows]}
