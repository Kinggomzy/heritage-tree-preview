import { NextResponse } from 'next/server';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { canViewPrivateRecords } from '@/lib/auth/capabilities';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { grampsRequest } from '@/lib/gramps/client';
import { chartError, resolvePrivateChartAccess } from '@/lib/gramps/chart-access';

type Context = { params: Promise<{ treeId: string }> };
type Relation = {
  relationship_string?: string;
  distance_common_origin?: number;
  distance_common_other?: number;
};
type SharedRelation = { relationship_string?: string; common_ancestors?: string[] };

export async function GET(_request: Request, context: Context) {
  try {
    const access = await resolveTreeAccess((await context.params).treeId);
    return NextResponse.json({ capabilities: { calculate: canViewPrivateRecords(access.role) } });
  } catch (error) {
    return chartError(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const access = await resolvePrivateChartAccess((await context.params).treeId);
    const body = await request.json().catch(() => null);
    const valid = (handle: unknown): handle is string =>
      typeof handle === 'string' && handle.length > 0 && handle.length <= 200;
    if (!valid(body?.first) || !valid(body?.second) || body.first === body.second)
      return NextResponse.json(
        { error: 'Choose two different people in this tree.' },
        { status: 422 },
      );
    const broker = new SyncTokenGrampsBroker(async () => access.syncToken);
    const result = await broker.withTreeSession(access, async (token) => {
      const path = `/api/relations/${encodeURIComponent(body.first)}/${encodeURIComponent(body.second)}`;
      const [direct, all] = await Promise.all([
        grampsRequest<Relation>(`${path}?depth=15&locale=en`, token),
        grampsRequest<SharedRelation[]>(`${path}/all?depth=15&locale=en`, token),
      ]);
      return {
        description: direct.relationship_string || null,
        firstDistance: direct.distance_common_origin,
        secondDistance: direct.distance_common_other,
        sharedAncestors: [...new Set(all.flatMap((relation) => relation.common_ancestors ?? []))],
      };
    });
    return NextResponse.json({ result }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return chartError(error);
  }
}
