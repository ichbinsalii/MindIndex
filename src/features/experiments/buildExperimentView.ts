import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { ASSESSMENT_DOMAIN, type DomainId } from '@/core/assessment-engine/types';
import {
  analyzeExperiment,
  experimentProgress,
  summarizeAdherence,
  type AdherenceSummary,
  type DayValue,
  type ExperimentAnalysis,
  type ExperimentProgress,
  type ExperimentRecord,
} from '@/core/experiments';
import type { Analytics } from '@/features/analytics/buildAnalytics';
import type { ExperimentDay } from '@/services/database/repositories';

export interface ExperimentView {
  experiment: ExperimentRecord;
  progress: ExperimentProgress;
  adherence: AdherenceSummary;
  todayAdherence: ExperimentDay['adherence'] | null;
  /** Daily composite z (only days where the composite exists). */
  overall: ExperimentAnalysis;
  /** Days in either period with an index from a baseline that was still forming. Not compared. */
  leftOut: number;
  domains: { domain: DomainId; analysis: ExperimentAnalysis }[];
}

/**
 * Joins an experiment with the deterministic daily scores. Every number comes from the scoring
 * engine (`analytics`); this function only selects windows. A day counts only if its reference was
 * already frozen: before that, the reference itself moves, which can look like a change
 * (SCORING_SPEC §9.3, since score-1.7.0).
 */
export function buildExperimentView(
  experiment: ExperimentRecord,
  analytics: Analytics,
  days: readonly ExperimentDay[],
  today: string,
): ExperimentView {
  const indexed = analytics.composites.filter((c) => c.composite.status === 'ok');
  const composite: DayValue[] = indexed
    .filter((c) => c.established)
    .map((c) => ({ date: c.date, z: c.composite.status === 'ok' ? c.composite.zMean : 0 }));

  const domains = BATTERY_ORDER.map((id) => {
    const values: DayValue[] = analytics.tasks[id].dailyScores
      .filter((d) => d.score !== null && d.established && d.quality === 'usable')
      .map((d) => ({ date: d.date, z: d.score!.z }));
    return { domain: ASSESSMENT_DOMAIN[id], analysis: analyzeExperiment(experiment, values) };
  });

  return {
    experiment,
    progress: experimentProgress(experiment, today),
    adherence: summarizeAdherence(experiment, days, today),
    todayAdherence: days.find((d) => d.date === today)?.adherence ?? null,
    overall: analyzeExperiment(experiment, composite),
    leftOut: indexed.filter((c) => !c.established && c.date >= experiment.referenceStart && c.date <= experiment.endDate).length,
    domains,
  };
}

/** MindIndex-scale points for a z difference (10 points ≈ one typical day-to-day swing). */
export const zToPoints = (z: number) => Math.round(z * 10);
