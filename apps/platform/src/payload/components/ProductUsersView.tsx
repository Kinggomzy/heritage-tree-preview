import Link from 'next/link';
import type { AdminViewServerProps, ServerProps } from 'payload';
import { DefaultTemplate } from '@payloadcms/next/templates';
import { isActiveSuperadmin } from '../access';
import { ProductUsersPanel } from './ProductUsersPanel';

export function ProductUsersNavLink({ user }: ServerProps) {
  return isActiveSuperadmin(user) ? <Link href="/admin/product-users">Product users</Link> : null;
}
export default function ProductUsersView(props: AdminViewServerProps) {
  const { req, visibleEntities } = props.initPageResult;
  return (
    <DefaultTemplate {...props} req={req} visibleEntities={visibleEntities}>
      <section className="product-users" aria-labelledby="product-users-title">
        <h1 id="product-users-title">Product users</h1>
        <p>
          These accounts belong to people using the family archive. CMS staff accounts are managed
          separately.
        </p>
        {isActiveSuperadmin(req.user) ? (
          <ProductUsersPanel
            key={`${String(req.query.q || '')}:${String(req.query.page || '1')}`}
          />
        ) : (
          <p role="alert">An active superadmin account is required to view product users.</p>
        )}
      </section>
    </DefaultTemplate>
  );
}
