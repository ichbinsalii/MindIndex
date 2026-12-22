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

export interface PlanPeriod {
  /** Last day that counts for the plan: the day it was stopped, or its planned end. */
  endDate: string;
  /** False before the first day, and when the plan was stopped before its first day. */
  begun: boolean;
  /** The end shown beside the start date: the planned end as long as the plan has not begun. */
  shownEnd: string;
}

export interface ExperimentView extends PlanPeriod {
  progress: ExperimentProgress;
  adherence: AdherenceSummary;
  todayAdherence: ExperimentDay['adherence'] | null;
}

/** The dates of a plan, the same in the list of plans and on the plan's own screen. */
export function planPeriod(experiment: ExperimentRecord, today: string): PlanPeriod {
  const ended = experiment.endedAtUtc === null ? NaN : Date.parse(experiment.endedAtUtc);
  const endDate = lastPlanDay(experiment, Number.isNaN(ended) ? null : toLocalDate(new Date(ended)));
  const begun = today >= experiment.startDate && endDate >= experiment.startDate;
  return { endDate, begun, shownEnd: begun ? endDate : experiment.endDate };
}

/** What a habit plan shows about itself. It takes no test result, so none can enter (D-067). */
export function buildExperimentView(experiment: ExperimentRecord, days: readonly ExperimentDay[], today: string): ExperimentView {
  const period = planPeriod(experiment, today);
  return {
    ...period,
    progress: experimentProgress(experiment, today),
    adherence: summarizeAdherence({ ...experiment, endDate: period.endDate }, days, today),
    todayAdherence: days.find((d) => d.date === today)?.adherence ?? null,
  };
}
