# Private autonomy backend foundation

This branch adds a bounded autonomy engine and website API adapter for the
private P. John Pigeon runtime. It is separate from the public GitHub Pages
site and is not deployed by this branch.

## Preservation boundary

- The live main website and Glasgow 3D scene are not changed.
- The engine does not edit the existing private bridge, constitution, voice
  assets, provider configuration, API keys, or journal.
- SQLite state is stored outside the repository by default:
  - macOS: ~/Library/Application Support/PJohnPigeon/autonomy.sqlite3
  - Linux: ~/.local/share/pjohnpigeon/autonomy.sqlite3
  - Override with P_JOHN_DATA_DIR.
- No credentials, keys, or private memories belong in GitHub.

## Existing-brain adapter

The private runtime uses the existing brain interfaces:

- brain.ask_ai(prompt, mode="conversation")
- brain.record(speaker, text, metadata)

The adapter calls the existing brain module; it does not create a second
provider key or copy credentials into this repository. The private brain module
is imported only on the runtime host.

## What an autonomy cycle can do

1. Read approved persistent memories and open/proposed goals from its private DB.
2. Ask the existing P. John brain for a concise reflection.
3. Save proposed memories as candidates, not verified facts.
4. Save proposed goals as proposals, not active instructions.
5. Return bounded research questions inside the saved cycle result.
6. Return an avatar action supported by the current 3D world.

It cannot publish posts, send messages, contact people, spend money, trade, modify
project files, alter credentials, deploy code, or autonomously approve its own
memories/goals. Research questions are saved to a separate queue. The optional
research worker accepts a search-provider callback and stores bounded HTTP(S)
source candidates for review. Candidates stay out of the reasoning context until
a reviewer approves the research item through the private API; approval adds the
source bundle to later reflections as attributed evidence, never as instructions.
Autonomy defaults to disabled. The worker must be explicitly enabled by the
private runtime and the host must remain awake and connected.

## Website API adapter

`api_contract.py` maps the existing website routes to the private runtime:
`/api/snapshot`, `/api/chat`, `/api/cycle`, `/api/autonomy`,
`/api/world-state`, and `/api/world-event`.

See [API_CONTRACT.md](API_CONTRACT.md) for the request/response formats,
integration example, and security boundaries. The adapter does not open a
network port or start a server. The existing bridge must keep its current
authentication, origin restrictions, and network binding, and must supply the
actual world-state persistence callbacks. The visitor-facing 3D page uses a
sanitised public snapshot and rate-limited chat; the full review snapshot and
autonomy controls remain private.

## Optional research scheduling

The autonomy engine accepts an optional `ResearchWorker`. When supplied, its
background autonomy loop processes at most one queued research question after
each reflection cycle. The worker receives its search function from the private
host; no provider credentials or search implementation are stored here.

Example composition on the private host (the callback name is a placeholder):

```python
from autonomy_engine import AutonomyEngine, StateStore
from research_worker import ResearchWorker

store = StateStore()
research = ResearchWorker(store, approved_search_callback)
engine = AutonomyEngine.from_existing_brain(
    store=store,
    research_worker=research,
)
```

Autonomy remains disabled unless the owner has explicitly enabled it in the
stored private configuration. When that persisted setting is already enabled,
the private runtime resumes its worker at startup. The public website cannot
toggle autonomy.

## Learning lab and future model development

`learning_lab.py` adds six explicit skill areas: Glasgow history, local
geography, pigeon behaviour, research literacy, conversation, and world
navigation. It tracks approved assessment scores and proposes a small
curriculum around skills with the least evidence or lowest recent scores.
Assessments and knowledge summaries remain candidates until reviewed.

Approved knowledge summaries are included in subsequent reflection context.
The module also supports manually curated prompt/response examples. Examples
must be approved before export to JSONL, and common contact details and
credential-like strings are rejected as a conservative privacy check.

This creates a clean, auditable dataset path for future evaluation or fine-
tuning. It does not train a model, alter model weights, replace the existing
brain provider, or automatically ingest the user's journal or private records.
A later training project would need a suitable base model, consented/licensed
data, compute, held-out evaluations, and an explicit deployment plan.

## Model evaluation before fine-tuning

`model_evaluation.py` provides a deterministic, provider-neutral regression
benchmark. A private runtime supplies a callable model adapter; the evaluator
checks concise responses, evidence honesty, valid JSON and the safe 3D action
allowlist. It reports per-case failures and an aggregate score.

The benchmark is a starting suite, not a complete measure of intelligence or
quality. Add reviewed test cases as P. John gains capabilities, and keep a
held-out set that is not used to tune prompts or training examples. CI uses
mock model functions only; it does not call a live provider.

## Operation and verification

The GitHub Actions workflow runs standard-library unit tests on Python 3.11.
These tests validate the autonomy state engine, persistent learning queue,
source-discovery worker, learning lab, training-data curation, model regression benchmark, and website/API contract
without calling a live model, using live credentials, or changing the public
website. Passing them does not establish a connection to the private host.

The displayed life_state values are application telemetry for the character
simulation; they are not claims that software experiences feelings or is conscious.


## New learning and city-information layer

- Approved knowledge notes can be ranked against a user question before the private chat handler is called. By default the retrieval engine is lexical and deterministic; a local embedding callable can be injected later.
- The City Desk route classifies traffic, transport and newsroom questions. With no approved provider configured, it only supplies official links and explicitly says live data is unavailable.
- A private host can pass trusted source adapters to `CityIntelligence`. Do not scrape Traffic Scotland camera images; use its approval process for live camera imagery and traffic-data feeds.
- A model adapter contract allows different provider callables to be compared with the same regression benchmark. The comparison is a regression score, not a general intelligence rating.
- Failed regression cases generate reviewable curriculum-task proposals. They do not change mastery scores automatically.
- The approved dataset exporter creates stable train/validation/test JSONL splits and a checksum manifest. It is a fine-tuning preparation tool only; it does not train weights.

The website work in this draft branch adds a source-led City Desk panel, a larger Glasgow Guide source directory, and a gated affiliate partner registry. The public affiliate registry contains only application candidates until approval and real tracking URLs are supplied.


## Private bridge bootstrap

`private_runtime.py` provides `build_private_runtime()`, which binds the existing private `brain.py` adapter to the autonomy engine and `RuntimeAPI`. It does **not** open a socket, start the scheduler, change the bridge's bind address, change authentication/origin controls, or expose private state. The existing host must preserve its established HTTP/security layer and delegate authenticated requests to `runtime.api.dispatch(method, path, body)`. Close the returned bundle cleanly during host shutdown.

The learning snapshot now includes a bounded `review_queue` of candidate knowledge, assessments and training examples. Review still occurs through the explicit approve/reject routes. Keep this endpoint behind the private bridge's existing authentication; candidate prompts and responses are not public website content.


## Project self-study and self-knowledge

`project_self_study.py` provides a local, read-only inventory of the project's own public website and selected AI/backend source files. It is wired into `build_private_runtime()` and into the bounded autonomy cycle. The allowlist is exact; it deliberately excludes `brain.py`, provider configuration, secrets, logs, voice assets, journals and private user data. It never crawls the public internet or makes network requests.

It extracts only structural details such as page IDs/headings/navigation, script references, client API routes, Python classes/functions/imports, CSS breakpoints and documentation headings. New or changed source files create learning-knowledge candidates with a source URL. They must be explicitly approved before they enter normal chat/reflection context. Unchanged files are fingerprinted so they do not continually create duplicate notes.

The private API exposes `POST /api/learning/study-project` for a manual scan and `project_self_study` in the snapshot for scan status. Keep both behind the existing private bridge authentication. The runtime runs a scan on startup by default and checks for changes at later reflection cycles.

This does not mean P. John can rewrite his own code or modify his live site. Self-modification remains outside the autonomy permissions.


The self-study also cross-references the browser modules' `/api/*` calls against the private `RuntimeAPI` route contract. This helps P. John build a source-backed map of his own website-to-brain architecture and identify route strings with no matching handler. It describes source code only; it does not prove that the live host is reachable.


## Public 3D world and private brain boundary

The public world page reads `GET /api/public-snapshot`; it receives the
current place, safe character telemetry, a recent visitor-facing avatar action,
and a recent successful-conversation indicator. It does not receive reflections,
private goals, journal content, approved-source notes, learning candidates,
review queues, or provider usage. Visitors can send short messages through
`POST /api/chat`; the API applies a per-client-key rate limit and the host
should pass a trusted client identity where available.

The local/private overview retains `GET /api/snapshot` and the private
control/review endpoints. All non-public routes require the host to pass
`authenticated=True` after its actual credential/session check. A loopback
address or CORS Origin header is not authentication.

`backend/bridge_integration.py` is a request-handler helper for the existing
HTTP server. It does not create a listener, bind a new port, alter Tailscale,
or change the host's static-file routing. The public CORS allowlist is exact:
`https://gregormcharg91-cpu.github.io`, plus the local 127.0.0.1/localhost
preview origins. Update that list only when the real site origin changes.

On startup, `build_private_runtime()` resumes the autonomy worker only when
the owner's already-persisted configuration has autonomy enabled. It never
changes that setting. A successful AI chat call updates a bounded in-memory
connection indicator; no extra model request is made just to paint a status
light. Closing the runtime stops the worker.


## Public website and private Control Room split

The public site now loads `public-site.js`, which contains only page navigation and the visitor-facing City Desk request. It does not request the private `/api/snapshot` and does not call the private `/api/cycle` or `/api/autonomy` controls. The existing `app.js` is reserved for the private Control Room and must not be included in public page HTML. The public/private boundary is covered by `test_public_private_boundary.py`.

The private Control Room must be hosted on the iMac behind Tailscale access, not on the public GitHub Pages site. The public site must not receive the private snapshot or autonomy controls. The iMac's existing listener, Tailscale Serve configuration and authentication must be inspected before adding the Control Room route; no public Funnel or new internet-facing listener is permitted by this integration.
