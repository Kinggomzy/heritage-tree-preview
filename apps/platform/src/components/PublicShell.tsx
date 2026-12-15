'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import Image from 'next/image';
import type { SitePresentation } from '@/lib/cms/site';
import { BrandMark, Icon } from '@/components/icons';

const primaryLinks = [
  ['Features', '/features'],
  ['Pricing', '/pricing'],
  ['FAQ', '/faq'],
  ['Blog', '/blog'],
] as const;

const legalLinks = [
  ['Privacy', '/legal/privacy-policy'],
  ['Terms', '/legal/terms-of-service'],
  ['Cookies', '/legal/cookie-policy'],
  ['Data deletion', '/legal/data-deletion-policy'],
] as const;

function isProductRoute(pathname: string): boolean {
  return (
    pathname === '/app' ||
    pathname.startsWith('/app/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/')
  );
}

export function PublicShell({
  children,
  presentation,
}: {
  children: ReactNode;
  presentation: SitePresentation;
}) {
  const pathname = usePathname() ?? '';
  const banner = presentation.banner;
  const notice = banner ? (
    <aside
      className={`site-notice site-notice--${banner.kind}`}
      aria-label={banner.kind === 'maintenance' ? 'Maintenance notice' : 'Announcement'}
    >
      <strong>
        {banner.kind === 'maintenance' ? 'Maintenance notice' : 'From the archive team'}
      </strong>
      <p>{banner.message}</p>
      {banner.link && <Link href={banner.link.href}>{banner.link.label}</Link>}
    </aside>
  ) : null;
  if (isProductRoute(pathname))
    return (
      <>
        {pathname.startsWith('/app') ? notice : null}
        {children}
      </>
    );

  const legal = (
    presentation.legalLinks?.length
      ? presentation.legalLinks.map((item) => ({ label: item.label, href: item.href }))
      : legalLinks.map(([label, href]) => ({ label, href }))
  ).concat([{ label: 'Privacy and ownership', href: '/security' }]);
  const sections: Array<{ heading: string; links: Array<{ label: string; href: string }> }> =
    presentation.footerColumns?.length
      ? presentation.footerColumns
      : [
          {
            heading: 'Product',
            links: [
              { label: 'Features', href: '/features' },
              { label: 'Pricing', href: '/pricing' },
              { label: 'FAQ', href: '/faq' },
              { label: 'Blog', href: '/blog' },
            ],
          },
          {
            heading: 'Company',
            links: [
              { label: 'About', href: '/about' },
              { label: 'Contact', href: '/contact' },
            ],
          },
        ];
  const footerColumns = [...sections, { heading: 'Legal', links: legal }];

  return (
    <div className="public-shell">
      <div className="public-shell__aurora" aria-hidden="true" />
      <a className="archive-skip-link" href="#page-content">
        Skip to content
      </a>
      <header className="public-shell__header">
        <Link className="public-shell__brand" href="/" aria-label={`${presentation.name} home`}>
          {presentation.logo ? (
            <Image
              src={presentation.logo.url}
              alt={presentation.logo.alt}
              width={160}
              height={48}
              unoptimized
              className="site-brand-logo"
            />
          ) : (
            <>
              <BrandMark />
              <span>{presentation.name}</span>
            </>
          )}
        </Link>
        <nav aria-label="Primary navigation" className="public-shell__nav">
          {(presentation.headerLinks
            ? presentation.headerLinks.map((item) => [item.label, item.href])
            : primaryLinks
          ).map(([label, href]) => (
            <Link
              key={href}
              href={href}
              aria-current={
                pathname === href || pathname.startsWith(`${href}/`) ? 'page' : undefined
              }
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="public-shell__actions">
          <Link className="public-shell__sign-in" href="/sign-in">
            Sign in
          </Link>
          <Link className="public-shell__cta" href={presentation.cta?.href || '/register'}>
            {presentation.cta?.label || 'Start your tree'}
          </Link>
        </div>
      </header>
      {notice}
      <div className="public-shell__content" id="page-content" tabIndex={-1}>
        {children}
      </div>
      <footer className="site-footer">
        <div className="site-footer__glow" aria-hidden="true" />
        <div className="site-footer__main">
          <div className="site-footer__brand">
            <Link className="site-footer__name" href="/" aria-label={`${presentation.name} home`}>
              <BrandMark size={34} />
              <span>{presentation.name}</span>
            </Link>
            <p>
              A private home for your family’s history: people, photographs, stories and the
              ceremonies that keep them remembered.
            </p>
            <Link className="glow-button" href={presentation.cta?.href || '/register'}>
              {presentation.cta?.label || 'Start your tree'}
              <Icon name="arrow" size={18} />
            </Link>
          </div>
          <div className="site-footer__columns">
            {footerColumns.map((column) => (
              <nav key={column.heading} aria-label={column.heading}>
                <h2>{column.heading}</h2>
                <ul>
                  {column.links.map((link) => (
                    <li key={`${column.heading}-${link.href}-${link.label}`}>
                      <Link href={link.href}>{link.label}</Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="site-footer__bottom">
          <small>{presentation.copyright || `© ${presentation.name}`}</small>
          <ul className="site-footer__badges" aria-label="Our promises">
            <li>
              <Icon name="lock" size={15} /> Private by default
            </li>
            <li>
              <Icon name="shield" size={15} /> Yours to export
            </li>
          </ul>
          <a className="site-footer__top" href="#page-content">
            Back to top <Icon name="arrow" size={15} />
          </a>
        </div>
      </footer>
    </div>
  );
}
