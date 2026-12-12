import type { CollectionConfig } from 'payload';
import { superadminOnly } from '../access';

/** Product dispatch metadata only. Gramps remains the canonical revision store. */
export const RevisionOperations: CollectionConfig = {
  slug: 'revision-operations',
  admin: {
    useAsTitle: 'transactionId',
    defaultColumns: ['treeId', 'transactionId', 'actorUserId', 'state', 'createdAt'],
  },
  access: { create: () => false, read: superadminOnly, update: () => false, delete: () => false },
  fields: [
    { name: 'key', type: 'text', required: true, unique: true, admin: { hidden: true } },
    { name: 'treeId', type: 'text', required: true, index: true },
    { name: 'actorUserId', type: 'text', required: true, index: true },
    { name: 'transactionId', type: 'number', required: true },
    {
      name: 'state',
      type: 'select',
      required: true,
      options: ['dispatching', 'processing', 'complete', 'uncertain', 'failed'],
    },
    { name: 'taskReference', type: 'text', access: { read: () => false }, admin: { hidden: true } },
  ],
};
