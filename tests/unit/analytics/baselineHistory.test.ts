import * as fc from 'fast-check';

import { TASKS } from '@/core/assessment-engine/registry';
import {
  DEFAULT_BASELINE_CONFIG,
  addDays,
  computeTaskBaseline,
  firstSessionPerDay,
  taskReferencesBeforeEachDay,
  type BaselinePoint,
} from '@/core/scoring-engine';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { generateDemo } from '@/features/demo/generateDemo';
import type { StoredSession } from '@/services/database/repositories';

const START = '2026-01-01';
const day = (n: number) => addDays(START, n)!;

/** The definition: a separate baseline from the earlier local days, for every single day. */
function oneByOne(points: readonly BaselinePoint[], recalibratedAfterUtc?: string) {
  const cfg = { ...DEFAULT_BASELINE_CONFIG, ...(recalibratedAfterUtc ? { recalibratedAfterUtc } : {}) };
  return firstSessionPerDay(points).map((p) => {
    const b = computeTaskBaseline('reaction_time', points.filter((q) => q.localDate < p.localDate), cfg);
    return b.status === 'calibrating' ? null : b.reference;
  });
}

function inOnePass(points: readonly BaselinePoint[], recalibratedAfterUtc?: string) {
  const cfg = { ...DEFAULT_BASELINE_CONFIG, ...(recalibratedAfterUtc ? { recalibratedAfterUtc } : {}) };
  return taskReferencesBeforeEachDay('reaction_time', points, cfg);
}

const session = fc.record({
  gap: fc.constantFrom(1, 1, 1, 1, 0, 2, 3),
  value: fc.integer({ min: 200, max: 420 }),
  quality: fc.constantFrom('usable' as const, 'usable' as const, 'usable' as const, 'limited' as const, 'invalid' as const),
  /** Local calendar date minus UTC date: travel across the date line moves it back and forth. */
  shift: fc.constantFrom(0, 0, 0, 0, 0, 0, 0, 0, -1, 1),
});

function history(rows: { gap: number; value: number; quality: BaselinePoint['quality']; shift: number }[], travel: boolean, trend: number) {
  let n = 0;
  return rows.map((r, i): BaselinePoint => {
    n += r.gap;
    return {
      sessionId: `s${i}`,
      startedAtUtc: `${day(n)}T${String(6 + (i % 12)).padStart(2, '0')}:00:00.000Z`,
      localDate: day(n + (travel ? r.shift : 0)),
      value: r.value - trend * i,
      installId: 'a',
      quality: r.quality,
    };
  });
}

describe('references before each day', () => {
  it.each([
    ['ordinary days', false],
    ['travel across the date line', true],
  ])('equal a separate baseline for every day: %s', (_, travel) => {
    let established = 0;
    fc.assert(
      fc.property(
        fc.array(session, { minLength: 12, maxLength: 60, size: 'max' }),
        fc.constantFrom(0, 3, 8),
        fc.option(fc.integer({ min: 0, max: 30 }), { nil: undefined, freq: 1 }),
        (rows, trend, cut) => {
          const points = history(rows, travel, trend);
          const recalibrated = cut === undefined ? undefined : `${day(cut)}T09:30:00.000Z`;
          const expected = oneByOne(points, recalibrated);
          expect(inOnePass(points, recalibrated)).toEqual(expected);
          if (expected.some((r) => r?.n === DEFAULT_BASELINE_CONFIG.referenceSessions)) established++;
        },
      ),
      { numRuns: 150, seed: 20261222 },
    );
    // The comparison would prove little if established references hardly ever occurred.
    expect(established).toBeGreaterThan(40);
  });

  it('an unreadable recalibration time leaves every day without a reference', () => {
    const points = history(Array.from({ length: 30 }, () => ({ gap: 1, value: 300, quality: 'usable' as const, shift: 0 })), false, 0);
    expect(inOnePass(points, 'unknown').every((r) => r === null)).toBe(true);
    expect(inOnePass(points).at(-1)).not.toBeNull();
  });

  it('three years of daily sessions stay fast', () => {
    const today = '2026-12-14';
    const sessions = generateDemo(today, 1095).sessions as unknown as StoredSession[];
    const from = performance.now();
    const a = buildAnalytics(sessions, today);
    // About 0.1 s; it was many seconds when each day rebuilt its baseline. Wide margin for slow CI.
    expect(performance.now() - from).toBeLessThan(3000);
    expect(a.tasks.reaction_time.dailyScores.length).toBeGreaterThan(700);
    expect(a.tasks.reaction_time.variant).toBe(TASKS.reaction_time.variantFor('daily'));
  });
});
