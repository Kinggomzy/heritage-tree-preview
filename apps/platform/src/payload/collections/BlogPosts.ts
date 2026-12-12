import type { CollectionConfig } from 'payload';

import { publishedOrSuperadmin, superadminOnly } from '../access';
import { seoFields } from '../fields/seo';

export const BlogPosts: CollectionConfig = {
  slug: 'blog-posts',
  versions: { drafts: true },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'publishedAt', 'updatedAt'] },
  access: {
    create: superadminOnly,
    delete: superadminOnly,
    read: publishedOrSuperadmin,
    update: superadminOnly,
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, unique: true, index: true },
    { name: 'excerpt', type: 'textarea' },
    {
      name: 'featuredImage',
      type: 'upload',
      relationTo: 'media',
      filterOptions: { visibility: { equals: 'public' } },
    },
    { name: 'body', type: 'richText', required: true },
    { name: 'publishedAt', type: 'date' },
    { name: 'seo', type: 'group', fields: seoFields },
  ],
};
