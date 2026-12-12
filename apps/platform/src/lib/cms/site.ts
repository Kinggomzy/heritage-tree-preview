import { cache } from 'react';
import { connection } from 'next/server';
import { getPayload } from 'payload';
import config from '../../../payload.config';
import { brandColors } from './colors';

export type SiteLink = { label: string; href: string };
export type SitePresentation = {
  name: string;
  colors?: ReturnType<typeof brandColors>;
  favicon?: string;
  appIcon?: string;
  defaultTitle?: string;
  defaultDescription?: string;
  logo?: { url: string; alt: string };
  headerLinks?: SiteLink[];
  cta?: SiteLink;
  footerColumns?: Array<{ heading: string; links: SiteLink[] }>;
  legalLinks?: SiteLink[];
  copyright?: string;
  banner?: { kind: 'announcement' | 'maintenance'; message: string; link?: SiteLink };
};
export function safeSiteHref(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 2048) return;
  const href = value.trim();
  if (href.startsWith('/') && !href.startsWith('//') && !href.includes('\\')) return href;
  try {
    const url = new URL(href);
    if (['https:', 'http:', 'mailto:'].includes(url.protocol)) return href;
  } catch {}
}
function links(value: unknown): SiteLink[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const href = safeSiteHref(item.href);
    return href && typeof item.label === 'string' && item.label.trim()
      ? [{ href, label: item.label.trim() }]
      : [];
  });
}
/** Never return complete private CMS globals to a public client. */
export const getSitePresentation = cache(async (): Promise<SitePresentation> => {
  await connection();
  try {
    const payload = await getPayload({ config });
    const [brand, navigation, settings, legal] = await Promise.all([
      payload.findGlobal({ slug: 'brand-settings', overrideAccess: true }),
      payload.findGlobal({ slug: 'navigation', overrideAccess: true }),
      payload.findGlobal({ slug: 'site-settings', overrideAccess: true }),
      payload.find({
        collection: 'legal-documents',
        where: { _status: { equals: 'published' } },
        limit: 100,
        sort: 'title',
        depth: 0,
        overrideAccess: true,
      }),
    ]);
    const logo = brand.assets?.logo,
      banner = settings.banner;
    const publicIcon = (value: unknown) => {
      if (!value || typeof value !== 'object') return undefined;
      const item = value as { visibility?: string; url?: string; mimeType?: string };
      return item.visibility === 'public' && item.mimeType?.startsWith('image/')
        ? item.url
        : undefined;
    };
    const bannerHref = safeSiteHref(banner?.linkUrl),
      ctaHref = safeSiteHref(navigation.headerCtaHref);
    return {
      name: brand.companyName || 'Family archive',
      colors: brandColors(brand.colours),
      favicon: publicIcon(brand.assets?.favicon),
      appIcon: publicIcon(brand.assets?.appIcon),
      defaultTitle: settings.defaultSeoTitle || undefined,
      defaultDescription: settings.defaultSeoDescription || undefined,
      ...(logo &&
      typeof logo === 'object' &&
      logo.visibility === 'public' &&
      logo.mimeType?.startsWith('image/') &&
      logo.url
        ? { logo: { url: logo.url, alt: logo.alt || brand.companyName || 'Family archive' } }
        : {}),
      headerLinks: links(navigation.headerLinks),
      ...(ctaHref && navigation.headerCtaLabel
        ? { cta: { href: ctaHref, label: navigation.headerCtaLabel } }
        : {}),
      footerColumns: navigation.footerColumns?.map(
        (column: { heading: string; links?: unknown }) => ({
          heading: column.heading,
          links: links(column.links),
        }),
      ),
      copyright: navigation.copyright || undefined,
      legalLinks: legal.docs.map((document) => ({
        label: document.title,
        href: `/legal/${encodeURIComponent(document.slug)}`,
      })),
      ...(banner?.enabled && banner.message?.trim()
        ? {
            banner: {
              kind: banner.kind === 'maintenance' ? 'maintenance' : 'announcement',
              message: banner.message.trim(),
              ...(bannerHref && banner.linkLabel
                ? { link: { href: bannerHref, label: banner.linkLabel } }
                : {}),
            },
          }
        : {}),
    };
  } catch {
    console.error('Public site presentation is unavailable; using the configured fallback shell.');
    return { name: 'Family archive' };
  }
});
