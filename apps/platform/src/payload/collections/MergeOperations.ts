import type { CollectionConfig } from 'payload';
import { superadminOnly } from '../access';
/** Dispatch receipts only; native Gramps remains the merge and history authority. */
export const MergeOperations: CollectionConfig = {
  slug: 'merge-operations',
  admin: {
    useAsTitle: 'primaryHandle',
    defaultColumns: [
      'treeId',
      'actorUserId',
      'primaryHandle',
      'duplicateHandle',
      'state',
      'createdAt',
    ],
  },
  access: { create: () => false, read: superadminOnly, update: () => false, delete: () => false },
  fields: [
    { name: 'key', type: 'text', required: true, unique: true, admin: { hidden: true } },
    { name: 'treeId', type: 'text', required: true, index: true },
    { name: 'actorUserId', type: 'text', required: true },
    { name: 'primaryHandle', type: 'text', required: true, index: true },
    { name: 'duplicateHandle', type: 'text', required: true, index: true },
    {
      name: 'state',
      type: 'select',
      required: true,
      options: ['dispatching', 'complete', 'rejected', 'uncertain'],
    },
  ],
};
