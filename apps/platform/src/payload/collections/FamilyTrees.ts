import type { CollectionConfig } from 'payload';
import { superadminOnly } from '../access';
export const FamilyTrees: CollectionConfig = {
  slug: 'family-trees',
  admin: { useAsTitle: 'name' },
  access: {
    create: superadminOnly,
    delete: superadminOnly,
    read: superadminOnly,
    update: superadminOnly,
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, unique: true },
    { name: 'grampsTreeId', type: 'text', required: true, unique: true },
    {
      name: 'grampsSyncToken',
      type: 'textarea',
      access: { read: () => false },
      admin: { hidden: true },
    },
    {
      name: 'grampsServiceCredentials',
      type: 'textarea',
      access: { read: () => false },
      admin: {
        hidden: true,
        description:
          'Encrypted tree owner/public service account bundle; never expose in product responses.',
      },
    },
    { name: 'organizationId', type: 'text', required: true, unique: true },
    { name: 'ownerUserId', type: 'text', required: true },
    {
      name: 'status',
      type: 'select',
      options: ['active', 'archived', 'suspended'],
      defaultValue: 'active',
    },
    {
      name: 'limitOverrides',
      type: 'group',
      fields: [
        { name: 'trees', type: 'number', min: 0 },
        { name: 'collaborators', type: 'number', min: 0 },
        { name: 'mediaBytes', type: 'number', min: 0 },
      ],
    },
  ],
};
