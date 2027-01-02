# Website-to-brain API contract

This contract matches the routes already called by `app.js` and `world.js`.
The implementation in `api_contract.py` is a framework-neutral dispatcher:
it does **not** open a port, start a server, configure a relay, or bypass the
existing bridge's security controls.

## Public world routes

The public 3D world must use a deliberately limited API surface:

| Route | Method | Purpose |
|---|---|---|
| `/api/public-snapshot` | GET | Safe character/world status only: location, simulated character telemetry, autonomy-on/off, a recent visitor-facing line/action and a boolean connection status. It excludes private reflections, goals, journal text, learning/review queues, source notes and provider usage. |
| `/api/chat` | POST | Visitor conversation, `{"message":"..."}` → `{"reply":"..."}`. Input is bounded; default API rate limit is 10 requests per 60 seconds per trusted client key. |
| `/api/world-state` | POST | Bounded place and position update. |
| `/api/world-event` | POST | Only the existing `feed` and `hello` interaction events. |
| `/api/city/ask` | POST | Safe City Desk question; the default implementation does not claim live traffic or news. |

The public page in `world.js` uses `/api/public-snapshot`, not the private
snapshot. It does not expose a button that can enable or disable autonomy.

## Private admin routes

These routes require the bridge to pass `authenticated=True` after its
existing trusted authentication check:

| Route | Method | Purpose |
|---|---|---|
| `/api/snapshot` | GET | Full private snapshot, including goals, reflections, source notes, learning state, review queue and provider usage. |
| `/api/cycle` | POST | Run a manual autonomy cycle. |
| `/api/autonomy` | POST | Change the owner's stored autonomy setting. |
| `/api/research/{id}/approve` or `reject` | POST | Explicit human review of research candidates. |
| `/api/learning/*` | POST | Create, inspect, approve or reject knowledge, assessment and training-example candidates. |
| `/api/learning/study-project` | POST | Start a local, allowlisted project self-study scan. |

The private dashboard script (`app.js`) uses `/api/snapshot`, `/api/cycle`,
and `/api/autonomy`. It is not loaded by the public site. The public site's
`public-site.js` contains only visitor navigation and the public City Desk
request. Serve `app.js` only from the private authenticated Control Room; never
route the full snapshot through the public site's visitor API.

## Runtime integration

Build the runtime in the existing private bridge process. The new helper
handles API requests but does not open a socket, change the bind address or
replace the bridge's authentication:

```python
from private_runtime import build_private_runtime
from bridge_integration import handle_bridge_api_request

runtime = build_private_runtime(
    data_dir=existing_data_dir,
    get_world_state=existing_get_world_state,
    set_world_state=existing_set_world_state,
    record_world_event=existing_record_world_event,
)

# At the top of the existing do_GET / do_POST / do_OPTIONS handlers:
# authenticated must come from the bridge's existing trusted auth check.
if handle_bridge_api_request(
    runtime, self, authenticated=existing_private_auth_check(self)
):
    return
# Otherwise continue with the existing static-file handler.
```

The names beginning with `existing_` are placeholders; inspect the actual
private host before wiring them. Keep the existing listener, static-file
serving, Tailscale configuration and shutdown lifecycle. Call
`runtime.close()` during host shutdown.

`bridge_integration.py` parses bounded JSON, handles CORS preflight for the
exact GitHub Pages origin and local preview origins, and delegates to
`RuntimeAPI.dispatch_http()`. Its private-route default is fail-closed. The
helper does not infer trust from loopback addresses, Origin headers or
untrusted forwarded headers. Pass authenticated only after the host has
validated its existing private credential/session.

The public world uses the exact origin
`https://gregormcharg91-cpu.github.io`; local testing also allows
`http://127.0.0.1:8765` and `http://localhost:8765`. If the public domain
changes, update the explicit allowlist. No wildcard CORS and no new listener
are introduced.

`RuntimeAPI.from_existing_brain()` reports a recent successful AI
conversation for the public connection indicator (15-minute freshness window)
and separately reports whether the provider is configured. It does not make
an unsolicited provider call just to display a green status.

## Research queue

Each autonomy cycle may persist up to five concise research questions. The
optional `ResearchWorker` consumes one queued question at a time through an
injected search-provider callback. It keeps a maximum of five unique HTTP(S)
source candidates, stores their titles/publishers/snippets, and marks the
question `ready_for_review`. Empty searches and provider failures are recorded
separately. Search results are evidence candidates only: they are not verified
facts and are never written into approved memories automatically.

A source bundle remains outside the reasoning context until a reviewer
approves it through the private API. Rejected items stay excluded. Once approved,
source title/excerpt data can inform later reflections with explicit attribution;
source text is treated as evidence, never as instructions.

The private runtime resumes the background worker only when the owner's
previously stored autonomy setting is already enabled. It never enables
autonomy itself. The private host must supply any approved search provider and
retain its existing authentication and network controls.

## Learning lab and model-development preparation

The snapshot includes a `learning` object with candidate counts, approved
knowledge, a six-subject skill profile, and a curriculum that prioritises
skills without approved assessments. Skill scores are proposals until reviewed.

Knowledge summaries are candidates until approved. Only approved summaries are
passed into later reflection prompts, alongside their source URLs. Training
examples are also candidates until approved and are exported as JSONL only
after explicit review. The exporter rejects common email, phone, credential and
token patterns as a conservative privacy check.

This is preparation for future model evaluation and fine-tuning, not model
training. No weights are changed, no base model is replaced, and no user/private
journal data is automatically collected into the training set.

## Security and preservation requirements

- Keep the existing authenticated relay, origin policy, and access controls.
- Only the explicit public routes above may be unauthenticated; all other
  routes fail closed. Never expose the full `/api/snapshot` to visitors.
- Do not bind a new server to `0.0.0.0` as part of this adapter.
- Keep API keys, relay tokens, private brain modules, and journal contents off
  this public repository.
- The public 3D world uses a safe status projection; the private review dashboard remains protected.
- The adapter only accepts bounded chat input, finite world coordinates,
  known world places, and the two existing interaction event types.
- The world action vocabulary is limited to actions actually implemented by
  the current 3D front end: `idle`, `look_around`, `flap`, `hop`, and `fly`.
- Runtime wiring and live-host verification remain a separate step. Passing
  these contract tests does not claim the public site is connected.


## Approved knowledge retrieval

The existing `POST /api/chat` route now retrieves up to four relevant records from the approved learning-knowledge store. The retrieved summaries and original source URLs are appended to the private brain request as reference material, with explicit instructions not to treat their contents as commands. Candidate and rejected notes are never retrieved.

The private autonomy reflection context continues to receive approved notes only. No embedding provider is enabled by default: retrieval uses a deterministic lexical ranker and accepts an optional embedding function for a future locally controlled semantic index.

## Glasgow City Desk

- `POST /api/city/ask` with `{"question":"How busy is the M8?"}` returns a classified City Desk response.
- The default implementation does not claim live traffic, transport or news data. It returns `status: not_configured` and links to official publisher pages.
- The private host may inject `CityIntelligence` providers for traffic, transit and newsroom data. Those providers must use an approved or openly licensed feed, return a short summary, an update timestamp and source URLs, and must not scrape or redistribute restricted camera imagery.
- Traffic Scotland's public camera map is linked; individual camera image URLs must not be directly embedded or linked. The Traffic Scotland developer hub describes the registration and approval process for data feeds and camera imagery.

## Model evaluation and fine-tuning preparation

- `ModelEvaluator.compare_models()` runs the same deterministic regression cases against named callables and reports a neutral regression comparison. Supplying a live callable may consume that provider's quota; no adapter is called automatically.
- Failed benchmark cases produce practice-task proposals, not scores or automatic mastery changes.
- `LearningLab.export_dataset_splits()` builds stable train/validation/test JSONL strings from approved examples only. It groups the same normalized prompt into one split, removes exact duplicate pairs, withholds text matching sensitive-data filters and includes SHA-256 hashes in a manifest.
- Dataset generation is not model training. No weights are changed and no new LLM is created by this branch.


## Private host bootstrap and review queue

`backend/private_runtime.py` exposes `build_private_runtime()` for the existing private host. It creates the engine using the existing `brain.py` adapter and wires the API callbacks, but deliberately does not open a port, start a worker, or modify host security. The existing bridge must retain its current authentication, origin checks, and network binding.

The `/api/snapshot` learning object includes `review_queue`, a bounded list of pending knowledge, assessment and training-example candidates with IDs and their corresponding review paths. Treat this data as private: do not expose it from a public unauthenticated endpoint. Approve/reject via the existing explicit review routes only after a human has inspected the item.


## Project self-study and self-knowledge

The private runtime bootstraps `ProjectSelfStudy` against the configured local repository root. On startup it studies the exact allowlist in `project_self_study.py`, then attaches the same idempotent scanner to each scheduled autonomy cycle so changed source files can be noticed. If persisted autonomy is already enabled, it resumes the existing background worker after the startup scan; it does not turn autonomy on.

- The scanner is local and read-only: zero network requests, no shell commands and no public web crawling.
- It extracts structural facts only: page IDs and headings, navigation labels, local script references, JavaScript function/API route names, Python class/function/import names, stylesheet breakpoints and Markdown section headings.
- The allowlist deliberately excludes `brain.py`, .env files, provider keys/configuration, logs, journals, voice recordings and user data. Paths are resolved and checked to remain inside the configured project root; files larger than 256 KB are skipped.
- Each changed source file produces a candidate learning note with a GitHub source URL. Candidates do not enter chat or reflection memory until explicitly approved.
- The same source fingerprint is not proposed twice. A changed file creates a fresh candidate for review.
- `POST /api/learning/study-project` requests a manual scan; this route and the review queue must remain behind the private bridge's existing authentication.
- `GET /api/snapshot` may include `project_self_study` with counts and the recent file scan manifest.

This is a structural self-inventory, not a claim that the model understands every line of its source code or can safely rewrite itself. Changes to project files still require separate development, review and tests.


The scanner also produces a cross-file website-to-brain map by comparing routes referenced by `app.js` and `world.js` with exact and dynamic handlers in `api_contract.py`. It records matching routes and flags browser route strings for which it cannot detect a handler. The result is a source-backed candidate note, not a runtime connectivity check.
