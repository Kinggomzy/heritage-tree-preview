'use client';

import { useEffect } from 'react';

const PAUSABLE = '.constellation, .home-hero__halo, .home-final__glow';

/**
 * Two small page-wide effects, mounted once in the root layout:
 * 1. cursor-following spotlight: writes --mx/--my on the hovered `[data-glow]` surface;
 * 2. pauses ambient animation (CSS and SVG SMIL) while it is scrolled out of view.
 */
export function AmbientEffects() {
  useEffect(() => {
    let frame = 0;
    const onMove = (event: PointerEvent) => {
      const target = (event.target as Element | null)?.closest<HTMLElement>('[data-glow]');
      if (!target) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = target.getBoundingClientRect();
        target.style.setProperty('--mx', `${event.clientX - box.left}px`);
        target.style.setProperty('--my', `${event.clientY - box.top}px`);
      });
    };
    const finePointer = !window.matchMedia('(hover: none)').matches;
    if (finePointer) document.addEventListener('pointermove', onMove, { passive: true });

    const observer =
      'IntersectionObserver' in window
        ? new IntersectionObserver((entries) => {
            for (const entry of entries) {
              const element = entry.target as HTMLElement;
              element.dataset.paused = entry.isIntersecting ? 'false' : 'true';
              if (element instanceof SVGSVGElement) {
                if (entry.isIntersecting) element.unpauseAnimations();
                else element.pauseAnimations();
              }
            }
          })
        : null;
    document.querySelectorAll(PAUSABLE).forEach((element) => observer?.observe(element));

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointermove', onMove);
      observer?.disconnect();
    };
  }, []);
  return null;
}
