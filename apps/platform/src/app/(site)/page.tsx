import config from '../../../payload.config';
import { getPayload } from 'payload';
import Link from 'next/link';
import type { Metadata } from 'next';
import Image from 'next/image';
import { PublicTreeShowcase } from '@/components/PublicTreeShowcase';
import { homeShowcase } from '@/lib/public-trees/load';
import { Constellation } from '@/components/Constellation';
import { Icon, type IconName } from '@/components/icons';
import { Band, Checks, CtaBand, Points } from '@/components/Marketing';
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

export const dynamic = 'force-dynamic';

async function getHomePage() {
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection: 'pages',
    where: { and: [{ pageType: { equals: 'home' } }, { _status: { equals: 'published' } }] },
    limit: 1,
  });
  return result.docs[0];
}

export async function generateMetadata(): Promise<Metadata> {
  const page = await getHomePage();
  return {
    title: page?.seo?.title || page?.heroHeading || page?.title || 'Genealogy Platform',
    description:
      page?.seo?.description ||
      page?.heroBody ||
      'A private, collaborative home for family history.',
  };
}

const features: Array<{ title: string; text: string; art: React.ReactNode; wide?: boolean }> = [
  {
    title: 'Family tree',
    text: 'See every generation, and add a parent, partner or child where you are looking.',
    art: <ArtTree />,
    wide: true,
  },
  { title: 'Fan chart', text: 'Ancestors in rings around you.', art: <ArtFan /> },
  { title: 'Timeline', text: 'Births, marriages and rites in order.', art: <ArtTimeline /> },
  { title: 'Places', text: 'Where each story happened.', art: <ArtMap /> },
  {
    title: 'Photos and records',
    text: 'Portraits, letters and documents, each with its own audience.',
    art: <ArtMedia />,
    wide: true,
  },
  { title: 'Private by default', text: 'Only people you invite.', art: <ArtPrivacy /> },
  {
    title: 'Import GEDCOM',
    text: 'Bring your tree from another tool.',
    art: <ArtImport />,
    wide: true,
  },
  {
    title: 'Invite family',
    text: 'Choose what each person can do.',
    art: <ArtInvite />,
    wide: true,
  },
];

const steps: Array<{ title: string; text: string; icon: IconName }> = [
  {
    title: 'Add people',
    text: 'Start with yourself and a parent, or import a GEDCOM file.',
    icon: 'users',
  },
  {
    title: 'Invite family',
    text: 'Send an invitation and choose what each relative can do.',
    icon: 'mail',
  },
  {
    title: 'Explore together',
    text: 'Browse the tree, add photographs and keep the dates that matter.',
    icon: 'fan',
  },
];

const faqs: Array<[string, string]> = [
  [
    'Who can see my tree?',
    'Only the people you invite. Living people’s details stay hidden from anyone without private access, and each photograph has its own audience.',
  ],
  [
    'Can I bring a tree I already have?',
    'Yes. Import a GEDCOM file, preview what it contains, then add it to your tree. You can export one back out whenever you like.',
  ],
  [
    'Does it understand Indian family customs?',
    'Yes. Profiles hold gotra, kul-devta and rites, the calendar finds each Shradh date, and relation names show in eleven Indian languages.',
  ],
  [
    'What happens if I stop using it?',
    'Export a GEDCOM copy and take your tree with you. Nothing is held back.',
  ],
];

export default async function Home() {
  const [page, showcase] = await Promise.all([getHomePage(), homeShowcase()]);
  const title = page?.heroHeading || page?.title || 'Build your family story together';
  const lead =
    page?.heroBody && page.heroBody.length <= 160
      ? page.heroBody
      : 'A private home for your whole family’s history: people, photographs, stories and the ceremonies that keep them remembered.';
  const hero =
    page?.heroImage && typeof page.heroImage === 'object'
      ? (page.heroImage as { url?: string; alt?: string; width?: number; height?: number })
      : undefined;
  return (
    <main className="home">
      <section className="home-hero">
        <div className="home-hero__copy">
          <h1 className="home-hero__title">{title}</h1>
          <p className="home-hero__sub">{lead}</p>
          <div className="home-hero__actions">
            <Link className="glow-button" href="/register">
              Start your tree
              <Icon name="arrow" size={18} />
            </Link>
            <Link className="ghost-button" href="/features">
              See what it does
            </Link>
          </div>
          <ul className="home-hero__proof" aria-label="Highlights">
            <li>
              <Icon name="lock" size={18} />
              Private
            </li>
            <li>
              <Icon name="users" size={18} />
              Shared
            </li>
            <li>
              <Icon name="shield" size={18} />
              Yours to export
            </li>
          </ul>
        </div>
        <div className="home-hero__visual">
          <div className="home-hero__halo" aria-hidden="true" />
          {hero?.url ? (
            <figure className="home-hero__photo">
              <Image
                src={hero.url}
                alt={hero.alt || 'Family history archive'}
                width={hero.width || 1400}
                height={hero.height || 1000}
                unoptimized
              />
            </figure>
          ) : null}
          <Constellation className={hero?.url ? 'constellation--overlay' : ''} />
        </div>
      </section>

      <Band
        title="Why families keep their history here"
        lead="Most family records live in one person’s notebook. Here, everyone can add to the story and you still keep control."
      >
        <Points
          items={[
            {
              icon: 'lock',
              title: 'Private by default',
              text: 'Only the people you invite can see the tree. Living people and private photographs stay hidden unless you say otherwise.',
            },
            {
              icon: 'spark',
              title: 'Made for Indian families',
              text: 'Gotra, kul-devta and Shradh dates sit on every profile, and relation names appear in eleven Indian languages.',
            },
            {
              icon: 'shield',
              title: 'Yours to keep',
              text: 'Import from other tools and export a GEDCOM copy any time. Your tree is never held hostage.',
            },
          ]}
        />
      </Band>

      <section className="home-bento" aria-label="Features">
        {features.map((feature) => (
          <article
            key={feature.title}
            className={`glow-card bento-card${feature.wide ? ' bento-card--wide' : ''}`}
            data-glow
          >
            <div className="bento-card__art">{feature.art}</div>
            <div>
              <h2>{feature.title}</h2>
              <p>{feature.text}</p>
            </div>
          </article>
        ))}
      </section>

      <PublicTreeShowcase featured={showcase.featured} biggest={showcase.biggest} />

      <section className="mk-split mk-split--flip">
        <div className="mk-split__copy">
          <h2>Remember the dates that matter</h2>
          <p>
            Each person who has passed gets a yearly Shradh date from their tithi, and your close
            family can be reminded before it arrives. Relation names follow the language your family
            speaks.
          </p>
          <Checks
            items={[
              'Annual Shradh and Pitru Paksha dates, worked out for you',
              'Dadi, Nana, Mausi and more in eleven Indian languages',
              'Merge your tree with a relative’s, with every match approved by you',
            ]}
          />
          <Link className="ghost-button" href="/features">
            Explore all features
          </Link>
        </div>
        <div className="mk-split__art glow-card" data-glow aria-label="Sample Shradh reminder">
          <div className="mk-sample">
            <small>Sample reminder</small>
            <strong>In 120 days</strong>
            <span className="mk-sample__name">Rohan Sen</span>
            <p>Annual Shradh: Wed, 14 Apr (Chaitra Shukla Navami)</p>
            <ul>
              <li>
                <span lang="hi">दादी</span> Dadi
              </li>
              <li>
                <span lang="hi">नाना</span> Nana
              </li>
              <li>
                <span lang="ta">பாட்டி</span> Paati
              </li>
              <li>
                <span lang="bn">ঠাকুমা</span> Thakuma
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="home-steps" aria-label="How it works">
        <ol>
          {steps.map((step, index) => (
            <li key={step.title} className="glow-card" data-glow>
              <span className="home-steps__index" aria-hidden="true">
                {index + 1}
              </span>
              <span className="home-steps__icon">
                <Icon name={step.icon} size={30} />
              </span>
              <div>
                <h2>{step.title}</h2>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <Band title="Questions people ask first">
        <div className="mk-faq">
          {faqs.map(([question, answer]) => (
            <details key={question} className="mk-faq__item glow-card">
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
        <p className="mk-prose">
          More answers on the <Link href="/faq">FAQ</Link>, or read how we protect your records on{' '}
          <Link href="/security">privacy and ownership</Link>.
        </p>
      </Band>

      <CtaBand
        title="Begin with one name."
        text="Add yourself, then a parent. The rest of the family tends to follow."
      />
    </main>
  );
}
