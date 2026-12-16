import type { AssessmentId } from '@/core/assessment-engine/types';
import type { ColorTokens } from '../tokens/color';

export type ChartSeries = 'composite' | AssessmentId | 'lifestyle';
export type ChartMarker = 'circle' | 'square' | 'diamond' | 'triangle';

interface SeriesDefinition {
  token: keyof ColorTokens;
  marker: ChartMarker;
  dashed: boolean;
}

/** Identity is independent of the value, baseline, quality and direction. */
const definitions = {
  composite: { token: 'chartComposite', marker: 'circle', dashed: false },
  reaction_time: { token: 'chartReaction', marker: 'circle', dashed: false },
  sustained_attention: { token: 'chartAttention', marker: 'square', dashed: false },
  working_memory_nback: { token: 'chartMemory', marker: 'diamond', dashed: false },
  symbol_match: { token: 'chartSymbol', marker: 'triangle', dashed: false },
  lifestyle: { token: 'chartLifestyle', marker: 'circle', dashed: true },
} as const satisfies Record<ChartSeries, SeriesDefinition>;

export function resolveChartSeries(series: ChartSeries, color: ColorTokens) {
  const definition = definitions[series];
  return {
    stroke: color[definition.token],
    marker: definition.marker,
    dashed: definition.dashed,
  };
}
