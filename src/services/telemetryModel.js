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

export function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

export function formatClock(date = new Date()) {
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function stepVehicle(v, rng = Math.random) {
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

  const hasCriticalThermal = v.dtcs.some(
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

  return {
    ...v,
    lat: nextLat,
    lng: nextLng,
    speed: nextSpeed,
    engineTemp: nextTemp,
    fuelLevel: nextFuel,
    odometerKm: Math.round(v.odometerKm + nextSpeed / 1200),
    lastPingSec: 1,
    history: [...v.history.slice(1), nextSpeed],
  };
}

export function stepFleet(vehicles, rng = Math.random) {
  return vehicles.map((v) => stepVehicle(v, rng));
}

export function buildAlerts(vehicles, alertStatuses = {}) {
  const list = [];
  vehicles.forEach((v) => {
    v.dtcs.forEach((dtc) => {
      const key = `${v.id}-${dtc.code}`;
      const workflowState = alertStatuses[key] || 'open';
      list.push({
        key,
        vehicleId: v.id,
        plate: v.plate,
        model: v.model,
        corridor: v.corridor,
        driver: v.driver,
        ...dtc,
        workflowState,
      });
    });
  });
  return list;
}

export function computeKpis(vehicles, allAlerts) {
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
  const openAlerts = allAlerts.filter((a) => a.workflowState !== 'resolved').length;
  const criticalAlerts = allAlerts.filter(
    (a) => a.severity === 'critical' && a.workflowState !== 'resolved'
  ).length;

  const avgDriverScore = Math.round(vehicles.reduce((sum, v) => sum + v.driverScore, 0) / total);
  const dieselVehicles = vehicles.filter((v) => v.fuelType === 'Diesel');
  const evVehicles = vehicles.filter((v) => v.fuelType === 'EV');
  const avgDieselCost = dieselVehicles.length
    ? (dieselVehicles.reduce((s, v) => s + v.costPerKm, 0) / dieselVehicles.length).toFixed(1)
    : '0.0';
  const avgEvCost = evVehicles.length
    ? (evVehicles.reduce((s, v) => s + v.costPerKm, 0) / evVehicles.length).toFixed(1)
    : '0.0';

  const healthScore = clamp(
    Math.round(100 - criticalAlerts * 9 - (openAlerts - criticalAlerts) * 3),
    60,
    100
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

export function injectFault(vehicles, rng = Math.random) {
  const candidates = vehicles.filter((v) => v.status === 'active');
  const pool = candidates.length > 0 ? candidates : vehicles.filter((v) => v.status !== 'offline');
  if (pool.length === 0) return null;

  const target = pool[Math.floor(rng() * pool.length)];
  const catalog = target.fuelType === 'EV' ? SIMULATED_EV_FAULTS : SIMULATED_DIESEL_FAULTS;
  const existingCodes = new Set(target.dtcs.map((d) => d.code));
  const faultTemplate =
    catalog.find((f) => !existingCodes.has(f.code)) || catalog[Math.floor(rng() * catalog.length)];

  const newDtc = {
    code: faultTemplate.code,
    severity: faultTemplate.severity,
    system: faultTemplate.system,
    summary: faultTemplate.summary,
    recommendation: faultTemplate.recommendation,
    detectedAt: 'Just now',
  };

  const nextVehicles = vehicles.map((v) => {
    if (v.id !== target.id) return v;
    const filteredDtcs = v.dtcs.filter((d) => d.code !== newDtc.code);
    return {
      ...v,
      status: 'alert',
      engineTemp: Math.max(v.engineTemp, faultTemplate.tempBump),
      dtcs: [newDtc, ...filteredDtcs],
    };
  });

  return {
    vehicles: nextVehicles,
    vehicle: target,
    dtc: newDtc,
    alertKey: `${target.id}-${newDtc.code}`,
  };
}

export function buildInitialEvents(vehicles, nowMs = Date.now()) {
  const ago = (mins) => formatClock(new Date(nowMs - mins * 60000));
  const findById = (id) => vehicles.find((v) => v.id === id);
  const v102 = findById('VH-102');
  const v109 = findById('VH-109');
  const v110 = findById('VH-110');
  const v101 = findById('VH-101');
  const v104 = findById('VH-104');
  const v106 = findById('VH-106');
  const v103 = findById('VH-103');

  return [
    v109 && {
      id: 'ev-init-1',
      time: ago(9),
      severity: 'warning',
      type: 'OBD-II DTC',
      vehicleId: v109.id,
      plate: v109.plate,
      corridor: v109.corridor,
      message: 'B1A04 · HV Pack SoC dropped below 18% (34 km to depot) [Simulated]',
    },
    v102 && {
      id: 'ev-init-2',
      time: ago(14),
      severity: 'critical',
      type: 'OBD-II DTC',
      vehicleId: v102.id,
      plate: v102.plate,
      corridor: v102.corridor,
      message: 'P0217 · Coolant over-temperature threshold exceeded (106°C) [Simulated]',
    },
    v106 && {
      id: 'ev-init-3',
      time: ago(18),
      severity: 'nominal',
      type: 'CHECKPOINT',
      vehicleId: v106.id,
      plate: v106.plate,
      corridor: v106.corridor,
      message: 'Cleared Kamareddy Toll Plaza · 74 km/h · SoC 53% [Simulated]',
    },
    v110 && {
      id: 'ev-init-4',
      time: ago(23),
      severity: 'info',
      type: 'GATEWAY',
      vehicleId: v110.id,
      plate: v110.plate,
      corridor: v110.corridor,
      message: 'U0100 · Ignition off at Visakhapatnam Yard; cellular standby [Simulated]',
    },
    v101 && {
      id: 'ev-init-5',
      time: ago(31),
      severity: 'nominal',
      type: 'CHECKPOINT',
      vehicleId: v101.id,
      plate: v101.plate,
      corridor: v101.corridor,
      message: 'Passed Surat Freight Corridor Marker · 28.5T payload nominal [Simulated]',
    },
    v104 && {
      id: 'ev-init-6',
      time: ago(60),
      severity: 'warning',
      type: 'OBD-II DTC',
      vehicleId: v104.id,
      plate: v104.plate,
      corridor: v104.corridor,
      message: 'P0420 · DPF regeneration overdue by 180 km on NH-48 [Simulated]',
    },
    v103 && {
      id: 'ev-init-7',
      time: ago(74),
      severity: 'nominal',
      type: 'TELEMETRY',
      vehicleId: v103.id,
      plate: v103.plate,
      corridor: v103.corridor,
      message: 'EV regenerative efficiency 1.18 km/kWh on Vadodara run [Simulated]',
    },
  ].filter(Boolean);
}
