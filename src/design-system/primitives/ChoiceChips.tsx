import { Pressable, View } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';
import { minTarget, radius, space } from '../tokens/space';
import { Text } from './Text';

/** Single-choice chips that wrap — for option sets too long for a segmented control. */
export function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
  accessibilityLabel: string;
}) {
  const { color } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, checked: on }}
            accessibilityLabel={o.label}
            onPress={() => onChange(o.value)}
            style={{
              minHeight: minTarget,
              minWidth: minTarget,
              alignItems: 'center',
              paddingHorizontal: space.md,
              justifyContent: 'center',
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: on ? color.text : color.outline,
              backgroundColor: on ? color.text : 'transparent',
            }}
          >
            <Text variant="label" style={{ color: on ? color.bg : color.text }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
