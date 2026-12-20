import { View } from 'react-native';

import { TASK_SCORING } from '@/core/scoring-engine';
import { Row, Section, Text, space } from '@/design-system';
import { formatTaskValue } from '@/features/analytics/format';
import { formatDate, t } from '@/i18n';
import type { StoredSession } from '@/services/database/repositories';

export const PROVENANCE_LABEL = {
  local: 'trends.excludedLocal',
  restored: 'trends.excludedRestored',
  unknown: 'trends.excludedEarlier',
} as const;

/** The raw primary metric as recorded: never a baseline-relative score (P0-4 §1.1). */
function rawValue(s: StoredSession): string {
  const v = s.metrics[TASK_SCORING[s.assessmentId].primaryMetric];
  return s.status === 'completed' && v !== undefined && Number.isFinite(v)
    ? formatTaskValue(s.assessmentId, v)
    : t('result.invalidTask');
}

/**
 * Personal sessions kept in history but excluded from calibration and scoring because they are
 * not consistency-checked. Renders nothing when there are none.
 */
export function ExcludedHistory({ sessions, onExplain }: { sessions: readonly StoredSession[]; onExplain?: () => void }) {
  if (!sessions.length) return null;
  return (
    <Section title={t('trends.excludedTitle')}>
      <Text variant="bodySm" tone="secondary">{t('trends.excludedNote')}</Text>
      {sessions.map((s) => (
        <View key={s.id} accessible style={{ marginTop: space.sm, gap: space.xxs }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.xs }}>
            <Text variant="bodySm">{`${formatDate(s.localDate)} · ${t(`tasks.${s.assessmentId}.name`)}${s.mode === 'single' ? ` · ${t('history.mode.single')}` : ''}`}</Text>
            <Text variant="metric">{rawValue(s)}</Text>
          </View>
          <Text variant="caption" tone="secondary">
            {`${t(PROVENANCE_LABEL[s.provenance ?? 'unknown'])} · ${t(`history.excluded.${s.consistencyReason ?? 'malformed'}`)}`}
          </Text>
        </View>
      ))}
      {onExplain ? <Row label={t('integrity.seeAll')} onPress={onExplain} /> : null}
    </Section>
  );
}
