import type { GlobalConfig } from 'payload';

import { superadminOnly } from '../access';
import { hexColor, validPrimaryColor, validTextColor } from '@/lib/cms/colors';

export const BrandSettings: GlobalConfig = {
  slug: 'brand-settings',
  label: 'Brand Settings',
  access: { read: superadminOnly, update: superadminOnly },
  fields: [
    { name: 'companyName', type: 'text', required: true, defaultValue: 'Genealogy Platform' },
    {
      type: 'group',
      name: 'assets',
      fields: [
        {
          name: 'logo',
          type: 'upload',
          relationTo: 'media',
          filterOptions: { visibility: { equals: 'public' } },
        },
        {
          name: 'darkLogo',
          type: 'upload',
          relationTo: 'media',
          filterOptions: { visibility: { equals: 'public' } },
        },
        {
          name: 'favicon',
          type: 'upload',
          relationTo: 'media',
          filterOptions: { visibility: { equals: 'public' } },
        },
        {
          name: 'appIcon',
          type: 'upload',
          relationTo: 'media',
          filterOptions: { visibility: { equals: 'public' } },
        },
      ],
    },
    {
      type: 'group',
      name: 'colours',
      fields: [
        {
          name: 'primary',
          type: 'text',
          defaultValue: '#1f6a57',
          validate: (value: unknown) =>
            validPrimaryColor(value)
              ? true
              : 'Choose a darker hex color with at least 4.5:1 contrast on white, paper and its pale selection background.',
        },
        {
          name: 'secondary',
          type: 'text',
          defaultValue: '#182126',
          validate: (value: unknown, { siblingData }: { siblingData?: unknown }) =>
            validTextColor(value, (siblingData as { primary?: unknown } | undefined)?.primary)
              ? true
              : 'Choose a darker hex text color with at least 4.5:1 contrast on the archive surfaces.',
        },
        {
          name: 'accent',
          type: 'text',
          defaultValue: '#d97706',
          validate: (value: unknown) =>
            hexColor(value) ? true : 'Enter a three- or six-digit hex color.',
        },
      ],
    },
    {
      type: 'group',
      name: 'contact',
      fields: [
        { name: 'supportEmail', type: 'email' },
        { name: 'businessEmail', type: 'email' },
        { name: 'phone', type: 'text' },
      ],
    },
    {
      type: 'group',
      name: 'address',
      fields: [
        { name: 'line1', type: 'text' },
        { name: 'line2', type: 'text' },
        { name: 'city', type: 'text' },
        { name: 'region', type: 'text' },
        { name: 'postalCode', type: 'text' },
        { name: 'country', type: 'text' },
      ],
    },
    {
      name: 'socialLinks',
      type: 'array',
      fields: [
        { name: 'platform', type: 'text', required: true },
        { name: 'url', type: 'text', required: true },
      ],
    },
  ],
};
