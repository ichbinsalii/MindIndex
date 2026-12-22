import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { ASSESSMENT_DOMAIN, type DomainId } from '@/core/assessment-engine/types';
import {
  COMPARISON_BANDS,
  LIFESTYLE_PAIRS,
  bandOf,
  compareDays,
  type DayComparison,
  type ExposureEntry,
} from '@/core/scoring-engine';
import { eligibleValue } from '@/core/lifestyle/eligibility';
import type { ActiveLifestyleVariable, LifestyleLog } from '@/types/lifestyle';

import type { Analytics } from './buildAnalytics';

/**
 * Inputs for the descriptive day comparisons on Insights (SCORING_SPEC §9.10). Lifestyle values
 * meet task results only here, and they never change a score.
 */
export interface ComparisonSource {
  today: string;
  /** Usable domain z per local date (first usable session of the day, as on every screen). */
  domainZ: ReadonlyMap<DomainId, ReadonlyMap<string, number>>;
  /** For the same days: the set-ups (installation and task version) of the run and its baseline. */
  setups: ReadonlyMap<DomainId, ReadonlyMap<string, readonly string[]>>;
  /** One log per local date. */
  logs: ReadonlyMap<string, LifestyleLog>;
}

/** Domains in battery order: the same fixed order everywhere, never sorted by a result. */
export const COMPARISON_DOMAINS: readonly DomainId[] = BATTERY_ORDER.map((id) => ASSESSMENT_DOMAIN[id]);

/** The variables a person can compare, in a fixed order. */
export const COMPARISON_VARIABLES = [
  'sleepHours',
  'sleepQuality',
  'shortVideoMin',
  'screenTimeMin',
  'workHours',
  'stress',
  'fatigue',
  'focus',
  'energy',
  'mood',
] as const satisfies readonly ActiveLifestyleVariable[];

export function comparisonSource(analytics: Analytics, logs: readonly LifestyleLog[]): ComparisonSource {
  const domainZ = new Map<DomainId, Map<string, number>>();
  const setups = new Map<DomainId, ReadonlyMap<string, readonly string[]>>();
  for (const id of BATTERY_ORDER) {
    const byDate = new Map<string, number>();
    for (const d of analytics.tasks[id].dailyScores) {
      if (!d.score || d.quality !== 'usable' || !Number.isFinite(d.score.z)) continue;
      if (!byDate.has(d.date)) byDate.set(d.date, d.score.z);
    }
    domainZ.set(ASSESSMENT_DOMAIN[id], byDate);
    setups.set(ASSESSMENT_DOMAIN[id], new Map([...analytics.tasks[id].scoreSetups].filter(([date]) => byDate.has(date))));
  }
  // Demo and personal records are isolated upstream. If both ever arrive, personal data wins.
  const demoOnly = logs.every((log) => log.isDemo);
  const byDate = new Map<string, LifestyleLog>();
  for (const log of logs) {
    if (log.isDemo && !demoOnly) continue;
    if (!byDate.has(log.localDate)) byDate.set(log.localDate, log);
  }
  return { today: analytics.today, domainZ, setups, logs: byDate };
}

/** Recorded values per date; a recorded value outside the allowed range is kept as `null`. */
export function exposureMap(source: ComparisonSource, variable: ActiveLifestyleVariable): Map<string, ExposureEntry> {
  const out = new Map<string, ExposureEntry>();
  for (const [date, log] of source.logs) {
    const raw = log[variable];
    if (typeof raw !== 'number' || !Number.isFinite(raw)) continue;
    out.set(date, { value: eligibleValue(variable, raw) });
  }
  return out;
}

function logOutcome(source: ComparisonSource, variable: ActiveLifestyleVariable): Map<string, number> {
  const out = new Map<string, number>();
  for (const [date, log] of source.logs) {
    const value = eligibleValue(variable, log[variable]);
    if (value !== null) out.set(date, value);
  }
  return out;
}

export function domainComparison(
  source: ComparisonSource,
  variable: ActiveLifestyleVariable,
  domain: DomainId,
): DayComparison | null {
  return compareDays({
    outcome: source.domainZ.get(domain) ?? new Map(),
    exposure: exposureMap(source, variable),
    bands: COMPARISON_BANDS[variable],
    today: source.today,
  });
}

/**
 * Whether the task results in the two groups of `comparison`, or the baselines behind their points,
 * come from more than one installation or task version. The comparison still counts those days
 * (`compare-1.0.0`), so the screens and the report have to say it. Days between the bands and days
 * without a log are in neither group and say nothing about the difference.
 */
export function mixedSetups(
  source: ComparisonSource,
  variable: ActiveLifestyleVariable,
  domain: DomainId,
  comparison: DayComparison,
): boolean {
  const exposure = exposureMap(source, variable);
  const all = new Set<string>();
  for (const [date, setups] of source.setups.get(domain) ?? []) {
    if (date < comparison.windowStart || date > comparison.windowEnd) continue;
    const value = exposure.get(date)?.value ?? null;
    if (value === null || bandOf(value, COMPARISON_BANDS[variable]) === 'middle') continue;
    for (const setup of setups) all.add(setup);
  }
  return all.size > 1;
}

export function logComparison(
  source: ComparisonSource,
  variable: ActiveLifestyleVariable,
  outcome: ActiveLifestyleVariable,
): DayComparison | null {
  return compareDays({
    outcome: logOutcome(source, outcome),
    exposure: exposureMap(source, variable),
    bands: COMPARISON_BANDS[variable],
    today: source.today,
  });
}

/** All four domains for one variable, in battery order. */
export function domainComparisons(source: ComparisonSource, variable: ActiveLifestyleVariable) {
  return COMPARISON_DOMAINS.map((domain) => {
    const comparison = domainComparison(source, variable, domain);
    return { domain, comparison, mixed: comparison !== null && mixedSetups(source, variable, domain, comparison) };
  });
}

/** The four fixed log pairs, in their fixed order. Every pair is shown, whatever its result. */
export function logPairComparisons(source: ComparisonSource) {
  return LIFESTYLE_PAIRS.map((pair) => ({ ...pair, comparison: logComparison(source, pair.variable, pair.outcome) }));
}

/** Task results are shown in points relative to the person's own baseline (10 points = 1 z). */
export function zToPoints(z: number): number {
  const points = Math.round(z * 10);
  return Object.is(points, -0) ? 0 : points;
}
