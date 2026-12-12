import { getMigrations } from 'better-auth/db/migration';
import { auth, authPool } from '../src/lib/auth/server.ts';

const lock = await authPool.connect();
try {
  await lock.query("SELECT pg_advisory_lock(hashtext('genealogy-better-auth-migration'))");
  const plan = await getMigrations(auth.options);
  console.log('Better Auth schema plan', {
    createTables: plan.toBeCreated.map((table) => table.table),
    addColumns: plan.toBeAdded.map((table) => ({
      table: table.table,
      columns: Object.keys(table.fields),
    })),
    addIndexes: plan.toBeAddedIndexes.map((index) => index.name),
  });
  if (plan.schemaProblems.length || plan.unsafeChanges.length)
    throw new Error(
      `Auth schema requires manual review: ${[...plan.schemaProblems, ...plan.unsafeChanges].join('; ')}`,
    );
  if (process.argv.includes('--apply')) {
    await plan.runMigrations();
    console.log('Better Auth schema migration completed.');
  } else console.log('Read-only plan. Run auth:migrate to apply these additive migrations.');
} finally {
  await lock.query("SELECT pg_advisory_unlock(hashtext('genealogy-better-auth-migration'))");
  lock.release();
  await authPool.end();
}
