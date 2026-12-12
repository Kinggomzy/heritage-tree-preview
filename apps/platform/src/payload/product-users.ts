import type { Endpoint } from 'payload';
import { auth } from '@/lib/auth/server';
import { withAdvisoryLock } from '@/lib/auth/advisory-lock';
import { isActiveSuperadmin } from './access';

export type ManagedProductUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
  status: 'active' | 'suspended';
  reason: string;
  version: string;
};
const privateHeaders = { 'Cache-Control': 'private, no-store' };
const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: privateHeaders });
const version = (item?: { id: number | string; updatedAt?: unknown; status?: unknown }) => {
  if (!item) return 'unconfigured';
  if (typeof item.updatedAt !== 'string')
    throw new Error('Account access metadata has no version.');
  return `${item.id}:${item.updatedAt}:${String(item.status)}`;
};
export const productUserEndpoints: Endpoint[] = [
  {
    path: '/product-users',
    method: 'get',
    handler: async (req) => {
      if (!isActiveSuperadmin(req.user))
        return json({ error: 'Active superadmin access is required.' }, 403);
      const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const page = Number(req.query.page || 1);
      if (query.length > 200 || !Number.isSafeInteger(page) || page < 1 || page > 100000)
        return json({ error: 'Choose a valid search and page.' }, 422);
      const { internalAdapter } = await auth.$context;
      const where = query
        ? [
            {
              field: 'name',
              connector: 'OR' as const,
              operator: 'contains' as const,
              value: query,
              mode: 'insensitive' as const,
            },
            {
              field: 'email',
              operator: 'contains' as const,
              value: query,
              mode: 'insensitive' as const,
              connector: 'OR' as const,
            },
          ]
        : undefined;
      const [users, total] = await Promise.all([
        internalAdapter.listUsers(25, (page - 1) * 25, { field: 'id', direction: 'asc' }, where),
        internalAdapter.countTotalUsers(where),
      ]);
      const access = users.length
        ? await req.payload.find({
            collection: 'product-access',
            where: { userId: { in: users.map((user) => user.id) } },
            limit: 25,
            depth: 0,
            overrideAccess: true,
          })
        : { docs: [] };
      const rows: ManagedProductUser[] = users.map((user) => {
        const item = access.docs.find((item) => item.userId === user.id);
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          emailVerified: user.emailVerified,
          createdAt: new Date(user.createdAt).toISOString(),
          status: item?.status === 'suspended' ? 'suspended' : 'active',
          reason: item?.reason || '',
          version: version(item),
        };
      });
      return json({ users: rows, total, page, pageSize: 25, hasMore: page * 25 < total });
    },
  },
  {
    path: '/product-users/access',
    method: 'patch',
    handler: async (req) => {
      if (!isActiveSuperadmin(req.user))
        return json({ error: 'Active superadmin access is required.' }, 403);
      if (
        req.headers.get('origin') !== new URL(process.env.APP_URL!).origin ||
        !req.headers.get('content-type')?.toLowerCase().startsWith('application/json')
      )
        return json({ error: 'Submit account changes from this application.' }, 403);
      const body = await req.json?.().catch(() => null);
      if (
        !body ||
        typeof body.userId !== 'string' ||
        !body.userId ||
        body.userId.length > 256 ||
        !['active', 'suspended'].includes(body.status) ||
        typeof body.reason !== 'string' ||
        !body.reason.trim() ||
        body.reason.length > 2000 ||
        typeof body.expectedVersion !== 'string'
      )
        return json(
          { error: 'Choose an account, its access state and a reason up to 2,000 characters.' },
          422,
        );
      const { internalAdapter } = await auth.$context;
      if (!(await internalAdapter.findUserById(body.userId)))
        return json({ error: 'This product account is unavailable.' }, 404);
      try {
        return await withAdvisoryLock(
          `product-access:${body.userId}`,
          'PRODUCT_ACCESS_BUSY',
          async () => {
            const found = await req.payload.find({
              collection: 'product-access',
              where: { userId: { equals: body.userId } },
              limit: 1,
              overrideAccess: true,
            });
            const current = found.docs[0];
            if (body.expectedVersion !== version(current))
              return json(
                {
                  error:
                    'Account access changed. Refresh users and review the current state before saving.',
                },
                409,
              );
            const data = { userId: body.userId, status: body.status, reason: body.reason.trim() };
            const item = current
              ? await req.payload.update({
                  collection: 'product-access',
                  id: current.id,
                  data,
                  overrideAccess: true,
                  req,
                })
              : await req.payload.create({
                  collection: 'product-access',
                  data,
                  overrideAccess: true,
                  req,
                });
            return json({ status: item.status, version: version(item) });
          },
        );
      } catch (error) {
        if (error instanceof Error && error.message === 'PRODUCT_ACCESS_BUSY')
          return json(
            { error: 'Another access change is being saved. Refresh users before trying again.' },
            409,
          );
        console.error('Product account access update failed', error);
        return json(
          { error: 'Account access could not be confirmed. Refresh users before trying again.' },
          502,
        );
      }
    },
  },
];
