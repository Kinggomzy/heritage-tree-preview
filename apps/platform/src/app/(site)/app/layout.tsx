import Link from 'next/link';
import type { ReactNode } from 'react';
import { ProductNavigation } from '@/components/ProductNavigation';
import { getSitePresentation } from '@/lib/cms/site';
import { BrandMark } from '@/components/icons';

export default async function ProductLayout({ children }: { children: ReactNode }) {
  const presentation = await getSitePresentation();
  return (
    <div className="product-shell">
      <a className="archive-skip-link" href="#page-content">
        Skip to content
      </a>
      <header className="product-shell__header">
        <Link className="product-shell__brand" href="/app">
          <BrandMark size={30} /> <span>{presentation.name}</span>
        </Link>
      </header>
      <ProductNavigation />
      <div className="product-shell__content" id="page-content" tabIndex={-1}>
        {children}
      </div>
    </div>
  );
}
