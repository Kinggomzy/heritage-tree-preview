export type HistoryOptions = {
  includeOld?: boolean;
  includeNew?: boolean;
  page?: number;
  pageSize?: number;
  beforeId?: number;
  afterId?: number;
  sort?: 'id' | '-id';
};

export type GrampsTransaction = {
  id: number;
  timestamp?: number;
  user?: string;
  description?: string;
  connection?: { user?: unknown };
  changes?: GrampsObjectChange[];
  [key: string]: unknown;
};

export type GrampsObjectChange = {
  id?: number;
  transaction_id?: number | null;
  obj_class?: string;
  obj_handle?: string;
  trans_type?: number;
  timestamp?: number;
  connection?: { user?: unknown };
  old_data?: Record<string, unknown> | null;
  new_data?: Record<string, unknown> | null;
};

export const historyClasses = {
  Person: 'people',
  Family: 'families',
  Event: 'records/event',
  Place: 'records/place',
  Source: 'records/source',
  Citation: 'records/citation',
  Media: 'media',
  Note: null,
  Tag: null,
  Repository: null,
} as const;
export type HistoryClass = keyof typeof historyClasses;
export type HistoryEntry = {
  id: number | null;
  description: string;
  timestamp: string | null;
  actor: string;
  serviceActor: boolean;
  changeCount: number;
};
export type HistoryField = { label: string; before: string; after: string };
export type HistoryChange = {
  kind: string;
  handle: string;
  label: string;
  action: string;
  path: string | null;
  fields: HistoryField[];
  truncated: boolean;
};
export type HistoryDetail = HistoryEntry & {
  changes: HistoryChange[];
  canUndo: boolean;
  undoJob?: UndoJob;
};
export type UndoPreview = {
  count: number;
  canUndo: boolean;
  conflicts: Array<{ kind: string; label: string; reason: string }>;
  ticket?: string;
};
export type UndoJob = { state: 'processing' | 'complete' | 'uncertain' | 'failed'; ticket: string };

export function historyPath(options: HistoryOptions = {}) {
  const params = new URLSearchParams();
  if (options.includeOld) params.set('old', 'true');
  if (options.includeNew) params.set('new', 'true');
  if (options.page) params.set('page', String(options.page));
  if (options.pageSize) params.set('pagesize', String(options.pageSize));
  if (options.beforeId !== undefined) params.set('before_id', String(options.beforeId));
  if (options.afterId !== undefined) params.set('after_id', String(options.afterId));
  if (options.sort) params.set('sort', options.sort);
  const query = params.toString();
  return `/api/transactions/history/${query ? `?${query}` : ''}`;
}
