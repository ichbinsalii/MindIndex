import { describe, expect, it } from '@jest/globals';
import * as fc from 'fast-check';

import { mad, median, pearson, spearman } from '@/core/statistics';
import {
  addDays,
  buildDailySeries,
  computeTaskBaseline,
  daysBetween,
  DEFAULT_BASELINE_CONFIG,
  relativeScore,
  Z_CLAMP,
  type BaselinePoint,
} from '@/core/scoring-engine';
import { MARKER_WINDOW_DAYS, MIN_LOGGED_DAYS, changePeriods, compareLifeOutcomes, markerPeriods } from '@/core/experiments';

/**
 * Property-based tests (fast-check) for the pure scoring core. Written by Codex, applied by
 * Claude Code. Fixed seed, so failures reproduce exactly.
 */
const options = { numRuns: 200, seed: 20261215 };

const measurement = fc.integer({ min: -10_000, max: 10_000 });
const reactionTime = fc.integer({ min: 150, max: 2_000 });
const positiveScale = fc.integer({ min: 1, max: 1_000 });
const nonFinite = fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY);
const measurements = fc.array(measurement, { minLength: 1, maxLength: 64 });

function dateAt(offset: number): string {
  const date = addDays('2024-02-20', offset);
  if (date === null) throw new Error('Invalid fixture date');
  return date;
}

function point(day: number, value: number, hour = 9): BaselinePoint {
  const localDate = dateAt(day);
  const hh = String(hour).padStart(2, '0');
  return {
    sessionId: `session-${day}-${hour}`,
    installId: 'property-test-install',
    startedAtUtc: `${localDate}T${hh}:00:00.000Z`,
    localDate,
    value,
    quality: 'usable',
  };
}

describe('Statistics properties', () => {
  it('median and MAD are finite and invariant under reversal', () => {
    fc.assert(
      fc.property(measurements, (values) => {
        const reversed = [...values].reverse();
        const center = median(values);
        const deviation = mad(values);
        expect(center).toBe(median(reversed));
        expect(deviation).toBe(mad(reversed));
        if (center === null || deviation === null) throw new Error('Expected defined statistics');
        expect(Number.isFinite(center)).toBe(true);
        expect(Number.isFinite(deviation)).toBe(true);
        expect(center).toBeGreaterThanOrEqual(Math.min(...values));
        expect(center).toBeLessThanOrEqual(Math.max(...values));
        expect(deviation).toBeGreaterThanOrEqual(0);
      }),
      options,
    );
  });

  it('median and MAD ignore non-finite observations', () => {
    fc.assert(
      fc.property(measurements, nonFinite, (values, invalid) => {
        const contaminated = [invalid, ...values, invalid];
        expect(median(contaminated)).toBe(median(values));
        expect(mad(contaminated)).toBe(mad(values));
      }),
      options,
    );
  });

  it('correlations are symmetric and finite within their bounds or null', () => {
    const pairs = fc.array(fc.tuple(measurement, measurement), { maxLength: 64 });
    fc.assert(
      fc.property(pairs, (rows) => {
        const x = rows.map(([a]) => a);
        const y = rows.map(([, b]) => b);
        for (const correlation of [pearson, spearman]) {
          const result = correlation(x, y);
          const swapped = correlation(y, x);
          if (result === null || swapped === null) {
            expect(result).toBeNull();
            expect(swapped).toBeNull();
            continue;
          }
          expect(Number.isFinite(result)).toBe(true);
          expect(Math.abs(result)).toBeLessThanOrEqual(1 + 1e-12);
          expect(result).toBeCloseTo(swapped, 10);
        }
      }),
      options,
    );
  });
});

describe('Scoring properties', () => {
  it('relative scores are deterministic, bounded and direction-aware', () => {
    fc.assert(
      fc.property(measurement, measurement, positiveScale, fc.boolean(), (value, center, scale, higherIsBetter) => {
        const reference = { median: center, scale };
        const result = relativeScore(value, reference, higherIsBetter);
        expect(result).toEqual(relativeScore(value, reference, higherIsBetter));
        if (result === null) throw new Error('Expected a valid relative score');
        expect(Number.isFinite(result.z)).toBe(true);
        expect(Math.abs(result.z)).toBeLessThanOrEqual(Z_CLAMP);
        const difference = higherIsBetter ? value - center : center - value;
        if (difference === 0) expect(result.z).toBe(0);
        else if (difference > 0) expect(result.z).toBeGreaterThanOrEqual(0);
        else expect(result.z).toBeLessThanOrEqual(0);
      }),
      options,
    );
  });

  it('rejects invalid references and non-finite measurements', () => {
    fc.assert(
      fc.property(measurement, nonFinite, fc.integer({ min: -1_000, max: 0 }), fc.boolean(), (value, invalid, badScale, direction) => {
        const valid = { median: 300, scale: 20 };
        expect(relativeScore(invalid, valid, direction)).toBeNull();
        expect(relativeScore(value, { ...valid, median: invalid }, direction)).toBeNull();
        expect(relativeScore(value, { ...valid, scale: invalid }, direction)).toBeNull();
        expect(relativeScore(value, { ...valid, scale: badScale }, direction)).toBeNull();
      }),
      options,
    );
  });

  it('cannot calibrate early through repeated same-day sessions', () => {
    const required = DEFAULT_BASELINE_CONFIG.familiarizationSessions + DEFAULT_BASELINE_CONFIG.minSessions;
    fc.assert(
      fc.property(fc.array(reactionTime, { maxLength: required - 1 }), (values) => {
        const points = values.flatMap((value, day) => [point(day, value), point(day, value + 10, 14), point(day, value + 20, 18)]);
        const result = computeTaskBaseline('reaction_time', points);
        expect(result.status).toBe('calibrating');
        expect(result).not.toHaveProperty('reference');
      }),
      options,
    );
  });

  it('baseline results survive input reversal and exact duplicates', () => {
    fc.assert(
      fc.property(fc.array(reactionTime, { minLength: 8, maxLength: 35 }), (values) => {
        const points = values.map((value, day) => point(day, value));
        const original = computeTaskBaseline('reaction_time', points);
        const reordered = [...points].reverse();
        const duplicated = [...reordered, ...points];
        expect(computeTaskBaseline('reaction_time', reordered)).toEqual(original);
        expect(computeTaskBaseline('reaction_time', duplicated)).toEqual(original);
      }),
      options,
    );
  });

  it('daily series preserve gaps and select the earliest valid session', () => {
    const days = fc.array(fc.option(reactionTime, { nil: null }), { minLength: 1, maxLength: 35 });
    fc.assert(
      fc.property(days, (values) => {
        const points: BaselinePoint[] = [];
        const expected = values.map((value, day) => {
          const date = dateAt(day);
          // Invalid observations must never fill a missing day.
          points.push({ ...point(day, 999, 7), quality: 'invalid' });
          if (value === null) return { date, value: null, sessionId: null };
          const first = point(day, value);
          points.push(point(day, value + 50, 15), first, first);
          return { date, value, sessionId: first.sessionId };
        });
        const start = dateAt(0);
        const end = dateAt(values.length - 1);
        expect(buildDailySeries(points, start, end)).toEqual(expected);
        expect(buildDailySeries([...points].reverse(), start, end)).toEqual(expected);
      }),
      options,
    );
  });
});

describe('Change marker properties', () => {
  it('counts every logged day inside the 28 days on its own side, and the marked day on neither', () => {
    const offset = fc.integer({ min: -MARKER_WINDOW_DAYS - 5, max: MARKER_WINDOW_DAYS + 5 });
    fc.assert(
      fc.property(fc.uniqueArray(offset, { maxLength: 60 }), fc.integer({ min: 0, max: 60 }), (offsets, minutes) => {
        const periods = markerPeriods(dateAt(0));
        expect(daysBetween(periods.referenceStart, periods.startDate)).toBe(MARKER_WINDOW_DAYS);
        expect(daysBetween(periods.startDate, periods.endDate)).toBe(MARKER_WINDOW_DAYS);
        expect(changePeriods({ ...periods, status: 'active' }, null)).toMatchObject({ startDate: dateAt(0) });
        const logs = offsets.map((o) => ({ localDate: dateAt(o), sleepHours: null, focus: null, screenTimeMin: null, shortVideoMin: minutes }));
        const preN = offsets.filter((o) => o < 0 && o >= -MARKER_WINDOW_DAYS).length;
        const afterN = offsets.filter((o) => o > 0 && o <= MARKER_WINDOW_DAYS).length;
        const ok = preN >= MIN_LOGGED_DAYS && afterN >= MIN_LOGGED_DAYS;
        expect(compareLifeOutcomes(logs, periods).shortVideoMin).toEqual({
          status: ok ? 'ok' : 'insufficient', preN, afterN,
          preMedian: ok ? minutes : null, afterMedian: ok ? minutes : null,
        });
      }),
      options,
    );
  });
});
