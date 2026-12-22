import type { AssessmentId } from '@/core/assessment-engine/types';
import { useSessionTrials } from '@/features/data/useSessionTrials';
import type { StoredSession } from '@/services/database/repositories';

import type { Analytics } from './buildAnalytics';
import { hasResult, notScoredReasons, recentLine, resultDetail, signalDetail } from './results';
import { t } from '@/i18n';

/**
 * The lines under a task result: the counts behind it, every reason if it was not scored, and the
 * earlier results. `s` null means a day without a run. `recent` false leaves the earlier results
 * out where the same screen already states them.
 */
export function useResultLines(analytics: Analytics, id: AssessmentId, s: StoredSession | null, recent = true): string[] {
  // Demo sessions have no trials, so nothing can be said about missed signals there.
  const needsTrials = s !== null && !s.isDemo && id === 'reaction_time' && s.status === 'completed';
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
  if (recent) lines.push(recentLine(analytics, id, s));
  return lines.filter((line): line is string => line !== null);
}
