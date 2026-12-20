import { View } from 'react-native';

import type { WeekComparison } from '@/core/scoring-engine';
import { Divider, Section, Text, space } from '@/design-system';
import { LIFESTYLE_LABEL, formatLifestyle } from '@/features/analytics/format';
import { t } from '@/i18n';

export function WeekOverWeekSection({ weeks }: { weeks: readonly WeekComparison[] }) {
  const ok = weeks.filter((w) => w.status === 'ok' && w.currentMedian !== null && w.previousMedian !== null);
  if (!ok.length) return null;
  return (
    <Section title={t('rhythm.week.title')}>

      {ok.map((w, i) => (
        <View key={w.variable}>
          {i > 0 ? <Divider /> : null}
          <View style={{ paddingVertical: space.sm, gap: space.xxs }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm }}>
              <Text variant="body">{t(LIFESTYLE_LABEL[w.variable])}</Text>
              <Text variant="metric">{formatLifestyle(w.variable, w.currentMedian as number)}</Text>
            </View>
            <Text variant="bodySm">
              {t('rhythm.week.previous', { v: formatLifestyle(w.variable, w.previousMedian as number) })}
            </Text>
          </View>
        </View>
      ))}
      <Text variant="caption" tone="tertiary" style={{ paddingTop: space.xs }}>
        {t('rhythm.week.caveat')}
      </Text>
    </Section>
  );
}
