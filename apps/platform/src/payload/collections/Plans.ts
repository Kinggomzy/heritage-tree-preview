import type { CollectionConfig } from 'payload';
import { superadminOnly } from '../access';
export const Plans: CollectionConfig = {
  slug: 'plans',
  admin: { useAsTitle: 'name' },
  access: {
    create: superadminOnly,
    delete: superadminOnly,
    read: () => true,
    update: superadminOnly,
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, unique: true },
    { name: 'monthlyPrice', type: 'number', required: true },
    { name: 'annualPrice', type: 'number', required: true },
    { name: 'currency', type: 'text', defaultValue: 'INR' },
    { name: 'features', type: 'array', fields: [{ name: 'feature', type: 'text' }] },
    { name: 'treeLimit', type: 'number', required: true },
    { name: 'collaboratorLimit', type: 'number', required: true },
    { name: 'storageMb', type: 'number' },
    { name: 'trialDays', type: 'number', defaultValue: 0 },
    { name: 'recommended', type: 'checkbox' },
    { name: 'displayOrder', type: 'number' },
    { name: 'active', type: 'checkbox', defaultValue: true },
  ],
};
