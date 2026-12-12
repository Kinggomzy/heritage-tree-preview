import config from '../../../../../payload.config';
import { getPayload } from 'payload';
import { notFound } from 'next/navigation';
import { CmsRichText } from '@/components/CmsRichText';
import { CmsImage } from '@/components/CmsImage';

export const dynamic = 'force-dynamic';

export default async function BlogArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const payload = await getPayload({ config });
  const { docs } = await payload.find({
    collection: 'blog-posts',
    where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
    limit: 1,
  });
  const post = docs[0];
  if (!post) notFound();
  return (
    <main className="workspace">
      <h1 className="workspace__title">{post.title}</h1>
      {post.excerpt && <p className="workspace__lede">{post.excerpt}</p>}
      <CmsImage media={post.featuredImage} />
      <CmsRichText data={post.body} />
    </main>
  );
}
