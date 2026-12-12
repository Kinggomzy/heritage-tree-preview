'use client';
import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  return () => window.removeEventListener('popstate', onChange);
}
function currentReturnPath() {
  const requested = new URLSearchParams(window.location.search).get('next') || '';
  const accountPaths = [
    '/app/account',
    '/app/account/profile',
    '/app/account/security',
    '/app/subscription',
  ];
  return /^\/invite\/[a-zA-Z0-9_-]+$/.test(requested) || accountPaths.includes(requested)
    ? requested
    : '/app';
}

export function useAuthReturnPath() {
  // Only invitations and explicit account destinations may override the default.
  // External and protocol-relative URLs must never become authentication redirects.
  return useSyncExternalStore(subscribe, currentReturnPath, () => '/app');
}
