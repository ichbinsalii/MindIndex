import {
  ANTICIPATION_THRESHOLD_MS,
  type PlannedTrial,
  type TrialFlag,
  type TrialOutcome,
} from '../types';

/**
 * Classification shared by go/no-go style tasks (reaction, attention, n-back).
 * `falseStartOnAnticipation`: for simple RT the anticipation is the error itself;
 * for go/no-go and n-back the response still counts as a hit but its RT is flagged and
 * excluded from RT statistics by the scoring engine.
 */
export function classifyGoNoGo<T>(
  trial: PlannedTrial<T>,
  response: string | null,
  rtMs: number | null,
  falseStartOnAnticipation: boolean,
): { outcome: TrialOutcome; flags: TrialFlag[] } {
  const flags: TrialFlag[] = [];
  const responded = response !== null && rtMs !== null;
  if (responded && rtMs < ANTICIPATION_THRESHOLD_MS) {
    flags.push('anticipation');
    if (falseStartOnAnticipation || rtMs < 0) return { outcome: 'false_start', flags };
  }
  if (trial.expectsResponse) return { outcome: responded ? 'hit' : 'miss', flags };
  return { outcome: responded ? 'false_alarm' : 'correct_rejection', flags };
}
