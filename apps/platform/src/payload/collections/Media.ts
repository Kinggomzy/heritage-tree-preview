import type { CollectionConfig } from 'payload';

import { isActiveSuperadmin, superadminOnly } from '../access';

export const Media: CollectionConfig = {
  slug: 'media',
  upload: {
    mimeTypes: ['image/*', 'application/pdf'],
  },
  admin: { useAsTitle: 'alt' },
  access: {
    create: superadminOnly,
    delete: superadminOnly,
    read: ({ req }) => (isActiveSuperadmin(req.user) ? true : { visibility: { equals: 'public' } }),
    update: superadminOnly,
  },
  fields: [
    { name: 'alt', type: 'text', required: true },
    {
      name: 'visibility',
      type: 'select',
      defaultValue: 'private',
      required: true,
      options: ['private', 'public'],
      admin: {
        description:
          'Only public website assets can be shown without CMS sign-in. Family-gallery files use separate tree permissions.',
      },
    },
  ],
};
