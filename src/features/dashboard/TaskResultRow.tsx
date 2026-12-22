import { ChevronRight } from 'lucide-react-native';
import { View } from 'react-native';

import type { AssessmentId } from '@/core/assessment-engine/types';
import { Tag, Text, space, touchTarget, useTheme } from '@/design-system';
import { FocusPressable } from '@/design-system/primitives/Focus';
import type { Analytics } from '@/features/analytics/buildAnalytics';
import { useResultLines } from '@/features/analytics/ResultLines';
import { hasResult, resultValue } from '@/features/analytics/results';
import { t } from '@/i18n';

import { TaskMark } from './TaskMark';

/** One task on Today: its own result in its own unit. Another task never changes this row. */
export function TaskResultRow({ analytics, id, onPress }: { analytics: Analytics; id: AssessmentId; onPress: () => void }) {
  const { color } = useTheme();
  const task = analytics.tasks[id];
  const session = task.todaySession;
  const lines = useResultLines(analytics, id, session);
  const label = t(`domains.${task.domain}`);
  const value = session ? resultValue(session) : null;
  const limited = session !== null && hasResult(session) && session.quality === 'limited';
  return (
    <FocusPressable
      accessibilityRole="button"
      accessibilityLabel={[label, value ?? t('spoken.noValue'), limited ? t('quality.limited') : null, ...lines]
        .filter(Boolean).map((part) => part!.replace(/\.$/, '')).join('. ')}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: touchTarget + 8,
        paddingVertical: space.sm, backgroundColor: pressed ? color.surfaceAlt : 'transparent',
      })}
    >
      <TaskMark id={id} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: space.sm }}>
          <Text variant="body">{label}</Text>
          <Text variant="metric" tone={session && hasResult(session) ? 'primary' : 'tertiary'}>{value ?? '—'}</Text>
        </View>
        {limited ? <Tag label={t('quality.limited')} tone="info" /> : null}
        {lines.map((line) => <Text key={line} variant="bodySm" tone="secondary">{line}</Text>)}
      </View>
      <ChevronRight size={18} color={color.textTertiary} />
    </FocusPressable>
  );
}
