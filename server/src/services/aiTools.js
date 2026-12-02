export const TOOL_DECLARATIONS = [
  {
    name: 'list_vehicles',
    description:
      'List fleet vehicles with optional filters for status, corridor, fuelType, lowFuelOnly (<=25%), or text query.',
    parameters: {
      type: 'OBJECT',
      properties: {
        status: { type: 'STRING', description: 'One of all, active, alert, idle, offline' },
        corridor: { type: 'STRING', description: 'One of ALL, NH-48, NH-44, NH-16' },
        fuelType: { type: 'STRING', description: 'Diesel or EV' },
        lowFuelOnly: { type: 'BOOLEAN', description: 'True to return only vehicles with fuelLevel <= 25%' },
        query: { type: 'STRING', description: 'Free-text plate, driver, or model match' },
      },
    },
  },
  {
    name: 'get_vehicle',
    description: 'Fetch detailed live telemetry and active DTCs for a specific vehicle by plate or ID.',
    parameters: {
      type: 'OBJECT',
      properties: {
        plate: { type: 'STRING', description: 'Registration plate (e.g. KA-01-AG-9034) or vehicle ID' },
      },
      required: ['plate'],
    },
  },
  {
    name: 'get_active_faults',
    description:
      'Query OBD-II diagnostic trouble codes (DTCs) across the fleet, optionally filtered by severity or workflowState.',
    parameters: {
      type: 'OBJECT',
      properties: {
        severity: { type: 'STRING', description: 'all, critical, warning, or info' },
        workflowState: { type: 'STRING', description: 'all, open, scheduled, or resolved' },
      },
    },
  },
  {
    name: 'compare_cost_per_km',
    description:
      'Compute live Diesel vs Commercial EV average cost per kilometer (INR/km), savings percentage, and highest-cost unit.',
    parameters: {
      type: 'OBJECT',
      properties: {},
    },
  },
  {
    name: 'corridor_summary',
    description:
      'Get operational summary (unit counts, active/idle/alert breakdown, average speed, open DTCs) for NH-48, NH-44, NH-16, or ALL.',
    parameters: {
      type: 'OBJECT',
      properties: {
        corridor: { type: 'STRING', description: 'NH-48, NH-44, NH-16, or ALL' },
      },
    },
  },
];

export function createAiTools(store) {
  return {
    async list_vehicles({ status, corridor, fuelType, lowFuelOnly, query } = {}) {
      let list = await store.listVehicles({ status, corridor, q: query });
      if (fuelType) {
        const ft = fuelType.toLowerCase();
        list = list.filter((v) => v.fuelType.toLowerCase() === ft);
      }
      if (lowFuelOnly) {
        list = list.filter((v) => v.fuelLevel <= 25).sort((a, b) => a.fuelLevel - b.fuelLevel);
      }
      const vehicles = list.map((v) => ({
        id: v.id,
        plate: v.plate,
        model: v.model,
        category: v.category,
        fuelType: v.fuelType,
        corridor: v.corridor,
        route: v.route,
        status: v.status,
        speed: v.speed,
        fuelLevel: v.fuelLevel,
        engineTemp: v.engineTemp,
        costPerKm: v.costPerKm,
        driver: v.driver,
        driverScore: v.driverScore,
        tirePressurePsi: v.tirePressurePsi,
        dtcCount: v.dtcs.length,
      }));
      return {
        count: vehicles.length,
        vehicles,
        plates: vehicles.map((v) => v.plate),
      };
    },

    async get_vehicle({ plate } = {}) {
      const vehicle = await store.getVehicle(plate);
      if (!vehicle) {
        return { found: false, error: `Vehicle "${plate}" not found`, plates: [] };
      }
      return {
        found: true,
        vehicle,
        plates: [vehicle.plate],
      };
    },

    async get_active_faults({ severity, workflowState } = {}) {
      const alerts = await store.listAlerts({ severity, workflowState });
      const filtered = workflowState ? alerts : alerts.filter((a) => a.workflowState !== 'resolved');
      const plates = Array.from(new Set(filtered.map((a) => a.plate)));
      return {
        count: filtered.length,
        faults: filtered,
        plates,
      };
    },

    async compare_cost_per_km() {
      const [analytics, vehicles] = await Promise.all([store.getAnalytics(), store.listVehicles()]);
      const highestCostUnit = [...vehicles].sort((a, b) => b.costPerKm - a.costPerKm)[0] || null;
      return {
        ...analytics.costComparison,
        highestCostUnit: highestCostUnit
          ? {
              plate: highestCostUnit.plate,
              fuelType: highestCostUnit.fuelType,
              costPerKm: highestCostUnit.costPerKm,
              corridor: highestCostUnit.corridor,
            }
          : null,
        plates: highestCostUnit ? [highestCostUnit.plate] : [],
      };
    },

    async corridor_summary({ corridor = 'ALL' } = {}) {
      const target = String(corridor || 'ALL').toUpperCase();
      const [vehicles, alerts] = await Promise.all([store.listVehicles(), store.listAlerts()]);
      const corridorIds = ['NH-48', 'NH-44', 'NH-16'].includes(target)
        ? [target]
        : ['NH-48', 'NH-44', 'NH-16'];

      const summaries = corridorIds.map((id) => {
        const units = vehicles.filter((v) => v.corridor === id);
        const active = units.filter((v) => v.status === 'active').length;
        const idle = units.filter((v) => v.status === 'idle').length;
        const alertUnits = units.filter((v) => v.status === 'alert').length;
        const moving = units.filter((v) => v.speed > 0);
        const avgSpeed = moving.length
          ? Math.round(moving.reduce((s, v) => s + v.speed, 0) / moving.length)
          : 0;
        const openDtcs = alerts.filter(
          (a) => a.corridor === id && a.workflowState !== 'resolved'
        ).length;
        return {
          corridor: id,
          totalUnits: units.length,
          active,
          idle,
          alertUnits,
          avgSpeedKmh: avgSpeed,
          openDtcs,
          units: units.map((u) => ({
            plate: u.plate,
            status: u.status,
            speed: u.speed,
            fuelLevel: u.fuelLevel,
            route: u.route,
          })),
        };
      });

      const plates =
        corridorIds.length === 1
          ? summaries[0].units.map((u) => u.plate)
          : [];

      return {
        corridor: target,
        summaries,
        plates,
      };
    },
  };
}
