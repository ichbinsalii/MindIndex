import { ASSESSMENT_DOMAIN, type DomainId } from '@/core/assessment-engine/types';
import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import {
  DEFAULT_ASSOCIATION_CONFIG,
  localDateToDayNumber,
  analyzeAssociations,
  analyzeAssociationsWithLifestyle,
  type AssociationAnalysis,
  type AssociationDay,
} from '@/core/scoring-engine';
import { eligibleValue, hasAnalysisValue } from '@/core/lifestyle/eligibility';
import { ACTIVE_ANALYSIS_KEYS, type LifestyleLog } from '@/types/lifestyle';

import type { Analytics } from './buildAnalytics';

export type ExtendedAnalysis = ReturnType<typeof analyzeAssociationsWithLifestyle>;

export interface AssociationSummary {
  analysis: AssociationAnalysis;
  /** Present on Insights. Domain rows in analysis share this family's adjusted q. */
  extended?: ExtendedAnalysis;
  /** Eligible inputs by date, including unmatched dates. Used only for logging guidance. */
  inputDays?: readonly AssociationDay[];
  /** Days with at least one domain score AND a lifestyle log. */
  pairedDays: number;
  minPairs: number;
}

/**
 * Join per-day domain z-scores (performance) with self-reported lifestyle logs.
 * Lifestyle values are never fed back into scores — this is the only place they meet.
 */
export function buildAssociations(
  analytics: Analytics,
  logs: readonly LifestyleLog[],
  includeLifestyle = false,
): AssociationSummary {
  const byDate = new Map<string, AssociationDay>();
  for (const id of BATTERY_ORDER) {
    const domain: DomainId = ASSESSMENT_DOMAIN[id];
    for (const d of analytics.tasks[id].dailyScores) {
      if (!d.score || d.quality !== 'usable') continue;
      const day = byDate.get(d.date) ?? { localDate: d.date, lifestyle: {}, domainZ: {} };
      day.domainZ[domain] = d.score.z;
      byDate.set(d.date, day);
    }
  }
  // Match the engine's first-row-per-date rule in both analysis modes.
  const logByDate = new Map<string, LifestyleLog>();
  for (const log of logs) {
    if (log.localDate > analytics.today || localDateToDayNumber(log.localDate) === null) continue;
    if (!logByDate.has(log.localDate)) logByDate.set(log.localDate, log);
  }
  const days: AssociationDay[] = [];
  for (const day of byDate.values()) {
    const log = logByDate.get(day.localDate);
    if (!log || !hasAnalysisValue(log)) continue;
    for (const v of ACTIVE_ANALYSIS_KEYS) day.lifestyle[v] = eligibleValue(v, log[v]);
    days.push(day);
  }
  days.sort((a, b) => a.localDate.localeCompare(b.localDate));
  const pairedDays = days.length;
  const minPairs = DEFAULT_ASSOCIATION_CONFIG.minPairs;

  if (!includeLifestyle) {
    return { analysis: analyzeAssociations(days), pairedDays, minPairs };
  }

  // Lifestyle outcomes can have complete pairs even before task calibration.
  // Keep dates without eligible habits for question-specific logging guidance.
  const extendedDays: AssociationDay[] = [];
  for (const log of logByDate.values()) {
    const day: AssociationDay = {
      localDate: log.localDate,
      lifestyle: {},
      domainZ: byDate.get(log.localDate)?.domainZ ?? {},
    };
    for (const v of ACTIVE_ANALYSIS_KEYS) day.lifestyle[v] = eligibleValue(v, log[v]);
    extendedDays.push(day);
  }

  // Run the combined family once. Pinned questions use the same adjusted q.
  const extended = analyzeAssociationsWithLifestyle(extendedDays);
  const analysis: AssociationAnalysis = {
    tested: extended.tested.filter((row) => 'domain' in row),
    untested: extended.untested.filter((row) => 'domain' in row),
  };
  // Keep the first log per date, matching the combined analysis. Include
  // task-only dates for guidance without adding them to the analysis.
  const inputs = new Map<string, AssociationDay>();
  for (const day of extendedDays) {
    if (localDateToDayNumber(day.localDate) === null || inputs.has(day.localDate)) continue;
    inputs.set(day.localDate, day);
  }
  for (const day of byDate.values()) {
    if (
      day.localDate > analytics.today ||
      localDateToDayNumber(day.localDate) === null ||
      inputs.has(day.localDate)
    ) continue;
    inputs.set(day.localDate, { ...day, lifestyle: {} });
  }
  return { analysis, extended, pairedDays, minPairs, inputDays: [...inputs.values()] };
}
