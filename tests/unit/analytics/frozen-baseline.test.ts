/**
 * `buildAnalytics` reuses an established baseline for later days (owner decision, 2026-12-23).
 * Every day is compared with a baseline built anew from all earlier days of the same run length (D-072).
 */
import fc from 'fast-check';

import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { addDays, computeTaskBaseline, DEFAULT_BASELINE_CONFIG, relativeScore, runLengthOf, TASK_SCORING } from '@/core/scoring-engine';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { generateDemo } from '@/features/demo/generateDemo';
import type { StoredSession } from '@/services/database/repositories';

const today = '2026-12-22';
const seen = { established: 0, disordered: 0, settling: 0, persisting: 0, recalibrated: 0, full: 0 };

function check(sessions: StoredSession[], recalibrations: string[]) {
  const a = buildAnalytics(sessions, today, recalibrations);
  const cfg = { ...DEFAULT_BASELINE_CONFIG, ...(recalibrations[0] ? { recalibratedAfterUtc: recalibrations[0] } : {}) };
  const length = new Map(sessions.map((s) => [s.id, runLengthOf(s)]));
  const setup = new Map(sessions.map((s) => [s.id, `${s.device.installId}\u0000${s.assessmentVersion}`]));
  if (recalibrations.length) seen.recalibrated++;
  for (const id of BATTERY_ORDER) {
    const { points, dailyScores, scoreSetups, baseline } = a.tasks[id];
    const setups = new Map<string, string[]>();
    const expected = points.map((p) => {
      const b = computeTaskBaseline(id, points.filter((q) => q.localDate < p.localDate && length.get(q.sessionId) === length.get(p.sessionId)), cfg);
      if (b.status !== 'calibrating') setups.set(p.localDate, [...new Set([p.sessionId, ...b.reference.sessionIds].map((s) => setup.get(s)!))]);
      if (b.status !== 'calibrating' && length.get(p.sessionId) === 'full') seen.full++;
      const score = b.status === 'calibrating' ? null : relativeScore(p.value, b.reference, TASK_SCORING[id].higherIsBetter);
      return { date: p.localDate, sessionId: p.sessionId, value: p.value, score, quality: p.quality };
    });
    expect(dailyScores).toEqual(expected);
    expect(scoreSetups).toEqual(setups);
    if (baseline.status === 'established') seen.established++;
    if (baseline.status !== 'calibrating' && baseline.learningTrend !== 'none') seen[baseline.learningTrend]++;
    if (points.some((p, i) => i > 0 && points[i - 1]!.localDate >= p.localDate)) seen.disordered++;
  }
}

it('scores every day as if its baseline were built anew', () => {
  fc.assert(fc.property(
    fc.integer({ min: 5, max: 90 }), fc.integer({ min: 1, max: 1e6 }), fc.integer({ min: 1, max: 1e9 }),
    fc.boolean(), fc.boolean(), fc.boolean(), fc.option(fc.integer({ min: 0, max: 90 })), fc.boolean(),
    (days, seed, start, noisy, shifted, learning, recalibrated, mixed) => {
      let x = start;
      const random = () => { x = (x * 48271) % 2147483647; return x / 2147483647; };
      const sessions = generateDemo(today, days, { seed }).sessions.map((s, i): StoredSession => {
        const o: StoredSession = { ...s, isDemo: false, provenance: 'local', consistency: 'consistent', consistencyReason: null };
        const u = noisy ? random() : 1;
        if (u < 0.1) o.quality = 'limited';
        else if (u < 0.2) Object.assign(o, { status: 'invalid', quality: 'invalid' });
        else if (u < 0.25) o.device = { ...o.device, installId: 'other' };
        else if (u < 0.3) Object.assign(o, { consistency: 'not_verifiable', consistencyReason: 'version' });
        const { primaryMetric, higherIsBetter } = TASK_SCORING[o.assessmentId];
        const value = o.metrics[primaryMetric];
        if (mixed && random() < 0.5) o.mode = 'full';
        if (learning && value !== undefined) o.metrics = { ...o.metrics, [primaryMetric]: higherIsBetter ? value * (1 + i / 60) : value / (1 + i / 60) };
        if (shifted && random() < 0.15) o.localDate = addDays(o.localDate, Math.floor(random() * 9) - 4)!;
        return o;
      });
      check(sessions, recalibrated === null ? [] : [`${addDays(today, -recalibrated)}T12:00:00.000Z`]);
    },
  ), { numRuns: 150, seed: 7 });
  // The cases that could break the shortcut really occurred.
  for (const n of Object.values(seen)) expect(n).toBeGreaterThan(10);
});
