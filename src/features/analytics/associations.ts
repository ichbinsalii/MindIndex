import { ASSESSMENT_DOMAIN, type DomainId } from '@/core/assessment-engine/types';
import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import {
  DEFAULT_ASSOCIATION_CONFIG,
  analyzeAssociations,
  type AssociationAnalysis,
  type AssociationDay,
} from '@/core/scoring-engine';
import { LIFESTYLE_VARIABLES, type LifestyleLog } from '@/types/lifestyle';

import type { Analytics } from './buildAnalytics';

export interface AssociationSummary {
  analysis: AssociationAnalysis;
  /** Days with at least one domain score AND a lifestyle log. */
  pairedDays: number;
  minPairs: number;
}

/**
 * Join per-day domain z-scores (performance) with self-reported lifestyle logs.
 * Lifestyle values are never fed back into scores — this is the only place they meet.
 */
export function buildAssociations(analytics: Analytics, logs: readonly LifestyleLog[]): AssociationSummary {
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
  const logByDate = new Map(logs.map((l) => [l.localDate, l]));
  const days: AssociationDay[] = [];
  for (const day of byDate.values()) {
    const log = logByDate.get(day.localDate);
    if (!log) continue;
    for (const v of LIFESTYLE_VARIABLES) day.lifestyle[v] = log[v];
    days.push(day);
  }
  days.sort((a, b) => a.localDate.localeCompare(b.localDate));
  return {
    analysis: analyzeAssociations(days),
    pairedDays: days.length,
    minPairs: DEFAULT_ASSOCIATION_CONFIG.minPairs,
  };
}
