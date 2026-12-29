import { View } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';
import { radius, space } from '../tokens/space';
import { fontFamily } from '../typography';
import { Text } from './Text';

/** Small inline status label (e.g. "Demo data", "Calibrating"). Text first, colour second. */
export function Tag({ label, tone }: { label: string; tone: 'info' | 'demo' }) {
  const { color } = useTheme();
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor: tone === 'demo' ? color.demoSoft : color.infoSoft,
        borderRadius: radius.sm,
        paddingHorizontal: space.xs,
        paddingVertical: 3,
      }}
    >
      <Text variant="caption" tone={tone} style={{ fontFamily: fontFamily.uiSemiBold }}>
        {label}
      </Text>
    </View>
  );
}
