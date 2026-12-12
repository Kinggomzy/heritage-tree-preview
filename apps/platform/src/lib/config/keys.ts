import { createHash, hkdfSync } from 'node:crypto';

/** Derives an independent 256-bit key per purpose from one configured secret. */
export function derivedKey(secret: string, purpose: string): Buffer {
  return Buffer.from(hkdfSync('sha256', secret, 'familytree', purpose, 32));
}

/** Key used by sealed values written before per-purpose derivation (`v1`). */
export function legacyKey(secret: string): Buffer {
  return createHash('sha256').update(secret).digest();
}
