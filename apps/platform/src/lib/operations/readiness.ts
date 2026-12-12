import { Pool } from 'pg';

import { requireSecret } from '../config/secrets';

type ReadinessState = {
  pool?: Pool;
  pending?: Promise<boolean>;
  last?: { ready: boolean; expires: number };
};
const shared = globalThis as typeof globalThis & { platformReadiness?: ReadinessState };
const state = (shared.platformReadiness ??= {});

async function dependenciesReady() {
  const connectionString = process.env.DATABASE_URL;
  const grampsUrl = process.env.GRAMPS_API_URL;
  if (!connectionString || !grampsUrl) return false;
  // A server with unusable secrets fails every signed request; report it unready.
  try {
    for (const name of ['PAYLOAD_SECRET', 'BETTER_AUTH_SECRET', 'GRAMPS_BROKER_KEY'])
      requireSecret(name);
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Invalid server secrets.');
    return false;
  }
  if (!state.pool) {
    state.pool = new Pool({
      connectionString,
      max: 1,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 1_000,
      statement_timeout: 1_000,
      query_timeout: 1_500,
      application_name: 'platform-readiness',
    });
    // Idle connection failures are reflected in the next probe, without leaking connection data.
    state.pool.on('error', () => {});
  }
  const database = state.pool.query('SELECT 1');
  const gramps = (async () => {
    const response = await fetch(new URL('/ready', grampsUrl), {
      cache: 'no-store',
      signal: AbortSignal.timeout(2_000),
      redirect: 'error',
    });
    if (!response.ok) return false;
    const body = await response.json();
    return body?.status === 'ready';
  })();
  const [db, native] = await Promise.allSettled([database, gramps]);
  return db.status === 'fulfilled' && native.status === 'fulfilled' && native.value === true;
}

/** Coalesce public probes so monitoring never creates a database/network request queue. */
export async function platformReady(): Promise<boolean> {
  if (state.last && state.last.expires > Date.now()) return state.last.ready;
  if (state.pending) return state.pending;
  state.pending = dependenciesReady()
    .catch(() => false)
    .then((ready) => {
      state.last = { ready, expires: Date.now() + (ready ? 10_000 : 3_000) };
      return ready;
    })
    .finally(() => {
      state.pending = undefined;
    });
  return state.pending;
}
