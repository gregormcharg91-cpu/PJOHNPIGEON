# P. John Pigeon

The Daily Coo: Glasgow's digital pigeon and 3D city concept.

This GitHub Pages site is a static front end. It includes the overview page and interactive 3D world. The Python agent, private SQLite database, Gemini credentials, and live data feeds remain off this public repository. Agent chat, live notes, and autonomous work require a separately hosted backend.

Site: https://gregormcharg91-cpu.github.io/PJOHNPIGEON/


## Shared phone-backend API configuration

The overview dashboard and 3D world both read the same `window.P_JOHN_API_BASE` value, initialized by `api-config.js`. Leave it empty for same-origin hosting. To connect a phone-hosted backend, configure it to the HTTPS origin of an authenticated relay that forwards requests to the Honor device.

Do not put API keys, passwords, private tokens, or a raw private device address in this public repository. The relay must enforce authentication, allow only the required website origins, and expose the existing API routes. The browser's same-origin default remains in place when the setting is blank.

This front-end change does not install or start the private Python brain, create a relay, configure CORS, or prove that the Honor phone is reachable. Those must be completed and tested on the phone/relay host before the live connection can be considered operational.
