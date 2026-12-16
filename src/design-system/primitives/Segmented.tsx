import { View, useWindowDimensions } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';
import { minTarget, radius, space } from '../tokens/space';
import { fontFamily } from '../typography';
import { FocusPressable } from './Focus';
import { Text } from './Text';

interface SegmentedProps<T extends string> {
  options: readonly { value: T; label: string; accessibilityLabel?: string }[];
  value: T | null;
  onChange: (v: T) => void;
  accessibilityLabel: string;
}

export function Segmented<T extends string>({ options, value, onChange, accessibilityLabel }: SegmentedProps<T>) {
  const { color } = useTheme();
  // Preserve full labels at accessibility text sizes.
  const stacked = useWindowDimensions().fontScale >= 1.6;
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{ flexDirection: stacked ? 'column' : 'row', backgroundColor: color.surfaceAlt, borderRadius: radius.md, padding: 3 }}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <FocusPressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
            accessibilityLabel={o.accessibilityLabel ?? o.label}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => ({
              flex: stacked ? undefined : 1,
              minHeight: minTarget,
              minWidth: minTarget,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.sm + 2,
              paddingHorizontal: space.xxs,
              backgroundColor: selected ? color.accentSoft : pressed ? color.surface : 'transparent',
              borderWidth: 1,
              borderColor: selected ? color.accent : 'transparent',
            })}
          >
            <Text
              variant="label"
              align="center"
              tone={selected ? 'accent' : 'secondary'}
              style={{ fontFamily: selected ? fontFamily.uiSemiBold : fontFamily.uiMedium }}
            >
              {o.label}
            </Text>
          </FocusPressable>
        );
      })}
    </View>
  );
}
