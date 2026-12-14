/**
 * Hindu lunisolar calendar: tithi, paksha and month from the positions of the sun and moon.
 * Uses Meeus' series (about 0.05°, so a tithi boundary is good to a few minutes) and the
 * Lahiri ayanamsa. Days are read in Indian Standard Time.
 */

export const MONTHS = [
  'Chaitra',
  'Vaishakha',
  'Jyeshtha',
  'Ashadha',
  'Shravana',
  'Bhadrapada',
  'Ashwin',
  'Kartika',
  'Margashirsha',
  'Pausha',
  'Magha',
  'Phalguna',
] as const;

const TITHI_NAMES = [
  'Pratipada',
  'Dwitiya',
  'Tritiya',
  'Chaturthi',
  'Panchami',
  'Shashthi',
  'Saptami',
  'Ashtami',
  'Navami',
  'Dashami',
  'Ekadashi',
  'Dwadashi',
  'Trayodashi',
  'Chaturdashi',
];

const DAY = 86_400_000;
/** A tithi counts for a day when it prevails in the afternoon (aparahna), about 2 pm IST. */
const OBSERVANCE_UTC = 8.5 * 3_600_000;

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const wrap = (degrees: number) => ((degrees % 360) + 360) % 360;
/** Julian centuries from J2000, with the few seconds between clock time and dynamical time. */
const century = (time: number) => ((time + 69_000) / DAY + 2440587.5 - 2451545) / 36525;

function sunLongitude(time: number) {
  const t = century(time);
  const anomaly = rad(357.52911 + 35999.05029 * t);
  const centre =
    (1.914602 - 0.004817 * t) * Math.sin(anomaly) +
    (0.019993 - 0.000101 * t) * Math.sin(2 * anomaly) +
    0.000289 * Math.sin(3 * anomaly);
  return wrap(280.46646 + 36000.76983 * t + centre - 0.00569);
}

// Largest longitude terms: multiples of D, M, M', F and the coefficient in millionths of a degree.
const MOON_TERMS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0, 0, 1, 0, 6288774],
  [2, 0, -1, 0, 1274027],
  [2, 0, 0, 0, 658314],
  [0, 0, 2, 0, 213618],
  [0, 1, 0, 0, -185116],
  [0, 0, 0, 2, -114332],
  [2, 0, -2, 0, 58793],
  [2, -1, -1, 0, 57066],
  [2, 0, 1, 0, 53322],
  [2, -1, 0, 0, 45758],
  [0, 1, -1, 0, -40923],
  [1, 0, 0, 0, -34720],
  [0, 1, 1, 0, -30383],
  [2, 0, 0, -2, 15327],
  [0, 0, 1, 2, -12528],
  [0, 0, 1, -2, 10980],
  [4, 0, -1, 0, 10675],
  [0, 0, 3, 0, 10034],
  [4, 0, -2, 0, 8548],
  [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766],
  [1, 0, -1, 0, -5163],
  [1, 1, 0, 0, 4987],
  [2, -1, 1, 0, 4036],
  [2, 0, 2, 0, 3994],
  [4, 0, 0, 0, 3861],
  [2, 0, -3, 0, 3665],
  [0, 1, -2, 0, -2689],
  [2, 0, -1, 2, -2602],
  [2, -1, -2, 0, 2390],
  [1, 0, 1, 0, -2348],
  [2, -2, 0, 0, 2236],
  [0, 1, 2, 0, -2120],
  [0, 2, 0, 0, -2069],
];

function moonLongitude(time: number) {
  const t = century(time);
  const mean = 218.3164477 + 481267.88123421 * t;
  const d = 297.8501921 + 445267.1114034 * t;
  const m = 357.5291092 + 35999.0502909 * t;
  const moon = 134.9633964 + 477198.8675055 * t;
  const f = 93.272095 + 483202.0175233 * t;
  const eccentricity = 1 - 0.002516 * t;
  let sum = 0;
  for (const [a, b, c, e, size] of MOON_TERMS)
    sum += size * eccentricity ** Math.abs(b) * Math.sin(rad(a * d + b * m + c * moon + e * f));
  return wrap(mean + sum / 1_000_000);
}

const elongation = (time: number) => wrap(moonLongitude(time) - sunLongitude(time));

/** 1–15 is the waxing (Shukla) half, 16–30 the waning (Krishna) half. */
export const tithiAt = (time: number) => Math.floor(elongation(time) / 12) + 1;

/** The new moon at or before a moment. */
function newMoonBefore(time: number): number {
  let guess = time - (elongation(time) / 12.1907) * DAY;
  for (let step = 0; step < 6; step++) {
    const off = ((elongation(guess) + 180) % 360) - 180;
    guess -= (off / 12.1907) * DAY;
  }
  return guess > time + 60_000 ? newMoonBefore(time - DAY) : guess;
}

const newMoonAfter = (newMoon: number) => newMoonBefore(newMoon + 32 * DAY);

/** Sidereal zodiac sign of the sun, 0 = Mesha. */
function sunSign(time: number) {
  const ayanamsa = 23.85317 + 1.39697 * century(time);
  return Math.floor(wrap(sunLongitude(time) - ayanamsa) / 30);
}

/** The lunar month beginning at a new moon (amanta reckoning). */
function monthOf(newMoon: number) {
  const sign = sunSign(newMoon);
  return {
    month: (sign + 1) % 12,
    // An extra (adhik) month is one in which the sun changes no sign.
    adhik: sunSign(newMoonAfter(newMoon)) === sign,
  };
}

export type LunarDay = {
  /** Index into MONTHS, counted from new moon to new moon (amanta). */
  month: number;
  adhik: boolean;
  tithi: number;
};

export type Ymd = { year: number; month: number; day: number };

const observance = ({ year, month, day }: Ymd) => {
  const date = new Date(Date.UTC(2000, month - 1, day));
  date.setUTCFullYear(year);
  return date.getTime() + OBSERVANCE_UTC;
};
export const toYmd = (time: number): Ymd => {
  const date = new Date(time);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
};
export const isoDay = ({ year, month, day }: Ymd) =>
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
export const daysBetween = (from: Ymd, to: Ymd) =>
  Math.round((observance(to) - observance(from)) / DAY);

export function lunarDay(date: Ymd): LunarDay {
  const time = observance(date);
  return { ...monthOf(newMoonBefore(time)), tithi: tithiAt(time) };
}

export function tithiName(tithi: number) {
  if (tithi === 15) return 'Purnima';
  if (tithi === 30) return 'Amavasya';
  return TITHI_NAMES[(tithi - 1) % 15]!;
}

/**
 * For example "Ashwin Krishna Navami". North India (purnimanta) names a waning fortnight after
 * the following month; the south and west (amanta) keep the current one.
 */
export function lunarLabel(day: LunarDay, style: 'purnimanta' | 'amanta' = 'purnimanta') {
  const waning = day.tithi > 15;
  const month = MONTHS[(day.month + (waning && style === 'purnimanta' ? 1 : 0)) % 12]!;
  const paksha = day.tithi === 15 || day.tithi === 30 ? '' : waning ? ' Krishna' : ' Shukla';
  return `${day.adhik ? 'Adhik ' : ''}${month}${paksha} ${tithiName(day.tithi)}`;
}

/** Vikram Samvat year, which turns at Chaitra Shukla Pratipada. */
export function vikramSamvat(date: Ymd) {
  const { month } = lunarDay(date);
  // January to mid-April still belongs to the previous year's closing months.
  return date.year + (date.month <= 4 && month >= 9 ? 56 : 57);
}

/**
 * The civil date on which a tithi of a lunar month is observed, searching lunar months from a
 * starting date. A tithi that never reaches an afternoon is kept on the day it begins.
 */
export function nextObservance(month: number, tithi: number, from: Ymd): Ymd {
  const start = observance(from);
  let newMoon = newMoonBefore(start - 35 * DAY);
  for (let lunation = 0; lunation < 40; lunation++) {
    const next = newMoonAfter(newMoon);
    const info = monthOf(newMoon);
    if (info.month === month && !info.adhik) {
      let found = observance(toYmd(newMoon));
      while (found < newMoon) found += DAY;
      while (found + DAY < next && tithiAt(found) < tithi) found += DAY;
      if (tithiAt(found) > tithi && found - DAY > newMoon) found -= DAY;
      if (found >= start) return toYmd(found);
    }
    newMoon = next;
  }
  throw new Error('No matching lunar date was found.');
}
