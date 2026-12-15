import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/icons';

export function PageHero({
  title,
  lead,
  children,
}: {
  title: string;
  lead: string;
  children?: ReactNode;
}) {
  return (
    <header className="mk-hero">
      <h1 className="mk-hero__title">{title}</h1>
      <p className="mk-hero__lead">{lead}</p>
      {children && <div className="mk-hero__actions">{children}</div>}
    </header>
  );
}

export type Point = { icon: IconName; title: string; text: string };

export function Points({ items }: { items: readonly Point[] }) {
  return (
    <ul className="mk-points">
      {items.map((item) => (
        <li key={item.title} className="glow-card" data-glow>
          <span className="mk-points__icon">
            <Icon name={item.icon} size={26} />
          </span>
          <h3>{item.title}</h3>
          <p>{item.text}</p>
        </li>
      ))}
    </ul>
  );
}

export function Checks({ items }: { items: readonly string[] }) {
  return (
    <ul className="mk-checks">
      {items.map((item) => (
        <li key={item}>
          <Icon name="check" size={18} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function Band({
  id,
  title,
  lead,
  children,
}: {
  id?: string;
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <section className="mk-band" id={id} aria-labelledby={id ? `${id}-title` : undefined}>
      <div className="mk-band__head">
        <h2 id={id ? `${id}-title` : undefined}>{title}</h2>
        {lead && <p>{lead}</p>}
      </div>
      {children}
    </section>
  );
}

export function Split({
  title,
  text,
  art,
  flip,
  children,
}: {
  title: string;
  text: string;
  art: ReactNode;
  flip?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className={`mk-split${flip ? ' mk-split--flip' : ''}`}>
      <div className="mk-split__copy">
        <h2>{title}</h2>
        <p>{text}</p>
        {children}
      </div>
      <div className="mk-split__art glow-card" data-glow>
        {art}
      </div>
    </section>
  );
}

export function CtaBand({ title, text }: { title: string; text: string }) {
  return (
    <section className="home-final mk-cta">
      <div className="home-final__glow" aria-hidden="true" />
      <div className="mk-cta__inner">
        <h2>{title}</h2>
        <p>{text}</p>
        <div className="mk-hero__actions">
          <Link className="glow-button glow-button--large" href="/register">
            Start your tree
            <Icon name="arrow" size={20} />
          </Link>
          <Link className="ghost-button" href="/pricing">
            See the plans
          </Link>
        </div>
      </div>
    </section>
  );
}
