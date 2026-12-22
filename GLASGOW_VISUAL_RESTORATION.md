# P. John Pigeon — Glasgow visual restoration

Status: isolated visual-only preparation branch. This document does not change the live site.

## Non-negotiable preservation boundary

The live Honor runtime and current public site remain untouched. Do not edit or replace:
- `brain.py`, `bridge.py`, provider configuration, API keys, or API origin configuration
- the constitution, memory, learning journal, autonomy controller, or learning loop
- chat request/response logic or the working 3D pigeon model, rig, animation, controls, and interaction handlers

No merge to `main`, deployment, or change to the Honor is authorised by this branch alone.

## Visual objective

Restore a recognisably Glasgow environment around the existing pigeon. Keep the current 3D character and interaction system. Improve only scenery, lighting, materials, landmarks, street dressing, and optional photographic reference panels.

## Scene direction

Build the city as a set of independently switchable visual districts, rather than one generic city block:

1. George Square and the sandstone City Chambers — accurate civic frontage, square paving, statues, street furniture.
2. Buchanan Street — continuous pedestrian street, Glasgow sandstone shopfronts, upper-floor windows and street lamps.
3. West End / Botanic Gardens — Kibble Palace-inspired glasshouse, mature trees, paths and garden planting.
4. Cathedral Quarter / Necropolis — Glasgow Cathedral silhouette, Victorian cemetery terraces and elevated city views.
5. River Clyde — waterfront, bridges and recognisable riverside architecture.

Use real Glasgow reference photographs supplied by the project owner as visual guides. Do not scrape copyrighted photographs into the repository or hotlink random images as production textures. Prefer original procedural geometry/materials or properly licensed images with attribution and stable asset copies.

## Visual implementation rules

- Keep the current pigeon group and all its transforms untouched.
- Keep chat, API URL construction, autonomy controls, status panels, and all event handlers untouched.
- Place scenery changes in isolated functions/modules and use a dedicated visual-only stylesheet/config where possible.
- Preserve existing scene controls and start position.
- Avoid randomised landmark placement; use deterministic coordinates.
- Add a visual-only feature flag so the previous scene can be restored immediately.
- Do not change any runtime API route, request payload, provider, model, or server process.

## Verification before any release

1. Compare the proposed diff and prove it touches only visual scene construction/assets.
2. Run JavaScript syntax checks and load the preview in a separate test URL.
3. Verify the pigeon model, camera, movement, chat, status panel and autonomy control are unchanged.
4. Confirm the Honor bridge and AI chat remain healthy before and after visual testing.
5. Obtain the owner's approval before merging or publishing.

## Historical visual references to recover

The project owner recalls earlier image-heavy conversations with real Glasgow photographs and composite-style P. John selfies. Those original uploads are not present in this repository snapshot. Recover and use the exact supplied references when available; do not substitute invented claims about having recovered them.
