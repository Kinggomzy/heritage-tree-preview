import { NextResponse } from 'next/server';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { hasTreeCapability } from '@/lib/auth/capabilities';

export async function GET(_request: Request, { params }: { params: Promise<{ treeId: string }> }) {
  try {
    const access = await resolveTreeAccess((await params).treeId);
    return NextResponse.json(
      {
        capabilities: {
          import: hasTreeCapability(access.role, 'import'),
          export: hasTreeCapability(access.role, 'export'),
          privateRecords: hasTreeCapability(access.role, 'viewPrivate'),
        },
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    return NextResponse.json(
      {
        error:
          code === 'AUTH_REQUIRED'
            ? 'Sign in to transfer family records.'
            : 'This tree is unavailable to your account.',
      },
      { status: code === 'AUTH_REQUIRED' ? 401 : 403 },
    );
  }
}
