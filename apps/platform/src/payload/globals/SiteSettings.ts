import type { GlobalConfig } from 'payload';

import { superadminOnly } from '../access';

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Site Settings',
  access: { read: superadminOnly, update: superadminOnly },
  fields: [
    {
      name: 'allowRegistration',
      type: 'checkbox',
      defaultValue: true,
      admin: {
        description:
          'Allows new product accounts. Existing account sign-in remains available when disabled.',
      },
    },
    { name: 'defaultSeoTitle', type: 'text' },
    { name: 'defaultSeoDescription', type: 'textarea' },
    { name: 'analyticsId', type: 'text' },
    {
      name: 'banner',
      type: 'group',
      admin: {
        description:
          'An informational announcement or maintenance notice. This banner does not pause product writes or background jobs.',
      },
      fields: [
        { name: 'enabled', type: 'checkbox', defaultValue: false },
        {
          name: 'kind',
          type: 'select',
          defaultValue: 'announcement',
          options: ['announcement', 'maintenance'],
        },
        { name: 'message', type: 'textarea' },
        { name: 'linkLabel', type: 'text' },
        { name: 'linkUrl', type: 'text' },
      ],
    },
  ],
};
