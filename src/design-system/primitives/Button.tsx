import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, View, type ViewStyle } from 'react-native';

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
  disabled,
  loading,
  accessibilityHint,
  style,
  block = true,
}: ButtonProps) {
  const { color } = useTheme();
  const isPrimary = kind === 'primary';
  const bg = isPrimary ? color.accent : 'transparent';
  const fg = isPrimary ? 'onAccent' : kind === 'secondary' ? 'primary' : 'accent';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={meta ? `${label}. ${meta}` : label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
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
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: meta ? 'space-between' : 'center',
          opacity: disabled ? 0.4 : pressed ? 0.78 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? color.onAccent : color.text} />
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, flexShrink: 1 }}>
            {icon}
            <Text variant="heading" tone={fg} numberOfLines={2}>
              {label}
            </Text>
          </View>
          {meta ? (
            <Text variant="label" tone={fg} style={{ opacity: 0.75, marginLeft: space.md, flexShrink: 0 }}>
              {meta}
            </Text>
          ) : null}
        </>
      )}
    </Pressable>
  );
}
