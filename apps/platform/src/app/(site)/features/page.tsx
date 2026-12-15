import type { Metadata } from 'next';
import Link from 'next/link';
import { getCmsPage } from '@/lib/cms/page';
import { CmsRichText } from '@/components/CmsRichText';
import { Icon } from '@/components/icons';
import {
  ArtFan,
  ArtImport,
  ArtInvite,
  ArtMap,
  ArtMedia,
  ArtPrivacy,
  ArtTimeline,
  ArtTree,
} from '@/components/FeatureArt';
import { Checks, CtaBand, PageHero, Split } from '@/components/Marketing';

export const dynamic = 'force-dynamic';

const TITLE = 'Everything a family archive needs, in one place.';
const LEAD =
  'Build the tree, keep the evidence, remember the ceremonies and share it with the right people. Nothing here is locked in: you can export it all.';

export async function generateMetadata(): Promise<Metadata> {
  const page = await getCmsPage('features');
  return {
    title: page?.seo?.title || 'Features',
    description: page?.seo?.description || LEAD,
  };
}

export default async function FeaturesPage() {
  const page = await getCmsPage('features');
  return (
    <main className="mk">
      <PageHero title={page?.heroHeading || TITLE} lead={page?.heroBody || LEAD}>
        <Link className="glow-button" href="/register">
          Start your tree <Icon name="arrow" size={18} />
        </Link>
        <Link className="ghost-button" href="/pricing">
          Plans
        </Link>
      </PageHero>

      <Split
        title="Build the tree together"
        text="Add people, parents, partners and children, then see them as a tree, a fan chart or a table. Everyone you invite works on the same tree, so nobody keeps a private copy that drifts."
        art={<ArtTree />}
      >
        <Checks
          items={[
            'Interactive tree and fan chart, with generations you choose',
            'Find any relative by side of the family, generation or relationship',
            'Link a person to a parent family or a new partner in a few clicks',
            'Portrait cards show each person’s photo',
          ]}
        />
      </Split>

      <Split
        flip
        title="Remember how your family remembers"
        text="Indian families keep more than dates. Each profile holds gotra, kul-devta, pravara and rites, and the calendar works out each person’s Shradh from their tithi."
        art={<ArtTimeline />}
      >
        <Checks
          items={[
            'Annual Shradh and Pitru Paksha dates for every person who has passed',
            'Relation names such as Dadi, Mausi and Jija in eleven Indian languages',
            'Marriages, with the year and the family a person married into',
            'A timeline of births, marriages and rites for each profile',
          ]}
        />
      </Split>

      <Split
        title="Keep the evidence"
        text="Attach photographs, letters and scanned documents to the people and events they prove. Sources and citations stay with the record, so the next researcher can see where a fact came from."
        art={<ArtMedia />}
      >
        <Checks
          items={[
            'Photos and documents with who-can-see-it controls',
            'Events, places, sources and citations, linked to people',
            'A full history of every change, with undo for the last edit',
          ]}
        />
      </Split>

      <Split
        flip
        title="Share with the right people"
        text="Invite relatives by email and choose what each can do. Living people’s details and private records stay hidden from anyone who should not see them."
        art={<ArtInvite />}
      >
        <Checks
          items={[
            'Viewer, contributor, editor and administrator roles',
            'Merge two family trees: share a code and approve each match',
            'Reminders before the Shradh dates of your close family',
          ]}
        />
      </Split>

      <Split
        title="Places, maps and your own data"
        text="Record where people were born, lived and married. When you want to move, import a GEDCOM file or export one with living people’s details hidden."
        art={<ArtMap />}
      >
        <Checks
          items={[
            'Import and export GEDCOM, the format other genealogy tools use',
            'Backups you can take and restore before any big change',
            'Duplicate finder that suggests people to merge, never merges silently',
          ]}
        />
      </Split>

      <section className="mk-pair" aria-label="More">
        <Link className="glow-card mk-pair__card" data-glow href="/security">
          <ArtPrivacy />
          <h2>Privacy and ownership</h2>
          <p>How roles, living-person privacy, backups and export work.</p>
        </Link>
        <Link className="glow-card mk-pair__card" data-glow href="/pricing">
          <ArtImport />
          <h2>Plans for every family</h2>
          <p>Start small and grow as the tree and the family do.</p>
        </Link>
        <Link className="glow-card mk-pair__card" data-glow href="/faq">
          <ArtFan />
          <h2>Questions answered</h2>
          <p>Importing, privacy, photographs and what happens if you leave.</p>
        </Link>
      </section>

      {page?.content ? <CmsRichText data={page.content} /> : null}

      <CtaBand
        title="Begin with one name."
        text="Add yourself, then a parent. The rest of the family tends to follow."
      />
    </main>
  );
}
