export const evidenceFields = {
  source: [
    { key: 'author', label: 'Author or creator' },
    { key: 'pubinfo', label: 'Publication information' },
    { key: 'abbrev', label: 'Abbreviation' },
  ],
  event: [{ key: 'type', label: 'Event type' }],
  place: [
    { key: 'place_type', label: 'Place type' },
    { key: 'code', label: 'Place code' },
    { key: 'lat', label: 'Latitude' },
    { key: 'long', label: 'Longitude' },
    { key: 'lang', label: 'Name language' },
  ],
  citation: [],
} as const;
export type EvidenceKind = keyof typeof evidenceFields;
export const evidenceLabels = {
  source: 'Source title',
  event: 'Event description',
  place: 'Place name',
  citation: 'Page or reference',
} as const;
export function evidenceLabel(record: Record<string, unknown>, type: string): string {
  const value =
    type === 'place'
      ? (record.name as { value?: string } | undefined)?.value || record.title
      : type === 'source'
        ? record.title
        : type === 'event'
          ? record.description
          : record.page;
  return typeof value === 'string' ? value : '';
}
export function evidenceText(record: Record<string, unknown>, key: string): string {
  if (key === 'lang') return (record.name as { lang?: string } | undefined)?.lang || '';
  const value = record[key];
  if (typeof value === 'string') return value;
  return typeof value === 'object' && value && 'string' in value ? String(value.string || '') : '';
}
