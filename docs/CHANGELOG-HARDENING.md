# AxlePulse Hardening Changelog

Summary of every architectural gap identified in the original frontend prototype and how each was addressed across Phases 1–4.

---

## 1. Simulated Data Disclosure & Honest Documentation
- **Before:** The dashboard looked like live production telemetry while generating all data inside `useFleetTelemetry.js`, and `README.md` called it "production-grade".
- **After:**
  - Added an explicit status disclosure badge in `TopBar.jsx` (`Simulated Data` in offline mock mode; `API · Simulated Data` / `Reconnecting…` / `API Offline` when connected to the backend).
  - Labeled seeded historical feed items as `[Simulated]` / `[Simulated Seed]` and `[Trend Estimate]`.
  - Rewrote `README.md` to clearly distinguish real infrastructure (Fastify API, Postgres, WebSocket, tests, CI) from the simulated vehicle hardware telemetry generator.

## 2. Client-Side Secret Exposure (`VITE_GEMINI_API_KEY`)
- **Before:** `src/services/aiAssistant.js` read `import.meta.env.VITE_GEMINI_API_KEY` and called Google Gemini directly from browser JS, exposing any configured key in the public bundle.
- **After:** Removed `VITE_GEMINI_API_KEY` from the client entirely. Added `POST /api/assistant` on the Fastify server reading `GEMINI_API_KEY` and `GEMINI_MODEL` (`gemini-2.5-flash` default) exclusively from server environment variables, protected by `@fastify/rate-limit` (`20 req/min`) and a `500`-character prompt cap.

## 3. Fake AI Prompt-Stuffing → Grounded Tool Calling + Evals
- **Before:** Hardcoded `if/else` keyword responses locally, or stuffed a static JSON blob into a prompt to `gemini-2.0-flash`.
- **After:**
  - Implemented 5 real query tools in `server/src/services/aiTools.js` (`list_vehicles`, `get_vehicle`, `get_active_faults`, `compare_cost_per_km`, `corridor_summary`).
  - Implemented a multi-turn Gemini `functionDeclarations` / `functionResponse` loop in `server/src/services/aiEngine.js` plus a local tool-calling fallback (`local-tools-fallback`) that runs the same tools when no API key is set.
  - Added 12 automated evals in `evals/assistant.eval.test.mjs` verifying tool selection and `matchedPlates` grounding.

## 4. No Backend / Alert Persistence Stuck in `localStorage`
- **Before:** Refreshing or opening another browser lost fault injections, history, and alert workflow states (`localStorage` only).
- **After:**
  - Built `server/` (Node 22 + Fastify + WebSocket gateway + PostgreSQL 16 / optional TimescaleDB hypertable).
  - Added SQL migrations (`001_init.sql`) and idempotent seeding (`migrate.js`).
  - Persisted alert transitions (`open` ↔ `scheduled` ↔ `resolved`), telemetry history, and events in Postgres via `PATCH /api/alerts/:key`, `POST /api/simulate/fault`, `GET /api/vehicles/:id/history`, `GET /api/analytics`, and `GET /api/export/fleet.csv`.
  - Updated `useFleetTelemetry.js` with WebSocket streaming, exponential reconnect backoff, explicit `loading` / `error` / `reconnecting` states, and `VITE_USE_MOCK=true` fallback for standalone static demos.

## 5. Missing Tests, Linting, Type Safety & CI
- **Before:** Zero tests, no ESLint/Prettier, no TypeScript, no CI workflow.
- **After:**
  - Added Vitest + React Testing Library (`src/__tests__/*`, `evals/assistant.eval.test.mjs`) and Node test runner (`server/test/*`).
  - Added ESLint 9 (frontend + server rules, fixing React 19 hook rules in `CommandPalette.jsx` and `FleetMap.jsx`), Prettier, and GitHub Actions CI (`.github/workflows/ci.yml`).
  - Started gradual TypeScript migration with `tsconfig.json`, `src/types.d.ts`, `src/hooks/useTheme.ts`, `src/hooks/useToast.ts`, and `npm run typecheck`.

## 6. Product Depth Additions
- Added Haversine **geofence entry/exit detection** (`GEOFENCES` in `server/src/data/seedData.js`) and **event-driven driver score updates** (`computeDriverScoreFromEvents`).
- Added **Trip Replay** scrubber + **Trend-Based Predictive Maintenance** (`[Trend Estimate]`) in `VehicleDrawer.jsx` backed by `GET /api/vehicles/:id/history`.
