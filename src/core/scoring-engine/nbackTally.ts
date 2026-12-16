import type { TrialRecord } from '../assessment-engine/types';

import { isScoredTrial } from './session-metrics';

export interface NBackTally {
  /** Letters that matched the one two steps back. */
  targets: number;
  /** Matches the person tapped. */
  hits: number;
  /** Taps on letters that did not match. */
  falseAlarms: number;
}

/**
 * Counts shown after a completed n-back run (D-042). Scored trials only, same exclusions as the
 * score. Descriptive counts, not a score: no grade, norm or comparison is derived from them.
 */
export function nbackTally(trials: readonly TrialRecord[]): NBackTally {
  const tally: NBackTally = { targets: 0, hits: 0, falseAlarms: 0 };
  for (const trial of trials) {
    if (!isScoredTrial(trial)) continue;
    if (trial.expectsResponse === true) tally.targets += 1;
    if (trial.outcome === 'hit') tally.hits += 1;
    if (trial.outcome === 'false_alarm') tally.falseAlarms += 1;
  }
  return tally;
}
