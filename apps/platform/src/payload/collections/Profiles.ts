import type { CollectionConfig } from 'payload';

/**
 * Member-controlled profile data. Privacy is enforced by the tree API, so the CMS API
 * and admin screens expose none of it, superadmins included.
 */
const locked = { create: () => false, read: () => false, update: () => false, delete: () => false };

export const PersonProfiles: CollectionConfig = {
  slug: 'person-profiles',
  admin: { hidden: true },
  access: locked,
  fields: [
    { name: 'key', type: 'text', required: true, unique: true },
    { name: 'treeId', type: 'text', required: true, index: true },
    { name: 'personHandle', type: 'text', required: true },
    { name: 'userId', type: 'text', index: true },
    { name: 'entries', type: 'json' },
    { name: 'privacy', type: 'json' },
  ],
};

/** How a person appears on a publicly listed tree. Unset means the cautious default applies. */
export const PersonPublicity: CollectionConfig = {
  slug: 'person-publicity',
  admin: { hidden: true },
  access: locked,
  fields: [
    { name: 'key', type: 'text', required: true, unique: true },
    { name: 'treeId', type: 'text', required: true, index: true },
    { name: 'personHandle', type: 'text', required: true },
    {
      name: 'level',
      type: 'select',
      required: true,
      options: ['public', 'placeholder', 'hidden'],
    },
  ],
};

export const PhotoLikes: CollectionConfig = {
  slug: 'photo-likes',
  admin: { hidden: true },
  access: locked,
  fields: [
    { name: 'key', type: 'text', required: true, unique: true },
    { name: 'treeId', type: 'text', required: true, index: true },
    { name: 'mediaHandle', type: 'text', required: true, index: true },
    { name: 'userId', type: 'text', required: true },
  ],
};

export const MediaUploads: CollectionConfig = {
  slug: 'media-uploads',
  admin: { hidden: true },
  access: locked,
  fields: [
    { name: 'key', type: 'text', required: true, unique: true },
    { name: 'treeId', type: 'text', required: true, index: true },
    { name: 'mediaHandle', type: 'text', required: true },
    { name: 'userId', type: 'text', required: true, index: true },
  ],
};
