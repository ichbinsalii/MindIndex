import Svg, { Circle, Path } from 'react-native-svg';

/**
 * MindIndex mark: a flat signal line that rises through one node and settles slightly
 * higher — a single measured change against a baseline. Original artwork.
 */
export function BrandMark({ size = 28, color, nodeColor }: { size?: number; color: string; nodeColor?: string }) {
  return (
    <Svg width={size * 1.6} height={size} viewBox="0 0 48 30" accessibilityLabel="MindIndex">
      <Path
        d="M2 20 H14 C18 20 19 7 24 7 C29 7 29 16 33 16 H46"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Circle cx={24} cy={7} r={3.4} fill={nodeColor ?? color} />
    </Svg>
  );
}
