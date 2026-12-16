import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import type { AssessmentId } from '@/core/assessment-engine/types';
import { useTheme } from '@/design-system';
import { resolveChartSeries } from '@/design-system/charts/series';

/** Small printing marks for the four tasks. Fixed geometry, never a miniature score. */
export function TaskMark({ id }: { id: AssessmentId }) {
  const { color } = useTheme();
  const { stroke } = resolveChartSeries(id, color);
  return (
    <Svg width={32} height={32} viewBox="0 0 32 32" aria-hidden>
      {id === 'reaction_time' ? (
        <>
          {[4, 9, 14, 19].map((x, i) => <Line key={x} x1={x} x2={x} y1={15 - i * 3} y2={17 + i * 3}
            stroke={color.textSecondary} strokeWidth={1.5} />)}
          <Circle cx={26} cy={16} r={3} fill={stroke} />
        </>
      ) : id === 'sustained_attention' ? (
        <>
          <Circle cx={16} cy={16} r={11} stroke={color.textSecondary} strokeWidth={1.4} fill="none" />
          <Path d="M16 1v8M16 23v8" stroke={color.bg} strokeWidth={4} />
          <Circle cx={16} cy={16} r={3.4} fill={stroke} />
        </>
      ) : id === 'working_memory_nback' ? (
        <>
          <Rect x={4} y={4} width={17} height={17} strokeWidth={1.4} stroke={color.textSecondary} fill="none" />
          <Rect x={11} y={11} width={17} height={17} strokeWidth={1.4} stroke={stroke} fill="none" />
          <Rect x={11} y={11} width={10} height={10} fill={stroke} />
        </>
      ) : (
        <>
          <Path d="M4 8h10M9 3v10M18 24h10M23 19v10" stroke={color.textSecondary} strokeWidth={1.6} />
          <Circle cx={23} cy={8} r={4.2} fill={stroke} />
          <Circle cx={9} cy={24} r={4.2} fill={stroke} />
        </>
      )}
    </Svg>
  );
}
