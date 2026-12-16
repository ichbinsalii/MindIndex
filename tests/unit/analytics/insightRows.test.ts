import { DEFAULT_ASSOCIATION_CONFIG } from '@/core/scoring-engine';
import {
  buildAssociations,
  type AssociationSummary,
  type ExtendedAnalysis,
} from '@/features/analytics/associations';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { insightRows, remainingDays } from '@/features/analytics/insightRows';
import { emptyLog } from '@/types/lifestyle';

const minPairs = DEFAULT_ASSOCIATION_CONFIG.minPairs;

const domain = {
  variable: 'sleepHours',
  domain: 'working_memory',
  n: 22,
  rho: 0.48,
  p: 0.01,
  q: 0.04,
  direction: 'positive',
  strength: 'moderate',
  reportable: true,
} as const;

const lifestyle = {
  variable: 'sleepHours',
  outcome: 'focus',
  n: 20,
  rho: -0.61,
  p: 0.002,
  q: 0.019,
  direction: 'negative',
  strength: 'strong',
  reportable: true,
} as const;

function summary(extended: ExtendedAnalysis): AssociationSummary {
  return {
    analysis: { tested: [domain], untested: [] },
    extended,
    minPairs,
    pairedDays: 22,
  };
}

it('uses the engine flags and preserves evidence and input order', () => {
  const extended: ExtendedAnalysis = {
    tested: [domain, lifestyle, {
      ...domain,
      variable: 'fatigue',
      rho: 0.65,
      q: 0.18,
      reportable: false,
    }],
    untested: [],
  };
  const result = insightRows(summary(extended));
  expect(result.reportable).toEqual([lifestyle, domain]);
  expect(result.reportable[0]).toBe(lifestyle);
  expect(extended.tested[0]).toBe(domain);
});

it('removes only the pinned domain pair and keeps the lifestyle outcome', () => {
  const result = insightRows(
    summary({ tested: [domain, lifestyle], untested: [] }),
    { variable: 'sleepHours', domain: 'working_memory' },
  );
  expect(result.reportable).toEqual([lifestyle]);
});

it('uses pair-specific counts and preserves the no-variation reason', () => {
  const result = insightRows(summary({
    tested: [],
    untested: [
      { variable: 'sleepHours', outcome: 'focus', n: 5, reason: 'insufficient_pairs' },
      { variable: 'stress', domain: 'attention', n: 18, reason: 'no_variation' },
    ],
  }));
  expect(result.pending.map((row) => row.reason)).toEqual(['no_variation', 'insufficient_pairs']);
  expect(remainingDays(5, minPairs)).toBe(minPairs - 5);
  expect(remainingDays(minPairs - 1, minPairs)).toBe(1);
  expect(remainingDays(minPairs + 3, minPairs)).toBe(0);
});

it('includes lifestyle-only dates without inventing usable task days', () => {
  const analytics = buildAnalytics([], '2026-12-14', []);
  const logs = Array.from({ length: minPairs }, (_, index) => ({
    ...emptyLog(`2026-11-${String(index + 1).padStart(2, '0')}`, ''),
    sleepHours: 6 + index % 3,
    focus: 2 + index % 3,
  }));
  const original = buildAssociations(analytics, logs);
  const combined = buildAssociations(analytics, logs, true);

  expect(original.extended).toBeUndefined();
  expect(combined.pairedDays).toBe(0);
  expect(combined.analysis.tested).toEqual([]);
  expect(combined.extended?.tested).toContainEqual(expect.objectContaining({
    variable: 'sleepHours',
    outcome: 'focus',
    n: minPairs,
  }));
});

it('ignores future logs and counts duplicated dates once', () => {
  const analytics = buildAnalytics([], '2026-12-14', []);
  const log = { ...emptyLog('2026-12-12', ''), sleepHours: 7, focus: 4 };
  const combined = buildAssociations(analytics, [
    log,
    { ...log, focus: null },
    { ...log, localDate: '2026-12-15' },
  ], true);

  expect(combined.extended?.untested).toContainEqual({
    variable: 'sleepHours',
    outcome: 'focus',
    n: 1,
    reason: 'insufficient_pairs',
  });
});

it('excludes archived fields from visible, pending and tested insight states', () => {
  for (const variable of ['activityMin', 'caffeineCups', 'longVideoMin', 'legacyRatings']) {
    const result = insightRows(summary({
      tested: [{ ...domain, variable }],
      untested: [{ variable, domain: 'attention', n: 12, reason: 'insufficient_pairs' }],
    }));
    expect(result).toEqual({ reportable: [], pending: [], tested: false });
  }
});

it('keeps historical durations and counts only complete current rating pairs', () => {
  const analytics = buildAnalytics([], '2026-12-14');
  const rows = Array.from({ length: minPairs }, (_, i) => {
    const row = emptyLog(`2026-11-${String(i + 1).padStart(2, '0')}`, '');
    row.sleepHours = 6 + i % 3;
    row.shortVideoMin = i % 4;
    row.screenTimeMin = 60 + i % 3;
    row.legacyRatings.focus = 5;
    row.focus = i < 3 ? null : i % 11;
    row.caffeineCups = i % 3;
    row.activityMin = i % 4;
    row.longVideoMin = i % 5;
    return row;
  });
  const result = buildAssociations(analytics, rows, true);
  expect(result.extended?.untested).toContainEqual({
    variable: 'sleepHours', outcome: 'focus', n: minPairs - 3, reason: 'insufficient_pairs',
  });
  expect(result.extended?.tested).toContainEqual(expect.objectContaining({
    variable: 'screenTimeMin', outcome: 'sleepHours', n: minPairs,
  }));
  for (const day of result.inputDays ?? []) {
    expect(day.lifestyle).not.toHaveProperty('legacyRatings');
    expect(day.lifestyle).not.toHaveProperty('activityMin');
    expect(day.lifestyle).not.toHaveProperty('caffeineCups');
    expect(day.lifestyle).not.toHaveProperty('longVideoMin');
  }
});
