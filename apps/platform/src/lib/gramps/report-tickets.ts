import { createHmac, timingSafeEqual } from 'node:crypto';
import { derivedKey } from '../config/keys.ts';
import type { TreeAccess } from './broker';

type ReportTicket = { treeId: string; userId: string; expires: number } & (
  | { kind: 'task'; taskId: string }
  | { kind: 'file'; filename: string }
);
type Reference = { kind: 'task'; taskId: string } | { kind: 'file'; filename: string };
export const fanFilename = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.svg$/;

function signature(payload: string) {
  const secret = process.env.GRAMPS_BROKER_KEY;
  if (!secret) throw new Error('Report signing is not configured.');
  return createHmac('sha256', derivedKey(secret, 'report-ticket'))
    .update(`fan-chart-report-v1.${payload}`)
    .digest();
}
export function issueReportTicket(access: TreeAccess, reference: Reference) {
  const payload = Buffer.from(
    JSON.stringify({
      ...reference,
      treeId: access.productTreeId,
      userId: access.userId,
      expires: Date.now() + 3_600_000,
    }),
  ).toString('base64url');
  return `${payload}.${signature(payload).toString('base64url')}`;
}
export function readReportTicket(access: TreeAccess, value: string): ReportTicket {
  if (value.length > 4096) throw new Error('INVALID_REPORT_TICKET');
  const parts = value.split('.');
  if (parts.length !== 2) throw new Error('INVALID_REPORT_TICKET');
  const expected = signature(parts[0]);
  const actual = Buffer.from(parts[1], 'base64url');
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
    throw new Error('INVALID_REPORT_TICKET');
  const ticket = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as ReportTicket;
  if (
    ticket.treeId !== access.productTreeId ||
    ticket.userId !== access.userId ||
    !Number.isFinite(ticket.expires) ||
    ticket.expires < Date.now()
  )
    throw new Error('INVALID_REPORT_TICKET');
  if (ticket.kind === 'file' && fanFilename.test(ticket.filename)) return ticket;
  if (ticket.kind === 'task' && /^[a-f0-9-]{36}$/.test(ticket.taskId)) return ticket;
  throw new Error('INVALID_REPORT_TICKET');
}
