import { Platform, Switch, View } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';
import { space, touchTarget } from '../tokens/space';
import { FocusPressable } from './Focus';
import { Text } from './Text';

export function ToggleRow({
  label,
  detail,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  detail?: string;
  disabled?: boolean;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const { color } = useTheme();
  // React Native Web reads activeThumbColor separately from thumbColor.
  const webThumb = Platform.OS === 'web' ? { activeThumbColor: color.switchThumbOn } : {};
  return (
    <FocusPressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={detail}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', minHeight: touchTarget + 8,
        paddingVertical: space.sm, gap: space.md,
        backgroundColor: pressed ? color.surfaceAlt : 'transparent',
      })}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body">{label}</Text>
        {detail ? (
          <Text variant="bodySm" tone="secondary">
            {detail}
          </Text>
        ) : null}
      </View>
      <View aria-hidden pointerEvents="none">
        <Switch
          accessible={false}
          focusable={false}
          tabIndex={-1}
          disabled={disabled}
          value={value}
          trackColor={{ false: color.controlTrack, true: color.controlFill }}
          thumbColor={value ? color.switchThumbOn : color.switchThumbOff}
          ios_backgroundColor={color.controlTrack}
          {...webThumb}
        />
      </View>
    </FocusPressable>
  );
}
