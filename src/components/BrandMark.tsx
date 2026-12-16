import { Image, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/design-system';

/** Same transparent monogram and square bounds as the native splash. */
export function BrandMark({ size, onReady }: { size: number; onReady?: () => void }) {
  const { scheme } = useTheme();
  return (
    <Image
      accessible={false}
      testID="brand-monogram"
      source={scheme === 'dark' ? require('../../assets/splash-icon-dark.png') : require('../../assets/splash-icon.png')}
      resizeMode="contain"
      style={{ width: size, height: size }}
      onLoadEnd={onReady}
    />
  );
}

// A continuous family of engraved lines. The double arch echoes the m in the icon.
// This artwork never encodes measurements and stays outside the accessibility tree.
const contours = Array.from({ length: 33 }, (_, i) => {
  const u = i / 32;
  const peak = 16 + 147 * u;
  const crest = 154 - 117 * u;
  return [
    'M -6 113',
    `C 50 ${113 - u * 35} 72 ${peak} 124 ${peak}`,
    `C ${186 + 24 * u} ${peak} ${185 - u * 10} ${crest} 258 ${crest}`,
    `C ${312 + 16 * u} ${crest} 337 ${89 + 41 * u} 406 89`,
  ].join(' ');
});

export function Imprint({ compact = false }: { compact?: boolean }) {
  const { color } = useTheme();
  return (
    <View aria-hidden style={{ width: '100%', aspectRatio: 400 / 184 }}>
      <Svg width="100%" height="100%" viewBox="0 0 400 184">
        {contours.map((d, i) => compact && i % 2 ? null : (
          <Path key={i} d={d} fill="none" stroke={i < 20 ? color.accent : color.textSecondary}
            strokeOpacity={0.92 - (i % 20) * 0.022} strokeWidth={compact ? 1.5 : 0.95} />
        ))}
        {!compact && <Circle cx={124} cy={16} r={4.4} fill={color.accent} />}
      </Svg>
    </View>
  );
}
