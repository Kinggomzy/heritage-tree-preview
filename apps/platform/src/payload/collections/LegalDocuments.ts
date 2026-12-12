import type { CollectionConfig } from 'payload';

import { publishedOrSuperadmin, superadminOnly } from '../access';
import { seoFields } from '../fields/seo';

export const LegalDocuments: CollectionConfig = {
  slug: 'legal-documents',
  versions: { drafts: true },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'updatedAt'] },
  access: {
    create: superadminOnly,
    delete: superadminOnly,
    read: publishedOrSuperadmin,
    update: superadminOnly,
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, unique: true, index: true },
    { name: 'effectiveDate', type: 'date' },
    { name: 'body', type: 'richText', required: true },
    { name: 'seo', type: 'group', fields: seoFields },
  ],
};
