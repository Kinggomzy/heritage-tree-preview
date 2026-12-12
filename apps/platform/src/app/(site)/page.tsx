import config from '../../../payload.config';
import { getPayload } from 'payload';
import Link from 'next/link';
import type { Metadata } from 'next';
import Image from 'next/image';
import { Constellation } from '@/components/Constellation';
import { Icon, type IconName } from '@/components/icons';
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

const features: Array<{ title: string; art: React.ReactNode; wide?: boolean }> = [
  { title: 'Family tree', art: <ArtTree />, wide: true },
  { title: 'Fan chart', art: <ArtFan /> },
  { title: 'Timeline', art: <ArtTimeline /> },
  { title: 'Places', art: <ArtMap /> },
  { title: 'Photos and records', art: <ArtMedia />, wide: true },
  { title: 'Private by default', art: <ArtPrivacy /> },
  { title: 'Import GEDCOM', art: <ArtImport /> },
  { title: 'Invite family', art: <ArtInvite /> },
];

const steps: Array<{ title: string; icon: IconName }> = [
  { title: 'Add people', icon: 'users' },
  { title: 'Invite family', icon: 'mail' },
  { title: 'Explore together', icon: 'fan' },
];

export default async function Home() {
  const page = await getHomePage();
  const title = page?.heroHeading || page?.title || 'Build your family story together';
  const lead = page?.heroBody && page.heroBody.length <= 90 ? page.heroBody : '';
  const hero =
    page?.heroImage && typeof page.heroImage === 'object'
      ? (page.heroImage as { url?: string; alt?: string; width?: number; height?: number })
      : undefined;
  return (
    <main className="home">
      <section className="home-hero">
        <div className="home-hero__copy">
          <h1 className="home-hero__title">{title}</h1>
          {lead && <p className="home-hero__sub">{lead}</p>}
          <div className="home-hero__actions">
            <Link className="glow-button" href="/register">
              Start your tree
              <Icon name="arrow" size={18} />
            </Link>
            <Link className="ghost-button" href="/pricing">
              Plans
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

      <section className="home-bento" aria-label="Features">
        {features.map((feature) => (
          <article
            key={feature.title}
            className={`glow-card bento-card${feature.wide ? ' bento-card--wide' : ''}`}
            data-glow
          >
            <div className="bento-card__art">{feature.art}</div>
            <h2>{feature.title}</h2>
          </article>
        ))}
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
              <h2>{step.title}</h2>
            </li>
          ))}
        </ol>
      </section>

      <section className="home-final">
        <div className="home-final__glow" aria-hidden="true" />
        <Link className="glow-button glow-button--large" href="/register">
          Start your tree
          <Icon name="arrow" size={20} />
        </Link>
      </section>
    </main>
  );
}
