import { NextResponse } from 'next/server';
import { platformReady } from '@/lib/operations/readiness';

export const dynamic = 'force-dynamic';
export async function GET() {
  const ready = await platformReady();
  return NextResponse.json(
    { status: ready ? 'ready' : 'not-ready', service: 'platform' },
    { status: ready ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
