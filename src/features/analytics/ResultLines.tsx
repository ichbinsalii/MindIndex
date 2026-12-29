import type { AssessmentId } from '@/core/assessment-engine/types';
import { useSessionTrials } from '@/features/data/useSessionTrials';
import type { StoredSession } from '@/services/database/repositories';

import type { Analytics } from './buildAnalytics';
import { hasResult, notScoredReasons, recentLine, resultDetail, signalDetail } from './results';
import { t } from '@/i18n';

/** The counts behind one run and every reason if it was not scored. `s` null means no run. */
export function useRunLines(s: StoredSession | null): string[] {
  // A reaction run that was completed but not valid is stored as `invalid`; its missed signals are
  // often the reason. Demo sessions have no trials, so nothing can be said about them there.
  const needsTrials = s !== null && !s.isDemo && s.assessmentId === 'reaction_time' &&
    (s.status === 'completed' || s.status === 'invalid');
  const trials = useSessionTrials(needsTrials ? s.id : null);
  const lines: (string | null)[] = [];
  if (s) {
    if (needsTrials) {
      if (trials.data?.trials) lines.push(signalDetail(s, trials.data.trials));
      else if (!trials.isPending) lines.push(t('results.noSignals'));
    } else {
      lines.push(resultDetail(s));
    }
    if (!hasResult(s)) lines.push(...notScoredReasons(s));
  }
  return lines.filter((line): line is string => line !== null);
}

/** The lines under a task result: those of the run, then the earlier results. */
export function useResultLines(analytics: Analytics, id: AssessmentId, s: StoredSession | null): string[] {
  const lines = useRunLines(s);
  const recent = recentLine(analytics, id, s);
  return recent === null ? lines : [...lines, recent];
}
