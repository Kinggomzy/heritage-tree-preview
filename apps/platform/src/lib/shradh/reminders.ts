/**
 * Sends Shradh reminders to the closest living family before both yearly dates. Each message is
 * claimed in the reminder log before it is sent, so restarts and repeat runs do not send twice.
 */
import { getPayload } from 'payload';
import config from '../../../payload.config';
import { serviceOperations } from '../gramps/tree-service';
import { escapeEmailHtml, sendTransactionalEmail } from '../email/transport';
import { shradhInfo, todayInIndia } from '../hindu/shradh';
import { buildGraph, findRelatives, personName, type KinFamily } from '../kinship';
import { profileRows } from '../profile/server';
import { livingRelatives, remembered, type NativeEvent, type NativePerson } from './people';
import { reminderMessage } from './message';
import { choiceOf, shradhRecords, shradhSettings } from './server';
import { phoneNumber, sendWhatsApp, whatsappReady } from './whatsapp';

export const reminderDays = () =>
  (process.env.SHRADH_REMINDER_DAYS || '7,1')
    .split(',')
    .map(Number)
    .filter((day) => Number.isInteger(day) && day >= 0)
    .sort((a, b) => a - b);

type Recipient = { id: string; email?: string; whatsapp?: string; relation?: string };

async function memberContact(userId: string): Promise<Omit<Recipient, 'relation'> | null> {
  const payload = await getPayload({ config });
  const { auth } = await import('../auth/server');
  const user = await (await auth.$context).internalAdapter.findUserById(userId);
  if (!user) return null;
  const [preferences, account] = await Promise.all(
    (['notification-preferences', 'product-access'] as const).map((collection) =>
      payload.find({
        collection,
        where: { userId: { equals: userId } },
        limit: 1,
        overrideAccess: true,
      }),
    ),
  );
  const choice = preferences!.docs[0] as
    | { shradhReminders?: boolean; whatsappNumber?: string }
    | undefined;
  const status = (account!.docs[0] as { status?: string } | undefined)?.status;
  if (choice?.shradhReminders === false || status === 'suspended') return null;
  return {
    id: userId,
    email: user.emailVerified ? user.email : undefined,
    whatsapp: choice?.whatsappNumber || undefined,
  };
}

async function claim(treeId: string, key: string) {
  const payload = await getPayload({ config });
  try {
    await payload.create({
      collection: 'reminder-log',
      data: { key, treeId },
      overrideAccess: true,
    });
    return true;
  } catch {
    return false; // Already sent: the key is unique.
  }
}

async function release(key: string) {
  const payload = await getPayload({ config });
  await payload.delete({
    collection: 'reminder-log',
    where: { key: { equals: key } },
    overrideAccess: true,
  });
}

async function deliver(
  treeId: string,
  base: string,
  to: Recipient,
  message: ReturnType<typeof reminderMessage>,
) {
  let sent = 0;
  const channels = [
    to.email
      ? {
          name: 'email',
          run: () =>
            sendTransactionalEmail({
              to: to.email!,
              subject: message.subject,
              text: message.text,
              html: message.lines.map((line) => `<p>${escapeEmailHtml(line)}</p>`).join(''),
            }),
        }
      : null,
    to.whatsapp && phoneNumber(to.whatsapp)
      ? { name: 'whatsapp', run: () => sendWhatsApp(phoneNumber(to.whatsapp!)!, message.lines) }
      : null,
  ];
  for (const channel of channels) {
    if (!channel || (channel.name === 'whatsapp' && !whatsappReady())) continue;
    const key = `${base}:${to.id}:${channel.name}`;
    if (!(await claim(treeId, key))) continue;
    try {
      await channel.run();
      sent++;
    } catch (error) {
      await release(key);
      console.error('Shradh reminder could not be sent', error);
    }
  }
  return sent;
}

type Tree = {
  id: number | string;
  organizationId: string;
  ownerUserId: string;
  grampsTreeId: string;
  grampsSyncToken?: string | null;
  grampsServiceCredentials?: string | null;
};

async function remindTree(tree: Tree, days: number[]) {
  const treeId = String(tree.id);
  const [rows, settings] = await Promise.all([profileRows(treeId), shradhSettings(treeId)]);
  // Only trees that record Hindu custom need their genealogy loaded.
  const hindu = rows.some((row) =>
    row.entries?.some((entry) => entry.key === 'religion' && entry.value === 'Hinduism'),
  );
  if (!hindu && !settings.some((setting) => choiceOf(setting))) return 0;
  const { access, operations } = serviceOperations(tree, treeId);
  const [people, families, events] = await Promise.all([
    operations.listPeople(access),
    operations.listFamilies(access),
    operations.listEvents(access),
  ]);
  const byEvent = new Map((events as unknown as NativeEvent[]).map((item) => [item.handle, item]));
  const persons = people as unknown as NativePerson[];
  const graph = buildGraph(persons, families as unknown as KinFamily[]);
  const appUrl = process.env.APP_URL ?? 'http://localhost:3000';
  let sent = 0;
  for (const person of persons) {
    const row = rows.find((item) => item.personHandle === person.handle);
    const setting = settings.find((item) => item.personHandle === person.handle);
    if (setting?.remindersOff) continue;
    const entries = row?.entries ?? [];
    const death = remembered(person, byEvent, entries, Boolean(choiceOf(setting)));
    if (!death) continue;
    const info = shradhInfo(death, todayInIndia(), choiceOf(setting));
    const due = info.upcoming.flatMap((upcoming) => {
      const offset = days.find((day) => upcoming.daysAway <= day);
      return offset === undefined ? [] : [{ upcoming, offset }];
    });
    if (!due.length) continue;
    const recipients: Recipient[] = [];
    for (const relative of livingRelatives(graph, person.handle, byEvent)) {
      const linked = rows.find((item) => item.personHandle === relative.handle)?.userId;
      const contact = linked ? await memberContact(linked) : null;
      if (!contact) continue;
      // The relation as the recipient sees the departed person.
      const back = findRelatives(graph, relative.handle).find(
        (item) => item.handle === person.handle,
      );
      recipients.push({ ...contact, relation: back?.title });
    }
    for (const [index, contact] of (setting?.contacts ?? []).entries())
      recipients.push({ id: `contact-${index}`, ...contact });
    if (!recipients.length) {
      const owner = await memberContact(tree.ownerUserId);
      if (owner) recipients.push(owner);
    }
    const previous = (await shradhRecords(treeId, person.handle))[0];
    for (const { upcoming, offset } of due) {
      for (const to of recipients) {
        const message = reminderMessage({
          name: personName(person),
          relation: to.relation,
          upcoming,
          entries,
          previous: previous
            ? [previous.date, previous.place, previous.performedBy].filter(Boolean).join(', ')
            : undefined,
          link: new URL(
            `/app/tree/${encodeURIComponent(treeId)}/people/${encodeURIComponent(person.handle)}#shradh`,
            appUrl,
          ).href,
        });
        sent += await deliver(
          treeId,
          `${treeId}:${person.handle}:${upcoming.kind}:${upcoming.date}:${offset}`,
          to,
          message,
        );
      }
    }
  }
  return sent;
}

export async function sendShradhReminders() {
  const payload = await getPayload({ config });
  const trees = await payload.find({
    collection: 'family-trees',
    where: { status: { equals: 'active' } },
    pagination: false,
    overrideAccess: true,
  });
  const days = reminderDays();
  let sent = 0;
  for (const tree of trees.docs as unknown as Tree[]) {
    try {
      sent += await remindTree(tree, days);
    } catch (error) {
      console.error(`Shradh reminders failed for tree ${tree.id}`, error);
    }
  }
  return sent;
}
