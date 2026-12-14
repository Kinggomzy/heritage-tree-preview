import type { CollectionConfig } from 'payload';

import { superadminOnly } from '../access';

const statuses = ['new', 'open', 'qualified', 'active', 'waiting', 'resolved', 'closed'] as const;

function crmCollection(slug: string, singular: string): CollectionConfig {
  return {
    slug,
    labels: { singular, plural: `${singular}s` },
    admin: { useAsTitle: 'title', defaultColumns: ['title', 'status', 'followUpAt', 'updatedAt'] },
    access: {
      create: superadminOnly,
      delete: superadminOnly,
      read: superadminOnly,
      update: superadminOnly,
    },
    fields: [
      { name: 'title', type: 'text', required: true },
      { name: 'email', type: 'email' },
      ...(slug === 'enquiries'
        ? [
            { name: 'contactName', type: 'text' as const },
            { name: 'message', type: 'textarea' as const },
          ]
        : []),
      {
        name: 'status',
        type: 'select',
        defaultValue: 'new',
        options: statuses.map((value) => ({ label: value, value })),
      },
      ...(slug === 'feedback'
        ? [
            { name: 'message', type: 'textarea' as const },
            { name: 'rating', type: 'number' as const, min: 1, max: 5 },
            { name: 'page', type: 'text' as const },
          ]
        : []),
      { name: 'source', type: 'text' },
      { name: 'tags', type: 'array', fields: [{ name: 'tag', type: 'text', required: true }] },
      { name: 'internalNotes', type: 'textarea' },
      { name: 'followUpAt', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } },
      { name: 'assignedAdmin', type: 'relationship', relationTo: 'users' },
    ],
  };
}

export const Leads = crmCollection('leads', 'Lead');
export const Contacts = crmCollection('contacts', 'Contact');
export const Enquiries = crmCollection('enquiries', 'Enquiry');
export const SupportRecords = crmCollection('support-records', 'Support record');
export const Feedback = crmCollection('feedback', 'Feedback item');
export const Subscribers = crmCollection('subscribers', 'Subscriber');
