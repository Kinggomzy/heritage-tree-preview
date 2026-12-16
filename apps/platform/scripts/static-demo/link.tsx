/** Maps the application's addresses to the demo's views; pages the demo lacks are hidden. */
import type { ComponentProps } from 'react';

export function demoHref(href: string): string | null {
  const [path, query = ''] = href.split('?');
  // The public pages of the site, including one page per shared tree.
  if (
    ['/', '/features', '/about', '/security', '/trees'].includes(path) ||
    /^\/trees\/[^/]+$/.test(path)
  )
    return query ? `#${path}?${query}` : `#${path}`;
  // Signing in or up opens the interactive app preview.
  if (path === '/register' || path === '/sign-in' || path === '/app' || path.startsWith('/app/'))
    if (!/\/(people|list|chart|relatives)/.test(path)) return '#/tree/';
  const person = new URLSearchParams(query).get('person') ?? '';
  const profile = !path.startsWith('/trees/') && path.match(/\/people\/([^/]+)$/);
  if (profile) return `#/profile/${profile[1]}`;
  if (path.endsWith('/list')) return `#/table/${person}`;
  if (path.endsWith('/chart')) return `#/tree/${person}`;
  if (path.endsWith('/relatives')) return `#/relatives/${person}`;
  return null;
}

export default function Link({ href, ...props }: ComponentProps<'a'> & { href: string }) {
  const target = demoHref(href);
  // Pages the preview does not have still link somewhere, to a note that says so.
  return <a {...props} href={target ?? `#${href.split('?')[0]}`} />;
}
