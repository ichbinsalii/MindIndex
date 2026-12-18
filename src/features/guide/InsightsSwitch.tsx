import { View } from 'react-native';

import { FocusPressable } from '@/design-system/primitives/Focus';
import { Text, minTarget, space } from '@/design-system';
import { t } from '@/i18n';

export type InsightsView = 'insights' | 'guide';

/**
 * The Insights tab's title: two equal serif words, "Insights" and "Guide" (D-043).
 * The chosen one is in ink, the other quiet; no underline, pill or box.
 */
export function InsightsSwitch({
  value,
  onChange,
  accessory,
}: {
  value: InsightsView;
  onChange: (next: InsightsView) => void;
  accessory?: React.ReactNode;
}) {
  const views: InsightsView[] = ['insights', 'guide'];
  return (
    <View style={{ paddingTop: space.lg, paddingBottom: space.md, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.sm }}>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, flexShrink: 1 }}>
        {views.map((view) => {
          const selected = view === value;
          const label = t(view === 'guide' ? 'guide.title' : 'insights.title');
          return (
            <FocusPressable
              key={view}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              onPress={() => onChange(view)}
              style={{ minHeight: minTarget, justifyContent: 'flex-end' }}
            >
              <Text variant="title" tone={selected ? 'primary' : 'tertiary'} accessibilityRole={selected ? 'header' : undefined}>
                {label}
              </Text>
            </FocusPressable>
          );
        })}
      </View>
      {accessory}
    </View>
  );
}
