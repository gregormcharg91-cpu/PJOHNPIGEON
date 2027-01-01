# Website-to-brain API contract

This contract matches the routes already called by `app.js` and `world.js`.
The implementation in `api_contract.py` is a framework-neutral dispatcher:
it does **not** open a port, start a server, configure a relay, or bypass the
existing bridge's security controls.

## Existing website routes

| Route | Method | Request | Response expected by the site |
|---|---|---|---|
| `/api/snapshot` | GET | none | Snapshot containing counts, autonomy, life state, goals, recent cycles/sources, reading queue, persisted research questions and provider usage; the 3D world also reads `world_state` and optional `brain_status`. |
| `/api/chat` | POST | `{"message":"..."}` | `{"reply":"..."}` |
| `/api/cycle` | POST | `{}` | `{"result":{"result":{...},"citations":[]}}` |
| `/api/autonomy` | POST | `{"enabled":true}` | `{"autonomy":{"enabled":true,...}}` |
| `/api/world-state` | POST | `{"place":"loft","x":0,"z":0}` | `{"ok":true,"world_state":{...}}` |
| `/api/world-event` | POST | `{"event":"feed"}` or `{"event":"hello"}` | `{"ok":true}` |
| `/api/research/{id}/approve` | POST | `{}` | `{"ok":true,"status":"approved"}` |
| `/api/research/{id}/reject` | POST | `{}` | `{"ok":true,"status":"rejected"}` |

| `/api/learning/knowledge` | POST | `{"topic":"...","summary":"...","sources":["https://..."]}` | candidate ID |
| `/api/learning/knowledge/{id}/approve` or `reject` | POST | `{}` | review status |
| `/api/learning/assessment` | POST | `{"skill":"research_literacy","score":3,"evidence":"..."}` | candidate ID |
| `/api/learning/assessment/{id}/approve` or `reject` | POST | `{}` | review status |
| `/api/learning/training-example` | POST | `{"prompt":"...","response":"..."}` | candidate ID |
| `/api/learning/training-example/{id}/approve` or `reject` | POST | `{}` | review status |

The cycle response is intentionally nested: the overview page reads
`payload.result.result.reflection`, while the 3D world reads recent cycle
records from the snapshot.

## Runtime integration

Create the adapter inside the existing private bridge process, using the
already configured brain and existing world-state persistence. For example:

```python
from autonomy_engine import AutonomyEngine
from api_contract import RuntimeAPI

engine = AutonomyEngine.from_existing_brain()
api = RuntimeAPI.from_existing_brain(
    engine,
    get_world_state=existing_get_world_state,
    set_world_state=existing_set_world_state,
    record_world_event=existing_record_world_event,
    get_brain_status=existing_brain_status,
)
```

The callback names above are placeholders for the private bridge's actual
functions; inspect that bridge before wiring them. Do not create duplicate
state or guess its persistence format. The bridge's request handler should
parse the JSON body, call `api.dispatch(method, path, body)`, and serialize the
returned status and dictionary as JSON.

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

The worker is not started by the API adapter. The private runtime must choose
when and how to schedule it, pass an approved search provider, and retain its
existing authentication and network controls.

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
- Do not expose a new unauthenticated public endpoint or bind a new server to
  `0.0.0.0` as part of this adapter.
- Keep API keys, relay tokens, private brain modules, and journal contents off
  this public repository.
- The public website and 3D scene are not changed by this branch.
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

The private runtime bootstraps `ProjectSelfStudy` against the configured local repository root. On startup it studies the exact allowlist in `project_self_study.py`, then attaches the same idempotent scanner to each scheduled autonomy cycle so changed source files can be noticed.

- The scanner is local and read-only: zero network requests, no shell commands and no public web crawling.
- It extracts structural facts only: page IDs and headings, navigation labels, local script references, JavaScript function/API route names, Python class/function/import names, stylesheet breakpoints and Markdown section headings.
- The allowlist deliberately excludes `brain.py`, .env files, provider keys/configuration, logs, journals, voice recordings and user data. Paths are resolved and checked to remain inside the configured project root; files larger than 256 KB are skipped.
- Each changed source file produces a candidate learning note with a GitHub source URL. Candidates do not enter chat or reflection memory until explicitly approved.
- The same source fingerprint is not proposed twice. A changed file creates a fresh candidate for review.
- `POST /api/learning/study-project` requests a manual scan; this route and the review queue must remain behind the private bridge's existing authentication.
- `GET /api/snapshot` may include `project_self_study` with counts and the recent file scan manifest.

This is a structural self-inventory, not a claim that the model understands every line of its source code or can safely rewrite itself. Changes to project files still require separate development, review and tests.


The scanner also produces a cross-file website-to-brain map by comparing routes referenced by `app.js` and `world.js` with exact and dynamic handlers in `api_contract.py`. It records matching routes and flags browser route strings for which it cannot detect a handler. The result is a source-backed candidate note, not a runtime connectivity check.
