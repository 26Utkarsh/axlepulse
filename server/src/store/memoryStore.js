import {
  CORRIDOR_UTILIZATION_DATA,
  COST_TREND_DATA,
  INITIAL_VEHICLES,
} from '../data/seedData.js';

export const SIMULATED_DIESEL_FAULTS = [
  {
    code: 'P0118',
    severity: 'critical',
    system: 'Cooling System',
    summary: 'Engine coolant temperature circuit high input (108°C spike)',
    recommendation: 'Inspect coolant level, radiator fan clutch, and ECT sensor harness.',
    tempBump: 108.2,
  },
  {
    code: 'P0087',
    severity: 'critical',
    system: 'Fuel Injection Rail',
    summary: 'Common-rail fuel pressure dropped 24% below commanded target',
    recommendation: 'Check primary fuel filter restriction and high-pressure pump valve.',
    tempBump: 98.5,
  },
  {
    code: 'C1234',
    severity: 'critical',
    system: 'ABS / Wheel Speed',
    summary: 'Drive axle wheel-speed sensor signal drop detected at highway speed',
    recommendation: 'Schedule bay inspection for ABS tone ring and sensor gap.',
    tempBump: 93.0,
  },
];

export const SIMULATED_EV_FAULTS = [
  {
    code: 'P0A7F',
    severity: 'critical',
    system: 'HV Battery Pack',
    summary: 'Cell module thermal delta exceeded 9°C under sustained highway load',
    recommendation: 'Limit DC fast charge rate and run BMS thermal balancing.',
    tempBump: 56.4,
  },
  {
    code: 'P0A1F',
    severity: 'critical',
    system: 'Traction Inverter',
    summary: 'Inverter IGBT thermal warning threshold reached (58°C)',
    recommendation: 'Inspect inverter glycol coolant pump and clear radiator grille.',
    tempBump: 58.1,
  },
];

export const VALID_ALERT_STATES = new Set(['open', 'scheduled', 'resolved']);

export function formatClock(date = new Date()) {
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function computeKpisFromData(vehicles, alerts) {
  const total = vehicles.length;
  if (total === 0) {
    return {
      total: 0,
      active: 0,
      openAlerts: 0,
      criticalAlerts: 0,
      avgDriverScore: 0,
      avgDieselCost: '0.0',
      avgEvCost: '0.0',
      healthScore: 100,
    };
  }
  const active = vehicles.filter((v) => v.status === 'active').length;
  const openAlerts = alerts.filter((a) => a.workflowState !== 'resolved').length;
  const criticalAlerts = alerts.filter(
    (a) => a.severity === 'critical' && a.workflowState !== 'resolved'
  ).length;
  const avgDriverScore = Math.round(vehicles.reduce((s, v) => s + v.driverScore, 0) / total);
  const diesel = vehicles.filter((v) => v.fuelType === 'Diesel');
  const ev = vehicles.filter((v) => v.fuelType === 'EV');
  const avgDieselCost = diesel.length
    ? (diesel.reduce((s, v) => s + v.costPerKm, 0) / diesel.length).toFixed(1)
    : '0.0';
  const avgEvCost = ev.length
    ? (ev.reduce((s, v) => s + v.costPerKm, 0) / ev.length).toFixed(1)
    : '0.0';
  const healthScore = Math.min(
    100,
    Math.max(60, Math.round(100 - criticalAlerts * 9 - (openAlerts - criticalAlerts) * 3))
  );

  return {
    total,
    active,
    openAlerts,
    criticalAlerts,
    avgDriverScore,
    avgDieselCost,
    avgEvCost,
    healthScore,
  };
}

export function createMemoryStore() {
  const now = Date.now();
  const vehicles = INITIAL_VEHICLES.map((v) => ({
    ...v,
    tirePressurePsi: [...v.tirePressurePsi],
    dtcs: v.dtcs.map((d) => ({ ...d })),
    history: [...v.history],
  }));

  const historyByVehicle = new Map();
  for (const v of vehicles) {
    historyByVehicle.set(
      v.id,
      v.history.map((speed, idx) => ({
        lat: Number((v.lat - (v.history.length - idx) * 0.002).toFixed(4)),
        lng: Number((v.lng - (v.history.length - idx) * 0.002).toFixed(4)),
        speed,
        fuelLevel: v.fuelLevel,
        engineTemp: v.engineTemp,
        recordedAt: new Date(now - (v.history.length - idx) * 3000).toISOString(),
      }))
    );
  }

  const alertsMap = new Map();
  for (const v of vehicles) {
    for (const dtc of v.dtcs) {
      const key = `${v.id}-${dtc.code}`;
      alertsMap.set(key, {
        key,
        vehicleId: v.id,
        plate: v.plate,
        model: v.model,
        corridor: v.corridor,
        driver: v.driver,
        ...dtc,
        workflowState: 'open',
      });
    }
  }

  const events = [
    {
      id: 'ev-seed-1',
      time: formatClock(new Date(now - 9 * 60000)),
      severity: 'warning',
      type: 'OBD-II DTC',
      vehicleId: 'VH-109',
      plate: 'KA-51-EV-8812',
      corridor: 'NH-44',
      message: 'B1A04 · HV Pack SoC dropped below 18% (34 km to depot) [Simulated Seed]',
    },
    {
      id: 'ev-seed-2',
      time: formatClock(new Date(now - 14 * 60000)),
      severity: 'critical',
      type: 'OBD-II DTC',
      vehicleId: 'VH-102',
      plate: 'KA-01-AG-9034',
      corridor: 'NH-44',
      message: 'P0217 · Coolant over-temperature threshold exceeded (106°C) [Simulated Seed]',
    },
    {
      id: 'ev-seed-3',
      time: formatClock(new Date(now - 18 * 60000)),
      severity: 'nominal',
      type: 'CHECKPOINT',
      vehicleId: 'VH-106',
      plate: 'TS-07-EV-5502',
      corridor: 'NH-44',
      message: 'Cleared Kamareddy Toll Plaza · 74 km/h · SoC 53% [Simulated Seed]',
    },
  ];

  function attachDtcs(v) {
    const vehicleAlerts = Array.from(alertsMap.values()).filter((a) => a.vehicleId === v.id);
    return {
      ...v,
      dtcs: vehicleAlerts.map((a) => ({
        code: a.code,
        severity: a.severity,
        system: a.system,
        summary: a.summary,
        recommendation: a.recommendation,
        detectedAt: a.detectedAt,
      })),
    };
  }

  return {
    kind: 'memory',

    async healthCheck() {
      return { ok: true, storage: 'memory' };
    },

    async listVehicles({ status, corridor, q } = {}) {
      const query = (q || '').trim().toLowerCase();
      return vehicles
        .filter((v) => {
          if (status && status !== 'all' && v.status !== status) return false;
          if (corridor && corridor !== 'ALL' && v.corridor !== corridor) return false;
          if (query) {
            const hay = `${v.plate} ${v.model} ${v.driver} ${v.corridor} ${v.route}`.toLowerCase();
            if (!hay.includes(query)) return false;
          }
          return true;
        })
        .map(attachDtcs);
    },

    async getVehicle(identifier) {
      const needle = String(identifier || '').trim().toLowerCase();
      const found = vehicles.find(
        (v) => v.id.toLowerCase() === needle || v.plate.toLowerCase() === needle
      );
      return found ? attachDtcs(found) : null;
    },

    async getVehicleHistory(vehicleId, limit = 60) {
      const list = historyByVehicle.get(vehicleId) || [];
      return list.slice(-limit);
    },

    async listAlerts({ severity, workflowState, q } = {}) {
      const query = (q || '').trim().toLowerCase();
      return Array.from(alertsMap.values()).filter((a) => {
        if (severity && severity !== 'all' && a.severity !== severity) return false;
        if (workflowState && workflowState !== 'all' && a.workflowState !== workflowState) {
          return false;
        }
        if (query) {
          const hay = `${a.plate} ${a.code} ${a.system} ${a.corridor} ${a.driver}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      });
    },

    async updateAlertStatus(alertKey, nextState) {
      if (!VALID_ALERT_STATES.has(nextState)) {
        const err = new Error(`Invalid workflowState: ${nextState}`);
        err.statusCode = 400;
        throw err;
      }
      const existing = alertsMap.get(alertKey);
      if (!existing) {
        return null;
      }
      const updated = { ...existing, workflowState: nextState };
      alertsMap.set(alertKey, updated);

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
        vehicleId: updated.vehicleId,
        plate: updated.plate,
        corridor: updated.corridor,
        message: `${actionLabel} for ${updated.code} (${updated.system})`,
      };
      events.unshift(event);
      if (events.length > 50) events.length = 50;

      return { alert: updated, event };
    },

    async injectFault({ vehicleId } = {}) {
      const candidates = vehicleId
        ? vehicles.filter((v) => v.id === vehicleId)
        : vehicles.filter((v) => v.status === 'active');
      const pool =
        candidates.length > 0 ? candidates : vehicles.filter((v) => v.status !== 'offline');
      if (pool.length === 0) return null;

      const target = pool[Math.floor(Math.random() * pool.length)];
      const catalog = target.fuelType === 'EV' ? SIMULATED_EV_FAULTS : SIMULATED_DIESEL_FAULTS;
      const existingAlerts = Array.from(alertsMap.values()).filter(
        (a) => a.vehicleId === target.id
      );
      const existingCodes = new Set(existingAlerts.map((d) => d.code));
      const faultTemplate =
        catalog.find((f) => !existingCodes.has(f.code)) ||
        catalog[Math.floor(Math.random() * catalog.length)];

      target.status = 'alert';
      target.engineTemp = Math.max(target.engineTemp, faultTemplate.tempBump);

      const alertKey = `${target.id}-${faultTemplate.code}`;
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
      alertsMap.set(alertKey, alertObj);

      const event = {
        id: `ev-sim-${Date.now()}-${target.id}`,
        time: formatClock(),
        severity: 'critical',
        type: 'OBD-II DTC',
        vehicleId: target.id,
        plate: target.plate,
        corridor: target.corridor,
        message: `${alertObj.code} · ${alertObj.summary}`,
      };
      events.unshift(event);
      if (events.length > 50) events.length = 50;

      return { vehicle: attachDtcs(target), alert: alertObj, event };
    },

    async listEvents(limit = 30) {
      return events.slice(0, limit);
    },

    async appendEvent(ev) {
      events.unshift(ev);
      if (events.length > 50) events.length = 50;
      return ev;
    },

    async getAnalytics() {
      const currentVehicles = vehicles.map(attachDtcs);
      const currentAlerts = Array.from(alertsMap.values());
      const kpis = computeKpisFromData(currentVehicles, currentAlerts);
      const diesel = currentVehicles.filter((v) => v.fuelType === 'Diesel');
      const ev = currentVehicles.filter((v) => v.fuelType === 'EV');
      const dieselAvg = diesel.length
        ? Number((diesel.reduce((s, v) => s + v.costPerKm, 0) / diesel.length).toFixed(2))
        : 0;
      const evAvg = ev.length
        ? Number((ev.reduce((s, v) => s + v.costPerKm, 0) / ev.length).toFixed(2))
        : 0;
      const savingsPct = dieselAvg > 0 ? Math.round(((dieselAvg - evAvg) / dieselAvg) * 100) : 0;

      return {
        kpis,
        costComparison: {
          dieselCount: diesel.length,
          evCount: ev.length,
          dieselAvgCostPerKm: dieselAvg,
          evAvgCostPerKm: evAvg,
          evSavingsPct: savingsPct,
        },
        costTrend: COST_TREND_DATA,
        corridorUtilization: CORRIDOR_UTILIZATION_DATA,
      };
    },

    async applyTelemetryTick(updatedVehicles, newEvents = []) {
      const recordedAt = new Date().toISOString();
      for (const next of updatedVehicles) {
        const idx = vehicles.findIndex((v) => v.id === next.id);
        if (idx !== -1) {
          vehicles[idx] = { ...vehicles[idx], ...next };
          const list = historyByVehicle.get(next.id) || [];
          list.push({
            lat: next.lat,
            lng: next.lng,
            speed: next.speed,
            fuelLevel: next.fuelLevel,
            engineTemp: next.engineTemp,
            recordedAt,
          });
          if (list.length > 120) list.shift();
          historyByVehicle.set(next.id, list);
        }
      }
      for (const ev of newEvents) {
        events.unshift(ev);
      }
      if (events.length > 50) events.length = 50;
    },
  };
}
