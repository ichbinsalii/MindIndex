import { View } from 'react-native';

import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { RUN_LENGTHS, type RunLength } from '@/core/scoring-engine';
import { Segmented, Text, space } from '@/design-system';
import { t } from '@/i18n';

import type { Analytics } from './buildAnalytics';

/**
 * Chooses which runs a task chart shows. Daily and Full results are never drawn on one line,
 * because their values are not comparable. Hidden while only one length has results.
 */
export function RunLengthSwitch({ analytics, value, onChange }: {
  analytics: Analytics;
  value: RunLength;
  onChange: (length: RunLength) => void;
}) {
  const both = RUN_LENGTHS.every((length) => BATTERY_ORDER.some((id) => analytics.tasks[id].byLength[length].points.length > 0));
  if (!both) return null;
  return (
    <View style={{ gap: space.xs, marginTop: space.md }}>
      <Segmented
        accessibilityLabel={t('runLength.choose')}
        value={value}
        onChange={onChange}
        options={RUN_LENGTHS.map((length) => ({ value: length, label: t(`runLength.short.${length}`), accessibilityLabel: t(`history.mode.${length}`) }))}
      />
      <Text variant="caption" tone="tertiary">{t(`runLength.separate.${value}`)}</Text>
    </View>
  );
}
