import { View } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';
import { radius, space } from '../tokens/space';
import { fontFamily } from '../typography';
import { Text } from './Text';

type TagTone = 'neutral' | 'info' | 'accent' | 'demo' | 'warning';

/** Small inline status label (e.g. "Demo data", "Calibrating"). Text first, colour second. */
export function Tag({ label, tone = 'info' }: { label: string; tone?: TagTone }) {
  const { color } = useTheme();
  const map = {
    neutral: { bg: color.infoSoft, fg: 'info' as const },
    info: { bg: color.infoSoft, fg: 'info' as const },
    accent: { bg: color.accentSoft, fg: 'accent' as const },
    demo: { bg: color.demoSoft, fg: 'demo' as const },
    warning: { bg: color.warningSoft, fg: 'warning' as const },
  }[tone];
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor: map.bg,
        borderRadius: radius.sm,
        paddingHorizontal: space.xs,
        paddingVertical: 3,
      }}
    >
      <Text variant="caption" tone={map.fg} style={{ fontFamily: fontFamily.uiSemiBold }}>
        {label}
      </Text>
    </View>
  );
}
