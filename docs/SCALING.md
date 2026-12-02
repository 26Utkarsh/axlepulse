# AxlePulse Scaling & Roadmap Guide

This document covers the production features intentionally kept out of the immediate prototype scope—and the exact engineering path to implement each one cleanly.

---

## 1. Multi-Fleet Tenancy & Authentication (Deferred)
**Why deferred:** Adding user accounts and login walls slows down portfolio evaluation by recruiters and adds session/token boilerplate that isn't needed for a single-tenant telemetry demo.

**How to implement:**
1. Add `fleets` and `users` tables (`id`, `fleet_id`, `email`, `password_hash`, `role` in `admin | dispatcher | viewer`) and add `fleet_id` foreign keys to `vehicles`, `alerts`, `telemetry_events`, and `geofences`.
2. Add `POST /api/auth/login` issuing short-lived HTTP-only JWT cookies (or `@fastify/jwt`) containing `{ userId, fleetId, role }`.
3. Enforce tenant isolation via a Fastify `onRequest` hook + PostgreSQL Row-Level Security (`SET LOCAL app.current_fleet_id = ...`), and scope WebSocket rooms (`Map<fleetId, Set<Socket>>`) so tenants only receive their own vehicle frames.

---

## 2. Real Hardware Ingestion via MQTT (Deferred)
**Why deferred:** No physical CAN-bus/OBD-II cellular dongles are attached to this demo; simulating ticks in `server/src/services/simulator.js` keeps local and Render deployments self-contained.

**How to implement:**
1. Deploy an **EMQX** or **Eclipse Mosquitto** broker accepting TLS + mTLS client certificates from cellular OBD-II/J1939 telematics units publishing to `fleets/{fleetId}/vehicles/{vehicleId}/telemetry`.
2. Add a lightweight ingestion worker (`server/src/workers/mqttIngest.js` using `mqtt.js`) that validates incoming JSON/Protobuf payloads with Zod/AJV, writes to `telemetry_history` in batches, evaluates DTC & geofence rules, and publishes normalized frames to Redis Pub/Sub.
3. Replace or gate `simulator.js` behind `ENABLE_SIMULATOR=true` so real hardware feeds and simulated demo trucks can coexist or run independently.

---

## 3. Horizontal Scaling (WebSockets + TimescaleDB)
- **Stateless WebSocket fan-out:** Right now `gateway.js` keeps `clients = new Set()` in process memory (single instance). To scale across multiple API replicas, publish simulator/MQTT frames to **Redis Pub/Sub** (`telemetry:{fleetId}`) and have each Fastify instance subscribe and forward to its connected WebSocket clients.
- **TimescaleDB retention & compression:** `001_init.sql` already creates a hypertable on `telemetry_history` when TimescaleDB is installed. For high-frequency 1Hz ingestion across 1,000+ trucks, add:
  - `add_compression_policy('telemetry_history', INTERVAL '7 days')`
  - `add_retention_policy('telemetry_history', INTERVAL '180 days')`
  - Continuous aggregates (`CREATE MATERIALIZED VIEW vehicle_hourly_stats ...`) so `/api/analytics` reads pre-aggregated rollups instead of scanning raw rows.

---

## 4. Completing the TypeScript Migration
**Current state:** `tsconfig.json`, `src/types.d.ts`, `src/hooks/useTheme.ts`, and `src/hooks/useToast.ts` are typed and checked via `npm run typecheck` in CI.

**Next steps:**
1. Convert `src/services/apiClient.js`, `src/services/telemetryModel.js`, and `src/hooks/useFleetTelemetry.js` to `.ts`.
2. Set `"checkJs": true` in `tsconfig.json` or incrementally rename components (`KpiStrip.tsx`, `VehicleDrawer.tsx`, etc.) to `.tsx`.
3. Add `@typescript-eslint/parser` + `typescript-eslint` to `eslint.config.js`.
