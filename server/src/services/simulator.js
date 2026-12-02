import { GEOFENCES } from '../data/seedData.js';
import { formatClock } from '../store/memoryStore.js';

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function computeDriverScoreFromEvents(baseScore, prevSpeed, nextSpeed, status) {
  let delta = 0;
  if (status === 'active') {
    if (nextSpeed > 78) delta -= 1; // Overspeed penalty
    if (prevSpeed - nextSpeed > 12) delta -= 1; // Harsh braking penalty
    if (nextSpeed >= 45 && nextSpeed <= 72 && Math.abs(prevSpeed - nextSpeed) <= 4) {
      delta += 0.1; // Smooth eco-cruise recovery
    }
  }
  return Math.round(clamp(baseScore + delta, 60, 100));
}

export function analyzeTrendMaintenance(vehicle, points) {
  if (!points || points.length < 4) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const tempSlope = last.engineTemp - first.engineTemp;
  const fuelDrop = first.fuelLevel - last.fuelLevel;

  if (vehicle.fuelType === 'Diesel' && tempSlope >= 4.0 && last.engineTemp >= 95) {
    return {
      label: 'Trend Estimate',
      severity: 'warning',
      message: `Coolant rose +${tempSlope.toFixed(1)}°C across last ${points.length} samples (now ${last.engineTemp}°C). Inspect radiator airflow.`,
    };
  }
  if (vehicle.fuelType === 'EV' && fuelDrop >= 4.0 && last.fuelLevel <= 25) {
    return {
      label: 'Trend Estimate',
      severity: 'warning',
      message: `HV battery SoC declined ${fuelDrop.toFixed(1)}% in recent window (${Math.round(last.fuelLevel)}% left). Plan DC fast charge.`,
    };
  }
  return {
    label: 'Trend Estimate',
    severity: 'nominal',
    message: `Thermal & energy curves nominal across last ${points.length} stored telemetry samples.`,
  };
}

export function stepSimulatedVehicle(v, rng = Math.random) {
  if (v.status === 'offline') {
    return { ...v, lastPingSec: v.lastPingSec + 3 };
  }
  if (v.status === 'idle') {
    return {
      ...v,
      engineTemp: clamp(Number((v.engineTemp + (rng() - 0.5) * 0.6).toFixed(1)), 56, 70),
      lastPingSec: 1,
    };
  }

  const speedDelta = Math.round((rng() - 0.48) * 5);
  const nextSpeed = clamp(v.speed + speedDelta, 32, 84);
  const rad = (v.heading * Math.PI) / 180;
  const step = 0.008;
  const nextLat = Number((v.lat + Math.cos(rad) * step * (rng() * 0.6 + 0.7)).toFixed(4));
  const nextLng = Number((v.lng + Math.sin(rad) * step * (rng() * 0.6 + 0.7)).toFixed(4));

  const hasCriticalThermal = (v.dtcs || []).some(
    (d) =>
      d.severity === 'critical' &&
      (d.system.includes('Cooling') || d.system.includes('Battery') || d.system.includes('Inverter'))
  );
  const tempTarget =
    v.fuelType === 'EV'
      ? hasCriticalThermal
        ? 56
        : 45
      : v.id === 'VH-102' || hasCriticalThermal
        ? 105
        : 89;
  const tempDrift = (tempTarget - v.engineTemp) * 0.15 + (rng() - 0.5) * 1.4;
  const nextTemp = Number(clamp(v.engineTemp + tempDrift, 36, 111).toFixed(1));
  const nextFuel = Number(clamp(v.fuelLevel - rng() * 0.12, 8, 100).toFixed(1));
  const nextScore = computeDriverScoreFromEvents(v.driverScore, v.speed, nextSpeed, v.status);

  return {
    ...v,
    lat: nextLat,
    lng: nextLng,
    speed: nextSpeed,
    engineTemp: nextTemp,
    fuelLevel: nextFuel,
    odometerKm: Math.round(v.odometerKm + nextSpeed / 1200),
    driverScore: nextScore,
    lastPingSec: 1,
    history: [...(v.history || []).slice(1), nextSpeed],
  };
}

export function createTelemetrySimulator({ store, onBroadcast, intervalMs = 2500 }) {
  let timer = null;
  let tickCount = 0;
  const geofenceMembership = new Map();

  async function runTick() {
    tickCount += 1;
    const currentVehicles = await store.listVehicles();
    const updated = currentVehicles.map((v) => stepSimulatedVehicle(v));
    const newEvents = [];

    // Evaluate geofence boundary transitions
    for (const v of updated) {
      if (v.status === 'offline') continue;
      const inside = GEOFENCES.find(
        (gf) => haversineKm(v.lat, v.lng, gf.lat, gf.lng) <= gf.radiusKm
      );
      const prevFenceId = geofenceMembership.get(v.id) || null;
      const nextFenceId = inside ? inside.id : null;

      if (prevFenceId !== nextFenceId) {
        geofenceMembership.set(v.id, nextFenceId);
        if (tickCount > 1) {
          if (inside) {
            newEvents.push({
              id: `ev-gf-in-${Date.now()}-${v.id}`,
              time: formatClock(),
              severity: 'info',
              type: 'GEOFENCE',
              vehicleId: v.id,
              plate: v.plate,
              corridor: v.corridor,
              message: `Entered geofence ${inside.name} (${inside.corridor})`,
            });
          } else {
            const exited = GEOFENCES.find((g) => g.id === prevFenceId);
            if (exited) {
              newEvents.push({
                id: `ev-gf-out-${Date.now()}-${v.id}`,
                time: formatClock(),
                severity: 'nominal',
                type: 'GEOFENCE',
                vehicleId: v.id,
                plate: v.plate,
                corridor: v.corridor,
                message: `Departed ${exited.name} · ${v.speed} km/h`,
              });
            }
          }
        }
      }
    }

    // Periodic corridor telemetry checkpoint every ~15s
    if (tickCount % 6 === 0) {
      const moving = updated.filter((v) => v.status === 'active');
      if (moving.length > 0) {
        const sample = moving[tickCount % moving.length];
        newEvents.push({
          id: `ev-cp-${Date.now()}-${sample.id}`,
          time: formatClock(),
          severity: 'nominal',
          type: 'CHECKPOINT',
          vehicleId: sample.id,
          plate: sample.plate,
          corridor: sample.corridor,
          message: `Telemetry sync · ${sample.speed} km/h · ${sample.route} · ${Math.round(sample.fuelLevel)}% ${sample.fuelType === 'EV' ? 'SoC' : 'Fuel'}`,
        });
      }
    }

    await store.applyTelemetryTick(updated, newEvents);

    const [alerts, events, analytics] = await Promise.all([
      store.listAlerts(),
      store.listEvents(30),
      store.getAnalytics(),
    ]);

    onBroadcast?.({
      type: 'telemetry_tick',
      timestamp: new Date().toISOString(),
      vehicles: updated,
      alerts,
      events,
      kpis: analytics.kpis,
    });
  }

  return {
    start() {
      if (timer) return;
      timer = setInterval(() => {
        runTick().catch((err) => {
          console.error('[simulator] tick error:', err.message);
        });
      }, intervalMs);
    },
    stop() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    },
    runTick,
  };
}
