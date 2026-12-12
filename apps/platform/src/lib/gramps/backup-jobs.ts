import type { TreeAccess } from './broker';
import { openTreeCredential, sealTreeCredential } from './credentials';

export type BackupAction = 'create' | 'preview' | 'restore';
type Reference = {
  action: BackupAction;
  backupId?: string;
  uploadHash?: string;
  includeSettings?: boolean;
  taskId?: string;
  complete?: boolean;
};
type Ticket = Reference & {
  purpose: 'backup-job-v1';
  userId: string;
  treeId: string;
  expires: number;
};
export type BackupSummary = {
  changes: Record<string, Record<string, number>>;
  missingMedia: number;
  settingsChanged: boolean;
  searchIndexPending: boolean;
};
export type StoredBackup = {
  id: string;
  size: number;
  restorable: boolean;
  created: string | null;
};
export function backupTicket(access: TreeAccess, reference: Reference) {
  return sealTreeCredential(
    JSON.stringify({
      ...reference,
      purpose: 'backup-job-v1',
      userId: access.userId,
      treeId: access.productTreeId,
      expires: Date.now() + 3_600_000,
    }),
  );
}
export function readBackupTicket(access: TreeAccess, value: string): Ticket {
  if (!value || value.length > 4096) throw new Error('INVALID_BACKUP_TICKET');
  const ticket = JSON.parse(openTreeCredential(value)) as Ticket;
  if (
    ticket.purpose !== 'backup-job-v1' ||
    ticket.userId !== access.userId ||
    ticket.treeId !== access.productTreeId ||
    !Number.isFinite(ticket.expires) ||
    ticket.expires < Date.now() ||
    !['create', 'preview', 'restore'].includes(ticket.action)
  )
    throw new Error('INVALID_BACKUP_TICKET');
  if (ticket.taskId && !/^[a-f0-9-]{36}$/.test(ticket.taskId))
    throw new Error('INVALID_BACKUP_TICKET');
  if (ticket.uploadHash && !/^[a-f0-9]{64}$/.test(ticket.uploadHash))
    throw new Error('INVALID_BACKUP_TICKET');
  if (ticket.action !== 'create' && Boolean(ticket.backupId) === Boolean(ticket.uploadHash))
    throw new Error('INVALID_BACKUP_TICKET');
  return ticket;
}
export function storedBackup(value: Record<string, unknown>): StoredBackup {
  if (typeof value.id !== 'string' || !value.id || value.id.length > 200)
    throw new Error('The backup service returned no archive identifier.');
  const manifest = value.manifest as { created?: unknown } | undefined;
  return {
    id: value.id,
    size: typeof value.size === 'number' ? value.size : 0,
    restorable: value.restorable === true,
    created: typeof manifest?.created === 'string' ? manifest.created : null,
  };
}
export function backupSummary(value: Record<string, unknown>): BackupSummary {
  const data = value.data as Record<string, unknown> | undefined;
  if (!data || typeof data !== 'object')
    throw new Error('The restore service returned no data summary.');
  const changes: BackupSummary['changes'] = {};
  for (const category of ['to_add', 'to_update', 'to_delete', 'unchanged']) {
    changes[category] = {};
    const counts = data[category];
    if (counts && typeof counts === 'object')
      for (const [key, count] of Object.entries(counts))
        if (typeof count === 'number' && Number.isFinite(count) && count >= 0)
          changes[category][key] = count;
  }
  return {
    changes,
    missingMedia: Array.isArray(value.missing_media) ? value.missing_media.length : 0,
    settingsChanged: (value.tree_settings as { changed?: unknown } | undefined)?.changed === true,
    searchIndexPending:
      (Array.isArray(value.index_tasks) && value.index_tasks.length > 0) ||
      (Array.isArray(data.index_tasks) && data.index_tasks.length > 0),
  };
}
export function backupOutcome(
  access: TreeAccess,
  reference: Reference,
  value: Record<string, unknown>,
) {
  const task = value.task as { id?: unknown } | undefined;
  if (typeof task?.id === 'string' && /^[a-f0-9-]{36}$/.test(task.id))
    return {
      state: 'processing' as const,
      ticket: backupTicket(access, { ...reference, taskId: task.id }),
    };
  if (value.task) throw new Error('The backup service returned an invalid task reference.');
  return {
    state: 'complete' as const,
    ticket: backupTicket(access, { ...reference, taskId: undefined, complete: true }),
    ...(reference.action === 'create'
      ? { backup: storedBackup(value) }
      : { summary: backupSummary(value) }),
  };
}
