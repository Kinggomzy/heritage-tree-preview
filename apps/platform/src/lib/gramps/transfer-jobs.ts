import { createHmac, timingSafeEqual } from 'node:crypto';
import { derivedKey } from '../config/keys.ts';
import type { TreeAccess } from './broker';

export type TransferAction = 'preview' | 'import' | 'export';
type Reference = { action: TransferAction; fileHash?: string } & (
  | { stage: 'task'; taskId: string }
  | { stage: 'complete' }
  | { stage: 'download'; filename: string }
);
type Ticket = Reference & { userId: string; treeId: string; expires: number };
export type TransferSummary = {
  counts: Record<string, number>;
  messages: string[];
  searchIndexPending: boolean;
};
export const gedcomFilename =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.ged(?:\.gz)?$/;

function sign(value: string) {
  const secret = process.env.GRAMPS_BROKER_KEY;
  if (!secret) throw new Error('Transfer signing is not configured.');
  return createHmac('sha256', derivedKey(secret, 'transfer-ticket'))
    .update(`gedcom-transfer-v1.${value}`)
    .digest();
}
export function issueTransferTicket(access: TreeAccess, reference: Reference) {
  const value = Buffer.from(
    JSON.stringify({
      ...reference,
      userId: access.userId,
      treeId: access.productTreeId,
      expires: Date.now() + 3_600_000,
    }),
  ).toString('base64url');
  return `${value}.${sign(value).toString('base64url')}`;
}
export function readTransferTicket(access: TreeAccess, value: string): Ticket {
  if (value.length > 4096) throw new Error('INVALID_TRANSFER_TICKET');
  const parts = value.split('.');
  if (parts.length !== 2) throw new Error('INVALID_TRANSFER_TICKET');
  const expected = sign(parts[0]);
  const actual = Buffer.from(parts[1], 'base64url');
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
    throw new Error('INVALID_TRANSFER_TICKET');
  const ticket = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as Ticket;
  if (
    ticket.userId !== access.userId ||
    ticket.treeId !== access.productTreeId ||
    !Number.isFinite(ticket.expires) ||
    ticket.expires < Date.now() ||
    !['preview', 'import', 'export'].includes(ticket.action)
  )
    throw new Error('INVALID_TRANSFER_TICKET');
  if (ticket.stage === 'task' && /^[a-f0-9-]{36}$/.test(ticket.taskId)) return ticket;
  if (
    ticket.stage === 'download' &&
    ticket.action === 'export' &&
    gedcomFilename.test(ticket.filename)
  )
    return ticket;
  if (ticket.stage === 'complete' && ticket.action !== 'export') return ticket;
  throw new Error('INVALID_TRANSFER_TICKET');
}
export function transferSummary(result: Record<string, unknown>): TransferSummary {
  const keys = [
    'people',
    'families',
    'events',
    'places',
    'sources',
    'citations',
    'media',
    'notes',
    'repositories',
    'tags',
  ];
  const counts: Record<string, number> = {};
  for (const key of keys)
    if (typeof result[key] === 'number' && Number.isFinite(result[key]) && Number(result[key]) >= 0)
      counts[key] = Number(result[key]);
  return {
    counts,
    messages: Array.isArray(result.messages)
      ? result.messages
          .filter((item): item is string => typeof item === 'string')
          .slice(0, 100)
          .map((message) => message.slice(0, 4000))
      : [],
    searchIndexPending: Array.isArray(result.index_tasks) && result.index_tasks.length > 0,
  };
}
export function transferOutcome(
  access: TreeAccess,
  action: TransferAction,
  result: Record<string, unknown>,
  fileHash?: string,
) {
  const task = result.task as { id?: unknown } | undefined;
  if (typeof task?.id === 'string' && /^[a-f0-9-]{36}$/.test(task.id))
    return {
      state: 'processing' as const,
      ticket: issueTransferTicket(access, { action, stage: 'task', taskId: task.id, fileHash }),
    };
  if (result.task) throw new Error('The transfer service returned an invalid task reference.');
  if (action === 'export') {
    if (typeof result.file_name !== 'string' || !gedcomFilename.test(result.file_name))
      throw new Error('The exporter returned an invalid file reference.');
    return {
      state: 'complete' as const,
      ticket: issueTransferTicket(access, {
        action,
        stage: 'download',
        filename: result.file_name,
      }),
      summary: transferSummary(result),
      downloadable: true,
    };
  }
  const summary = transferSummary(result);
  if (!Object.keys(summary.counts).length)
    throw new Error('The import service returned no record summary.');
  return {
    state: 'complete' as const,
    ticket: issueTransferTicket(access, { action, stage: 'complete', fileHash }),
    summary,
  };
}
