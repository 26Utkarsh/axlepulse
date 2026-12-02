import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApp } from '../src/app.js';

test('REST API endpoints: health, vehicles, history, alerts triage, analytics, CSV, and fault injection', async (t) => {
  const { app, simulator } = await buildApp({ startSimulator: false });
  t.after(() => app.close());

  const healthRes = await app.inject({ method: 'GET', url: '/api/health' });
  assert.equal(healthRes.statusCode, 200);
  const health = healthRes.json();
  assert.equal(health.status, 'ok');
  assert.equal(health.telemetryMode, 'simulated-backend');

  const vehiclesRes = await app.inject({ method: 'GET', url: '/api/vehicles?corridor=NH-48' });
  assert.equal(vehiclesRes.statusCode, 200);
  const { vehicles } = vehiclesRes.json();
  assert.equal(vehicles.length, 4);
  assert.ok(vehicles.every((v) => v.corridor === 'NH-48'));

  const histRes = await app.inject({ method: 'GET', url: '/api/vehicles/VH-102/history?limit=20' });
  assert.equal(histRes.statusCode, 200);
  const histBody = histRes.json();
  assert.equal(histBody.vehicleId, 'VH-102');
  assert.ok(Array.isArray(histBody.points) && histBody.points.length > 0);
  assert.ok(histBody.trendInsight);

  // Alert lifecycle: open -> scheduled -> resolved -> open
  const schedRes = await app.inject({
    method: 'PATCH',
    url: '/api/alerts/VH-102-P0217',
    payload: { workflowState: 'scheduled' },
  });
  assert.equal(schedRes.statusCode, 200);
  assert.equal(schedRes.json().alert.workflowState, 'scheduled');

  const badRes = await app.inject({
    method: 'PATCH',
    url: '/api/alerts/VH-102-P0217',
    payload: { workflowState: 'bogus' },
  });
  assert.equal(badRes.statusCode, 400);

  const resvRes = await app.inject({
    method: 'PATCH',
    url: '/api/alerts/VH-102-P0217',
    payload: { workflowState: 'resolved' },
  });
  assert.equal(resvRes.statusCode, 200);
  assert.equal(resvRes.json().alert.workflowState, 'resolved');

  const analyticsRes = await app.inject({ method: 'GET', url: '/api/analytics' });
  assert.equal(analyticsRes.statusCode, 200);
  const analytics = analyticsRes.json();
  assert.ok(analytics.costComparison.dieselAvgCostPerKm > analytics.costComparison.evAvgCostPerKm);
  assert.ok(analytics.costComparison.evSavingsPct > 50);

  const csvRes = await app.inject({ method: 'GET', url: '/api/export/fleet.csv' });
  assert.equal(csvRes.statusCode, 200);
  assert.match(csvRes.headers['content-type'], /text\/csv/);
  assert.match(csvRes.body, /"Vehicle ID","Registration Plate"/);

  const simRes = await app.inject({ method: 'POST', url: '/api/simulate/fault', payload: {} });
  assert.equal(simRes.statusCode, 200);
  const injected = simRes.json();
  assert.equal(injected.alert.severity, 'critical');
  assert.equal(injected.vehicle.status, 'alert');

  // Step simulator tick once and confirm history grew
  await simulator.runTick();
  const afterTickHist = await app.inject({ method: 'GET', url: '/api/vehicles/VH-101/history' });
  assert.ok(afterTickHist.json().points.length > 9);
});
