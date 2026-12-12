export type GrampsBackup = { id: string; created?: string; [key: string]: unknown };

export type RestoreOptions = {
  dryRun?: boolean;
  includeData?: boolean;
  includeTreeSettings?: boolean;
  includeUsers?: boolean;
};

export function restorePath(backupId: string, options: RestoreOptions = {}) {
  const params = new URLSearchParams();
  if (options.dryRun) params.set('dry_run', 'true');
  if (options.includeData !== undefined) params.set('data', String(options.includeData));
  if (options.includeTreeSettings !== undefined)
    params.set('tree_settings', String(options.includeTreeSettings));
  params.set('users', String(options.includeUsers === true));
  const query = params.toString();
  return `/api/backups/${encodeURIComponent(backupId)}/restore${query ? `?${query}` : ''}`;
}
