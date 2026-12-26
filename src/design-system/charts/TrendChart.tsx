import { useEffect, useMemo, useRef, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { t } from '@/i18n';
import { ChartReadings } from './ChartReadings';
import { resolveChartSeries, type ChartMarker, type ChartSeries } from './series';
import { useTheme } from '../themes/ThemeProvider';
import { space } from '../tokens/space';
import { Text } from '../primitives/Text';

export interface TrendPoint {
  date: string;
  value: number | null;
  /** Said wherever this value is read out, e.g. a limited measurement. */
  note?: string;
}

interface TrendChartProps {
  series: ChartSeries;
  cursor?: { index: number; select: (index: number) => void; showAxis: boolean };
  points: readonly TrendPoint[];
  /** Range of recent results drawn as a band (same units as values). */
  band?: { lo: number; hi: number } | null;
  /** When false, the y-axis is inverted: smaller values are drawn higher. The screen says so. */
  highValuesUp?: boolean;
  /** Dates to mark with a thin dotted line (device change, recalibration...). */
  markers?: readonly string[];
  /** Days on which the person marked a change of habit: a dashed line. */
  changes?: readonly string[];
  height?: number;
  formatValue: (v: number) => string;
  formatDate: (d: string) => string;
  accessibilityLabel: string;
  emptyLabel: string;
}

/**
 * Line chart for daily series.
 * - Null values are gaps: the line is broken, nothing is interpolated.
 * - Isolated days (no neighbour) still show their series marker.
 * - Touch and drag to inspect a day; the readout sits above the plot, not in a floating tooltip.
 */
export function TrendChart(props: TrendChartProps) {
  return (
    <ChartReadings key={`${props.series}-${props.points[0]?.date}-${props.points.length}`} label={props.accessibilityLabel}
      points={props.points} formatValue={props.formatValue} markers={props.markers} changes={props.changes} band={props.band}>
      <TrendPlot {...props} />
    </ChartReadings>
  );
}

interface PointMarkerProps {
  shape: ChartMarker;
  x: number;
  y: number;
  r: number;
  fill: string;
  stroke?: string;
}

function PointMarker({ shape, x, y, r, fill, stroke }: PointMarkerProps) {
  const paint = { fill, stroke, strokeWidth: stroke ? 2 : 0 };
  switch (shape) {
    case 'circle':
      return <Circle cx={x} cy={y} r={r} {...paint} />;
    case 'square':
      return <Rect x={x - r} y={y - r} width={2 * r} height={2 * r} {...paint} />;
    case 'diamond':
      return (
        <Path
          d={`M${x} ${y - r} L${x + r} ${y} L${x} ${y + r} L${x - r} ${y} Z`}
          strokeLinejoin="round"
          {...paint}
        />
      );
    case 'triangle':
      return (
        <Path
          d={`M${x} ${y - r} L${x + r} ${y + r} L${x - r} ${y + r} Z`}
          strokeLinejoin="round"
          {...paint}
        />
      );
  }
}

export function TrendPlot({
  cursor,
  series,
  points,
  band,
  highValuesUp = true,
  markers = [],
  changes = [],
  height = 180,
  formatValue,
  formatDate,
  accessibilityLabel,
  emptyLabel,
}: TrendChartProps) {
  const { color } = useTheme();
  const identity = resolveChartSeries(series, color);
  const [width, setWidth] = useState(0);
  const [localIndex, setSelected] = useState<number | null>(null);
  const selected = cursor?.index ?? localIndex;
  // One pending "clear" at a time: a new touch cancels the previous release's timer.
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelClear = () => {
    if (clearTimer.current !== null) clearTimeout(clearTimer.current);
    clearTimer.current = null;
  };
  useEffect(() => cancelClear, []);
  const padX = 6;
  const padY = 14;

  const values = points.map((p) => p.value).filter((v): v is number => v !== null);
  const valuesKey = values.join(',');
  const bandLo = band?.lo;
  const bandHi = band?.hi;
  const domain = useMemo(() => {
    const all = valuesKey ? valuesKey.split(',').map(Number) : [];
    if (bandLo !== undefined && bandHi !== undefined) all.push(bandLo, bandHi);
    if (!all.length) return null;
    let lo = Math.min(...all);
    let hi = Math.max(...all);
    if (hi - lo < 1e-9) {
      lo -= 1;
      hi += 1;
    }
    const pad = (hi - lo) * 0.12;
    return { lo: lo - pad, hi: hi + pad };
  }, [valuesKey, bandLo, bandHi]);

  const n = points.length;
  const x = (i: number) => padX + (n <= 1 ? (width - 2 * padX) / 2 : (i * (width - 2 * padX)) / (n - 1));
  const y = (v: number) => {
    if (!domain) return height / 2;
    const t = (v - domain.lo) / (domain.hi - domain.lo);
    const frac = highValuesUp ? 1 - t : t;
    return padY + frac * (height - 2 * padY);
  };

  const segments: string[] = [];
  let cur = '';
  points.forEach((p, i) => {
    if (p.value === null) {
      if (cur) segments.push(cur);
      cur = '';
      return;
    }
    cur += `${cur ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`;
  });
  if (cur) segments.push(cur);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const pick = (lx: number) => {
    if (n === 0 || width === 0) return;
    const i = Math.round(((lx - padX) / Math.max(1, width - 2 * padX)) * (n - 1));
    (cursor?.select ?? setSelected)(Math.max(0, Math.min(n - 1, i)));
  };

  const sel = selected !== null ? points[selected] : null;
  const last = [...points].reverse().find((p) => p.value !== null);
  const readout = sel ?? last ?? null;

  return (
    <View>
      {!cursor ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: space.xs }}>
        <Text variant="metric" tone={readout?.value != null ? 'primary' : 'tertiary'}>
          {readout?.value != null ? formatValue(readout.value) : readout ? t('chartText.gap') : '—'}
        </Text>
        <Text variant="metricSm" tone="secondary">
          {readout ? [formatDate(readout.date), readout.note].filter(Boolean).join(' · ') : ''}
        </Text>
      </View> : null}
      <View
        onLayout={onLayout}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        style={{ height }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => {
          cancelClear();
          pick(e.nativeEvent.locationX);
        }}
        onResponderMove={(e) => pick(e.nativeEvent.locationX)}
        onResponderRelease={cursor ? undefined : () => {
          cancelClear();
          clearTimer.current = setTimeout(() => setSelected(null), 1800);
        }}
      >
        {width > 0 ? (
          <Svg pointerEvents="none" width={width} height={height}>
            {domain && values.length > 0 ? (cursor ? [0, 1] : [0, 0.25, 0.5, 0.75, 1]).map((fraction) => {
              const row = padY + fraction * (height - 2 * padY);
              return (
                <Line
                  key={`grid-${fraction}`}
                  x1={0}
                  x2={width}
                  y1={row}
                  y2={row}
                  stroke={color.chartGrid}
                  strokeWidth={1}
                />
              );
            }) : null}
            {band && domain && values.length > 0 ? (
              <>
                <Rect
                  x={0}
                  width={width}
                  y={Math.min(y(band.lo), y(band.hi))}
                  height={Math.abs(y(band.hi) - y(band.lo))}
                  fill={color.band}
                />
                <Line x1={0} x2={width} y1={y(band.lo)} y2={y(band.lo)} stroke={color.bandEdge} strokeWidth={1} />
                <Line x1={0} x2={width} y1={y(band.hi)} y2={y(band.hi)} stroke={color.bandEdge} strokeWidth={1} />
              </>
            ) : null}
            {values.length === 0 ? null : ([['event', markers, '1 3'], ['change', changes, '7 4']] as const).flatMap(([kind, dates, dash]) =>
              Array.from(new Set(dates)).map((d) => {
                const i = points.findIndex((p) => p.date === d);
                if (i < 0) return null;
                return <Line key={`${kind}-${d}`} x1={x(i)} x2={x(i)} y1={0} y2={height} stroke={color.chartEvent} strokeWidth={1} strokeDasharray={dash} />;
              }))}
            {segments.map((d, i) => (
              <Path
                key={i}
                d={d}
                stroke={identity.stroke}
                strokeWidth={2}
                strokeDasharray={identity.dashed ? '5 4' : undefined}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
            {points.map((p, i) =>
              p.value === null ? null : (
                <PointMarker
                  key={p.date}
                  shape={identity.marker}
                  x={x(i)}
                  y={y(p.value)}
                  r={n > 45 ? 1.8 : 3}
                  fill={identity.stroke}
                />
              ),
            )}
            {sel && selected !== null ? (
              <>
                <Line x1={x(selected)} x2={x(selected)} y1={0} y2={height} stroke={color.chartCursor} strokeWidth={1} />
                {sel.value !== null ? (
                  <PointMarker
                    shape={identity.marker}
                    x={x(selected)}
                    y={y(sel.value)}
                    r={5}
                    fill={color.chartCursorFill}
                    stroke={color.chartCursor}
                  />
                ) : null}
              </>
            ) : null}
          </Svg>
        ) : null}
        {values.length === 0 ? (
          <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="bodySm" tone="tertiary">
              {emptyLabel}
            </Text>
          </View>
        ) : null}
      </View>
      {!cursor || cursor.showAxis ? <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.xxs }}>
        <Text variant="caption" tone="tertiary">
          {points[0] ? formatDate(points[0].date) : ''}
        </Text>
        <Text variant="caption" tone="tertiary">
          {points.at(-1) ? formatDate(points.at(-1)!.date) : ''}
        </Text>
      </View> : null}
    </View>
  );
}
