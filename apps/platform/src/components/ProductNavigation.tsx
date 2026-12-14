'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, type IconName } from '@/components/icons';
const items: ReadonlyArray<readonly [string, string, IconName]> = [
  ['Home', '/app', 'home'],
  ['My trees', '/app/workspaces', 'tree'],
  ['Create tree', '/app/trees', 'plus'],
  ['Plans', '/app/subscription', 'card'],
  ['Feedback', '/app/feedback', 'quote'],
];
export function ProductNavigation() {
  const pathname = usePathname();
  return (
    <nav aria-label="Workspace navigation" className="archive-nav">
      {items.map(([label, href, icon]) => {
        const active =
          href === '/app'
            ? pathname === '/app'
            : pathname?.startsWith(href) ||
              (href === '/app/workspaces' && pathname?.startsWith('/app/tree/'));
        return (
          <Link
            // Feedback carries the page it was opened from.
            href={
              href === '/app/feedback' && !active
                ? { pathname: href, query: { from: pathname } }
                : href
            }
            key={href}
            aria-current={active ? 'page' : undefined}
          >
            <span className="archive-nav__mark" aria-hidden="true">
              <Icon name={icon} size={22} />
            </span>
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
