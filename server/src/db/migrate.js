import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { INITIAL_VEHICLES } from '../data/seedData.js';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

function formatClock(date = new Date()) {
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export async function runMigrationsAndSeed(pool) {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const files = (await fs.readdir(MIGRATIONS_DIR))
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const check = await client.query('SELECT 1 FROM schema_migrations WHERE version = $1', [file]);
      if (check.rowCount === 0) {
        const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
        await client.query('BEGIN');
        try {
          await client.query(sql);
          await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
          await client.query('COMMIT');
        } catch (err) {
          await client.query('ROLLBACK');
          throw err;
        }
      }
    }

    const { rows } = await client.query('SELECT COUNT(*)::int AS count FROM vehicles');
    if (rows[0].count === 0) {
      await seedDatabase(client);
    }
  } finally {
    client.release();
  }
}

async function seedDatabase(client) {
  const now = Date.now();
  await client.query('BEGIN');
  try {
    for (const v of INITIAL_VEHICLES) {
      await client.query(
        `INSERT INTO vehicles (
          id, plate, model, category, fuel_type, corridor, route, driver,
          driver_score, status, lat, lng, heading, speed, fuel_level,
          engine_temp, battery_voltage, tire_pressure_psi, odometer_km,
          cost_per_km, efficiency_kmpl, payload_tons, max_payload_tons, last_ping_sec
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8,
          $9, $10, $11, $12, $13, $14, $15,
          $16, $17, $18::jsonb, $19,
          $20, $21, $22, $23, $24
        )`,
        [
          v.id,
          v.plate,
          v.model,
          v.category,
          v.fuelType,
          v.corridor,
          v.route,
          v.driver,
          v.driverScore,
          v.status,
          v.lat,
          v.lng,
          v.heading,
          v.speed,
          v.fuelLevel,
          v.engineTemp,
          v.batteryVoltage,
          JSON.stringify(v.tirePressurePsi),
          v.odometerKm,
          v.costPerKm,
          v.efficiencyKmpl,
          v.payloadTons,
          v.maxPayloadTons,
          v.lastPingSec,
        ]
      );

      for (let i = 0; i < v.history.length; i += 1) {
        const recordedAt = new Date(now - (v.history.length - i) * 3000);
        const offset = (v.history.length - i) * 0.002;
        await client.query(
          `INSERT INTO telemetry_history (vehicle_id, lat, lng, speed, fuel_level, engine_temp, recorded_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            v.id,
            Number((v.lat - offset).toFixed(4)),
            Number((v.lng - offset).toFixed(4)),
            v.history[i],
            v.fuelLevel,
            v.engineTemp,
            recordedAt,
          ]
        );
      }

      for (const dtc of v.dtcs) {
        const alertKey = `${v.id}-${dtc.code}`;
        await client.query(
          `INSERT INTO alerts (alert_key, vehicle_id, code, severity, system, summary, recommendation, detected_at, workflow_state)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'open')`,
          [
            alertKey,
            v.id,
            dtc.code,
            dtc.severity,
            dtc.system,
            dtc.summary,
            dtc.recommendation,
            dtc.detectedAt,
          ]
        );
      }
    }

    const seedEvents = [
      {
        id: 'ev-seed-1',
        minsAgo: 9,
        severity: 'warning',
        type: 'OBD-II DTC',
        vehicleId: 'VH-109',
        plate: 'KA-51-EV-8812',
        corridor: 'NH-44',
        message: 'B1A04 · HV Pack SoC dropped below 18% (34 km to depot) [Simulated Seed]',
      },
      {
        id: 'ev-seed-2',
        minsAgo: 14,
        severity: 'critical',
        type: 'OBD-II DTC',
        vehicleId: 'VH-102',
        plate: 'KA-01-AG-9034',
        corridor: 'NH-44',
        message: 'P0217 · Coolant over-temperature threshold exceeded (106°C) [Simulated Seed]',
      },
      {
        id: 'ev-seed-3',
        minsAgo: 18,
        severity: 'nominal',
        type: 'CHECKPOINT',
        vehicleId: 'VH-106',
        plate: 'TS-07-EV-5502',
        corridor: 'NH-44',
        message: 'Cleared Kamareddy Toll Plaza · 74 km/h · SoC 53% [Simulated Seed]',
      },
      {
        id: 'ev-seed-4',
        minsAgo: 23,
        severity: 'info',
        type: 'GATEWAY',
        vehicleId: 'VH-110',
        plate: 'AP-39-TR-7045',
        corridor: 'NH-16',
        message: 'U0100 · Ignition off at Visakhapatnam Yard; cellular standby [Simulated Seed]',
      },
      {
        id: 'ev-seed-5',
        minsAgo: 31,
        severity: 'nominal',
        type: 'CHECKPOINT',
        vehicleId: 'VH-101',
        plate: 'MH-12-TR-4821',
        corridor: 'NH-48',
        message: 'Passed Surat Freight Corridor Marker · 28.5T payload nominal [Simulated Seed]',
      },
    ];

    for (const ev of seedEvents) {
      const createdAt = new Date(now - ev.minsAgo * 60000);
      await client.query(
        `INSERT INTO telemetry_events (id, time_label, severity, type, vehicle_id, plate, corridor, message, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          ev.id,
          formatClock(createdAt),
          ev.severity,
          ev.type,
          ev.vehicleId,
          ev.plate,
          ev.corridor,
          ev.message,
          createdAt,
        ]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const connectionString =
    process.env.DATABASE_URL || 'postgres://axlepulse:axlepulse@localhost:5432/axlepulse';
  const pool = new Pool({ connectionString });
  runMigrationsAndSeed(pool)
    .then(() => {
      console.log('Migrations and seed completed.');
      return pool.end();
    })
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}
