import type { PropsWithChildren, ReactNode } from 'react';
import { RefreshControl, ScrollView, View, type ViewStyle } from 'react-native';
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
  scroll?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  contentStyle?: ViewStyle;
  /** Set false inside tab screens where the tab bar already handles the bottom inset. */
  bottomInset?: boolean;
}

export function Screen({
  title,
  kicker,
  accessory,
  scroll = true,
  onRefresh,
  refreshing = false,
  contentStyle,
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

  const padding: ViewStyle = {
    paddingTop: scroll ? 0 : insets.top,
    paddingHorizontal: gutter,
    paddingBottom: bottomInset ? insets.bottom + space.xl : space.xl,
  };

  if (!scroll) {
    return (
      <View style={[{ flex: 1, backgroundColor: color.bg }, padding, contentStyle]}>
        {header}
        {children}
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: insets.top }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[padding, contentStyle]}
        contentInsetAdjustmentBehavior="never"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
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
