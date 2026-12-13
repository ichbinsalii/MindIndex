import { View, type ViewStyle } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';

/** 1px hairline. The primary structural device of the layout (instead of card stacks). */
export function Divider({ inset = 0, style }: { inset?: number; style?: ViewStyle }) {
  const { color } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[{ height: 1, backgroundColor: color.hairline, marginLeft: inset }, style]}
    />
  );
}
