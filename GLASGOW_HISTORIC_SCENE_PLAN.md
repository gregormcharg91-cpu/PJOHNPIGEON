# Glasgow through the centuries — visual scene plan

This is a visual-only design note for the isolated `visual/glasgow-world-restoration` branch. It does not alter the live site, Honor runtime, pigeon, chat, brain, autonomy, or learning system.

## What the earlier build gives us

The repository's older `staging-glasgow-photo-assets` branch contains an earlier city-scene approach: Glasgow-style sandstone tenements, a street corridor, trees, a distant monument, and the original loft/pigeon construction. The current `main` scene already has a more developed George Square / City Chambers frontage, Buchanan Street, Botanic Gardens glasshouse, Clyde waterfront, Armadillo, mural wall, and a simplified Cathedral silhouette.

The restoration should combine the strongest scenery ideas from those earlier builds, not copy an older whole `world.js` over the working current version. In particular, keep the current pigeon implementation and every interaction/runtime section intact.

## Historical layers to make visible

### 1. Early Christian and medieval Glasgow — 6th to 15th centuries
- Glasgow Cathedral / St Mungo's Cathedral: the city's defining medieval silhouette and oldest major surviving landmark.
- Provand's Lordship: a rare surviving medieval domestic building.
- Cathedral precinct and Necropolis hillside: stone walls, narrow lanes, grave monuments and an elevated view over the old city.
- High Street leading south towards Glasgow Cross.

### 2. Mercantile and early modern Glasgow — 16th to 18th centuries
- Glasgow Cross as the old town's crossroads, where High Street, Saltmarket, Trongate and Gallowgate meet.
- Tolbooth Steeple as the surviving fragment of the old civic complex.
- Mercat Cross and the Tron / Trongate streetscape.
- St Andrew's-in-the-Square and classical merchant-town architecture as a later 18th-century layer.

### 3. Georgian and Victorian expansion — 18th to 19th centuries
- George Square and the City Chambers as the civic centrepiece.
- Continuous sandstone tenements and commercial buildings, with varied rooflines, chimneys, close-set windows and shopfronts.
- Glasgow Central Station and the dense city-centre roofscape.
- The River Clyde as a working industrial river: shipyard cranes, quays, warehouses and vessels, rather than only a modern waterfront.

### 4. Victorian civic, cultural and garden city
- Kelvingrove Art Gallery and Museum and the University of Glasgow as major West End landmarks.
- Botanic Gardens and a more recognisable Kibble Palace-style glasshouse.
- Necropolis monuments and Victorian cemetery terraces.
- Mackintosh / Glasgow Style details used selectively as a distinct early-20th-century layer, not mixed indiscriminately into medieval buildings.

### 5. 20th century to present
- Clyde shipbuilding heritage transitioning into the modern waterfront.
- The Armadillo / SEC, Clyde bridges, riverside public spaces and contemporary city landmarks.
- A layered skyline in which old sandstone, industrial remnants and modern structures can be read together.

## Recommended walkable composition

1. **Old Glasgow ridge:** Cathedral, Provand's Lordship, Necropolis and High Street.
2. **Historic cross:** Tolbooth Steeple, Mercat Cross, Trongate and Saltmarket.
3. **Civic/commercial centre:** George Square, City Chambers, Buchanan Street and sandstone tenements.
4. **West End garden/culture district:** University, Kelvingrove and Botanic Gardens / Kibble Palace.
5. **Clyde industrial-to-modern waterfront:** shipyard elements, bridges, Armadillo / SEC and modern riverfront.

The present scene is a stylised walkable composite, not a geographically exact GIS model. The landmarks should nevertheless be arranged so their visual relationships make sense and the districts feel connected.

## Visual treatment

- Keep P. John exactly as currently built. Do not alter his geometry, materials, proportions, rig, animation, controls, position logic, or interactions.
- Give the city richer photographic character through accurate silhouettes, sandstone colour variation, slate roofs, stone details, weathered brick, iron railings, cobbles, river reflections, mature trees and Glasgow's familiar overcast / warm evening light.
- Avoid generic fantasy architecture, glowing novelty ornaments, random neon, invented signage, and decorative text overlays.
- Use original procedural geometry or assets with clear reuse rights. Historical photos are reference material; do not embed an image unless its licence and attribution are clear.
- Make scenery deterministic and modular so each district can be enabled/disabled without touching the pigeon or runtime.

## Source basis

- Visit Glasgow, “Glasgow's history and heritage”: medieval Cathedral origins, High Street, Cathedral Quarter, Provand's Lordship, Tolbooth Steeple, City Chambers, University, Kelvingrove, Clyde and parks.
- Glasgow City Council Medieval City Trail: medieval Cathedral precinct, burgh development, High Street, Glasgow Cross, Saltmarket and Tolbooth history.
- Glasgow Architectural Guide (Glasgow Conservation / RICS material): medieval survivals, 17th-century Tolbooth and Tron fragments, 18th-century St Andrew's churches and Trades Hall.
- Discovering Britain, “The birth of a great city”: George Square's later expansion, industrial growth, railways and Clyde shipbuilding.

## Guardrails

This plan is not a release. Any implementation stays on this branch and in new visual-only scenery code until it has been reviewed. No merge, deployment, or Honor-side changes are implied.