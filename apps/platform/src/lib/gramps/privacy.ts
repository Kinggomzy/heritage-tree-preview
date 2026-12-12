import type { TreeRole } from './broker';
import { canViewPrivateRecords } from '@/lib/auth/capabilities';

type PrivacyRecord = Record<string, unknown>;

export function isPrivateRecord(record: PrivacyRecord): boolean {
  return record.private === true || record.is_private === true || record.privacy === 'private';
}

export function canReadRecord(role: TreeRole, record: PrivacyRecord): boolean {
  return !isPrivateRecord(record) || canViewPrivateRecords(role);
}

export function visibleRecords<T extends PrivacyRecord>(role: TreeRole, records: T[]): T[] {
  return canViewPrivateRecords(role)
    ? records
    : records.filter((record) => !isPrivateRecord(record));
}
