# Private autonomy backend foundation

This branch adds a bounded autonomy engine for the private P. John Pigeon runtime.
It is separate from the public GitHub Pages site and is not deployed by this branch.

## Preservation boundary

- The live main website and Glasgow 3D scene are not changed.
- The engine does not edit brain.py, bridge.py, the constitution, voice assets,
  API keys, or the existing journal.
- SQLite state is stored outside the repository by default:
  - macOS: ~/Library/Application Support/PJohnPigeon/autonomy.sqlite3
  - Linux: ~/.local/share/pjohnpigeon/autonomy.sqlite3
  - Override with P_JOHN_DATA_DIR.
- No credentials, keys, or private memories belong in GitHub.

## Existing-brain adapter

The private Mac bridge has demonstrated these interfaces:

- brain.ask_ai(prompt, mode="conversation")
- brain.record(speaker, text, metadata)

The adapter uses those functions directly. It does not create a second provider
key or a second reasoning model. from_existing_brain() imports the private
brain.py from the runtime host only.

## What an autonomy cycle can do

1. Read approved persistent memories and open/proposed goals from its private DB.
2. Ask the existing P. John brain for a concise reflection.
3. Save proposed memories as candidates, not verified facts.
4. Save proposed goals as proposals, not active instructions.
5. Record research questions for a later, separately permissioned research worker.
6. Return a constrained avatar/world action hint for the front end.

It cannot publish posts, send messages, contact people, spend money, trade, modify
project files, alter credentials, deploy code, or autonomously approve its own
memories/goals. enabled defaults to false. The worker must be explicitly enabled
by the local runtime and the host must remain awake and connected.

## Front-end contract to wire into the private bridge

The existing website reads these private runtime endpoints:

- GET /api/snapshot
- POST /api/chat
- POST /api/cycle
- POST /api/autonomy

The engine exposes store.snapshot() and run_cycle() for a bridge adapter.
A later integration change must be made in an isolated branch, reviewed, and
tested against the currently running local bridge before any deployment. Do not
replace the running bridge just to install this module.

## Important operational distinction

Colab is useful for experiments and short model/data jobs, but Google documents
that its VMs are deleted after idle periods and have maximum lifetimes. This
engine is intended for the always-on project host (the Mac), not as a permanent
Colab server. Keep the provider API key in the host's environment or secret
store, never in this repository or browser JavaScript.

The displayed life_state values are application telemetry for the character
simulation; they are not claims that software experiences feelings or is conscious.
