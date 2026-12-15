import { View } from 'react-native';

import { Section, Text, space, useTheme } from '@/design-system';
import { t } from '@/i18n';

import type { DataProgress } from './checkin';

/**
 * "One day is not enough" (CHANGE_LOOP_PLAN §9.5): progress toward the first early observation
 * (7 logged days) and then toward tested patterns (14). Missed days are gaps, never a penalty.
 */
export function DataProgressCard({ progress }: { progress: DataProgress }) {
  const { color } = useTheme();
  if (!progress) return null;
  const early = progress.stage === 'early';
  return (
    <Section title={t(early ? 'rhythm.progressEarlyTitle' : 'rhythm.progressPatternTitle')}>
      <View style={{ gap: space.xs, paddingVertical: space.xs }}>
        <Text variant="bodySm" tone="secondary">
          {t(early ? 'rhythm.progressEarly' : 'rhythm.progressPattern')}
        </Text>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={t('rhythm.progressCount', { n: progress.done, m: progress.target })}
          accessibilityValue={{ min: 0, max: progress.target, now: progress.done }}
          style={{ flexDirection: 'row', gap: space.xxs, paddingTop: space.xs }}
        >
          {Array.from({ length: progress.target }, (_, i) => (
            <View
              key={i}
              style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < progress.done ? color.accent : color.hairline }}
            />
          ))}
        </View>
        <Text variant="caption" tone="tertiary">
          {t('rhythm.progressCount', { n: progress.done, m: progress.target })} · {t('rhythm.gapsFine')}
        </Text>
      </View>
    </Section>
  );
}
