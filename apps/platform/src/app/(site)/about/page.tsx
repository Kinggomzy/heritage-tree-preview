import type { Metadata } from 'next';
import { getCmsPage } from '@/lib/cms/page';
import { CmsRichText } from '@/components/CmsRichText';
import { Band, CtaBand, PageHero, Points } from '@/components/Marketing';

export const dynamic = 'force-dynamic';

const TITLE = 'Family history deserves a durable home.';
const LEAD =
  'Most family records live in one person’s notebook or a folder nobody else can open. We built a place where the whole family can add to the story and still be able to leave with it.';

export async function generateMetadata(): Promise<Metadata> {
  const page = await getCmsPage('about');
  return { title: page?.seo?.title || 'About', description: page?.seo?.description || LEAD };
}

export default async function AboutPage() {
  const page = await getCmsPage('about');
  return (
    <main className="mk">
      <PageHero title={page?.heroHeading || TITLE} lead={page?.heroBody || LEAD} />

      <Band title="What we believe">
        <Points
          items={[
            {
              icon: 'users',
              title: 'A family project',
              text: 'The tree gets better when parents, cousins and elders all add what they know. Sharing should be easy and safe.',
            },
            {
              icon: 'lock',
              title: 'Private first',
              text: 'Living people are protected. Nothing is public unless you decide, and you decide per person and per photo.',
            },
            {
              icon: 'shield',
              title: 'Yours to keep',
              text: 'Your tree is stored in an open genealogy format. Export a GEDCOM copy at any time and take it elsewhere.',
            },
          ]}
        />
      </Band>

      <Band
        title="Built on proven foundations"
        lead="The genealogy engine is Gramps, the long-running open-source project. We add the family-friendly layer on top: sharing, privacy, photographs and the customs that matter in Indian families."
      >
        <Points
          items={[
            {
              icon: 'tree',
              title: 'The Gramps engine',
              text: 'People, families, events, places, sources and citations follow a data model genealogists already know.',
            },
            {
              icon: 'swap',
              title: 'Open formats',
              text: 'Import from other tools with GEDCOM and export back out. Moving in or out should never mean retyping.',
            },
            {
              icon: 'spark',
              title: 'Made for Indian families',
              text: 'Gotra, kul-devta and Shradh tithis, plus relation names in eleven Indian languages, are part of every profile.',
            },
          ]}
        />
      </Band>

      <Band title="What we are not">
        <p className="mk-prose">
          We are not a DNA service and we do not sell your data or show advertising. We do not claim
          to find your ancestors for you: the platform keeps what your family knows and what your
          documents show, and helps you see it clearly. Suggestions, such as possible duplicates,
          are always yours to accept or ignore.
        </p>
      </Band>

      {page?.content ? <CmsRichText data={page.content} /> : null}

      <CtaBand
        title="Start the archive your family will thank you for."
        text="It takes a minute to begin, and you can invite relatives whenever you are ready."
      />
    </main>
  );
}
