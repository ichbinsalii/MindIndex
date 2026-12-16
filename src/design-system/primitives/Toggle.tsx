import { Platform, Switch, View } from 'react-native';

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
  // React Native Web reads activeThumbColor separately from thumbColor.
  const webThumb = Platform.OS === 'web' ? { activeThumbColor: color.switchThumbOn } : {};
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
        trackColor={{ false: color.controlTrack, true: color.controlFill }}
        thumbColor={value ? color.switchThumbOn : color.switchThumbOff}
        ios_backgroundColor={color.controlTrack}
        {...webThumb}
      />
    </View>
  );
}
