import { Minus, Plus } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';
import { radius, space } from '../tokens/space';
import { Text } from './Text';
import { t } from '@/i18n';

interface StepperProps {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  step: number;
  min: number;
  max: number;
  /** Value used when the user first taps + on an empty field. */
  initial: number;
  format: (v: number) => string;
  emptyLabel: string;
}

/** Numeric input with explicit empty state ("Not recorded" ≠ 0). */
export function Stepper({ label, value, onChange, step, min, max, initial, format, emptyLabel }: StepperProps) {
  const { color } = useTheme();
  const btn = (dir: -1 | 1) => {
    const disabled = value !== null && (dir < 0 ? value <= min : value >= max);
    const Icon = dir < 0 ? Minus : Plus;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(dir < 0 ? 'common.decrease' : 'common.increase', { label })}
        disabled={disabled || (dir < 0 && value === null)}
        onPress={() => {
          if (value === null) return onChange(initial);
          const next = Math.round((value + dir * step) * 100) / 100;
          onChange(Math.min(max, Math.max(min, next)));
        }}
        hitSlop={4}
        style={({ pressed }) => ({
          width: 44,
          height: 44,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: color.outline,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled || (dir < 0 && value === null) ? 0.3 : pressed ? 0.6 : 1,
        })}
      >
        <Icon size={18} color={color.text} />
      </Pressable>
    );
  };
  return (
    <View
      accessibilityLabel={`${label}: ${value === null ? emptyLabel : format(value)}`}
      accessibilityRole="adjustable"
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const cur = value ?? initial;
        const dir = e.nativeEvent.actionName === 'increment' ? 1 : -1;
        onChange(Math.min(max, Math.max(min, cur + dir * step)));
      }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
    >
      {btn(-1)}
      <View style={{ minWidth: 84, alignItems: 'center' }}>
        <Text variant={value === null ? 'bodySm' : 'metric'} tone={value === null ? 'tertiary' : 'primary'}>
          {value === null ? emptyLabel : format(value)}
        </Text>
      </View>
      {btn(1)}
    </View>
  );
}
