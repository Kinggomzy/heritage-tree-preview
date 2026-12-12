import type { CollectionConfig } from 'payload';

import { superadminOnly } from '../access';

export const AdminActivities: CollectionConfig = {
  slug: 'admin-activities',
  admin: { useAsTitle: 'action', defaultColumns: ['action', 'actor', 'createdAt'] },
  access: {
    create: superadminOnly,
    delete: () => false,
    read: superadminOnly,
    update: () => false,
  },
  fields: [
    { name: 'action', type: 'text', required: true },
    { name: 'targetType', type: 'text', required: true },
    { name: 'targetId', type: 'text' },
    { name: 'metadata', type: 'json' },
    { name: 'actor', type: 'relationship', relationTo: 'users' },
    { name: 'actorUserId', type: 'text', index: true },
    { name: 'treeId', type: 'text', index: true },
  ],
};
