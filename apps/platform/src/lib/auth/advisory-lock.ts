import { authPool } from './server';

/** Nonblocking cross-process lock. Never hold pooled connections in a wait queue. */
export async function withAdvisoryLock<T>(
  key: string,
  busyError: string,
  operation: () => Promise<T>,
): Promise<T> {
  const connection = await authPool.connect();
  let locked = false;
  let released = false;
  try {
    const result = await connection.query<{ locked: boolean }>(
      'SELECT pg_try_advisory_lock(hashtext($1)) AS locked',
      [key],
    );
    locked = result.rows[0].locked;
    if (!locked) throw new Error(busyError);
    return await operation();
  } finally {
    if (locked) {
      try {
        await connection.query('SELECT pg_advisory_unlock(hashtext($1))', [key]);
      } catch {
        connection.release(true);
        released = true;
      }
    }
    if (!released) connection.release();
  }
}
