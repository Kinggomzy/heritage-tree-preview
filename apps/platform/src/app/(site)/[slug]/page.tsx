import config from '../../../../payload.config';
import { getPayload } from 'payload';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { CmsRichText } from '@/components/CmsRichText';
import { CmsImage } from '@/components/CmsImage';
import { ContactForm } from '@/components/ContactForm';

const supported = new Set(['features', 'about', 'contact']);
const fallback: Record<string, { title: string; body: string }> = {
  features: {
    title: 'A shared home for family history.',
    body: 'Build your tree together, preserve evidence, and explore the relationships that connect generations.',
  },
  about: {
    title: 'Family history deserves a durable home.',
    body: 'Genealogy Platform combines a thoughtful product experience with the proven Gramps genealogy engine.',
  },
  contact: {
    title: 'Talk with our team.',
    body: 'Have a question about your family archive? Send an enquiry to the platform team.',
  },
};

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!supported.has(slug)) notFound();
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection: 'pages',
    where: { and: [{ pageType: { equals: slug } }, { _status: { equals: 'published' } }] },
    limit: 1,
  });
  const page = result.docs[0];
  return {
    title:
      page?.seo?.title ||
      page?.heroHeading ||
      page?.title ||
      fallback[slug]?.title ||
      'Genealogy Platform',
    description: page?.seo?.description || page?.heroBody || fallback[slug]?.body,
  };
}

export default async function PublicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!supported.has(slug)) notFound();
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection: 'pages',
    where: { and: [{ pageType: { equals: slug } }, { _status: { equals: 'published' } }] },
    limit: 1,
  });
  const page = result.docs[0];
  const copy = fallback[slug];
  return (
    <main className="workspace">
      <h1 className="workspace__title">{page?.heroHeading || page?.title || copy.title}</h1>
      <p className="workspace__lede">{page?.heroBody || copy.body}</p>
      <CmsImage media={page?.heroImage} />
      <CmsRichText data={page?.content} />
      {slug === 'contact' ? (
        <ContactForm />
      ) : (
        <p>
          <Link href="/register">Start your tree</Link>
        </p>
      )}
    </main>
  );
}
