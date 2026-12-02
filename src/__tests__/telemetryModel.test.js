import { describe, expect, it } from 'vitest';
import { INITIAL_VEHICLES } from '../data/fleetSeed';
import {
  buildAlerts,
  buildInitialEvents,
  computeKpis,
  injectFault,
  stepFleet,
  stepVehicle,
} from '../services/telemetryModel';

describe('telemetryModel', () => {
  it('increments lastPingSec without moving offline vehicles', () => {
    const offline = INITIAL_VEHICLES.find((v) => v.status === 'offline');
    const next = stepVehicle(offline, () => 0.5);
    expect(next.speed).toBe(0);
    expect(next.lat).toBe(offline.lat);
    expect(next.lng).toBe(offline.lng);
    expect(next.lastPingSec).toBe(offline.lastPingSec + 3);
  });

  it('keeps idle vehicles stationary with bounded engine temperature', () => {
    const idle = INITIAL_VEHICLES.find((v) => v.status === 'idle');
    const next = stepVehicle(idle, () => 0.5);
    expect(next.speed).toBe(0);
    expect(next.engineTemp).toBeGreaterThanOrEqual(56);
    expect(next.engineTemp).toBeLessThanOrEqual(70);
    expect(next.lastPingSec).toBe(1);
  });

  it('updates active vehicles speed, coordinates, and rolling history', () => {
    const active = INITIAL_VEHICLES.find((v) => v.status === 'active');
    const next = stepVehicle(active, () => 0.9);
    expect(next.speed).toBeGreaterThanOrEqual(32);
    expect(next.speed).toBeLessThanOrEqual(84);
    expect(next.history).toHaveLength(active.history.length);
    expect(next.history[next.history.length - 1]).toBe(next.speed);
    expect(next.lastPingSec).toBe(1);
  });

  it('steps the entire fleet preserving vehicle count', () => {
    const nextFleet = stepFleet(INITIAL_VEHICLES, () => 0.5);
    expect(nextFleet).toHaveLength(INITIAL_VEHICLES.length);
  });

  it('builds alerts and reflects persisted workflow statuses in KPIs', () => {
    const openAlerts = buildAlerts(INITIAL_VEHICLES, {});
    const initialKpis = computeKpis(INITIAL_VEHICLES, openAlerts);
    expect(initialKpis.total).toBe(INITIAL_VEHICLES.length);
    expect(initialKpis.openAlerts).toBe(openAlerts.length);
    expect(initialKpis.criticalAlerts).toBe(1);

    const resolvedMap = Object.fromEntries(openAlerts.map((a) => [a.key, 'resolved']));
    const resolvedAlerts = buildAlerts(INITIAL_VEHICLES, resolvedMap);
    const healthyKpis = computeKpis(INITIAL_VEHICLES, resolvedAlerts);
    expect(healthyKpis.openAlerts).toBe(0);
    expect(healthyKpis.criticalAlerts).toBe(0);
    expect(healthyKpis.healthScore).toBe(100);
  });

  it('injects a critical fault onto an active vehicle', () => {
    const result = injectFault(INITIAL_VEHICLES, () => 0);
    expect(result).not.toBeNull();
    expect(result.dtc.severity).toBe('critical');
    const updated = result.vehicles.find((v) => v.id === result.vehicle.id);
    expect(updated.status).toBe('alert');
    expect(updated.dtcs[0].code).toBe(result.dtc.code);
  });

  it('labels seeded initial events as simulated', () => {
    const events = buildInitialEvents(INITIAL_VEHICLES, 1735000000000);
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((e) => e.message.includes('[Simulated]'))).toBe(true);
  });
});
