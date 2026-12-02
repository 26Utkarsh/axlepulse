CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vehicles (
  id TEXT PRIMARY KEY,
  plate TEXT NOT NULL UNIQUE,
  model TEXT NOT NULL,
  category TEXT NOT NULL,
  fuel_type TEXT NOT NULL,
  corridor TEXT NOT NULL,
  route TEXT NOT NULL,
  driver TEXT NOT NULL,
  driver_score INTEGER NOT NULL DEFAULT 90,
  status TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  heading INTEGER NOT NULL DEFAULT 0,
  speed DOUBLE PRECISION NOT NULL DEFAULT 0,
  fuel_level DOUBLE PRECISION NOT NULL DEFAULT 100,
  engine_temp DOUBLE PRECISION NOT NULL DEFAULT 80,
  battery_voltage DOUBLE PRECISION NOT NULL DEFAULT 24.0,
  tire_pressure_psi JSONB NOT NULL DEFAULT '[]'::jsonb,
  odometer_km INTEGER NOT NULL DEFAULT 0,
  cost_per_km DOUBLE PRECISION NOT NULL DEFAULT 18.0,
  efficiency_kmpl DOUBLE PRECISION NOT NULL DEFAULT 3.8,
  payload_tons DOUBLE PRECISION NOT NULL DEFAULT 0,
  max_payload_tons DOUBLE PRECISION NOT NULL DEFAULT 30,
  last_ping_sec INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS telemetry_history (
  id BIGSERIAL,
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  speed DOUBLE PRECISION NOT NULL,
  fuel_level DOUBLE PRECISION NOT NULL,
  engine_temp DOUBLE PRECISION NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, recorded_at)
);

CREATE INDEX IF NOT EXISTS idx_telemetry_history_vehicle_time
  ON telemetry_history (vehicle_id, recorded_at DESC);

-- Enable TimescaleDB hypertable automatically when running on TimescaleDB
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'timescaledb') THEN
    CREATE EXTENSION IF NOT EXISTS timescaledb;
    PERFORM create_hypertable('telemetry_history', 'recorded_at', if_not_exists => TRUE);
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    NULL;
END $$;

CREATE TABLE IF NOT EXISTS alerts (
  alert_key TEXT PRIMARY KEY,
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  severity TEXT NOT NULL,
  system TEXT NOT NULL,
  summary TEXT NOT NULL,
  recommendation TEXT NOT NULL,
  detected_at TEXT NOT NULL,
  workflow_state TEXT NOT NULL DEFAULT 'open' CHECK (workflow_state IN ('open', 'scheduled', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alerts_vehicle ON alerts (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_alerts_workflow ON alerts (workflow_state);

CREATE TABLE IF NOT EXISTS telemetry_events (
  id TEXT PRIMARY KEY,
  time_label TEXT NOT NULL,
  severity TEXT NOT NULL,
  type TEXT NOT NULL,
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  plate TEXT NOT NULL,
  corridor TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_telemetry_events_created ON telemetry_events (created_at DESC);
