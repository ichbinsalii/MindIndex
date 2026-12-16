import { Minus, Plus } from 'lucide-react-native';
import { View } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';
import { minTarget, radius, space } from '../tokens/space';
import { FocusPressable, useFocusRing } from './Focus';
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

interface StepperBounds {
  step: number;
  min: number;
  max: number;
  initial: number;
}

/**
 * The one rule shared by the +/- buttons and the screen-reader increment/decrement actions.
 * Empty: + sets `initial` (clamped), - does nothing. Otherwise step, round to 2 dp, clamp.
 * Returns the current value when nothing changes.
 */
export function nextStepperValue(value: number | null, dir: -1 | 1, b: StepperBounds): number | null {
  const clamp = (v: number) => Math.min(b.max, Math.max(b.min, v));
  if (value === null) return dir > 0 ? clamp(b.initial) : null;
  return clamp(Math.round((value + dir * b.step) * 100) / 100);
}

/** Numeric input with explicit empty state ("Not recorded" ≠ 0). */
export function Stepper({ label, value, onChange, step, min, max, initial, format, emptyLabel }: StepperProps) {
  const { color } = useTheme();
  const focus = useFocusRing();
  const bounds = { step, min, max, initial };
  const canStep = (dir: -1 | 1) => nextStepperValue(value, dir, bounds) !== value;
  const apply = (dir: -1 | 1) => {
    const next = nextStepperValue(value, dir, bounds);
    if (next !== value) onChange(next);
  };
  const spoken = value === null ? emptyLabel : format(value);
  const actions: { name: 'increment' | 'decrement' }[] = [];
  if (canStep(1)) actions.push({ name: 'increment' });
  if (canStep(-1)) actions.push({ name: 'decrement' });

  const btn = (dir: -1 | 1) => {
    const disabled = !canStep(dir);
    const Icon = dir < 0 ? Minus : Plus;
    return (
      <FocusPressable
        // Touch-only: screen readers use the single adjustable control around these buttons.
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        disabled={disabled}
        onPress={() => apply(dir)}
        hitSlop={4}
        style={({ pressed }) => ({
          width: minTarget,
          height: minTarget,
          borderRadius: radius.pill,
          borderWidth: 1,
          // Disabled must look quieter than enabled, never filled (a filled disc read as active).
          borderColor: disabled ? color.hairline : color.outline,
          backgroundColor: pressed && !disabled ? color.surfaceAlt : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        })}
      >
        <Icon size={18} color={disabled ? color.disabledFg : color.text} />
      </FocusPressable>
    );
  };
  return (
    <View
      accessible
      focusable
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: spoken }}
      accessibilityHint={`${t('common.increase', { label })}, ${t('common.decrease', { label })}`}
      accessibilityActions={actions}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'increment') apply(1);
        if (nativeEvent.actionName === 'decrement') apply(-1);
      }}
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md }, focus.focusStyle]}
    >
      {btn(-1)}
      <View style={{ minWidth: 84, flexShrink: 1, alignItems: 'center' }}>
        {/* One line that shrinks to fit: at the largest text sizes a single word such as
            "Kaydedilmedi" is wider than the space between the buttons and broke mid-word. */}
        <Text
          variant={value === null ? 'bodySm' : 'metric'}
          tone={value === null ? 'tertiary' : 'primary'}
          align="center"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.5}
        >
          {spoken}
        </Text>
      </View>
      {btn(1)}
    </View>
  );
}
