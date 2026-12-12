import Link from 'next/link';
import type { ServerProps } from 'payload';

const collections = [
  ['leads', 'Leads'],
  ['contacts', 'Contacts'],
  ['enquiries', 'Enquiries'],
  ['support-records', 'Support records'],
  ['feedback', 'Feedback'],
  ['subscribers', 'Subscribers'],
] as const;

export default async function CrmDashboard({ payload, user }: ServerProps) {
  if (user?.role !== 'superadmin') return null;
  const counts = await Promise.all(
    collections.map(async ([slug, label]) => ({
      slug,
      label,
      total: await payload
        .count({ collection: slug, overrideAccess: true })
        .then((result) => result.totalDocs),
    })),
  );

  return (
    <section aria-labelledby="crm-dashboard-title" style={{ marginBottom: 'var(--base, 1.5rem)' }}>
      <h2 id="crm-dashboard-title">CRM at a glance</h2>
      <p>Open the record type you need to follow up, assign, or update.</p>
      <ul
        style={{
          display: 'grid',
          gap: '0.75rem',
          gridTemplateColumns: 'repeat(auto-fit, minmax(10rem, 1fr))',
          listStyle: 'none',
          margin: 0,
          padding: 0,
        }}
      >
        {counts.map(({ slug, label, total }) => (
          <li
            key={slug}
            style={{
              border: '1px solid var(--theme-elevation-150)',
              borderRadius: '0.5rem',
              padding: '1rem',
            }}
          >
            <Link
              href={`/admin/collections/${slug}`}
              style={{ display: 'grid', gap: '0.25rem', textDecoration: 'none' }}
            >
              <strong style={{ fontSize: '1.75rem' }}>{total}</strong>
              <span>{label}</span>
            </Link>
            <a
              href={`/api/crm-export/${slug}`}
              style={{ display: 'inline-block', marginTop: '0.75rem' }}
            >
              Download CSV
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
