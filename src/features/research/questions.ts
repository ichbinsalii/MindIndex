import type { DomainId } from '@/core/assessment-engine/types';
import type { AssociationSummary } from '@/features/analytics/associations';
import type { LifestyleVariable } from '@/types/lifestyle';

export const questions = [
  { id: 'video', variable: 'shortVideoMin', domain: 'attention' },
  { id: 'sleep', variable: 'sleepHours', domain: 'working_memory' },
  { id: 'activity', variable: 'activityMin', domain: 'reaction' },
  { id: 'stress', variable: 'stress', domain: 'processing_speed' },
] as const satisfies readonly { id: string; variable: LifestyleVariable; domain: DomainId }[];

export type Question = typeof questions[number];

/** A bookmark over the FULL analysis. Selecting a pair must never change its adjusted q. */
export function evidenceFor(question: Question, summary: AssociationSummary) {
  const matches = (row: { variable: string; domain: DomainId }) =>
    row.variable === question.variable && row.domain === question.domain;
  const tested = summary.analysis.tested.find(matches);
  if (tested) return { state: tested.reportable ? 'observed' : 'unclear', n: tested.n, tested } as const;
  const skipped = summary.analysis.untested.find(matches);
  return { state: skipped?.reason ?? 'insufficient_pairs', n: skipped?.n ?? 0, tested: null } as const;
}
