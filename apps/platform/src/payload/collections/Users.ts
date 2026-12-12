import { APIError, type CollectionConfig } from 'payload';

import { superadminOnly } from '../access';

export const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'role', 'updatedAt'],
  },
  access: {
    admin: ({ req }) =>
      Boolean(
        req.user &&
        req.user.accountStatus !== 'suspended' &&
        ['superadmin', 'operator'].includes(req.user.role),
      ),
    create: superadminOnly,
    delete: superadminOnly,
    read: superadminOnly,
    update: superadminOnly,
  },
  hooks: {
    beforeLogin: [
      ({ user }) => {
        if (user.accountStatus === 'suspended')
          throw new APIError('This staff account is suspended.', 403);
        return user;
      },
    ],
  },
  fields: [
    {
      name: 'role',
      type: 'select',
      defaultValue: 'operator',
      required: true,
      options: [
        { label: 'Superadmin', value: 'superadmin' },
        { label: 'Operator', value: 'operator' },
      ],
    },
    { name: 'displayName', type: 'text' },
    {
      name: 'accountStatus',
      type: 'select',
      defaultValue: 'active',
      options: ['active', 'suspended'],
    },
  ],
};
