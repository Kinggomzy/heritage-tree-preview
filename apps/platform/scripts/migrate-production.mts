import { spawn } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { Pool } from 'pg';

if (process.env.NODE_ENV !== 'production')
  throw new Error(
    'Production migrations require NODE_ENV=production and the intended database URL.',
  );
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
const lock = await pool.connect();
let acquired = false;
async function run(args: string[]) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, ['--import', './scripts/seed-loader.mjs', ...args], {
      stdio: ['ignore', 'inherit', 'inherit'],
      env: { ...process.env, PAYLOAD_MIGRATING: 'true' },
    });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`Migration process failed (${signal || code}).`));
    });
  });
}

try {
  const result = await lock.query<{ acquired: boolean }>(
    "SELECT pg_try_advisory_lock(hashtext('genealogy-production-migrations')) AS acquired",
  );
  acquired = result.rows[0].acquired;
  if (!acquired) throw new Error('Another production migration is already running.');
  const objects = await lock.query<{ cms: string | null; history: string | null }>(
    "SELECT to_regclass('public.users')::text AS cms, to_regclass('public.payload_migrations')::text AS history",
  );
  const { cms, history } = objects.rows[0];
  if (history) {
    const batches = await lock.query<{ batch: number }>(
      'SELECT batch FROM public.payload_migrations',
    );
    if (batches.rows.some((row) => row.batch === -1))
      throw new Error(
        'Development schema push detected. Use a fresh production database or a separately reviewed baseline migration.',
      );
    if (cms && !batches.rows.some((row) => row.batch > 0))
      throw new Error(
        'Existing CMS tables have no production migration baseline. Refusing automatic adoption.',
      );
  } else if (cms) {
    throw new Error('Existing CMS tables have no migration history. Refusing automatic adoption.');
  }

  const names = (await readdir(new URL('../src/migrations/', import.meta.url)))
    .filter((name) => /^\d+_.+\.ts$/.test(name))
    .map((name) => name.slice(0, -3));
  if (!names.length) throw new Error('No versioned CMS migrations are packaged.');
  await run(['scripts/migrate-auth.mts', '--apply']);
  await run(['./node_modules/payload/bin.js', '--disable-transpile', 'migrate']);
  const applied = await lock.query<{ name: string }>(
    'SELECT name FROM public.payload_migrations WHERE batch > 0 AND name = ANY($1::text[])',
    [names],
  );
  if (names.some((name) => !applied.rows.some((row) => row.name === name)))
    throw new Error('Not all packaged CMS migrations were recorded as applied.');
  console.log('Better Auth and all packaged CMS migrations completed.');
} finally {
  if (acquired)
    await lock.query("SELECT pg_advisory_unlock(hashtext('genealogy-production-migrations'))");
  lock.release();
  await pool.end();
}
