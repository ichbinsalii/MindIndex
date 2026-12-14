import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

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
  tone?: 'primary' | 'warning';
  accessibilityHint?: string;
  /** Spoken form of `value` (defaults to `value` when it is a string). */
  valueLabel?: string;
}

/** A list row separated by hairlines. Used for settings, metrics and navigation lists. */
export function Row({ label, detail, value, onPress, leading, trailing, tone = 'primary', accessibilityHint, valueLabel }: RowProps) {
  const { color } = useTheme();
  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: touchTarget + 8, paddingVertical: space.sm, gap: space.sm }}>
      {leading}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" tone={tone === 'warning' ? 'warning' : 'primary'}>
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
      {trailing ?? (onPress ? <ChevronRight size={18} color={color.textTertiary} /> : null)}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[label, valueLabel ?? (typeof value === 'string' ? value : undefined), detail]
        .filter(Boolean)
        .join('. ')}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      {content}
    </Pressable>
  );
}
