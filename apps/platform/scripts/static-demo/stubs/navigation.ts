import { useSyncExternalStore } from 'react';

/** The preview keeps the page address after the # so it works on any static host. */
export const sitePath = () => {
  const hash = window.location.hash.replace(/^#/, '');
  return hash.startsWith('/') ? hash.split('?')[0]! : '/';
};
const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
};
export const usePathname = () => useSyncExternalStore(subscribe, sitePath, () => '/');
export const useSearchParams = () => new URLSearchParams();
export const useRouter = () => ({
  push: (to: string) => (window.location.hash = to),
  replace: (to: string) => (window.location.hash = to),
  back: () => window.history.back(),
  refresh: () => undefined,
});
export class NotFoundSignal extends Error {}
export const notFound = (): never => {
  throw new NotFoundSignal('not found');
};
export const redirect = (to: string): never => {
  window.location.hash = to;
  throw new NotFoundSignal('redirect');
};
