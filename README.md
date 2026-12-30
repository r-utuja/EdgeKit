# EdgeKit

Offline-first sync SDK (`edgekit/`, Person 1) plus the demo task board and HQ control plane (`src/`, Person 2).

```
npm install
npm run dev        # http://localhost:5173
npm run build
```

- `docs/CONTRACT.md` is the interface between the engine and the demo.
- `docs/DEMO.md` is the two-minute demo script and how to swap in the real engine.
- `src/engine/index.js` is the only file the UI imports the engine from. It currently re-exports a mock (`src/engine/mock/`).
- Browser checks (need Chrome installed and `npm run dev` running): `node e2e/board.mjs`, `node e2e/scenarios.mjs`, `node e2e/chaos.mjs`.
