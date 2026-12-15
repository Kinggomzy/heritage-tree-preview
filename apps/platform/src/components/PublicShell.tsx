'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import Image from 'next/image';
import type { SitePresentation } from '@/lib/cms/site';
import { BrandMark } from '@/components/icons';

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
      <footer className="public-shell__footer">
        <p>
          <strong>
            <BrandMark size={22} /> {presentation.name}
          </strong>
          {presentation.copyright && <small>{presentation.copyright}</small>}
        </p>
        {presentation.footerColumns?.map((column, index) => (
          <nav key={`${column.heading}-${index}`} aria-label={column.heading}>
            <strong>{column.heading}</strong>
            {column.links.map((link, index) => (
              <Link key={`${link.href}-${index}`} href={link.href}>
                {link.label}
              </Link>
            ))}
          </nav>
        ))}
        <nav aria-label="Legal navigation">
          {(presentation.legalLinks
            ? presentation.legalLinks.map((item) => [item.label, item.href])
            : legalLinks
          ).map(([label, href]) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
          <Link href="/security">Privacy and ownership</Link>
          <Link href="/contact">Contact</Link>
        </nav>
      </footer>
    </div>
  );
}
