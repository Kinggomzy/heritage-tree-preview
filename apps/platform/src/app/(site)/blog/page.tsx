import config from '../../../../payload.config';
import { getPayload } from 'payload';
import Link from 'next/link';
import { CmsImage } from '@/components/CmsImage';

export const dynamic = 'force-dynamic';

export default async function BlogIndexPage() {
  const payload = await getPayload({ config });
  const { docs } = await payload.find({
    collection: 'blog-posts',
    where: { _status: { equals: 'published' } },
    sort: '-publishedAt',
  });
  return (
    <main className="workspace">
      <h1 className="workspace__title">Notes for family historians.</h1>
      {docs.map((post) => (
        <article key={post.id} className="archive-profile archive-tool-section">
          <CmsImage media={post.featuredImage} />
          <h2>
            <Link href={`/blog/${post.slug}`}>{post.title}</Link>
          </h2>
          <p>{post.excerpt}</p>
        </article>
      ))}
    </main>
  );
}
