import type { ReactNode } from 'react';
import { Constellation } from '@/components/Constellation';
import { BrandMark } from '@/components/icons';

export function AuthCard({
  title,
  lede,
  children,
}: {
  title: string;
  lede: string;
  children: ReactNode;
}) {
  return (
    <main className="auth-page">
      <div className="auth-page__visual" aria-hidden="true">
        <Constellation />
      </div>
      <section className="auth-card glow-card" aria-labelledby="auth-title" data-glow>
        <span className="auth-card__mark">
          <BrandMark size={36} />
        </span>
        <h1 id="auth-title">{title}</h1>
        <p className="auth-card__lede">{lede}</p>
        {children}
      </section>
    </main>
  );
}
