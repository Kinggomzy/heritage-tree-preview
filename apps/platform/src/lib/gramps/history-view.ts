import { dateLabel, type GenealogyDate } from './dates';
import {
  historyClasses,
  type GrampsObjectChange,
  type GrampsTransaction,
  type HistoryChange,
  type HistoryEntry,
} from './history';

const omitted = new Set([
  '_class',
  'handle',
  'change',
  'sortval',
  'birth_ref_index',
  'death_ref_index',
]);
const labels: Record<string, string> = {
  primary_name: 'Primary name',
  first_name: 'Given name',
  surname_list: 'Surnames',
  surname: 'Surname',
  alternate_names: 'Other names',
  gramps_id: 'Archive reference',
  private: 'Private record',
  event_ref_list: 'Events',
  citation_list: 'Citations',
  note_list: 'Notes',
  tag_list: 'Tags',
  media_list: 'Photos and documents',
  parent_family_list: 'Parent families',
  family_list: 'Families',
  father_handle: 'Father',
  mother_handle: 'Mother',
  child_ref_list: 'Children',
  ref: 'Linked record',
  attribute_list: 'Attributes',
  address_list: 'Addresses',
  urls: 'Links',
  date: 'Date',
  value: 'Value',
  type: 'Type',
  desc: 'Description',
  text: 'Text',
  description: 'Description',
  mrel: 'Relationship to mother',
  frel: 'Relationship to father',
};
function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
function name(value: unknown) {
  const item = object(value);
  return item
    ? [
        item.first_name,
        ...(Array.isArray(item.surname_list)
          ? item.surname_list.map((s) => object(s)?.surname)
          : []),
      ]
        .filter((v) => typeof v === 'string' && v)
        .join(' ')
    : '';
}
export function revisionLabel(kind: string, value: unknown) {
  const data = object(value);
  if (!data) return `${kind} record`;
  const title =
    name(data.primary_name) ||
    data.title ||
    data.description ||
    data.desc ||
    name(data.name) ||
    (typeof data.name === 'string' ? data.name : '') ||
    data.page ||
    data.gramps_id;
  return typeof title === 'string' && title.trim() ? title.slice(0, 240) : `${kind} record`;
}
function actor(value: unknown) {
  const item = object(value);
  const username =
    typeof value === 'string' ? value : typeof item?.name === 'string' ? item.name : '';
  const service = username.startsWith('platform_') || item?.full_name === 'Platform tree service';
  return {
    actor: service
      ? 'Genealogy service'
      : typeof item?.full_name === 'string' && item.full_name
        ? item.full_name
        : username || 'User unavailable',
    serviceActor: service,
  };
}
function timestamp(value: unknown) {
  const date = typeof value === 'number' ? new Date(value * 1000) : null;
  return date && Number.isFinite(date.getTime()) ? date.toISOString() : null;
}
export function historyEntry(value: GrampsTransaction): HistoryEntry {
  const supported = (value.changes || []).filter(
    (c) => c.obj_class && Object.hasOwn(historyClasses, c.obj_class),
  );
  const kinds = [...new Set(supported.map((c) => c.obj_class))];
  const actions = [...new Set(supported.map((c) => c.trans_type))];
  const fallback =
    kinds.length === 1 && actions.length === 1
      ? `${['Added', 'Updated', 'Deleted'][actions[0] ?? -1] || 'Changed'} ${kinds[0]}`
      : 'Genealogy records changed';
  return {
    id: value.id,
    description: value.description || fallback,
    timestamp: timestamp(value.timestamp),
    ...actor(value.connection?.user),
    changeCount: (value.changes || []).filter(
      (c) => c.obj_class && Object.hasOwn(historyClasses, c.obj_class),
    ).length,
  };
}
export function objectHistoryEntry(value: GrampsObjectChange): HistoryEntry {
  return {
    id: value.transaction_id ?? null,
    description: `${['Added', 'Updated', 'Deleted'][value.trans_type ?? -1] || 'Changed'} ${value.obj_class || 'record'}`,
    timestamp: timestamp(value.timestamp),
    ...actor(value.connection?.user),
    changeCount: 1,
  };
}
function readable(value: unknown, key: string): string {
  if (value === null || value === undefined || value === '') return 'Not recorded';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (key === 'gender' && typeof value === 'number')
    return ['Female', 'Male', 'Unknown'][value] || 'Other';
  if (key === 'confidence' && typeof value === 'number')
    return ['Very low', 'Low', 'Normal', 'High', 'Very high'][value] || String(value);
  if (typeof value === 'string' || typeof value === 'number') {
    const text = String(value);
    return text.length > 3000 ? `${text.slice(0, 3000)}… [truncated]` : text;
  }
  return 'Recorded value';
}
function flatten(
  value: unknown,
  path: string[] = [],
  result = new Map<string, string>(),
  depth = 0,
): Map<string, string> {
  const key = path.at(-1) || '';
  const data = object(value);
  if (data && data._class === 'Date') result.set(path.join('.'), dateLabel(data as GenealogyDate));
  else if (data && typeof data._class === 'string' && data._class.endsWith('Type'))
    result.set(
      path.join('.'),
      typeof data.string === 'string' && data.string
        ? data.string
        : `Standard option ${data.value}`,
    );
  else if (depth > 12) result.set(path.join('.'), 'Nested record');
  else if (Array.isArray(value)) {
    if (!value.length) result.set(path.join('.'), 'None');
    value.forEach((item, index) => flatten(item, [...path, String(index + 1)], result, depth + 1));
  } else if (data) {
    for (const [field, item] of Object.entries(data))
      if (!omitted.has(field)) flatten(item, [...path, field], result, depth + 1);
  } else if (path.length) result.set(path.join('.'), readable(value, key));
  return result;
}
export function revisionChanges(treeId: string, changes: GrampsObjectChange[]): HistoryChange[] {
  const recordLabels = new Map<string, string>();
  for (const change of changes)
    if (change.obj_handle)
      recordLabels.set(
        change.obj_handle,
        revisionLabel(change.obj_class || 'Record', change.new_data || change.old_data),
      );
  return changes
    .filter((change) => change.obj_class && Object.hasOwn(historyClasses, change.obj_class))
    .map((change) => {
      const kind = change.obj_class as keyof typeof historyClasses;
      const before = flatten(change.old_data),
        after = flatten(change.new_data);
      const keys = [...new Set([...before.keys(), ...after.keys()])].filter(
        (key) => before.get(key) !== after.get(key),
      );
      const value = (text: string | undefined) =>
        text
          ? recordLabels.get(text) ||
            (/^[a-f0-9]{24,40}$/i.test(text) ? `Linked record · ${text.slice(-8)}` : text)
          : 'Not recorded';
      const path = historyClasses[kind];
      return {
        kind,
        handle: change.obj_handle || '',
        label: revisionLabel(kind, change.new_data || change.old_data),
        action: ['Added', 'Updated', 'Deleted'][change.trans_type ?? -1] || 'Changed',
        path:
          path && kind !== 'Media' && change.trans_type !== 2 && change.obj_handle
            ? `/app/tree/${encodeURIComponent(treeId)}/${path}/${encodeURIComponent(change.obj_handle)}`
            : null,
        fields: keys.slice(0, 120).map((key) => ({
          label: key
            .split('.')
            .map((part) => labels[part] || part.replaceAll('_', ' '))
            .join(' → '),
          before: value(before.get(key)),
          after: value(after.get(key)),
        })),
        truncated: keys.length > 120,
      };
    });
}
