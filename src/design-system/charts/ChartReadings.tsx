import { useState, type PropsWithChildren } from 'react';
import { View } from 'react-native';
import { FocusPressable as Pressable } from '../primitives/Focus';
import { useTheme } from '../themes/ThemeProvider';

import { formatDate, t } from '@/i18n';
import { Divider } from '../primitives/Divider';
import { Text } from '../primitives/Text';
import { minTarget, space } from '../tokens/space';
import type { TrendPoint } from './TrendChart';

interface Props {
  points: readonly TrendPoint[];
  label: string;
  formatValue: (value: number) => string;
  band?: { lo: number; hi: number } | null;
  markers?: readonly string[];
  changes?: readonly string[];
}

const date = (day: string) => formatDate(day, { day: 'numeric', month: 'short', year: 'numeric' });
const pageSize = 7;

/** A touch-independent alternative. Bound the mounted rows even for an all-time chart. */
export function ChartReadings({ points, formatValue, label, markers, changes, band, children }: PropsWithChildren<Props>) {
  const { color } = useTheme();
  const [list, setList] = useState(false);
  const [page, setPage] = useState(0);
  if (!points.length) return children;
  const lastPage = Math.ceil(points.length / pageSize) - 1;
  const current = Math.min(page, lastPage);
  const end = points.length - current * pageSize;
  const rows = points.slice(Math.max(0, end - pageSize), end);
  const action = (title: string, press: () => void, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={press}
      style={({ pressed }) => ({
        minHeight: minTarget,
        minWidth: minTarget,
        maxWidth: '100%',
        justifyContent: 'center',
        backgroundColor: pressed && !disabled ? color.accentSoft : 'transparent',
      })}
    >
      <Text variant="label" tone={disabled ? 'disabled' : 'accent'}>{title}</Text>
    </Pressable>
  );
  return (
    <View>
      <View style={{ alignItems: 'flex-start' }}>
        {action(t(list ? 'chartText.hide' : 'chartText.show'), () => { setPage(0); setList(!list); })}
      </View>
      {list ? (
        <View style={{ gap: space.xxs }}>
          <Text variant="subheading" accessibilityRole="header">{label}</Text>
          {band ? <Text variant="caption" tone="secondary">
            {t('chartText.range', { lo: formatValue(band.lo), hi: formatValue(band.hi) })}
          </Text> : null}
          {lastPage > 0 ? (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.sm }}>
                {action(t('chartText.older'), () => setPage(current + 1), current === lastPage)}
                {action(t('chartText.newer'), () => setPage(current - 1), current === 0)}
              </View>
              <Text variant="label" tone="secondary" accessibilityLiveRegion="polite">
                {t('chartText.dates', { first: date(rows[0]!.date), last: date(rows.at(-1)!.date) })}
              </Text>
            </>
          ) : null}
          {rows.map((p) => {
            const value = p.value === null ? t('chartText.gap') : formatValue(p.value);
            const day = date(p.date);
            const marker = [changes?.includes(p.date) && t('chartText.change'), markers?.includes(p.date) && t('chartText.marker')]
              .filter(Boolean).join('. ');
            return (
              <View key={p.date}>
                <Divider />
                <View accessible accessibilityLabel={[day, value, p.note, marker].filter(Boolean).join('. ')}
                  style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between',
                    columnGap: space.sm, paddingVertical: space.xs }}>
                  <Text variant="bodySm" tone="secondary">{day}</Text>
                  <Text variant="metricSm" tone={p.value === null ? 'tertiary' : 'primary'}>{value}</Text>
                  {p.note ? <Text variant="caption" tone="secondary">{p.note}</Text> : null}
                  {marker ? <Text variant="caption" tone="secondary">{marker}</Text> : null}
                </View>
              </View>
            );
          })}
        </View>
      ) : children}
    </View>
  );
}
