import { createHash } from 'node:crypto';
import type { TreeAccess } from './broker';

export type ServiceCredentials = { username: string; password: string };
export type TreeServiceCredentials = { owner: ServiceCredentials; public: ServiceCredentials };
const credentials = new WeakMap<TreeAccess, ServiceCredentials>();
const sessions = new Map<string, { expires: number; token: Promise<string> }>();
let loginQueue: Promise<unknown> = Promise.resolve();
let nextLoginAt = 0;

// Keep plaintext credentials off objects that could be serialized into responses.
export function registerTreeServiceCredentials(access: TreeAccess, value: ServiceCredentials) {
  credentials.set(access, value);
}
export function serviceCredentialsFor(access: TreeAccess) {
  return credentials.get(access);
}
export function parseTreeServiceCredentials(value: string): TreeServiceCredentials {
  const parsed = JSON.parse(value) as TreeServiceCredentials;
  for (const account of [parsed.owner, parsed.public])
    if (
      !account ||
      typeof account.username !== 'string' ||
      !account.username ||
      typeof account.password !== 'string' ||
      !account.password
    )
      throw new Error('TREE_BROKER_NOT_READY');
  return parsed;
}
function sessionKey(value: ServiceCredentials, apiUrl: string) {
  return createHash('sha256')
    .update(`${apiUrl}\0${value.username}\0${value.password}`)
    .digest('hex');
}
export function forgetServiceSession(value: ServiceCredentials, apiUrl: string) {
  sessions.delete(sessionKey(value, apiUrl));
}
export function tokenClaims(token: string): {
  tree?: string;
  exp?: number;
  permissions?: string[];
} {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
  } catch {
    throw new Error('Gramps returned an invalid service session.');
  }
}
export function serviceAccessToken(
  value: ServiceCredentials,
  apiUrl = process.env.GRAMPS_API_URL,
): Promise<string> {
  if (!apiUrl) throw new Error('GRAMPS_API_URL is not configured.');
  const key = sessionKey(value, apiUrl);
  const cached = sessions.get(key);
  if (cached && cached.expires > Date.now()) return cached.token;
  const entry = { expires: Date.now() + 300_000, token: Promise.resolve('') };
  const pending = loginQueue
    .catch(() => undefined)
    .then(async () => {
      const delay = nextLoginAt - Date.now();
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
      nextLoginAt = Date.now() + 1100;
      const response = await fetch(`${apiUrl}/api/token/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(value),
        cache: 'no-store',
      });
      if (!response.ok) throw new Error(`Gramps service login failed: ${response.status}`);
      const result = (await response.json()) as { access_token?: string };
      if (!result.access_token) throw new Error('Gramps returned no service access token.');
      const claims = tokenClaims(result.access_token);
      entry.expires = Math.min(
        Date.now() + 300_000,
        typeof claims.exp === 'number' ? claims.exp * 1000 - 30_000 : Date.now() + 30_000,
      );
      return result.access_token;
    });
  loginQueue = pending.then(
    () => undefined,
    () => undefined,
  );
  entry.token = pending.catch((error) => {
    sessions.delete(key);
    throw error;
  });
  for (const [oldKey, item] of sessions) if (item.expires <= Date.now()) sessions.delete(oldKey);
  if (sessions.size >= 100) sessions.delete(sessions.keys().next().value!);
  sessions.set(key, entry);
  return entry.token;
}
