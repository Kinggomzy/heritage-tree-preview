import { randomUUID } from 'node:crypto';

const DEFAULT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const DEFAULT_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

export type MediaUploadPolicy = {
  maxBytes: number;
  allowedMimeTypes: readonly string[];
};

export type ValidatedMediaUpload = {
  filename: string;
  mimeType: string;
  size: number;
};

export function mediaUploadPolicy(env = process.env): MediaUploadPolicy {
  const maxBytes = Number(env.MEDIA_MAX_UPLOAD_BYTES ?? DEFAULT_MAX_UPLOAD_BYTES);
  const allowedMimeTypes = (env.MEDIA_ALLOWED_MIME_TYPES ?? DEFAULT_ALLOWED_MIME_TYPES.join(','))
    .split(',')
    .map((type) => type.trim().toLowerCase())
    .filter(Boolean);
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0)
    throw new Error('MEDIA_MAX_UPLOAD_BYTES must be a positive integer.');
  if (!allowedMimeTypes.length)
    throw new Error('MEDIA_ALLOWED_MIME_TYPES must contain at least one type.');
  return { maxBytes, allowedMimeTypes };
}

export function validateMediaUpload(
  file: Pick<File, 'name' | 'size' | 'type'>,
  policy = mediaUploadPolicy(),
): ValidatedMediaUpload {
  const mimeType = file.type.toLowerCase();
  if (!policy.allowedMimeTypes.includes(mimeType))
    throw new Error('This file type is not permitted.');
  if (!Number.isSafeInteger(file.size) || file.size <= 0)
    throw new Error('Choose a non-empty file to upload.');
  if (file.size > policy.maxBytes)
    throw new Error(`The file exceeds the ${policy.maxBytes}-byte upload limit.`);
  return { filename: sanitizeFilename(file.name), mimeType, size: file.size };
}

const signatures: Record<string, (bytes: Uint8Array) => boolean> = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => [0x89, 0x50, 0x4e, 0x47].every((byte, i) => b[i] === byte),
  'image/webp': (b) =>
    String.fromCharCode(...b.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...b.slice(8, 12)) === 'WEBP',
  'application/pdf': (b) => String.fromCharCode(...b.slice(0, 5)) === '%PDF-',
};

/** The declared MIME type is client-chosen, so confirm the leading bytes agree. */
export async function assertContentMatches(file: Blob) {
  const matches = signatures[file.type.toLowerCase()];
  if (!matches) return;
  if (!matches(new Uint8Array(await file.slice(0, 12).arrayBuffer())))
    throw new Error('The file type does not match its contents.');
}

export function sanitizeFilename(filename: string) {
  const sanitized = filename
    .normalize('NFKC')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  return sanitized || 'upload';
}

/** Stable logical keys make an eventual R2/S3 migration independent of Gramps object handles. */
export function createMediaStorageKey(treeId: string, filename: string) {
  return `trees/${encodeURIComponent(treeId)}/media/${randomUUID()}-${sanitizeFilename(filename)}`;
}
