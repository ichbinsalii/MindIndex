import Svg, { Circle, Path } from 'react-native-svg';

/**
 * Nine original abstract glyphs for the symbol-match task. Drawn for this product; they do
 * not reproduce symbols from any published test. Each differs in topology (open/closed,
 * stroke count, orientation) so they can be told apart quickly without colour.
 */
const GLYPHS: { d: string; dot?: [number, number] }[] = [
  { d: 'M9 31 L20 9 L31 31' },
  { d: 'M9 11 H31 M20 11 V31' },
  { d: 'M20 9 A11 11 0 1 0 20.01 9', dot: [20, 20] },
  { d: 'M9 9 L31 31 M31 9 L23 17' },
  { d: 'M8 22 Q14 10 20 20 T32 18' },
  { d: 'M11 9 V31 H31' },
  { d: 'M8 30 H32 M13 21 H27 M18 12 H22' },
  { d: 'M20 31 V9 M11 18 L20 9 L29 18' },
  { d: 'M10 10 H30 V30', dot: [16, 24] },
];

export const GLYPH_COUNT = GLYPHS.length;

export function Glyph({ index, size = 40, color }: { index: number; size?: number; color: string }) {
  const g = GLYPHS[index % GLYPHS.length]!;
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" accessibilityElementsHidden>
      <Path d={g.d} stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {g.dot ? <Circle cx={g.dot[0]} cy={g.dot[1]} r={2.6} fill={color} /> : null}
    </Svg>
  );
}
