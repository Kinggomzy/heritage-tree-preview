import { NextResponse } from 'next/server';

import { hasTreeCapability } from '@/lib/auth/capabilities';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { visibleRecords } from '@/lib/gramps/privacy';
import { profileFailure } from '@/lib/profile/failure';
import { canViewPhoto, photoDetails, savePhotoDetail } from '@/lib/profile/photo-details';
import { operationsFor, uploadsBy } from '@/lib/profile/server';
import { LEVELS, type Level } from '@/lib/profile/visibility';

type RouteContext = { params: Promise<{ treeId: string; handle: string }> };
const refuse = (status: number, error: string) => NextResponse.json({ error }, { status });

/** Sets when a photo was taken and who may see it: the uploader or a tree editor. */
export async function PUT(request: Request, context: RouteContext) {
  try {
    const { treeId, handle } = await context.params;
    const access = await resolveTreeAccess(treeId);
    const media = visibleRecords(access.role, await operationsFor(access).listMedia(access));
    if (!media.some((item) => item.handle === handle) || !(await canViewPhoto(access, handle)))
      return refuse(404, 'This photo is unavailable.');
    const [existing] = await photoDetails(access.productTreeId, handle);
    const uploaded = (await uploadsBy(access.productTreeId, access.userId)).includes(handle);
    const mine = existing ? existing.ownerId === access.userId : uploaded;
    if (!mine && !hasTreeCapability(access.role, 'edit'))
      return refuse(403, 'Only the person who added this photo or an editor can change it.');

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return refuse(422, 'Check the photo details.');
    const part = (value: unknown) => (value === '' || value == null ? null : Number(value));
    const data = {
      year: 'year' in body ? part(body.year) : (existing?.year ?? null),
      month: 'month' in body ? part(body.month) : (existing?.month ?? null),
      day: 'day' in body ? part(body.day) : (existing?.day ?? null),
      audience: (body.audience ?? existing?.audience ?? 'tree') as Level,
      ownerId: existing?.ownerId ?? access.userId,
    };
    const { year, month, day } = data;
    const whole = (value: number, from: number, to: number) =>
      Number.isInteger(value) && value >= from && value <= to;
    if (
      !LEVELS.includes(data.audience) ||
      (year !== null && !whole(year, 1800, new Date().getFullYear())) ||
      (month !== null && (year === null || !whole(month, 1, 12))) ||
      (day !== null &&
        (month === null || !whole(day, 1, new Date(Date.UTC(year!, month, 0)).getUTCDate())))
    )
      return refuse(422, 'Enter a real date: the year, then the month, then the day.');
    await savePhotoDetail(access.productTreeId, handle, data);
    return NextResponse.json({ saved: true });
  } catch (error) {
    return profileFailure(error);
  }
}
