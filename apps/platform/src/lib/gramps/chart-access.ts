import { NextResponse } from 'next/server';
import { canViewPrivateRecords } from '@/lib/auth/capabilities';
import { resolveTreeAccess } from '@/lib/auth/tree-access';

export async function resolvePrivateChartAccess(treeId: string) {
  const access = await resolveTreeAccess(treeId);
  // A service session can traverse private intermediate people. Until the broker
  // supports a role-restricted Gramps session, whole-tree calculations require
  // permission to see those records, even when both selected people are public.
  if (!canViewPrivateRecords(access.role)) throw new Error('PRIVATE_CHART_ACCESS_REQUIRED');
  return access;
}

export function chartError(error: unknown) {
  const code = error instanceof Error ? error.message : '';
  if (code === 'AUTH_REQUIRED')
    return NextResponse.json({ error: 'Sign in to open this chart.' }, { status: 401 });
  if (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED', 'PRIVATE_CHART_ACCESS_REQUIRED'].includes(code))
    return NextResponse.json(
      {
        error:
          'This chart requires a role with private-record access because it can include private family connections.',
      },
      { status: 403 },
    );
  if (code === 'TREE_BROKER_NOT_READY')
    return NextResponse.json({ error: 'This tree is still being prepared.' }, { status: 409 });
  console.error('Gramps chart operation failed', error);
  return NextResponse.json(
    { error: 'The chart service is unavailable. Please try again.' },
    { status: 502 },
  );
}
