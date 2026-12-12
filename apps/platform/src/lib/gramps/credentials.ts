import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { derivedKey, legacyKey } from '../config/keys.ts';

function encryptionKey(version: 'v1' | 'v2'): Buffer {
  const secret = process.env.GRAMPS_BROKER_KEY;
  if (!secret) throw new Error('GRAMPS_BROKER_KEY is required to protect tree credentials.');
  return version === 'v1' ? legacyKey(secret) : derivedKey(secret, 'tree-credential');
}

export function sealTreeCredential(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey('v2'), iv, { authTagLength: 16 });
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [
    'v2',
    iv.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
    ciphertext.toString('base64url'),
  ].join('.');
}

export function openTreeCredential(sealed: string): string {
  const [version, iv, tag, ciphertext] = sealed.split('.');
  if ((version !== 'v1' && version !== 'v2') || !iv || !tag || !ciphertext)
    throw new Error('Invalid sealed tree credential.');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    encryptionKey(version),
    Buffer.from(iv, 'base64url'),
    {
      authTagLength: 16,
    },
  );
  const authTag = Buffer.from(tag, 'base64url');
  if (authTag.length !== 16) throw new Error('Invalid sealed tree credential.');
  decipher.setAuthTag(authTag);
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertext, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}
