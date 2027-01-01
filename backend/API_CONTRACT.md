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
