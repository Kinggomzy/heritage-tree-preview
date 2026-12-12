import { NextResponse, type NextRequest } from 'next/server';

import { foreignOriginResponse, isForeignOrigin } from '@/lib/http/origin';

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Rejects cross-origin state changes. SameSite cookies alone do not cover
 * sibling subdomains, such as the Gramps host, which count as same-site.
 */
export function proxy(request: NextRequest) {
  if (safeMethods.has(request.method) || !isForeignOrigin(request)) return NextResponse.next();
  return foreignOriginResponse();
}

// Better Auth checks its own routes. Upload routes are left out because the proxy
// buffers and truncates large bodies; they call isForeignOrigin themselves.
export const config = {
  matcher: ['/api/((?!auth/|trees/[^/]+/(?:media$|gedcom/import|backups/upload)).*)'],
};
