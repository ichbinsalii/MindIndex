import type { DomainId } from '@/core/assessment-engine/types';
import { addDays } from '@/core/scoring-engine';
import type { AssociationSummary } from '@/features/analytics/associations';
import { remainingDays } from '@/features/analytics/insightRows';
import type { ActiveLifestyleVariable } from '@/types/lifestyle';

export const questions = [
  { id: 'video', variable: 'shortVideoMin', domain: 'attention' },
  { id: 'sleep', variable: 'sleepHours', domain: 'working_memory' },

  { id: 'stress', variable: 'stress', domain: 'processing_speed' },
] as const satisfies readonly { id: string; variable: ActiveLifestyleVariable; domain: DomainId }[];

export type Question = typeof questions[number];

/** Unknown and retired identifiers have no active selection. Leave storage untouched. */
export function selectedQuestion(id: string | null | undefined): Question | undefined {
  return questions.find((question) => question.id === id);
}

export const GOALS = ['focus', 'digital', 'performance', 'routine'] as const;
type Goal = typeof GOALS[number];

const DEFAULT_QUESTION = {
  focus: 'video',
  digital: 'video',
  performance: 'stress',
  routine: 'sleep',
} as const satisfies Record<Goal, Question['id']>;

/** Preserve selection order. Unknown or retired goals have no default. */
export function suggestedQuestion(goals: readonly string[]): Question | undefined {
  for (const value of goals) {
    const goal = GOALS.find((candidate) => candidate === value);
    if (goal) return questions.find((question) => question.id === DEFAULT_QUESTION[goal]);
  }
  return undefined;
}

type MissingInput = 'task' | 'habit' | 'both' | 'sameDay';

/**
 * Identify unmatched inputs without estimating association strength,
 * variation or sample size. Zero is a valid recorded value.
 */
function missingInput(question: Question, summary: AssociationSummary): MissingInput {
  let taskOnly = false;
  let habitOnly = false;
  for (const day of summary.inputDays ?? []) {
    const task = Number.isFinite(day.domainZ[question.domain]);
    const habit = Number.isFinite(day.lifestyle[question.variable]);
    if (task && !habit) taskOnly = true;
    if (habit && !task) habitOnly = true;
    if (taskOnly && habitOnly) return 'sameDay';
  }
  if (taskOnly) return 'habit';
  if (habitOnly) return 'task';
  return 'both';
}

export function questionReadiness(question: Question, summary: AssociationSummary) {
  const evidence = evidenceFor(question, summary);
  return {
    ...evidence,
    remaining: remainingDays(evidence.n, summary.minPairs),
    missing: evidence.state === 'insufficient_pairs'
      ? missingInput(question, summary)
      : null,
    variation: evidence.state === 'insufficient_pairs'
      ? 'pending' as const
      : evidence.state === 'no_variation'
        ? 'insufficient' as const
        : 'present' as const,
  };
}

/** A bookmark over the FULL analysis. Selecting a pair must never change its adjusted q. */
export function evidenceFor(question: Question, summary: AssociationSummary) {
  const matches = (row: { variable: string; domain: DomainId }) =>
    row.variable === question.variable && row.domain === question.domain;
  const tested = summary.analysis.tested.find(matches);
  if (tested) return { state: tested.reportable ? 'observed' : 'unclear', n: tested.n, tested } as const;
  const skipped = summary.analysis.untested.find(matches);
  return { state: skipped?.reason ?? 'insufficient_pairs', n: skipped?.n ?? 0, tested: null } as const;
}

/** Conditional estimate only after a first usable pair. Missing days never count. */
export function questionReviewDate(question: Question, summary: AssociationSummary, today: string) {
  const evidence = evidenceFor(question, summary);
  if (evidence.state !== 'insufficient_pairs' || evidence.n < 1) return null;
  const remaining = remainingDays(evidence.n, summary.minPairs);
  if (!remaining) return null;
  const day = summary.inputDays?.find((input) => input.localDate === today);
  const pairedToday = day && Number.isFinite(day.domainZ[question.domain])
    && Number.isFinite(day.lifestyle[question.variable]);
  return addDays(today, remaining - (pairedToday ? 0 : 1));
}
