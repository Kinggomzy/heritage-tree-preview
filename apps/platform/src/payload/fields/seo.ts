import type { Field } from 'payload';

export const seoFields: Field[] = [
  { name: 'title', type: 'text', required: true },
  { name: 'description', type: 'textarea', required: true },
  { name: 'socialImage', type: 'upload', relationTo: 'media' },
  { name: 'canonicalUrl', type: 'text' },
  { name: 'noIndex', type: 'checkbox', defaultValue: false },
];
