/**
 * The two yearly Shradh observances: the death tithi (varshik Shradh, in the month of death)
 * and the same tithi during Pitru Paksha. Family and regional custom differs, so a family can
 * set the month and tithi itself.
 */
import {
  MONTHS,
  daysBetween,
  isoDay,
  lunarDay,
  lunarLabel,
  nextObservance,
  tithiName,
  vikramSamvat,
  type LunarDay,
  type Ymd,
} from './calendar';

export const KINDS = {
  tithi: 'Annual Shradh (death tithi)',
  'pitru-paksha': 'Pitru Paksha Shradh',
  'antim-sanskar': 'Antim Sanskar (last rites)',
  tehravi: 'Tehravi / 13th day rites',
  masik: 'Monthly Shradh',
  barsi: 'Barsi (first anniversary)',
  other: 'Other remembrance',
} as const;
export type Kind = keyof typeof KINDS;

export const RITES = [
  'Tarpan',
  'Pind daan',
  'Panchbali (offering to cow, crow, dog, ants and devas)',
  'Brahmin bhojan',
  'Daan (food, clothes or money)',
  'Havan or puja',
  'Gau seva',
  'Feeding the needy',
  'Temple or tirth visit',
];

/** Used when the family keeps a different date from the calculated one. */
export type TithiChoice = { month: number; tithi: number };

const BHADRAPADA = 5;
/** Pitru Paksha runs from Bhadrapada Purnima to the following Amavasya. */
const pitruTithi = (tithi: number) => (tithi === 15 ? 15 : ((tithi - 1) % 15) + 16);

export type Upcoming = {
  kind: 'tithi' | 'pitru-paksha';
  date: string;
  daysAway: number;
  label: string;
};

export type ShradhInfo = {
  death: string;
  tithi: TithiChoice;
  label: string;
  pitruLabel: string;
  samvat: number;
  chosen: boolean;
  upcoming: Upcoming[];
};

const LATER = (date: Ymd, days: number): Ymd => {
  const next = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() };
};

export function shradhInfo(
  death: Ymd,
  today: Ymd,
  choice?: TithiChoice | null,
  style: 'purnimanta' | 'amanta' = 'purnimanta',
): ShradhInfo {
  const at = lunarDay(death);
  const tithi = choice ?? { month: at.month, tithi: at.tithi };
  const own: LunarDay = { ...tithi, adhik: false };
  const paksha: LunarDay = { month: BHADRAPADA, tithi: pitruTithi(tithi.tithi), adhik: false };
  // Yearly observances begin after the first year's rites.
  const earliest = LATER(death, 300);
  const from = daysBetween(today, earliest) > 0 ? earliest : today;
  const upcoming = (
    [
      ['tithi', own],
      ['pitru-paksha', paksha],
    ] as const
  )
    .map(([kind, day]) => {
      const date = nextObservance(day.month, day.tithi, from);
      return {
        kind,
        date: isoDay(date),
        daysAway: daysBetween(today, date),
        label: lunarLabel(day, style),
      };
    })
    .sort((a, b) => a.daysAway - b.daysAway);
  return {
    death: isoDay(death),
    tithi,
    label: lunarLabel(own, style),
    pitruLabel: lunarLabel(paksha, style),
    samvat: vikramSamvat(death),
    chosen: Boolean(choice),
    upcoming,
  };
}

/** A Gregorian date of an exact day, which is what a tithi can be calculated from. */
export function exactDay(
  date:
    | {
        calendar?: number;
        modifier?: number;
        dateval?: Array<number | boolean>;
      }
    | null
    | undefined,
): Ymd | null {
  if (!date || date.calendar || date.modifier) return null;
  const [day, month, year] = (date.dateval ?? []) as number[];
  return day && month && year && year > 0 ? { year, month, day } : null;
}

/** Today in India, where the observance days are reckoned. */
export function todayInIndia(now = Date.now()): Ymd {
  const date = new Date(now + 5.5 * 3_600_000);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

export const tithiChoices = Array.from({ length: 30 }, (_, index) => ({
  value: index + 1,
  label: `${index < 15 ? 'Shukla' : 'Krishna'} ${tithiName(index + 1)}`,
}));
export { MONTHS };

export const spokenDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
export const countdown = (days: number) =>
  days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
