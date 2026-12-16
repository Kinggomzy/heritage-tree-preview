'use client';

import Image from 'next/image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LanguagePicker, useKinLanguage } from '@/components/KinLanguage';
import { buildGraph, findRelatives, genderOf, personName } from '@/lib/kinship';
import type { KinFamily, KinPerson } from '@/lib/kinship';
import { CARD_HEIGHT, CARD_WIDTH, layoutTree } from '@/lib/tree-layout';

const DEPTHS = [0, 1, 2, 3, 4, 5];
const ZOOM = { min: 30, max: 160, step: 10 };

export function FamilyTreeCanvas({
  people,
  families,
  focus,
  onFocus,
  profileHref,
  portraits,
}: {
  people: KinPerson[];
  families: KinFamily[];
  focus: string;
  onFocus: (handle: string) => void;
  /** Where a person's page is; no address means no link, as for people shown as private members. */
  profileHref?: (handle: string) => string | undefined;
  /** Picture address for each person who has one. */
  portraits?: Record<string, string>;
}) {
  const kin = useKinLanguage();
  const [up, setUp] = useState(3);
  const [down, setDown] = useState(2);
  // Until the reader picks a size, the tree is scaled to show as much of itself as is legible.
  const [chosenZoom, setZoom] = useState<number | null>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const graph = useMemo(() => buildGraph(people, families), [people, families]);
  const layout = useMemo(() => layoutTree(graph, focus, { up, down }), [graph, focus, up, down]);
  const titles = useMemo(
    () => new Map(findRelatives(graph, focus).map((item) => [item.handle, item])),
    [graph, focus],
  );
  const sorted = useMemo(
    () => [...people].sort((a, b) => personName(a).localeCompare(personName(b))),
    [people],
  );
  const fitted = (smallest: number) =>
    box.width && layout.width
      ? Math.max(
          smallest,
          Math.floor(
            Math.min((box.width - 80) / layout.width, (box.height - 80) / layout.height, 1) * 10,
          ) * 10,
        )
      : 90;
  const zoom = chosenZoom ?? Math.min(100, fitted(80));
  const scale = zoom / 100;

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(() =>
      setBox({ width: element.clientWidth, height: element.clientHeight }),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Keep the starting person in view whenever the tree is redrawn.
  useEffect(() => {
    const box = viewport.current;
    if (!box) return;
    box.scrollLeft = layout.focus.x * scale - box.clientWidth / 2 + 40;
    box.scrollTop = layout.focus.y * scale - box.clientHeight / 2 + 40;
  }, [layout, scale]);

  return (
    <>
      <div className="lineage-controls">
        <div className="auth-field">
          <label htmlFor="tree-focus">Starting person</label>
          <select id="tree-focus" value={focus} onChange={(event) => onFocus(event.target.value)}>
            {sorted.map((person) => (
              <option value={person.handle} key={person.handle}>
                {personName(person)}
              </option>
            ))}
          </select>
        </div>
        {(
          [
            ['tree-up', 'Generations above', up, setUp],
            ['tree-down', 'Generations below', down, setDown],
          ] as const
        ).map(([id, label, value, set]) => (
          <div className="auth-field kin-field" key={id}>
            <label htmlFor={id}>{label}</label>
            <select id={id} value={value} onChange={(event) => set(Number(event.target.value))}>
              {DEPTHS.map((depth) => (
                <option value={depth} key={depth}>
                  {depth}
                </option>
              ))}
            </select>
          </div>
        ))}
        <div className="lineage-zoom" role="group" aria-label="Tree size">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={zoom <= ZOOM.min}
            onClick={() => setZoom(Math.max(ZOOM.min, zoom - ZOOM.step))}
          >
            −
          </button>
          <output>{zoom}%</output>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={zoom >= ZOOM.max}
            onClick={() => setZoom(Math.min(ZOOM.max, zoom + ZOOM.step))}
          >
            +
          </button>
          <button type="button" onClick={() => setZoom(fitted(ZOOM.min))}>
            Fit
          </button>
        </div>
      </div>
      <LanguagePicker />
      <p className="archive-result-count" role="status">
        {layout.cards.length} people shown. Select a card to move the tree to that person; drag to
        look around.
        {layout.truncated && ' The tree is very large, so some branches are not drawn.'}
      </p>
      <div
        ref={viewport}
        className="family-tree"
        tabIndex={0}
        role="region"
        aria-label="Family tree. Scroll or drag to look around."
        onPointerDown={(event) => {
          if (event.pointerType !== 'mouse' || (event.target as Element).closest('button,a'))
            return;
          const box = event.currentTarget;
          drag.current = {
            x: event.clientX,
            y: event.clientY,
            left: box.scrollLeft,
            top: box.scrollTop,
          };
          box.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start) return;
          event.currentTarget.scrollLeft = start.left - (event.clientX - start.x);
          event.currentTarget.scrollTop = start.top - (event.clientY - start.y);
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <div
          className="family-tree__sizer"
          style={{ width: layout.width * scale, height: layout.height * scale }}
        >
          <div
            className="family-tree__canvas"
            style={{ width: layout.width, height: layout.height, transform: `scale(${scale})` }}
          >
            <svg width={layout.width} height={layout.height} aria-hidden="true">
              {layout.links.map((link) => (
                <path
                  key={link.key}
                  d={link.d}
                  className={link.partner ? 'family-tree__couple' : 'family-tree__branch'}
                />
              ))}
            </svg>
            <ul>
              {layout.cards.map((card) => {
                const person = graph.people.get(card.handle);
                const name = personName(person);
                const current = card.handle === focus;
                return (
                  <li
                    key={card.key}
                    className={`family-tree__card family-tree__card--${genderOf(person)}${current ? ' family-tree__card--focus' : ''}`}
                    style={{ left: card.x, top: card.y, width: CARD_WIDTH, height: CARD_HEIGHT }}
                  >
                    <button
                      type="button"
                      aria-current={current ? 'true' : undefined}
                      onClick={() => onFocus(card.handle)}
                    >
                      <span className="family-tree__photo" aria-hidden="true">
                        {portraits?.[card.handle] ? (
                          <Image
                            src={portraits[card.handle]!}
                            alt=""
                            fill
                            unoptimized
                            loading="lazy"
                            draggable={false}
                          />
                        ) : (
                          name.charAt(0).toUpperCase()
                        )}
                      </span>
                      <strong>{name}</strong>
                      <small>
                        <bdi>
                          {current
                            ? 'Starting person'
                            : kin.of(titles.get(card.handle) ?? { title: '' })}
                        </bdi>
                      </small>
                    </button>
                    {profileHref?.(card.handle) && (
                      <a href={profileHref(card.handle)} aria-label={`Open ${name}’s profile`}>
                        ↗
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
