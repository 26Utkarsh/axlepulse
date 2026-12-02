import { analyzeTrendMaintenance } from '../services/simulator.js';

export function registerFleetRoutes(app, { store, broadcast }) {
  app.get('/api/health', async () => {
    const health = await store.healthCheck();
    return {
      status: 'ok',
      service: 'axlepulse-api',
      telemetryMode: 'simulated-backend',
      ...health,
      timestamp: new Date().toISOString(),
    };
  });

  app.get('/api/vehicles', async (request) => {
    const { status, corridor, q } = request.query || {};
    const vehicles = await store.listVehicles({ status, corridor, q });
    return { vehicles };
  });

  app.get('/api/vehicles/:id/history', async (request, reply) => {
    const { id } = request.params;
    const limit = Math.min(200, Math.max(5, Number(request.query?.limit) || 60));
    const vehicle = await store.getVehicle(id);
    if (!vehicle) {
      return reply.code(404).send({ error: `Vehicle ${id} not found` });
    }
    const points = await store.getVehicleHistory(vehicle.id, limit);
    const trendInsight = analyzeTrendMaintenance(vehicle, points);
    return { vehicleId: vehicle.id, plate: vehicle.plate, points, trendInsight };
  });

  app.get('/api/alerts', async (request) => {
    const { severity, workflowState, q } = request.query || {};
    const alerts = await store.listAlerts({ severity, workflowState, q });
    return { alerts };
  });

  app.patch('/api/alerts/:key', async (request, reply) => {
    const { key } = request.params;
    const { workflowState } = request.body || {};
    if (!workflowState) {
      return reply.code(400).send({ error: 'workflowState is required' });
    }
    try {
      const result = await store.updateAlertStatus(key, workflowState);
      if (!result) {
        return reply.code(404).send({ error: `Alert ${key} not found` });
      }
      const [alerts, events, analytics] = await Promise.all([
        store.listAlerts(),
        store.listEvents(30),
        store.getAnalytics(),
      ]);
      broadcast?.({
        type: 'alert_updated',
        timestamp: new Date().toISOString(),
        alert: result.alert,
        alerts,
        events,
        kpis: analytics.kpis,
      });
      return result;
    } catch (err) {
      return reply.code(err.statusCode || 400).send({ error: err.message });
    }
  });

  app.get('/api/events', async (request) => {
    const limit = Math.min(100, Math.max(1, Number(request.query?.limit) || 30));
    const events = await store.listEvents(limit);
    return { events };
  });

  app.get('/api/analytics', async () => {
    return store.getAnalytics();
  });

  app.get('/api/export/fleet.csv', async (request, reply) => {
    const vehicles = await store.listVehicles();
    const headers = [
      'Vehicle ID',
      'Registration Plate',
      'Model',
      'Fuel Type',
      'Corridor',
      'Route',
      'Driver',
      'Status',
      'Speed (km/h)',
      'Fuel/SoC (%)',
      'Engine Temp (C)',
      'Cost per km (INR)',
      'Driver Score',
      'Active DTCs',
    ];
    const rows = vehicles.map((v) => [
      v.id,
      v.plate,
      v.model,
      v.fuelType,
      v.corridor,
      v.route,
      v.driver,
      v.status.toUpperCase(),
      v.speed,
      v.fuelLevel,
      v.engineTemp,
      v.costPerKm,
      v.driverScore,
      v.dtcs.map((d) => d.code).join(' | ') || 'None',
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const date = new Date().toISOString().slice(0, 10);
    reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="axlepulse-fleet-report-${date}.csv"`);
    return csv;
  });

  app.post('/api/simulate/fault', async (request, reply) => {
    const { vehicleId } = request.body || {};
    const injected = await store.injectFault({ vehicleId });
    if (!injected) {
      return reply.code(409).send({ error: 'No active units available for fault injection' });
    }

    const [vehicles, alerts, events, analytics] = await Promise.all([
      store.listVehicles(),
      store.listAlerts(),
      store.listEvents(30),
      store.getAnalytics(),
    ]);

    broadcast?.({
      type: 'fault_injected',
      timestamp: new Date().toISOString(),
      vehicle: injected.vehicle,
      alert: injected.alert,
      vehicles,
      alerts,
      events,
      kpis: analytics.kpis,
    });

    return injected;
  });
}
