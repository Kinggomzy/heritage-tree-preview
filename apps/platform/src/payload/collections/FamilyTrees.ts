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
      name: 'publicListing',
      type: 'group',
      admin: {
        description:
          'Owners switch listing on. Featuring is chosen by the platform team and needs a listed tree.',
      },
      fields: [
        { name: 'listed', type: 'checkbox', defaultValue: false },
        { name: 'tagline', type: 'text', maxLength: 140 },
        { name: 'featured', type: 'checkbox', defaultValue: false },
        { name: 'featuredOrder', type: 'number', min: 0 },
      ],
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
