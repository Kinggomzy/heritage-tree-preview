import type { CollectionConfig } from 'payload';

import { publishedOrSuperadmin, superadminOnly } from '../access';
import { seoFields } from '../fields/seo';

export const Pages: CollectionConfig = {
  slug: 'pages',
  versions: { drafts: true },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'pageType', 'updatedAt'] },
  access: {
    create: superadminOnly,
    delete: superadminOnly,
    read: publishedOrSuperadmin,
    update: superadminOnly,
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      name: 'pageType',
      type: 'select',
      required: true,
      unique: true,
      options: ['home', 'about', 'features', 'pricing', 'contact'],
    },
    { name: 'heroHeading', type: 'text' },
    { name: 'heroBody', type: 'textarea' },
    {
      name: 'heroImage',
      type: 'upload',
      relationTo: 'media',
      filterOptions: { visibility: { equals: 'public' } },
      admin: {
        description:
          'Home page only: shown as a soft grey backdrop behind the animated family tree. Choose an image that works at low contrast.',
      },
    },
    { name: 'content', type: 'richText' },
    { name: 'seo', type: 'group', fields: seoFields },
  ],
};
