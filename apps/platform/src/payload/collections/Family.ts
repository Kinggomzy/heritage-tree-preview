import type { CollectionConfig, Field } from 'payload';

/**
 * Family remembrance, photo details and tree merging. Like profiles, these are read and
 * written only through the tree API, which applies membership and privacy.
 */
const locked = { create: () => false, read: () => false, update: () => false, delete: () => false };
const own = (slug: string, fields: Field[]): CollectionConfig => ({
  slug,
  admin: { hidden: true },
  access: locked,
  fields,
});
const text = (
  name: string,
  extra: { required?: boolean; index?: boolean; unique?: boolean } = {},
) => ({ name, type: 'text', ...extra }) as Field;
const json = (name: string) => ({ name, type: 'json' }) as Field;
const number = (name: string) => ({ name, type: 'number' }) as Field;
const tree = text('treeId', { required: true, index: true });

export const ShradhRecords = own('shradh-records', [
  tree,
  text('personHandle', { required: true, index: true }),
  text('kind', { required: true }),
  text('date', { required: true }),
  text('place'),
  text('performedBy'),
  json('people'),
  text('officiant'),
  json('rites'),
  text('food'),
  { name: 'notes', type: 'textarea' },
  text('createdBy', { required: true }),
]);

export const ShradhSettings = own('shradh-settings', [
  text('key', { required: true, unique: true }),
  tree,
  text('personHandle', { required: true }),
  number('month'),
  number('tithi'),
  json('contacts'),
  { name: 'remindersOff', type: 'checkbox', defaultValue: false },
]);

export const ReminderLog = own('reminder-log', [
  text('key', { required: true, unique: true }),
  tree,
]);

export const PhotoDetails = own('photo-details', [
  text('key', { required: true, unique: true }),
  tree,
  text('mediaHandle', { required: true, index: true }),
  number('year'),
  number('month'),
  number('day'),
  text('audience', { required: true }),
  text('ownerId', { required: true }),
]);

export const MergeRequests = own('merge-requests', [
  text('sourceTreeId', { required: true, index: true }),
  text('targetTreeId', { index: true }),
  text('codeHash', { required: true, unique: true }),
  text('status', { required: true }),
  json('scope'),
  json('matches'),
  json('result'),
  text('offeredBy', { required: true }),
  text('requestedBy'),
  text('approvedBy'),
  text('expiresAt', { required: true }),
]);
