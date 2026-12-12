import type { GlobalConfig } from 'payload';

import { superadminOnly } from '../access';

const linkFields = [
  { name: 'label', type: 'text' as const, required: true },
  { name: 'href', type: 'text' as const, required: true },
];

export const Navigation: GlobalConfig = {
  slug: 'navigation',
  access: { read: () => true, update: superadminOnly },
  fields: [
    { name: 'headerLinks', type: 'array', fields: linkFields },
    { name: 'headerCtaLabel', type: 'text', defaultValue: 'Start your tree' },
    { name: 'headerCtaHref', type: 'text', defaultValue: '/register' },
    {
      name: 'footerColumns',
      type: 'array',
      fields: [
        { name: 'heading', type: 'text', required: true },
        { name: 'links', type: 'array', fields: linkFields },
      ],
    },
    { name: 'copyright', type: 'text', defaultValue: '© Genealogy Platform' },
  ],
};
