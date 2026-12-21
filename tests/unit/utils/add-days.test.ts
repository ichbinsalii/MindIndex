/**
 * One addDays implementation (GPT review defect: the two versions disagreed on invalid dates).
 * `@/utils/time` delegates to the scoring engine's arithmetic; valid dates behave exactly as before.
 */
import { addDays as coreAddDays, dayNumberToLocalDate } from '@/core/scoring-engine/dates';
import { addDays } from '@/utils/time';

/** The implementation `@/utils/time` used before the change, kept here only as the reference. */
function previousAddDays(localDate: string, days: number): string {
  const d = new Date(`${localDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

it('matches the previous implementation and the core for every valid date 1999–2031 and offsets ±400', () => {
  const start = Date.UTC(1999, 0, 1) / 86_400_000;
  const end = Date.UTC(2031, 11, 31) / 86_400_000;
  const offsets = [-400, -366, -365, -29, -13, -7, -6, -1, 0, 1, 6, 7, 28, 29, 365, 366, 400];
  let checked = 0;
  for (let day = start; day <= end; day += 1) {
    const date = dayNumberToLocalDate(day);
    for (const n of offsets) {
      const expected = previousAddDays(date, n);
      if (addDays(date, n) !== expected || coreAddDays(date, n) !== expected) throw new Error(`${date} ${n}`);
      checked += 1;
    }
  }
  expect(checked).toBeGreaterThan(200_000);
});

it.each([
  ['2026-02-30', 0],
  ['2026-02-29', 1],
  ['2026-13-01', 0],
  ['2026-12-14T00:00', 1],
  ['garbage', 1],
  ['2026-12-14', 1.5],
  ['2026-12-14', Number.NaN],
])('rejects %s %p consistently: core returns null, utils throws (no silent roll-over)', (date, n) => {
  expect(coreAddDays(date, n)).toBeNull();
  expect(() => addDays(date, n)).toThrow(RangeError);
});

it('crosses month, leap-day and year boundaries', () => {
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2026-03-29', -29)).toBe('2026-02-28');
});
