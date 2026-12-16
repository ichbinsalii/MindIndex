import { Pressable, View, useWindowDimensions } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';
import { minTarget, radius, space } from '../tokens/space';
import { Text } from './Text';

interface SegmentedProps<T extends string> {
  options: readonly { value: T; label: string; accessibilityLabel?: string }[];
  value: T | null;
  onChange: (v: T) => void;
  accessibilityLabel: string;
}

export function Segmented<T extends string>({ options, value, onChange, accessibilityLabel }: SegmentedProps<T>) {
  const { color } = useTheme();
  // At accessibility text sizes three options no longer fit side by side and words such as
  // "Sistem" broke mid-word. Stack them instead: every option keeps its full width.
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
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
            accessibilityLabel={o.accessibilityLabel ?? o.label}
            onPress={() => onChange(o.value)}
            style={{
              flex: stacked ? undefined : 1,
              minHeight: minTarget,
              minWidth: minTarget,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.sm + 2,
              paddingHorizontal: space.xxs,
              backgroundColor: selected ? color.surface : 'transparent',
              borderWidth: selected ? 1 : 0,
              borderColor: color.hairline,
            }}
          >
            <Text variant="label" align="center" tone={selected ? 'primary' : 'secondary'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
