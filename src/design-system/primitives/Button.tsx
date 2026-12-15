import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { t } from '@/i18n';

import { useTheme } from '../themes/ThemeProvider';
import { radius, space, touchTarget } from '../tokens/space';
import { Text } from './Text';

type Kind = 'primary' | 'secondary' | 'quiet';

interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: Kind;
  /** Secondary line under the label (primary buttons only). */
  meta?: string;
  icon?: ReactNode;
  trailing?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  accessibilityHint?: string;
  style?: ViewStyle;
  /** Fill available width. */
  block?: boolean;
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  meta,
  icon,
  trailing,
  disabled,
  loading,
  accessibilityHint,
  style,
  block = true,
}: ButtonProps) {
  const { color } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const stack = !!meta && (fontScale > 1.05 || width < 420);
  const isPrimary = kind === 'primary';
  const bg = isPrimary ? color.accent : 'transparent';
  const fg = isPrimary ? 'onAccent' : kind === 'secondary' ? 'primary' : 'accent';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={meta ? `${label}. ${meta}` : label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      disabled={disabled || loading}
      onPress={() => {
        if (Platform.OS !== 'web') void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        {
          minHeight: touchTarget + (meta ? 10 : 4),
          alignSelf: block ? 'stretch' : 'flex-start',
          paddingHorizontal: kind === 'quiet' ? space.xs : space.lg,
          borderRadius: radius.md,
          backgroundColor: bg,
          borderWidth: kind === 'secondary' ? 1 : 0,
          borderColor: color.outline,
          flexDirection: stack ? 'column' : 'row',
          alignItems: stack ? 'flex-start' : 'center',
          paddingVertical: space.xs,
          justifyContent: (meta || trailing) && !stack ? 'space-between' : 'center',
          opacity: disabled ? 0.4 : pressed ? 0.78 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        reduceMotion ? (
          <Text variant="heading" tone={fg}>{t('common.loading')}</Text>
        ) : (
          <ActivityIndicator color={isPrimary ? color.onAccent : color.text} />
        )
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, flexShrink: 1 }}>
            {icon}
            <Text variant="heading" tone={fg} style={{ flexShrink: 1 }}>
              {label}
            </Text>
          </View>
          {trailing}
          {meta ? (
            <Text variant="label" tone={fg} style={{ marginLeft: stack ? 0 : space.sm, flexShrink: 1 }}>
              {meta}
            </Text>
          ) : null}
        </>
      )}
    </Pressable>
  );
}
