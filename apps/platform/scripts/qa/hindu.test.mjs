// Checks the calendar against published festival dates.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isoDay, lunarDay, lunarLabel, nextObservance } from '../../src/lib/hindu/calendar.ts';
import { shradhInfo } from '../../src/lib/hindu/shradh.ts';

const next = (month, tithi, year, from = 1) =>
  isoDay(nextObservance(month, tithi, { year, month: from, day: 1 }));

test('known festival dates', () => {
  assert.equal(next(5, 30, 2025), '2025-09-21'); // Sarva Pitru Amavasya
  assert.equal(next(5, 15, 2025), '2025-09-07'); // Pitru Paksha begins
  assert.equal(next(6, 10, 2025), '2025-10-02'); // Vijayadashami
  assert.equal(next(5, 30, 2024), '2024-10-02'); // Sarva Pitru Amavasya
  assert.equal(next(5, 30, 2026), '2026-10-10'); // Sarva Pitru Amavasya
  assert.equal(next(0, 9, 2025), '2025-04-06'); // Ram Navami
});

test('the extra month of 2026 is recognised', () => {
  const day = lunarDay({ year: 2026, month: 6, day: 1 });
  assert.equal(day.adhik, true);
  assert.match(lunarLabel(day, 'amanta'), /^Adhik Jyeshtha/);
});

test('two Shradh dates for a death', () => {
  const info = shradhInfo({ year: 2020, month: 1, day: 10 }, { year: 2026, month: 1, day: 1 });
  assert.equal(info.upcoming.length, 2);
  assert.deepEqual(info.upcoming.map((item) => item.kind).sort(), ['pitru-paksha', 'tithi']);
  // Pitru Paksha keeps the same tithi number in the waning fortnight.
  assert.equal(lunarDay(split(info.upcoming.find((i) => i.kind === 'pitru-paksha').date)).month, 5);
  for (const item of info.upcoming) assert.ok(item.daysAway >= 0 && item.daysAway < 400);
});

function split(text) {
  const [year, month, day] = text.split('-').map(Number);
  return { year, month, day };
}
