/**
 * App simplification, step 0 (D-067): the display changes may not change one calculated value.
 * The digests were taken from claude/phase5-w1 at 294d84a before any change. They cover the day
 * selection, task values, relative scores, quality and baselines of two generated data sets.
 * Never update a digest to make a display change pass: a difference means a calculation changed.
 */
import { createHash } from 'crypto';

import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { SCORING_VERSION } from '@/core/scoring-engine';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { generateDemo } from '@/features/demo/generateDemo';

import { generateLegacyDemo } from '../../helpers/legacyDemoFixture';

const today = '2026-12-14';

function digest(sessions: Parameters<typeof buildAnalytics>[0], recalibrations: string[] = []): string {
  const a = buildAnalytics(sessions, today, recalibrations);
  const values = BATTERY_ORDER.map((id) => {
    const task = a.tasks[id];
    return {
      id,
      baseline: task.baseline,
      points: task.points,
      dailyScores: task.dailyScores,
      today: [task.todaySession?.id ?? null, task.todayScore, task.todayState],
    };
  });
  return createHash('sha256')
    .update(JSON.stringify([values, a.calibrationDone, a.calibrationRequired, a.overallBaselineStatus]))
    .digest('hex');
}

const demo = generateDemo(today).sessions;
const legacy = generateLegacyDemo(today, 40).sessions;

it.each([
  ['demo', () => digest(demo), 'b2afedbfbc0f331a36046d9ed710e7d6f83831c7a096fdd0b9e5757e2a8de458'],
  ['demo, recalibrated', () => digest(demo, ['2026-11-20T00:00:00.000Z']), 'efde5da3144d2ba6fa46cf62b4026fe0ea8dd383a66848445046015754af7a94'],
  ['demo, first ten days', () => digest(demo.filter((s) => s.localDate < '2026-10-29')), '617524079aa6c9e50781c0fb26cb2b22e8e8ab14aa4573d492b39bd2f06aef25'],
  ['legacy demo', () => digest(legacy), '94ffe3a78f16a4021272cd715774285502cda291bfb2a91169b23b5bc5fd1abc'],
] as const)('keeps every calculated value: %s', (_, value, expected) => {
  expect(value()).toBe(expected);
});

it('keeps the scoring version', () => {
  expect(SCORING_VERSION).toBe('score-1.7.0');
});
