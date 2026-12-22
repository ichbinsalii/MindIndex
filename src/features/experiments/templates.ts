import { eligibleValue, hasRecordedValue } from '@/core/lifestyle/eligibility';
import type { ActiveLifestyleVariable, LifestyleLog } from '@/types/lifestyle';

/**
 * Experiment templates. Each one is a behaviour change the user chooses for themselves.
 * `variable` links a template to a lifestyle-log field the user can record as exposure.
 * Deliberately absent: anything about sleep restriction, medication, or testing more often.
 */
export const EXPERIMENT_TEMPLATES = [
  { kind: 'less_short_video', variable: 'shortVideoMin' },
  { kind: 'consistent_sleep', variable: 'sleepHours' },
  { kind: 'less_late_screen', variable: 'screenTimeMin' },
  { kind: 'more_reading', variable: null },
  { kind: 'focused_work', variable: null },
] as const satisfies readonly { kind: string; variable: ActiveLifestyleVariable | null }[];

/** Set-up steps every template offers (texts in experiments.kinds.<kind>.setup.<id>). */
export const SETUP_STEP_IDS = ['a', 'b', 'c'] as const;

/** Longest if–then plan the editor accepts. */
export const MAX_PLAN_LENGTH = 200;

export type ExperimentKind = (typeof EXPERIMENT_TEMPLATES)[number]['kind'];

export function isExperimentKind(k: string | undefined): k is ExperimentKind {
  return EXPERIMENT_TEMPLATES.some((x) => x.kind === k);
}

export function templateFor(kind: string) {
  return EXPERIMENT_TEMPLATES.find((x) => x.kind === kind) ?? null;
}

/**
 * Days that can describe the time before a plan: days with a value for the habit's own measure,
 * or any logged day when the template has no measure in the daily log.
 */
export function loggedDatesFor(kind: ExperimentKind | null, logs: readonly LifestyleLog[]): string[] {
  const variable = kind === null ? null : (templateFor(kind)?.variable ?? null);
  return logs
    .filter((log) => (variable === null ? hasRecordedValue(log) : eligibleValue(variable, log[variable]) !== null))
    .map((log) => log.localDate);
}
