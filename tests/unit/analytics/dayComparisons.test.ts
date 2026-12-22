import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { AssessmentId } from '@/core/assessment-engine/types';
import { COMPARISON_BANDS, LIFESTYLE_PAIRS, compareDays } from '@/core/scoring-engine';
import type { Analytics } from '@/features/analytics/buildAnalytics';
import { formatPoints } from '@/features/analytics/compareFormat';
import {
  COMPARISON_DOMAINS,
  COMPARISON_VARIABLES,
  comparisonSource,
  domainComparisons,
  exposureMap,
  logPairComparisons,
  zToPoints,
} from '@/features/analytics/dayComparisons';
import { setLanguage } from '@/i18n';
import { ACTIVE_ANALYSIS_KEYS, emptyLog, type LifestyleLog } from '@/types/lifestyle';

const today = '2026-12-16';

type Day = { date: string; z: number | null; quality?: 'usable' | 'flagged' | 'invalid' };

/** A minimal Analytics value: only `today` and each task's dailyScores and scoreSetups are read here. */
function analytics(days: Partial<Record<AssessmentId, Day[]>>): Analytics {
  const tasks = Object.fromEntries(BATTERY_ORDER.map((id) => [id, {
    scoreSetups: new Map(),
    dailyScores: (days[id] ?? []).map((d, i) => ({
      date: d.date,
      sessionId: `${id}-${i}`,
      value: 300,
      score: d.z === null ? null : { z: d.z },
      quality: d.quality ?? 'usable',
    })),
  }]));
  return { today, tasks } as unknown as Analytics;
}

const log = (date: string, values: Partial<LifestyleLog>): LifestyleLog => ({ ...emptyLog(date, `${date}T20:00:00Z`), ...values });

afterEach(() => setLanguage('en'));

it('compares every active variable and keeps the fixed variable and domain order', () => {
  expect([...COMPARISON_VARIABLES].sort()).toEqual([...ACTIVE_ANALYSIS_KEYS].sort());
  expect(COMPARISON_DOMAINS).toEqual(['reaction', 'attention', 'working_memory', 'processing_speed']);
  for (const variable of COMPARISON_VARIABLES) expect(COMPARISON_BANDS[variable]).toBeDefined();
});

it('uses only usable, scored days and the first entry of a date, as every screen does', () => {
  const source = comparisonSource(analytics({
    reaction_time: [
      { date: '2026-12-10', z: 0.5 },
      { date: '2026-12-10', z: 2 },
      { date: '2026-12-11', z: 1, quality: 'flagged' },
      { date: '2026-12-12', z: null },
      { date: '2026-12-13', z: Number.NaN },
    ],
  }), []);
  expect([...(source.domainZ.get('reaction') ?? new Map())]).toEqual([['2026-12-10', 0.5]]);
  expect(source.domainZ.get('attention')?.size).toBe(0);
  expect(source.today).toBe(today);
});

it('keeps demo logs isolated: personal logs win if both ever arrive, and one log per date', () => {
  const personal = log('2026-12-10', { sleepHours: 5 });
  const demo = log('2026-12-10', { sleepHours: 9, isDemo: true });
  const other = log('2026-12-11', { sleepHours: 9, isDemo: true });
  const mixed = comparisonSource(analytics({}), [demo, personal, other]);
  expect([...mixed.logs.values()]).toEqual([personal]);
  const demoOnly = comparisonSource(analytics({}), [demo, other, log('2026-12-11', { sleepHours: 1, isDemo: true })]);
  expect([...demoOnly.logs.values()]).toEqual([demo, other]);
});

it('keeps a recorded rating outside 0–10 as an excluded entry and zero as a value', () => {
  const source = comparisonSource(analytics({}), [
    log('2026-12-10', { stress: 0 }),
    log('2026-12-11', { stress: 11 }),
    log('2026-12-12', {}),
  ]);
  expect([...exposureMap(source, 'stress')]).toEqual([
    ['2026-12-10', { value: 0 }],
    ['2026-12-11', { value: null }],
  ]);
});

it('matches the core comparison for each domain and never fills a missing day', () => {
  const dates = Array.from({ length: 20 }, (_, i) => `2026-11-${String(i + 10).padStart(2, '0')}`);
  const days = dates.map((date, i) => ({ date, z: i % 2 ? 0.4 : -0.2 }));
  const logs = dates.filter((_, i) => i !== 3).map((date, i) => log(date, { sleepHours: i % 2 ? 8 : 5 }));
  const source = comparisonSource(analytics({ working_memory_nback: days }), logs);
  const rows = domainComparisons(source, 'sleepHours');
  expect(rows.map((r) => r.domain)).toEqual(COMPARISON_DOMAINS);
  const wm = rows.find((r) => r.domain === 'working_memory')?.comparison;
  expect(wm).toEqual(compareDays({
    outcome: source.domainZ.get('working_memory') ?? new Map(),
    exposure: exposureMap(source, 'sleepHours'),
    bands: COMPARISON_BANDS.sleepHours,
    today,
  }));
  expect(wm?.daysPaired).toBe(19);
  expect(wm?.daysWithOutcome).toBe(20);
  expect(rows.find((r) => r.domain === 'reaction')?.comparison?.daysWithOutcome).toBe(0);
});

it('returns all four fixed log pairs in their fixed order whatever the results', () => {
  const source = comparisonSource(analytics({}), [log('2026-12-10', { shortVideoMin: 90, stress: 9 })]);
  const rows = logPairComparisons(source);
  expect(rows.map(({ variable, outcome }) => ({ variable, outcome }))).toEqual(
    LIFESTYLE_PAIRS.map(({ variable, outcome }) => ({ variable, outcome })),
  );
  expect(rows.every((r) => r.comparison?.status === 'insufficient')).toBe(true);
});

it('converts z to whole points without a negative zero and signs them with a true minus', () => {
  expect(zToPoints(0.44)).toBe(4);
  expect(zToPoints(-0.04)).toBe(0);
  expect(Object.is(zToPoints(-0.04), -0)).toBe(false);
  expect(zToPoints(-0.25)).toBe(-2);
  expect(formatPoints(0.7, true)).toBe('+7 points');
  expect(formatPoints(-0.7)).toBe('\u22127');
  expect(formatPoints(0)).toBe('0');
  setLanguage('tr');
  expect(formatPoints(0.7, true)).toBe('+7 puan');
});
