import type { CollectionConfig } from 'payload';

import { superadminOnly } from '../access';

export const FeatureFlags: CollectionConfig = {
  slug: 'feature-flags',
  admin: { useAsTitle: 'key', defaultColumns: ['key', 'enabled', 'updatedAt'] },
  access: {
    create: superadminOnly,
    delete: superadminOnly,
    read: superadminOnly,
    update: superadminOnly,
  },
  fields: [
    { name: 'key', type: 'text', required: true, unique: true, index: true },
    { name: 'enabled', type: 'checkbox', defaultValue: false, required: true },
    { name: 'description', type: 'textarea' },
  ],
};
