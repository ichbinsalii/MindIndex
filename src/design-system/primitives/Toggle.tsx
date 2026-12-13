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
  const { color } = useTheme();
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
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: color.surfaceAlt, true: color.accent }}
        thumbColor={color.surface}
        ios_backgroundColor={color.surfaceAlt}
      />
    </View>
  );
}
