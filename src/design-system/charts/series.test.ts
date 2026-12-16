import { darkColors, lightColors, type ColorTokens } from '../tokens/color';
import { progressColor } from '../tokens/progress';
import { resolveChartSeries, type ChartMarker, type ChartSeries } from './series';

const expected = [
  ['composite', 'chartComposite', 'circle', false],
  ['reaction_time', 'chartReaction', 'circle', false],
  ['sustained_attention', 'chartAttention', 'square', false],
  ['working_memory_nback', 'chartMemory', 'diamond', false],
  ['symbol_match', 'chartSymbol', 'triangle', false],
  ['lifestyle', 'chartLifestyle', 'circle', true],
] as const satisfies readonly (readonly [ChartSeries, keyof ColorTokens, ChartMarker, boolean])[];

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
] as const)('%s chart identity', (_, color) => {
  for (const [series, token, marker, dashed] of expected) {
    it(`maps ${series} to ${token} and ${marker}`, () => {
      expect(resolveChartSeries(series, color)).toEqual({
        stroke: color[token],
        marker,
        dashed,
      });
    });
  }

  it('keeps all four task colours and shapes distinct', () => {
    const tasks = expected.slice(1, 5).map(([series]) => resolveChartSeries(series, color));
    expect(new Set(tasks.map((task) => task.stroke)).size).toBe(4);
    expect(new Set(tasks.map((task) => task.marker)).size).toBe(4);
    for (const task of tasks) {
      expect(task.stroke).not.toBe(color.accent);
    }
  });

  it('uses ink for composite and a dashed neutral lifestyle series', () => {
    expect(resolveChartSeries('composite', color).stroke).toBe(color.text);
    expect(resolveChartSeries('lifestyle', color)).toEqual({
      stroke: color.chartLifestyle,
      marker: 'circle',
      dashed: true,
    });
  });
});

it('resolves the semantic token even when two palette values coincide', () => {
  for (const [series, token] of expected) {
    const color = { ...lightColors, [token]: 'series-token' };
    expect(resolveChartSeries(series, color).stroke).toBe('series-token');
  }
});

describe('progress roles', () => {
  const color: ColorTokens = {
    ...lightColors,
    progressComplete: 'complete',
    progressCurrent: 'current',
    progressPending: 'pending',
  };

  it('distinguishes completed, current and future positions', () => {
    expect([0, 1, 2, 3].map((i) => progressColor(color, i, 2))).toEqual([
      'complete', 'complete', 'current', 'pending',
    ]);
  });

  it('starts with the current position and finishes with all positions completed', () => {
    expect([0, 1].map((i) => progressColor(color, i, 0))).toEqual(['current', 'pending']);
    expect([0, 1].map((i) => progressColor(color, i, 2))).toEqual(['complete', 'complete']);
  });
});
