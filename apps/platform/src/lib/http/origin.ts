/** True when a request names an Origin other than the application's own. */
export function isForeignOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  return Boolean(origin) && origin !== new URL(process.env.APP_URL ?? request.url).origin;
}

export function foreignOriginResponse() {
  return Response.json({ error: 'This request came from another site.' }, { status: 403 });
}
