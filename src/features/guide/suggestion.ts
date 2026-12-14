import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { DomainId } from '@/core/assessment-engine/types';
import { addDays } from '@/core/scoring-engine';

import type { Analytics } from '@/features/analytics/buildAnalytics';

/** Engineering defaults, not validated thresholds (see docs/SCORING_SPEC.md §9.4). */
export const GUIDE_SUGGESTION = { windowDays: 7, minScoredDays: 4, minBelowDays: 3 } as const;

export interface GuideSuggestion {
  domain: DomainId;
  belowDays: number;
  scoredDays: number;
}

/**
 * Suggests a guide page when one task's results were below the person's usual range on several
 * of the last days. Descriptive only: it reads the engine's daily bands and never changes them.
 */
export function guideSuggestion(analytics: Analytics, cfg = GUIDE_SUGGESTION): GuideSuggestion | null {
  const from = addDays(analytics.today, -(cfg.windowDays - 1))!;
  let best: GuideSuggestion | null = null;
  for (const id of BATTERY_ORDER) {
    const task = analytics.tasks[id];
    const recent = task.dailyScores.filter(
      (d) => d.score !== null && d.quality === 'usable' && d.date >= from && d.date <= analytics.today,
    );
    const below = recent.filter((d) => d.score!.band === 'below_usual').length;
    if (recent.length < cfg.minScoredDays || below < cfg.minBelowDays || below * 2 < recent.length) continue;
    if (!best || below > best.belowDays) best = { domain: task.domain, belowDays: below, scoredDays: recent.length };
  }
  return best;
}
