/** Maps the application's addresses to the demo's views; pages the demo lacks are hidden. */
import type { ComponentProps } from 'react';

export function demoHref(href: string): string | null {
  const [path, query = ''] = href.split('?');
  // Showcase cards link to /trees/<a person in that family>, which opens that family.
  const shown = path.match(/^\/trees\/([^/]+)$/);
  if (shown) return `#/tree/${shown[1]}`;
  if (path === '/trees') return '#/tree/';
  const person = new URLSearchParams(query).get('person') ?? '';
  const profile = path.match(/\/people\/([^/]+)$/);
  if (profile) return `#/profile/${profile[1]}`;
  if (path.endsWith('/list')) return `#/table/${person}`;
  if (path.endsWith('/chart')) return `#/tree/${person}`;
  if (path.endsWith('/relatives')) return `#/relatives/${person}`;
  return null;
}

export default function Link({ href, ...props }: ComponentProps<'a'> & { href: string }) {
  const target = demoHref(href);
  return target ? <a {...props} href={target} /> : null;
}
