const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 5;
const MAX_TRACKED = 5000;
const hits = new Map<string, number[]>();

/** Client address as set by Cloudflare or appended by Caddy (last forwarded hop). */
export function clientAddress(request: Request): string {
  const cloudflare = request.headers.get('cf-connecting-ip');
  if (cloudflare) return cloudflare.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded?.split(',').pop()?.trim() || 'unknown';
}

/** Returns true when this address has exhausted its enquiry allowance. */
export function isRateLimited(address: string, now = Date.now()): boolean {
  const recent = (hits.get(address) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(address, recent);
    return true;
  }
  recent.push(now);
  hits.delete(address);
  hits.set(address, recent);
  if (hits.size > MAX_TRACKED) hits.delete(hits.keys().next().value as string);
  return false;
}
