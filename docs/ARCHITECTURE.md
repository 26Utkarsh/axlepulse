# AxlePulse Architecture

This document explains how AxlePulse works end-to-end—written clearly so the repository owner can walk through every component, trade-off, and failure mode in a technical interview.

---

## System Diagram

```mermaid
flowchart TB
    subgraph Client["React 19 + Vite 6 Frontend (src/)"]
        UI["UI Views<br/>(FleetMap, VehicleList, Analytics, Alerts, AiAssistantView)"]
        Hook["useFleetTelemetry Hook<br/>(WS + REST + Mock Fallback)"]
        Drawer["VehicleDrawer<br/>(Trip Replay + Trend Estimate)"]
    end

    subgraph Server["Node 22 + Fastify Backend (server/)"]
        REST["REST Routes<br/>(/api/vehicles, /alerts, /analytics, /export, /simulate/fault)"]
        AI["AI Assistant Endpoint<br/>(POST /api/assistant · Rate-Limited)"]
        Tools["AI Tools Layer<br/>(list_vehicles, get_vehicle, get_active_faults, compare_cost, corridor)"]
        WS["WebSocket Gateway<br/>(/ws/telemetry)"]
        Sim["Telemetry Simulator Service<br/>(2.5s tick + Geofences + Driver Score)"]
        Store["Store Interface<br/>(pgStore / memoryStore)"]
    end

    subgraph Storage["PostgreSQL 16 / TimescaleDB"]
        DB[("vehicles · telemetry_history<br/>alerts · telemetry_events")]
    end

    LLM["Google Gemini API<br/>(Server-only GEMINI_API_KEY)"]

    UI <--> Hook
    Drawer -->|GET /api/vehicles/:id/history| REST
    Hook <-->|WebSocket snapshot & ticks<br/>with exponential backoff| WS
    Hook -->|REST queries & triage PATCH| REST
    UI -->|POST /api/assistant| AI

    Sim -->|writes ticks & geofence events| Store
    Sim -->|broadcasts frames| WS
    REST --> Store
    Tools --> Store
    AI -->|functionDeclarations / functionResponse| LLM
    LLM -->|tool calls| AI
    AI -->|executes| Tools
    Store <--> DB
```

---

## Why Node.js + Fastify?

1. **Single-language stack:** Both frontend (`src/`) and backend (`server/`) run on Node 22 ESM, sharing identical domain structures (`vehicles`, `alerts`, `telemetry_events`) with zero runtime split.
2. **Low-overhead plugins:** Fastify provides `@fastify/websocket`, `@fastify/cors`, and `@fastify/rate-limit` with minimal boilerplate and fast `.inject()` integration tests without binding TCP ports.
3. **Store abstraction (`pgStore` vs. `memoryStore`):** Every REST route, WebSocket snapshot, simulator tick, and AI tool calls a single async store interface. Production and Docker Compose use `pgStore` backed by PostgreSQL; unit tests and evals run deterministically in milliseconds against `memoryStore`.

---

## Data Persistence & Real-Time Flow

### 1. Telemetry Simulator (`server/src/services/simulator.js`)
- Runs on a `2500ms` interval on the server (moved out of the React hook).
- Computes speed drift, heading-based lat/lng movement, thermal targets (`105°C` for critical cooling faults, `89°C` nominal Diesel, `45°C` nominal EV), fuel/SoC consumption, **Haversine geofence entry/exit events**, and **computed driver safety scores** (penalizing overspeeding `>78 km/h` and harsh deceleration `>12 km/h`).
- Persists snapshots to `telemetry_history` and broadcasts `telemetry_tick` over `/ws/telemetry`.

### 2. PostgreSQL Schema & Migrations (`server/src/db/migrations/001_init.sql`)
- `vehicles`: latest unit state, coordinates, fuel/SoC, cost/km, driver score.
- `telemetry_history`: append-only time-series points `(vehicle_id, lat, lng, speed, fuel_level, engine_temp, recorded_at)` indexed by `(vehicle_id, recorded_at DESC)`. Automatically upgrades to a TimescaleDB hypertable if the `timescaledb` extension is available.
- `alerts`: persistent OBD-II DTCs with validated `workflow_state` (`open` → `scheduled` → `resolved` → `open`).
- `telemetry_events`: chronological incident, maintenance, checkpoint, and geofence feed.

### 3. Client Resilience (`src/hooks/useFleetTelemetry.js`)
- Bootstraps via `GET /api/vehicles`, `/api/alerts`, `/api/events`, and `/api/analytics`, then opens `/ws/telemetry`.
- On socket drop, switches `connectionState` to `'reconnecting'` and retries with exponential backoff (`1s → 2s → 4s → ... → 15s cap`).
- Surfaces explicit loading/error banners with **Retry API** and **Use Offline Demo** actions.
- Supports `VITE_USE_MOCK=true` for standalone static demos where no backend server is deployed.

---

## Tool-Calling AI Assistant (`server/src/services/aiEngine.js`)

1. **Zero secrets in the browser:** `VITE_GEMINI_API_KEY` was removed completely from `src/`. All requests go to `POST /api/assistant`.
2. **Guardrails:** `@fastify/rate-limit` caps requests at `20/min` per IP; prompts are trimmed and capped at `500` characters.
3. **Strict grounding via 5 tools (`server/src/services/aiTools.js`):**
   - `list_vehicles(filters)`
   - `get_vehicle(plate)`
   - `get_active_faults(filters)`
   - `compare_cost_per_km()`
   - `corridor_summary(corridor)`
4. **Loop & fallback:** When `GEMINI_API_KEY` is configured on the server, Gemini (`GEMINI_MODEL`, default `gemini-2.5-flash`) executes up to 4 rounds of `functionCall` → `functionResponse` against live store queries. When `GEMINI_API_KEY` is unset, a deterministic local tool router invokes the **same 5 real tool functions** (`mode: 'local-tools-fallback'`), ensuring answers always come from stored fleet data and return valid `matchedPlates` for the UI's `"Inspect [Plate] →"` buttons.
