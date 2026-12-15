'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import type { PublicCard } from '@/lib/public-trees/load';

/** A small tree drawn from the tree's name, so each card looks its own without any photo. */
function TreeArt({ seed }: { seed: string }) {
  let state = [...seed].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7) || 1;
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const colors = ['var(--moss)', 'var(--ember)', 'var(--mint-2)'];
  const nodes: Array<{ x: number; y: number; c: string }> = [];
  const links: string[] = [];
  const rows = 4;
  let row: Array<{ x: number; y: number }> = [{ x: 110, y: 100 }];
  nodes.push({ ...row[0], c: colors[0] });
  for (let level = 1; level < rows; level++) {
    const y = 100 - level * 26;
    const out: Array<{ x: number; y: number }> = [];
    for (const parent of row) {
      const spread = 56 / level;
      for (const side of [-1, 1]) {
        if (level > 1 && next() < 0.28) continue;
        const x = Math.max(10, Math.min(210, parent.x + side * (spread * (0.7 + next() * 0.5))));
        out.push({ x, y });
        links.push(`M${parent.x} ${parent.y}C${parent.x} ${y + 13} ${x} ${y + 13} ${x} ${y}`);
        nodes.push({ x, y, c: colors[Math.floor(next() * colors.length)] });
      }
    }
    row = out;
  }
  return (
    <svg viewBox="0 0 220 112" className="tree-card__art" aria-hidden="true" focusable="false">
      {links.map((d) => (
        <path key={d} d={d} className="art__line" />
      ))}
      {nodes.map((node, index) => (
        <circle key={index} cx={node.x} cy={node.y} r={index === 0 ? 7 : 5} fill={node.c} />
      ))}
    </svg>
  );
}

export function PublicTreeCard({
  card,
  rank,
  share,
}: {
  card: PublicCard;
  rank?: number;
  /** This tree's size as a fraction of the largest, for the bar. */
  share?: number;
}) {
  return (
    <Link
      href={`/trees/${encodeURIComponent(card.slug)}`}
      className="tree-card glow-card"
      data-glow
    >
      <TreeArt seed={card.slug} />
      {rank !== undefined && (
        <span className="tree-card__rank" aria-label={`Number ${rank} by size`}>
          {rank}
        </span>
      )}
      <h3>{card.name}</h3>
      <p>{card.tagline || 'A family tree shared for anyone to browse.'}</p>
      {card.surnames.length > 0 && (
        <ul className="tree-card__names" aria-label="Common surnames">
          {card.surnames.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      )}
      {share !== undefined && (
        <span className="tree-card__bar" aria-hidden="true">
          <span style={{ width: `${Math.max(6, Math.round(share * 100))}%` }} />
        </span>
      )}
      <span className="tree-card__foot">
        <span>
          <strong>{card.named}</strong> people
        </span>
        <span className="tree-card__open">
          Open tree <Icon name="arrow" size={16} />
        </span>
      </span>
    </Link>
  );
}

const SLIDE_MS = 6500;

function Slideshow({
  cards,
  label,
  ranked = false,
  autoplay = false,
}: {
  cards: PublicCard[];
  label: string;
  ranked?: boolean;
  autoplay?: boolean;
}) {
  const track = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);
  const [calm, setCalm] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const top = cards[0]?.named || 1;

  const go = useCallback((index: number) => {
    const element = track.current;
    const slide = element?.children[index] as HTMLElement | undefined;
    if (!element || !slide) return;
    element.scrollTo({ left: slide.offsetLeft - element.offsetLeft, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setCalm(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const measure = () => setOverflowing(element.scrollWidth > element.clientWidth + 8);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [cards.length]);

  function onScroll() {
    const element = track.current;
    if (!element) return;
    const slides = [...element.children] as HTMLElement[];
    const left = element.scrollLeft;
    const nearest = slides.reduce(
      (best, slide, index) =>
        Math.abs(slide.offsetLeft - element.offsetLeft - left) <
        Math.abs(slides[best].offsetLeft - element.offsetLeft - left)
          ? index
          : best,
      0,
    );
    setActive(nearest);
  }

  useEffect(() => {
    if (!autoplay || !overflowing || !playing || held || calm) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const element = track.current;
      if (!element) return;
      const atEnd = element.scrollLeft + element.clientWidth >= element.scrollWidth - 8;
      go(atEnd ? 0 : Math.min(active + 1, cards.length - 1));
    }, SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [autoplay, overflowing, playing, held, calm, active, cards.length, go]);

  return (
    <div
      className={`showcase__slides${ranked ? ' showcase__slides--ranked' : ''}`}
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div className="showcase__stage">
        <ul className="showcase__track" ref={track} onScroll={onScroll} tabIndex={-1}>
          {cards.map((card, index) => (
            <li
              key={card.slug}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${cards.length}`}
            >
              <PublicTreeCard
                card={card}
                rank={ranked ? index + 1 : undefined}
                share={ranked ? card.named / top : undefined}
              />
            </li>
          ))}
        </ul>
        {overflowing && (
          <>
            <button
              type="button"
              className="showcase__step showcase__step--prev"
              aria-label="Previous tree"
              disabled={active <= 0}
              onClick={() => go(Math.max(0, active - 1))}
            >
              <Icon name="arrow" size={20} style={{ transform: 'rotate(180deg)' }} />
            </button>
            <button
              type="button"
              className="showcase__step showcase__step--next"
              aria-label="Next tree"
              disabled={active >= cards.length - 1}
              onClick={() => go(Math.min(cards.length - 1, active + 1))}
            >
              <Icon name="arrow" size={20} />
            </button>
          </>
        )}
      </div>
      {overflowing && (
        <div className="showcase__controls">
          <div className="showcase__dots">
            {cards.map((card, index) => (
              <button
                key={card.slug}
                type="button"
                aria-label={`Show ${card.name}`}
                aria-current={index === active ? 'true' : undefined}
                onClick={() => go(index)}
              />
            ))}
          </div>
          {autoplay && (
            <button
              type="button"
              className="showcase__play"
              aria-pressed={!playing}
              onClick={() => setPlaying((value) => !value)}
            >
              {playing && !calm ? 'Pause slideshow' : 'Play slideshow'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function PublicTreeShowcase({
  featured,
  biggest,
}: {
  featured: PublicCard[];
  biggest: PublicCard[];
}) {
  if (!featured.length && !biggest.length) return null;
  return (
    <>
      {featured.length > 0 && (
        <section className="mk-band showcase" aria-labelledby="featured-title">
          <div className="mk-band__head">
            <h2 id="featured-title">Featured family trees</h2>
            <p>
              Shared by their owners for anyone to explore. People appear only as their family
              chose.
            </p>
          </div>
          <Slideshow cards={featured} label="Featured family trees" autoplay />
        </section>
      )}
      {biggest.length > 0 && (
        <section className="mk-band showcase" aria-labelledby="biggest-title">
          <div className="mk-band__head">
            <h2 id="biggest-title">The largest trees</h2>
            <p>Ranked by the people each family has chosen to show by name.</p>
          </div>
          <Slideshow cards={biggest} label="The largest family trees" ranked />
          <p className="mk-prose">
            <Link href="/trees">Browse every shared tree</Link>
          </p>
        </section>
      )}
    </>
  );
}
