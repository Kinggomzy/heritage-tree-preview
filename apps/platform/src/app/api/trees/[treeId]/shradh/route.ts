import { NextResponse } from 'next/server';
import { getPayload } from 'payload';
import config from '../../../../../../payload.config';
import type { CalendarData } from '@/lib/shradh/calendar-data';

import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { visibleRecords } from '@/lib/gramps/privacy';
import { lunarDay, lunarLabel, vikramSamvat } from '@/lib/hindu/calendar';
import { shradhInfo, todayInIndia } from '@/lib/hindu/shradh';
import { personName } from '@/lib/kinship';
import { profileFailure } from '@/lib/profile/failure';
import { treeContext } from '@/lib/profile/server';
import { canSee, sectionLevel, visibleEntries } from '@/lib/profile/visibility';
import { favourites } from '@/lib/shradh/message';
import { remembered, type NativeEvent, type NativePerson } from '@/lib/shradh/people';
import { choiceOf, shradhSettings } from '@/lib/shradh/server';
import { phoneNumber, whatsappReady } from '@/lib/shradh/whatsapp';

type RouteContext = { params: Promise<{ treeId: string }> };

async function preferences(userId: string) {
  const payload = await getPayload({ config });
  const found = await payload.find({
    collection: 'notification-preferences',
    where: { userId: { equals: userId } },
    limit: 1,
    overrideAccess: true,
  });
  return {
    payload,
    row: found.docs[0] as
      | { id: number; shradhReminders?: boolean; whatsappNumber?: string }
      | undefined,
  };
}

/** The tree's Shradh calendar, soonest first, with today's Hindu date. */
export async function GET(_request: Request, context: RouteContext) {
  try {
    const access = await resolveTreeAccess((await context.params).treeId);
    const tree = await treeContext(access);
    const [events, settings, { row }] = await Promise.all([
      tree.operations.listEvents(access),
      shradhSettings(access.productTreeId),
      preferences(access.userId),
    ]);
    const byEvent = new Map(
      (visibleRecords(access.role, events) as unknown as NativeEvent[]).map((event) => [
        event.handle,
        event,
      ]),
    );
    const today = todayInIndia();
    const people = (tree.people as unknown as NativePerson[]).flatMap((person) => {
      const profile = tree.rows.find((item) => item.personHandle === person.handle);
      const viewer = tree.viewerOf(person.handle);
      const privacy = profile?.privacy ?? {};
      if (!canSee(sectionLevel(privacy, 'events'), viewer)) return [];
      const setting = settings.find((item) => item.personHandle === person.handle);
      const death = remembered(person, byEvent, profile?.entries ?? [], Boolean(choiceOf(setting)));
      if (!death) return [];
      const info = shradhInfo(death, today, choiceOf(setting));
      return [
        {
          handle: person.handle,
          name: personName(person),
          death: info.death,
          upcoming: info.upcoming,
          favourites: favourites(visibleEntries(profile?.entries ?? [], privacy, viewer)),
        },
      ];
    });
    people.sort((a, b) => a.upcoming[0]!.daysAway - b.upcoming[0]!.daysAway);
    const day = lunarDay(today);
    return NextResponse.json(
      {
        today: { label: lunarLabel(day), samvat: vikramSamvat(today) },
        people,
        mine: {
          reminders: row?.shradhReminders !== false,
          whatsapp: row?.whatsappNumber ?? '',
        },
        whatsappReady: whatsappReady(),
      } satisfies CalendarData,
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return profileFailure(error);
  }
}

/** The signed-in member's own reminder choice. */
export async function PUT(request: Request, context: RouteContext) {
  try {
    const access = await resolveTreeAccess((await context.params).treeId);
    const body = (await request.json().catch(() => null)) as {
      reminders?: unknown;
      whatsapp?: unknown;
    } | null;
    const whatsapp = typeof body?.whatsapp === 'string' ? body.whatsapp.trim() : '';
    if (whatsapp && !phoneNumber(whatsapp))
      return NextResponse.json(
        { error: 'Enter the WhatsApp number with its country code, for example +91 98765 43210.' },
        { status: 422 },
      );
    const { payload, row } = await preferences(access.userId);
    const data = { shradhReminders: body?.reminders !== false, whatsappNumber: whatsapp };
    if (row)
      await payload.update({
        collection: 'notification-preferences',
        id: row.id,
        data,
        overrideAccess: true,
      });
    else
      await payload.create({
        collection: 'notification-preferences',
        data: { userId: access.userId, ...data },
        overrideAccess: true,
      });
    return NextResponse.json({ saved: true });
  } catch (error) {
    return profileFailure(error);
  }
}
