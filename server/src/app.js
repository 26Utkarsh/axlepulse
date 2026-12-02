import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import { createMemoryStore } from './store/memoryStore.js';
import { createWsGateway } from './ws/gateway.js';
import { registerFleetRoutes } from './routes/fleet.js';
import { registerAssistantRoutes } from './routes/assistant.js';
import { createTelemetrySimulator } from './services/simulator.js';

export async function buildApp({
  store = createMemoryStore(),
  corsOrigin = '*',
  startSimulator = false,
  simulatorIntervalMs = 2500,
  logger = false,
} = {}) {
  const app = Fastify({ logger });

  await app.register(cors, {
    origin: corsOrigin === '*' ? true : corsOrigin.split(',').map((s) => s.trim()),
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
  });

  await app.register(rateLimit, {
    global: false,
  });

  await app.register(websocket);

  const { broadcast } = createWsGateway(app, { store });

  registerFleetRoutes(app, { store, broadcast });
  registerAssistantRoutes(app, { store });

  const simulator = createTelemetrySimulator({
    store,
    onBroadcast: broadcast,
    intervalMs: simulatorIntervalMs,
  });

  if (startSimulator) {
    simulator.start();
    app.addHook('onClose', async () => {
      simulator.stop();
    });
  }

  return { app, store, simulator, broadcast };
}
