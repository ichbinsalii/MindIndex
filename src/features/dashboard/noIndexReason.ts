import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { RunLength } from '@/core/scoring-engine';
import type { Analytics } from '@/features/analytics/buildAnalytics';
import { t } from '@/i18n';

/** "Full assessments are compared only with … Their baseline: 2 of 8 days." */
export function lengthNote(analytics: Pick<Analytics, 'progress'>, length: RunLength): string {
  const { done, required } = analytics.progress[length];
  return `${t(`runLength.separate.${length}`)} ${t('runLength.days', { done, total: required })}`;
}

/** Today's run has the length whose own baseline is still forming, while the main one may be ready. */
export function otherLengthToday(analytics: Pick<Analytics, 'progress' | 'mainLength' | 'todayLength'>): RunLength | null {
  const { todayLength, mainLength, progress } = analytics;
  return todayLength && todayLength !== mainLength && progress[todayLength].status === 'calibrating' ? todayLength : null;
}

/** Why there is no MindIndex today although a baseline exists. */
export function noIndexReason(analytics: Analytics): string {
  const other = otherLengthToday(analytics);
  if (other) return lengthNote(analytics, other);
  if (analytics.todayComposite) return t('today.noIndexReason.too_few_domains');
  if (!analytics.todayLength) return t('today.notYetToday');
  const calibrating = BATTERY_ORDER.some((id) => analytics.tasks[id].todayState === 'calibrating');
  return t(calibrating ? 'today.noIndexReason.calibrating' : 'today.noIndexReason.too_few_domains');
}
