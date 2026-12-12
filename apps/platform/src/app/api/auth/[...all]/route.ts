import { toNextJsHandler } from 'better-auth/next-js';

import { auth } from '@/lib/auth/server';
import { organizationHttpAllowed } from '@/lib/auth/organization-http';

const handlers = toNextJsHandler(auth);
async function handle(request: Request) {
  if (!organizationHttpAllowed(request))
    return Response.json(
      { error: 'Use the tree workspace to manage memberships and invitations.' },
      { status: 403 },
    );
  const handler = handlers[request.method as keyof typeof handlers];
  if (!handler) return new Response(null, { status: 405 });
  return handler(request);
}
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const PUT = handle;
export const DELETE = handle;
