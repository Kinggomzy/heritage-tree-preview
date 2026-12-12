export const personDetailSections = {
  alternate_names: {
    title: 'Other names',
    singular: 'name',
    fields: [
      { key: 'first_name', label: 'First name' },
      { key: 'surname', label: 'Primary surname' },
      {
        key: 'kind',
        label: 'Name type',
        hint: 'For example, Birth Name, Married Name or Also Known As',
      },
      { key: 'suffix', label: 'Suffix' },
      { key: 'nick', label: 'Nickname' },
    ],
  },
  attribute_list: {
    title: 'Attributes',
    singular: 'attribute',
    fields: [
      { key: 'kind', label: 'Attribute type', required: true },
      { key: 'value', label: 'Value', required: true },
    ],
  },
  address_list: {
    title: 'Addresses',
    singular: 'address',
    fields: [
      { key: 'street', label: 'Street' },
      { key: 'locality', label: 'Locality' },
      { key: 'city', label: 'City or town' },
      { key: 'county', label: 'County or district' },
      { key: 'state', label: 'State or region' },
      { key: 'postal', label: 'Postal code' },
      { key: 'country', label: 'Country' },
      { key: 'phone', label: 'Phone number' },
    ],
  },
  urls: {
    title: 'Links',
    singular: 'link',
    fields: [
      {
        key: 'path',
        label: 'Website or email link',
        required: true,
        hint: 'Use a full https://, http:// or mailto: address.',
      },
      { key: 'desc', label: 'Description' },
    ],
  },
} as const;
export type PersonDetailSection = keyof typeof personDetailSections;
export function detailFieldLimit(key: string) {
  if (key === 'path') return 2048;
  return ['first_name', 'surname', 'kind', 'suffix', 'nick'].includes(key) ? 200 : 500;
}
export type DetailItem = Record<string, unknown> & { private?: boolean };
export type PersonDetailRecord = { change?: number; gender?: number; private?: boolean } & Partial<
  Record<PersonDetailSection, DetailItem[]>
>;
export function detailText(item: DetailItem, field: string) {
  if (field === 'surname') {
    const surnames = item.surname_list as Array<{ surname?: string }> | undefined;
    return surnames?.[0]?.surname || '';
  }
  if (field === 'kind') {
    if (typeof item.type === 'string') return item.type;
    return typeof item.type === 'object' && item.type && 'string' in item.type
      ? String(item.type.string || '')
      : '';
  }
  return typeof item[field] === 'string' ? (item[field] as string) : '';
}
export function safePersonUrl(value: string) {
  try {
    const url = new URL(value);
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}
