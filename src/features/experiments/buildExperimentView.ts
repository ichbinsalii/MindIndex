import {
  experimentProgress,
  lastPlanDay,
  summarizeAdherence,
  type AdherenceSummary,
  type ExperimentProgress,
  type ExperimentRecord,
} from '@/core/experiments';
import type { ExperimentDay } from '@/services/database/repositories';
import { toLocalDate } from '@/utils/time';

export interface ExperimentView {
  progress: ExperimentProgress;
  /** Last day that counts for the plan: the day it was stopped, or its planned end. */
  endDate: string;
  /** False when the plan was stopped before its first day. */
  begun: boolean;
  adherence: AdherenceSummary;
  todayAdherence: ExperimentDay['adherence'] | null;
}

/** What a habit plan shows about itself. It takes no test result, so none can enter (D-067). */
export function buildExperimentView(experiment: ExperimentRecord, days: readonly ExperimentDay[], today: string): ExperimentView {
  const ended = experiment.endedAtUtc === null ? NaN : Date.parse(experiment.endedAtUtc);
  const endDate = lastPlanDay(experiment, Number.isNaN(ended) ? null : toLocalDate(new Date(ended)));
  return {
    progress: experimentProgress(experiment, today),
    endDate,
    begun: today >= experiment.startDate && endDate >= experiment.startDate,
    adherence: summarizeAdherence({ ...experiment, endDate }, days, today),
    todayAdherence: days.find((d) => d.date === today)?.adherence ?? null,
  };
}
