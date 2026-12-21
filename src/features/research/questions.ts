import type { DomainId } from '@/core/assessment-engine/types';
import type { ComparisonSource } from '@/features/analytics/dayComparisons';
import type { ActiveLifestyleVariable } from '@/types/lifestyle';

export const questions = [
  { id: 'video', variable: 'shortVideoMin', domain: 'attention' },
  { id: 'sleep', variable: 'sleepHours', domain: 'working_memory' },

  { id: 'stress', variable: 'stress', domain: 'processing_speed' },
] as const satisfies readonly { id: string; variable: ActiveLifestyleVariable; domain: DomainId }[];

export type Question = typeof questions[number];

/**
 * Every question id any app version has stored: the current ones plus retired 'activity'
 * (removed 2026-12-16). A backup may hold any of them; an id never written by the app, or free
 * text, is not one of ours (F-05, PRIVACY.md: "one optional preset id, no free text").
 */
export const STORED_QUESTION_IDS: readonly string[] = [...questions.map((q) => q.id), 'activity'];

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

export type MissingInput = 'task' | 'habit' | 'both' | 'sameDay';

/**
 * Which input is missing for a question inside the comparison window, as a logging hint. It
 * counts days only: no strength, no variation, no estimate of when a comparison will appear.
 * Zero is a valid recorded value. Returns null when nothing is missing.
 */
export function missingInput(
  question: Question,
  source: ComparisonSource,
  window: { start: string; end: string },
): MissingInput | null {
  const task = source.domainZ.get(question.domain) ?? new Map<string, number>();
  const habitDays = new Set<string>();
  for (const [date, log] of source.logs) {
    const raw = log[question.variable];
    if (typeof raw === 'number' && Number.isFinite(raw)) habitDays.add(date);
  }
  const inWindow = (date: string) => date >= window.start && date <= window.end;
  let taskOnly = false;
  let habitOnly = false;
  let paired = false;
  for (const date of task.keys()) {
    if (!inWindow(date)) continue;
    if (habitDays.has(date)) paired = true;
    else taskOnly = true;
  }
  for (const date of habitDays) {
    if (inWindow(date) && !task.has(date)) habitOnly = true;
  }
  if (taskOnly && habitOnly) return 'sameDay';
  if (taskOnly) return 'habit';
  if (habitOnly) return 'task';
  return paired ? null : 'both';
}
