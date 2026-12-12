import config from '../../../../../payload.config';
import { getPayload } from 'payload';
import { notFound } from 'next/navigation';
import { CmsRichText } from '@/components/CmsRichText';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection: 'legal-documents',
    where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
    limit: 1,
  });
  const document = result.docs[0];
  return {
    title: document?.seo?.title || document?.title || 'Legal',
    description: document?.seo?.description,
  };
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection: 'legal-documents',
    where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
    limit: 1,
  });
  const document = result.docs[0];
  if (!document) notFound();
  return (
    <main className="workspace">
      <h1 className="workspace__title">{document.title}</h1>
      {document.effectiveDate && (
        <p className="workspace__lede">
          Effective {new Date(document.effectiveDate).toLocaleDateString()}
        </p>
      )}
      <p className="workspace__lede">This legal document is managed by the platform operator.</p>
      <article className="workspace__lede">
        <CmsRichText data={document.body} />
      </article>
    </main>
  );
}
