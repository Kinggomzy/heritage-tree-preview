import type { NextConfig } from 'next';
import { withPayload } from '@payloadcms/next/withPayload';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const projectRoot = process.cwd();
const workspaceCandidate = resolve(projectRoot, '../..');
// Host pnpm links dependencies from the workspace root. The Docker context is
// an isolated /app install. Keep both dependency trees inside Turbopack's root.
const turbopackRoot = existsSync(resolve(workspaceCandidate, 'pnpm-workspace.yaml'))
  ? workspaceCandidate
  : projectRoot;

const isDev = process.env.NODE_ENV !== 'production';
const baseHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
];
// Next.js emits inline bootstrap scripts, so scripts keep 'unsafe-inline'; the
// rest of the policy blocks framing, plugins, foreign form targets and base hijacks.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? ' ws: wss:' : ''}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: '/:path*', headers: baseHeaders },
      // The Payload admin loads editor assets from other origins; leave its CSP to a later pass.
      {
        source: '/((?!admin|api).*)',
        headers: [{ key: 'Content-Security-Policy', value: contentSecurityPolicy }],
      },
    ];
  },
  output: 'standalone',
  // Windows bind mounts have served stale CSS from the persistent development
  // cache after source edits. Keep development restarts fresh; build caching is unchanged.
  experimental: { turbopackFileSystemCacheForDev: false },
  turbopack: {
    root: turbopackRoot,
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default withPayload(nextConfig);
