import type { PropsWithChildren, ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../themes/ThemeProvider';
import { gutter, space } from '../tokens/space';
import { Text } from './Text';

interface ScreenProps {
  title?: string;
  /** Small line above the title (date, context). */
  kicker?: ReactNode;
  /** Right side of the title row. */
  accessory?: ReactNode;
  /** Pull to refresh. */
  onRefresh?: () => void;
  /** Set false inside tab screens where the tab bar already handles the bottom inset. */
  bottomInset?: boolean;
}

export function Screen({
  title,
  kicker,
  accessory,
  onRefresh,
  bottomInset = true,
  children,
}: PropsWithChildren<ScreenProps>) {
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const header = title ? (
    <View style={{ paddingTop: space.lg, paddingBottom: space.md }}>
      {kicker ? (
        typeof kicker === 'string' ? (
          <Text variant="label" tone="secondary" style={{ marginBottom: space.xxs }}>
            {kicker}
          </Text>
        ) : (
          kicker
        )
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.xs, flexWrap: 'wrap' }}>
        <Text variant="title" accessibilityRole="header" style={{ flexShrink: 1 }}>
          {title}
        </Text>
        {accessory}
      </View>
    </View>
  ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: insets.top }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: bottomInset ? insets.bottom + space.xl : space.xl }}
        contentInsetAdjustmentBehavior="never"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={false}
              onRefresh={onRefresh}
              tintColor={color.textSecondary}
              colors={[color.textSecondary]}
              progressBackgroundColor={color.surface}
            />
          ) : undefined
        }
      >
        {header}
        {children}
      </ScrollView>
    </View>
  );
}
