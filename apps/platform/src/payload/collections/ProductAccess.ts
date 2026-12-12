import type { CollectionConfig } from 'payload';

import { superadminOnly } from '../access';

export const ProductAccess: CollectionConfig = {
  slug: 'product-access',
  admin: { useAsTitle: 'userId', defaultColumns: ['userId', 'status', 'updatedAt'] },
  access: {
    create: superadminOnly,
    delete: superadminOnly,
    read: superadminOnly,
    update: superadminOnly,
  },
  hooks: {
    afterChange: [
      async ({ doc, previousDoc, req, operation }) => {
        if (!req.user || (doc.status === previousDoc?.status && doc.reason === previousDoc?.reason))
          return doc;
        await req.payload.create({
          collection: 'admin-activities',
          overrideAccess: true,
          req,
          data: {
            action:
              operation === 'create'
                ? 'Set product account access'
                : 'Change product account access',
            targetType: 'product-user',
            targetId: doc.userId,
            actor: req.user.id,
            metadata: {
              status: doc.status,
              previousStatus: previousDoc?.status || 'active',
              reason: doc.reason || '',
            },
          },
        });
        return doc;
      },
    ],
  },
  fields: [
    { name: 'userId', type: 'text', required: true, unique: true, index: true },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: ['active', 'suspended'],
    },
    { name: 'reason', type: 'textarea' },
  ],
};
