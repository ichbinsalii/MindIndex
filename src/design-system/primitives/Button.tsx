import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Platform, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { t } from '@/i18n';

import { useTheme } from '../themes/ThemeProvider';
import { radius, space, touchTarget } from '../tokens/space';
import { motion } from '../tokens';
import { useTransitionValue } from './Motion';
import { FocusPressable } from './Focus';
import { Text, type TextProps } from './Text';

type Kind = 'primary' | 'secondary' | 'quiet' | 'destructive';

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
  disabled = false,
  loading = false,
  accessibilityHint,
  style,
  block = true,
}: ButtonProps) {
  const { color } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const stack = !!meta && (fontScale > 1.05 || width < 420);
  const unavailable = disabled || loading;
  const [down, setDown] = useState(false);
  const held = down && !unavailable;
  const scale = useTransitionValue(held && !reduceMotion ? 0.97 : 1, held ? motion.press : motion.settle);
  const inactive = disabled && !loading;
  const outlined = kind === 'secondary' || kind === 'destructive';

  const appearance = {
    primary: {
      rest: color.accent,
      pressed: color.accentPressed,
      fg: 'onAccent',
      spinner: color.onAccent,
      border: color.accent,
    },
    secondary: {
      rest: loading ? color.surface : 'transparent',
      pressed: color.surfaceAlt,
      fg: 'primary',
      spinner: color.text,
      border: color.outline,
    },
    quiet: {
      rest: 'transparent',
      pressed: color.accentSoft,
      fg: 'accent',
      spinner: color.accent,
      border: 'transparent',
    },
    destructive: {
      rest: 'transparent',
      pressed: color.destructiveSoft,
      fg: 'destructive',
      spinner: color.destructive,
      border: color.destructive,
    },
  } as const;

  const current = appearance[kind];
  const fg: TextProps['tone'] = inactive ? 'disabled' : current.fg;

  return (
    <FocusPressable
      accessibilityRole="button"
      accessibilityLabel={meta ? `${label}. ${meta}` : label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: unavailable, busy: loading }}
      disabled={unavailable}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      onPress={() => {
        if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => undefined);
        onPress();
      }}
      style={({ pressed }) => [
        {
          minHeight: touchTarget + (meta ? 10 : 4),
          alignSelf: block ? 'stretch' : 'flex-start',
          paddingHorizontal: kind === 'quiet' ? space.xs : space.lg,
          borderRadius: radius.md,
          backgroundColor: inactive
            ? kind === 'primary' ? color.disabledBg : 'transparent'
            : pressed && !loading ? current.pressed : current.rest,
          borderWidth: outlined ? 1 : 0,
          borderColor: inactive ? color.disabledOutline : current.border,
          flexDirection: stack ? 'column' : 'row',
          alignItems: stack ? 'flex-start' : 'center',
          paddingVertical: space.xs,
          justifyContent: !loading && (meta || trailing) && !stack ? 'space-between' : 'center',
        },
        style,
      ]}
    >
      {loading ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, flexShrink: 1 }}>
          {!reduceMotion ? <ActivityIndicator color={current.spinner} /> : null}
          <Text variant="heading" tone={fg} style={{ flexShrink: 1 }}>
            {reduceMotion ? t('common.loading') : label}
          </Text>
        </View>
      ) : (
        <>
          <Animated.View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, flexShrink: 1, transform: [{ scale }] }}>
            {icon}
            <Text variant="heading" tone={fg} style={{ flexShrink: 1 }}>
              {label}
            </Text>
          </Animated.View>
          {trailing}
          {meta ? (
            <Text variant="label" tone={fg} style={{ marginLeft: stack ? 0 : space.sm, flexShrink: 1 }}>
              {meta}
            </Text>
          ) : null}
        </>
      )}
    </FocusPressable>
  );
}
