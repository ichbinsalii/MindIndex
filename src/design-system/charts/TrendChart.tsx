import { useMemo, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { formatNumber, t } from '@/i18n';
import { ChartReadings } from './ChartReadings';
import { useTheme } from '../themes/ThemeProvider';
import { space } from '../tokens/space';
import { Text } from '../primitives/Text';

export interface TrendPoint {
  date: string;
  value: number | null;
}

interface TrendChartProps {
  points: readonly TrendPoint[];
  /** Personal usual range drawn as a band (same units as values). */
  band?: { lo: number; hi: number; mid: number } | null;
  /** When false, the y-axis is inverted so that "up" always means better (e.g. reaction time). */
  higherIsBetter?: boolean;
  /** Dates to mark with a thin vertical tick (device change, recalibration...). */
  markers?: readonly string[];
  height?: number;
  formatValue: (v: number) => string;
  formatDate: (d: string) => string;
  accessibilityLabel: string;
  emptyLabel: string;
}

/**
 * Line chart for daily series.
 * - Null values are gaps: the line is broken, nothing is interpolated.
 * - Isolated days (no neighbour) still show as a dot.
 * - Touch and drag to inspect a day; the readout sits above the plot, not in a floating tooltip.
 */
export function TrendChart(props: TrendChartProps) {
  return (
    <ChartReadings key={`${props.points[0]?.date}-${props.points.length}`} label={props.accessibilityLabel}
      points={props.points} formatValue={props.formatValue} markers={props.markers} band={props.band}>
      <Plot {...props} />
    </ChartReadings>
  );
}

function Plot({
  points,
  band,
  higherIsBetter = true,
  markers = [],
  height = 180,
  formatValue,
  formatDate,
  accessibilityLabel,
  emptyLabel,
}: TrendChartProps) {
  const { color } = useTheme();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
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
    const frac = higherIsBetter ? 1 - t : t;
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
    setSelected(Math.max(0, Math.min(n - 1, i)));
  };

  const sel = selected !== null ? points[selected] : null;
  const last = [...points].reverse().find((p) => p.value !== null);
  const readout = sel ?? last ?? null;

  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: space.xs }}>
        <Text variant="metric">{readout?.value != null ? formatValue(readout.value) : '—'}</Text>
        <Text variant="metricSm" tone="secondary">
          {readout ? formatDate(readout.date) : ''}
        </Text>
      </View>
      <View
        onLayout={onLayout}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        style={{ height }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
        onResponderMove={(e) => pick(e.nativeEvent.locationX)}
        onResponderRelease={() => setTimeout(() => setSelected(null), 1800)}
      >
        {width > 0 ? (
          <Svg width={width} height={height}>
            {band && domain ? (
              <>
                <Rect
                  x={0}
                  width={width}
                  y={Math.min(y(band.lo), y(band.hi))}
                  height={Math.abs(y(band.hi) - y(band.lo))}
                  fill={color.band}
                />
                <Line x1={0} x2={width} y1={y(band.mid)} y2={y(band.mid)} stroke={color.outline} strokeDasharray="3 4" strokeWidth={1} />
              </>
            ) : null}
            {Array.from(new Set(markers)).map((m) => {
              const i = points.findIndex((p) => p.date === m);
              if (i < 0) return null;
              return <Line key={m} x1={x(i)} x2={x(i)} y1={0} y2={height} stroke={color.textTertiary} strokeWidth={1} strokeDasharray="1 3" />;
            })}
            {segments.map((d, i) => (
              <Path key={i} d={d} stroke={color.accent} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {points.map((p, i) =>
              p.value === null ? null : (
                <Circle key={p.date} cx={x(i)} cy={y(p.value)} r={n > 45 ? 1.8 : 3} fill={color.accent} />
              ),
            )}
            {sel && selected !== null ? (
              <>
                <Line x1={x(selected)} x2={x(selected)} y1={0} y2={height} stroke={color.text} strokeWidth={1} />
                {sel.value !== null ? (
                  <Circle cx={x(selected)} cy={y(sel.value)} r={5} fill={color.bg} stroke={color.text} strokeWidth={2} />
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
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.xxs }}>
        <Text variant="caption" tone="tertiary">
          {points[0] ? formatDate(points[0].date) : ''}
        </Text>
        <Text variant="caption" tone="tertiary">
          {points.at(-1) ? formatDate(points.at(-1)!.date) : ''}
        </Text>
      </View>
    </View>
  );
}

/**
 * Seven-day strip: one column per day; a dot's height is the day's value relative to the
 * band, an empty ring marks a day without a session. Used on Today.
 */
export function WeekStrip(props: Parameters<typeof WeekPlot>[0]) {
  return (
    <ChartReadings points={props.days} label={t('today.indexLabel')} formatValue={formatNumber} band={props.band}>
      <WeekPlot {...props} />
    </ChartReadings>
  );
}

function WeekPlot({
  days,
  band,
  formatDay,
  accessibilityLabel,
}: {
  days: readonly TrendPoint[];
  band: { lo: number; hi: number };
  formatDay: (d: string) => string;
  accessibilityLabel: string;
}) {
  const { color } = useTheme();
  const h = 64;
  const vals = days.map((d) => d.value).filter((v): v is number => v !== null);
  const lo = Math.min(band.lo, ...vals) - 4;
  const hi = Math.max(band.hi, ...vals) + 4;
  const y = (v: number) => h - ((v - lo) / (hi - lo)) * h;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View style={{ height: h, flexDirection: 'row' }}>
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: y(band.hi),
            height: Math.max(1, y(band.lo) - y(band.hi)),
            backgroundColor: color.band,
          }}
        />
        {days.map((d) => (
          <View key={d.date} style={{ flex: 1, alignItems: 'center' }}>
            {d.value === null ? (
              <View
                style={{
                  position: 'absolute',
                  top: h / 2 - 4,
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  borderWidth: 1,
                  borderColor: color.textTertiary,
                }}
              />
            ) : (
              <View
                style={{
                  position: 'absolute',
                  top: y(d.value) - 5,
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: color.accent,
                }}
              />
            )}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', marginTop: space.xs }}>
        {days.map((d) => (
          <Text key={d.date} variant="caption" tone="tertiary" align="center" style={{ flex: 1 }}>
            {formatDay(d.date)}
          </Text>
        ))}
      </View>
    </View>
  );
}
