/** The wording of a Shradh reminder, shared by email, WhatsApp and the preview on screen. */
import { KINDS } from '../hindu/shradh';
import type { Upcoming } from '../hindu/shradh';
import type { Entry } from '../profile/visibility';

const FAVOURITES = [
  ['favouriteFood', 'Favourite foods'],
  ['favouriteSweet', 'Favourite sweets'],
  ['favouriteDrink', 'Favourite drinks'],
  ['favouriteFruit', 'Favourite fruits'],
] as const;

export function favourites(entries: Entry[]) {
  return FAVOURITES.flatMap(([key, label]) => {
    const value = entries.find((entry) => entry.key === key)?.value;
    return value ? [`${label}: ${value}`] : [];
  });
}

const spoken = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

export function reminderMessage(input: {
  name: string;
  relation?: string;
  upcoming: Upcoming;
  entries: Entry[];
  link: string;
  previous?: string;
}) {
  const { name, relation, upcoming, link, previous } = input;
  const when =
    upcoming.daysAway <= 0
      ? 'today'
      : upcoming.daysAway === 1
        ? 'tomorrow'
        : `in ${upcoming.daysAway} days`;
  const food = favourites(input.entries);
  const subject = `${KINDS[upcoming.kind]} of ${name} is ${when}`;
  const lines = [
    `${KINDS[upcoming.kind]} of ${name}${relation ? ` (your ${relation.toLowerCase()})` : ''} is ${when}.`,
    `Date: ${spoken(upcoming.date)}`,
    `Tithi: ${upcoming.label}`,
    ...(food.length ? food : ['Favourite foods: not recorded yet']),
    ...(previous ? [`Last observed: ${previous}`] : []),
    `Previous Shradh details: ${link}`,
  ];
  return { subject, lines, text: lines.join('\n') };
}
