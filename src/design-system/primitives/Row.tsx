import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { FocusPressable } from './Focus';

import { useTheme } from '../themes/ThemeProvider';
import { space, touchTarget } from '../tokens/space';
import { Text } from './Text';

interface RowProps {
  label: string;
  detail?: string;
  value?: ReactNode;
  onPress?: () => void;
  leading?: ReactNode;
  trailing?: ReactNode;

  accessibilityHint?: string;
  /** Shown but not actionable, e.g. while a save is pending. */
  disabled?: boolean;
  /** Spoken form of `value` (defaults to `value` when it is a string). */
  valueLabel?: string;
}

/** A list row separated by hairlines. Used for settings, metrics and navigation lists. */
export function Row({ label, detail, value, onPress, leading, trailing, accessibilityHint, valueLabel, disabled = false }: RowProps) {
  const { color } = useTheme();
  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: touchTarget + 8, paddingVertical: space.sm, gap: space.sm }}>
      {leading}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" tone={disabled ? 'disabled' : 'primary'}>
          {label}
        </Text>
        {detail ? (
          <Text variant="bodySm" tone="secondary">
            {detail}
          </Text>
        ) : null}
      </View>
      {typeof value === 'string' ? (
        <Text variant="metric" tone="secondary">
          {value}
        </Text>
      ) : (
        value
      )}
      {trailing ?? (onPress ? <ChevronRight size={18} color={disabled ? color.disabledFg : color.textTertiary} /> : null)}
    </View>
  );
  if (!onPress) return content;
  return (
    <FocusPressable
      accessibilityRole="button"
      accessibilityLabel={[label, valueLabel ?? (typeof value === 'string' ? value : undefined), detail]
        .filter(Boolean)
        .join('. ')}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: pressed && !disabled ? color.surfaceAlt : 'transparent' })}
    >
      {content}
    </FocusPressable>
  );
}
