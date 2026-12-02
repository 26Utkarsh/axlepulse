import {
  CORRIDOR_UTILIZATION_DATA,
  COST_TREND_DATA,
} from '../data/seedData.js';
import {
  computeKpisFromData,
  formatClock,
  SIMULATED_DIESEL_FAULTS,
  SIMULATED_EV_FAULTS,
  VALID_ALERT_STATES,
} from './memoryStore.js';

function mapVehicleRow(row, dtcs = [], history = []) {
  return {
    id: row.id,
    plate: row.plate,
    model: row.model,
    category: row.category,
    fuelType: row.fuel_type,
    corridor: row.corridor,
    route: row.route,
    driver: row.driver,
    driverScore: Number(row.driver_score),
    status: row.status,
    lat: Number(row.lat),
    lng: Number(row.lng),
    heading: Number(row.heading),
    speed: Number(row.speed),
    fuelLevel: Number(row.fuel_level),
    engineTemp: Number(row.engine_temp),
    batteryVoltage: Number(row.battery_voltage),
    tirePressurePsi: Array.isArray(row.tire_pressure_psi) ? row.tire_pressure_psi : [],
    odometerKm: Number(row.odometer_km),
    costPerKm: Number(row.cost_per_km),
    efficiencyKmpl: Number(row.efficiency_kmpl),
    payloadTons: Number(row.payload_tons),
    maxPayloadTons: Number(row.max_payload_tons),
    lastPingSec: Number(row.last_ping_sec),
    dtcs,
    history,
  };
}

export function createPgStore(pool) {
  async function loadVehicleAttachments(vehicleIds) {
    if (vehicleIds.length === 0) {
      return { dtcsByVehicle: new Map(), historyByVehicle: new Map() };
    }

    const alertsRes = await pool.query(
      `SELECT vehicle_id, code, severity, system, summary, recommendation, detected_at
       FROM alerts
       WHERE vehicle_id = ANY($1::text[])
       ORDER BY created_at DESC`,
      [vehicleIds]
    );
    const dtcsByVehicle = new Map();
    for (const row of alertsRes.rows) {
      if (!dtcsByVehicle.has(row.vehicle_id)) dtcsByVehicle.set(row.vehicle_id, []);
      dtcsByVehicle.get(row.vehicle_id).push({
        code: row.code,
        severity: row.severity,
        system: row.system,
        summary: row.summary,
        recommendation: row.recommendation,
        detectedAt: row.detected_at,
      });
    }

    const histRes = await pool.query(
      `SELECT vehicle_id, speed
       FROM (
         SELECT vehicle_id, speed, recorded_at,
                ROW_NUMBER() OVER (PARTITION BY vehicle_id ORDER BY recorded_at DESC) AS rn
         FROM telemetry_history
         WHERE vehicle_id = ANY($1::text[])
       ) ranked
       WHERE rn <= 9
       ORDER BY vehicle_id, recorded_at ASC`,
      [vehicleIds]
    );
    const historyByVehicle = new Map();
    for (const row of histRes.rows) {
      if (!historyByVehicle.has(row.vehicle_id)) historyByVehicle.set(row.vehicle_id, []);
      historyByVehicle.get(row.vehicle_id).push(Number(row.speed));
    }

    return { dtcsByVehicle, historyByVehicle };
  }

  return {
    kind: 'postgres',

    async healthCheck() {
      await pool.query('SELECT 1');
      return { ok: true, storage: 'postgres' };
    },

    async listVehicles({ status, corridor, q } = {}) {
      const conditions = [];
      const params = [];

      if (status && status !== 'all') {
        params.push(status);
        conditions.push(`status = $${params.length}`);
      }
      if (corridor && corridor !== 'ALL') {
        params.push(corridor);
        conditions.push(`corridor = $${params.length}`);
      }
      if (q && q.trim()) {
        params.push(`%${q.trim()}%`);
        const p = `$${params.length}`;
        conditions.push(
          `(plate ILIKE ${p} OR model ILIKE ${p} OR driver ILIKE ${p} OR corridor ILIKE ${p} OR route ILIKE ${p})`
        );
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const res = await pool.query(`SELECT * FROM vehicles ${whereClause} ORDER BY id ASC`, params);
      const ids = res.rows.map((r) => r.id);
      const { dtcsByVehicle, historyByVehicle } = await loadVehicleAttachments(ids);

      return res.rows.map((row) =>
        mapVehicleRow(
          row,
          dtcsByVehicle.get(row.id) || [],
          historyByVehicle.get(row.id) || [Number(row.speed)]
        )
      );
    },

    async getVehicle(identifier) {
      const needle = String(identifier || '').trim();
      const res = await pool.query(
        `SELECT * FROM vehicles WHERE LOWER(id) = LOWER($1) OR LOWER(plate) = LOWER($1) LIMIT 1`,
        [needle]
      );
      if (res.rowCount === 0) return null;
      const row = res.rows[0];
      const { dtcsByVehicle, historyByVehicle } = await loadVehicleAttachments([row.id]);
      return mapVehicleRow(
        row,
        dtcsByVehicle.get(row.id) || [],
        historyByVehicle.get(row.id) || [Number(row.speed)]
      );
    },

    async getVehicleHistory(vehicleId, limit = 60) {
      const res = await pool.query(
        `SELECT lat, lng, speed, fuel_level, engine_temp, recorded_at
         FROM telemetry_history
         WHERE vehicle_id = $1
         ORDER BY recorded_at DESC
         LIMIT $2`,
        [vehicleId, limit]
      );
      return res.rows
        .reverse()
        .map((r) => ({
          lat: Number(r.lat),
          lng: Number(r.lng),
          speed: Number(r.speed),
          fuelLevel: Number(r.fuel_level),
          engineTemp: Number(r.engine_temp),
          recordedAt: new Date(r.recorded_at).toISOString(),
        }));
    },

    async listAlerts({ severity, workflowState, q } = {}) {
      const conditions = [];
      const params = [];

      if (severity && severity !== 'all') {
        params.push(severity);
        conditions.push(`a.severity = $${params.length}`);
      }
      if (workflowState && workflowState !== 'all') {
        params.push(workflowState);
        conditions.push(`a.workflow_state = $${params.length}`);
      }
      if (q && q.trim()) {
        params.push(`%${q.trim()}%`);
        const p = `$${params.length}`;
        conditions.push(
          `(v.plate ILIKE ${p} OR a.code ILIKE ${p} OR a.system ILIKE ${p} OR v.corridor ILIKE ${p} OR v.driver ILIKE ${p})`
        );
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const res = await pool.query(
        `SELECT a.*, v.plate, v.model, v.corridor, v.driver
         FROM alerts a
         JOIN vehicles v ON v.id = a.vehicle_id
         ${whereClause}
         ORDER BY a.created_at DESC`,
        params
      );

      return res.rows.map((r) => ({
        key: r.alert_key,
        vehicleId: r.vehicle_id,
        plate: r.plate,
        model: r.model,
        corridor: r.corridor,
        driver: r.driver,
        code: r.code,
        severity: r.severity,
        system: r.system,
        summary: r.summary,
        recommendation: r.recommendation,
        detectedAt: r.detected_at,
        workflowState: r.workflow_state,
      }));
    },

    async updateAlertStatus(alertKey, nextState) {
      if (!VALID_ALERT_STATES.has(nextState)) {
        const err = new Error(`Invalid workflowState: ${nextState}`);
        err.statusCode = 400;
        throw err;
      }

      const res = await pool.query(
        `UPDATE alerts a
         SET workflow_state = $2, updated_at = NOW()
         FROM vehicles v
         WHERE a.vehicle_id = v.id AND a.alert_key = $1
         RETURNING a.*, v.plate, v.model, v.corridor, v.driver`,
        [alertKey, nextState]
      );
      if (res.rowCount === 0) return null;

      const r = res.rows[0];
      const alert = {
        key: r.alert_key,
        vehicleId: r.vehicle_id,
        plate: r.plate,
        model: r.model,
        corridor: r.corridor,
        driver: r.driver,
        code: r.code,
        severity: r.severity,
        system: r.system,
        summary: r.summary,
        recommendation: r.recommendation,
        detectedAt: r.detected_at,
        workflowState: r.workflow_state,
      };

      const actionLabel =
        nextState === 'scheduled'
          ? 'Service bay scheduled'
          : nextState === 'resolved'
            ? 'Fault marked resolved'
            : 'Alert reopened';
      const event = {
        id: `ev-triage-${Date.now()}-${alertKey}`,
        time: formatClock(),
        severity: nextState === 'resolved' ? 'nominal' : 'info',
        type: 'MAINTENANCE',
        vehicleId: alert.vehicleId,
        plate: alert.plate,
        corridor: alert.corridor,
        message: `${actionLabel} for ${alert.code} (${alert.system})`,
      };

      await pool.query(
        `INSERT INTO telemetry_events (id, time_label, severity, type, vehicle_id, plate, corridor, message)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          event.id,
          event.time,
          event.severity,
          event.type,
          event.vehicleId,
          event.plate,
          event.corridor,
          event.message,
        ]
      );

      return { alert, event };
    },

    async injectFault({ vehicleId } = {}) {
      const all = await this.listVehicles();
      const candidates = vehicleId
        ? all.filter((v) => v.id === vehicleId)
        : all.filter((v) => v.status === 'active');
      const poolList = candidates.length > 0 ? candidates : all.filter((v) => v.status !== 'offline');
      if (poolList.length === 0) return null;

      const target = poolList[Math.floor(Math.random() * poolList.length)];
      const catalog = target.fuelType === 'EV' ? SIMULATED_EV_FAULTS : SIMULATED_DIESEL_FAULTS;
      const existingCodes = new Set(target.dtcs.map((d) => d.code));
      const faultTemplate =
        catalog.find((f) => !existingCodes.has(f.code)) ||
        catalog[Math.floor(Math.random() * catalog.length)];

      const nextTemp = Math.max(target.engineTemp, faultTemplate.tempBump);
      const alertKey = `${target.id}-${faultTemplate.code}`;

      await pool.query(
        `UPDATE vehicles SET status = 'alert', engine_temp = $2, updated_at = NOW() WHERE id = $1`,
        [target.id, nextTemp]
      );

      await pool.query(
        `INSERT INTO alerts (alert_key, vehicle_id, code, severity, system, summary, recommendation, detected_at, workflow_state)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'Just now', 'open')
         ON CONFLICT (alert_key) DO UPDATE SET
           severity = EXCLUDED.severity,
           summary = EXCLUDED.summary,
           recommendation = EXCLUDED.recommendation,
           detected_at = 'Just now',
           workflow_state = 'open',
           updated_at = NOW()`,
        [
          alertKey,
          target.id,
          faultTemplate.code,
          faultTemplate.severity,
          faultTemplate.system,
          faultTemplate.summary,
          faultTemplate.recommendation,
        ]
      );

      const event = {
        id: `ev-sim-${Date.now()}-${target.id}`,
        time: formatClock(),
        severity: 'critical',
        type: 'OBD-II DTC',
        vehicleId: target.id,
        plate: target.plate,
        corridor: target.corridor,
        message: `${faultTemplate.code} · ${faultTemplate.summary}`,
      };

      await pool.query(
        `INSERT INTO telemetry_events (id, time_label, severity, type, vehicle_id, plate, corridor, message)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          event.id,
          event.time,
          event.severity,
          event.type,
          event.vehicleId,
          event.plate,
          event.corridor,
          event.message,
        ]
      );

      const updatedVehicle = await this.getVehicle(target.id);
      const alertObj = {
        key: alertKey,
        vehicleId: target.id,
        plate: target.plate,
        model: target.model,
        corridor: target.corridor,
        driver: target.driver,
        code: faultTemplate.code,
        severity: faultTemplate.severity,
        system: faultTemplate.system,
        summary: faultTemplate.summary,
        recommendation: faultTemplate.recommendation,
        detectedAt: 'Just now',
        workflowState: 'open',
      };

      return { vehicle: updatedVehicle, alert: alertObj, event };
    },

    async listEvents(limit = 30) {
      const res = await pool.query(
        `SELECT id, time_label, severity, type, vehicle_id, plate, corridor, message
         FROM telemetry_events
         ORDER BY created_at DESC
         LIMIT $1`,
        [limit]
      );
      return res.rows.map((r) => ({
        id: r.id,
        time: r.time_label,
        severity: r.severity,
        type: r.type,
        vehicleId: r.vehicle_id,
        plate: r.plate,
        corridor: r.corridor,
        message: r.message,
      }));
    },

    async appendEvent(ev) {
      await pool.query(
        `INSERT INTO telemetry_events (id, time_label, severity, type, vehicle_id, plate, corridor, message)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        [ev.id, ev.time, ev.severity, ev.type, ev.vehicleId, ev.plate, ev.corridor, ev.message]
      );
      return ev;
    },

    async getAnalytics() {
      const [vehicles, alerts, aggRes] = await Promise.all([
        this.listVehicles(),
        this.listAlerts(),
        pool.query(
          `SELECT fuel_type, COUNT(*)::int AS unit_count, ROUND(AVG(cost_per_km)::numeric, 2) AS avg_cost
           FROM vehicles
           GROUP BY fuel_type`
        ),
      ]);

      const kpis = computeKpisFromData(vehicles, alerts);
      const byFuel = Object.fromEntries(
        aggRes.rows.map((r) => [r.fuel_type, { count: r.unit_count, avg: Number(r.avg_cost) }])
      );
      const dieselAvg = byFuel.Diesel?.avg || 0;
      const evAvg = byFuel.EV?.avg || 0;
      const savingsPct = dieselAvg > 0 ? Math.round(((dieselAvg - evAvg) / dieselAvg) * 100) : 0;

      return {
        kpis,
        costComparison: {
          dieselCount: byFuel.Diesel?.count || 0,
          evCount: byFuel.EV?.count || 0,
          dieselAvgCostPerKm: dieselAvg,
          evAvgCostPerKm: evAvg,
          evSavingsPct: savingsPct,
        },
        costTrend: COST_TREND_DATA,
        corridorUtilization: CORRIDOR_UTILIZATION_DATA,
      };
    },

    async applyTelemetryTick(updatedVehicles, newEvents = []) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        for (const v of updatedVehicles) {
          await client.query(
            `UPDATE vehicles
             SET lat = $2, lng = $3, speed = $4, engine_temp = $5,
                 fuel_level = $6, odometer_km = $7, last_ping_sec = $8,
                 driver_score = $9, updated_at = NOW()
             WHERE id = $1`,
            [
              v.id,
              v.lat,
              v.lng,
              v.speed,
              v.engineTemp,
              v.fuelLevel,
              v.odometerKm,
              v.lastPingSec,
              v.driverScore,
            ]
          );
          await client.query(
            `INSERT INTO telemetry_history (vehicle_id, lat, lng, speed, fuel_level, engine_temp)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [v.id, v.lat, v.lng, v.speed, v.fuelLevel, v.engineTemp]
          );
        }
        for (const ev of newEvents) {
          await client.query(
            `INSERT INTO telemetry_events (id, time_label, severity, type, vehicle_id, plate, corridor, message)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             ON CONFLICT (id) DO NOTHING`,
            [ev.id, ev.time, ev.severity, ev.type, ev.vehicleId, ev.plate, ev.corridor, ev.message]
          );
        }
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
  };
}
