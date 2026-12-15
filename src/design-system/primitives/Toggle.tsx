import { Switch, View } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';
import { space, touchTarget } from '../tokens/space';
import { Text } from './Text';

export function ToggleRow({
  label,
  detail,
  value,
  onChange,
}: {
  label: string;
  detail?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const { color, scheme } = useTheme();
  // A light thumb on a visible track in both themes; a dark thumb on a dark track was hard to see.
  const thumb = scheme === 'dark' ? color.text : color.surface;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: touchTarget + 8, paddingVertical: space.sm, gap: space.md }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body">{label}</Text>
        {detail ? (
          <Text variant="bodySm" tone="secondary">
            {detail}
          </Text>
        ) : null}
      </View>
      <Switch
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityState={{ checked: value }}
        hitSlop={space.sm}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: color.outline, true: color.accent }}
        thumbColor={thumb}
        ios_backgroundColor={color.outline}
      />
    </View>
  );
}
