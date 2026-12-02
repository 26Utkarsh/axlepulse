import 'dotenv/config';
import pg from 'pg';
import { buildApp } from './app.js';
import { runMigrationsAndSeed } from './db/migrate.js';
import { createPgStore } from './store/pgStore.js';
import { createMemoryStore } from './store/memoryStore.js';

const { Pool } = pg;

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '0.0.0.0';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const SIMULATOR_INTERVAL_MS = Number(process.env.SIMULATOR_INTERVAL_MS || 2500);

async function bootstrap() {
  let store;
  let pool = null;

  if (process.env.DATABASE_URL) {
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    await runMigrationsAndSeed(pool);
    store = createPgStore(pool);
    console.log('[server] Connected to PostgreSQL and applied migrations');
  } else {
    store = createMemoryStore();
    console.warn('[server] DATABASE_URL not set; running with in-memory store');
  }

  const { app } = await buildApp({
    store,
    corsOrigin: CORS_ORIGIN,
    startSimulator: true,
    simulatorIntervalMs: SIMULATOR_INTERVAL_MS,
    logger: true,
  });

  const shutdown = async () => {
    await app.close();
    if (pool) await pool.end();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await app.listen({ port: PORT, host: HOST });
}

bootstrap().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
