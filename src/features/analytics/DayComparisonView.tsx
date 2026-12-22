import { View } from 'react-native';

import type { DayComparison } from '@/core/scoring-engine';
import { Disclosure, Text, space, useTheme } from '@/design-system';
import { t } from '@/i18n';
import type { ActiveLifestyleVariable } from '@/types/lifestyle';

import { bandLabels, formatDifference, valueFormatter, type ComparisonOutcome } from './compareFormat';

/**
 * Two interquartile bars and their medians on one shared scale. It repeats the numbers beside it
 * (never the only carrier of information), so screen readers get one summary sentence instead.
 */
function RangeStrip({ comparison, labels, format }: {
  comparison: DayComparison;
  labels: { low: string; high: string };
  format: (v: number) => string;
}) {
  const { color } = useTheme();
  const { low, high } = comparison;
  if (low.q1 === null || low.q3 === null || low.median === null ||
      high.q1 === null || high.q3 === null || high.median === null) return null;
  const lo = Math.min(low.q1, high.q1);
  const hi = Math.max(low.q3, high.q3);
  const span = hi - lo || 1;
  const pct = (v: number) => `${((v - lo) / span) * 92 + 4}%` as const;
  const summary = t('compare.chart', {
    low: labels.low, lowMedian: format(low.median), lowQ1: format(low.q1), lowQ3: format(low.q3),
    high: labels.high, highMedian: format(high.median), highQ1: format(high.q1), highQ3: format(high.q3),
  });
  const row = (g: typeof low, label: string) => (
    <View style={{ gap: space.xxs }}>
      <Text variant="caption" tone="secondary">{label}</Text>
      <View style={{ height: 14, justifyContent: 'center' }}>
        <View style={{ position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: color.chartGrid }} />
        <View
          style={{
            position: 'absolute',
            left: pct(g.q1 as number),
            width: `${Math.max(((g.q3 as number) - (g.q1 as number)) / span * 92, 0.8)}%`,
            height: 8,
            borderRadius: 2,
            backgroundColor: color.band,
            borderWidth: 1,
            borderColor: color.bandEdge,
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: pct(g.median as number),
            marginLeft: -1,
            width: 2,
            height: 14,
            backgroundColor: color.text,
          }}
        />
      </View>
    </View>
  );
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={summary}
      style={{ gap: space.xs, paddingVertical: space.xs }}
    >
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ gap: space.xs }}>
        {row(low, labels.low)}
        {row(high, labels.high)}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="metricSm" tone="tertiary">{format(lo)}</Text>
          <Text variant="metricSm" tone="tertiary">{format(hi)}</Text>
        </View>
      </View>
    </View>
  );
}

function GroupLine({ label, n, median, q1, q3, format }: {
  label: string; n: number; median: number; q1: number; q3: number; format: (v: number) => string;
}) {
  return (
    <View style={{ gap: 2 }}>
      <Text variant="label">{t('compare.group', { band: label, n })}</Text>
      <Text variant="metricSm" tone="secondary">
        {t('compare.median', { value: format(median) })} · {t('compare.spread', { lo: format(q1), hi: format(q3) })}
      </Text>
    </View>
  );
}

export function ComparisonDays({ comparison, variableLabel, outcome }: {
  comparison: DayComparison;
  variableLabel: string;
  outcome: ComparisonOutcome;
}) {
  const c = comparison;
  const rows = [
    t('compare.days.window', { n: c.windowDays }),
    outcome.kind === 'task'
      ? t('compare.days.outcomeTask', { outcome: outcome.label, n: c.daysWithOutcome })
      : t('compare.days.outcomeLog', { outcome: outcome.label, n: c.daysWithOutcome }),
    t('compare.days.exposure', { variable: variableLabel, n: c.daysWithExposure }),
    t('compare.days.paired', { n: c.daysPaired }),
    t('compare.days.middle', { n: c.daysInMiddle }),
    ...(c.daysExcludedByRule > 0 ? [t('compare.days.excluded', { n: c.daysExcludedByRule })] : []),
  ];
  return (
    <Disclosure title={t('compare.days.title')}>
      <View style={{ gap: space.xxs }}>
        {rows.map((row) => <Text key={row} variant="metricSm" tone="secondary">{row}</Text>)}
        <Text variant="caption" tone="tertiary">{t('compare.days.none')}</Text>
      </View>
    </Disclosure>
  );
}

/**
 * One descriptive comparison (SCORING_SPEC §9.10): two fixed groups of the person's own days,
 * their medians and middle halves, and the difference of medians. No test, no strength label.
 */
export function DayComparisonView({ title, comparison, variable, variableLabel, outcome, mixed = false }: {
  title: string;
  comparison: DayComparison | null;
  variable: ActiveLifestyleVariable;
  variableLabel: string;
  outcome: ComparisonOutcome;
  /** See `mixedSetups`. Said only next to a difference; without one there is nothing to misread. */
  mixed?: boolean;
}) {
  if (!comparison) return null;
  const labels = bandLabels(variable);
  const format = valueFormatter(outcome);
  const { low, high } = comparison;
  const shown = comparison.status === 'ok' && comparison.difference !== null &&
    low.median !== null && low.q1 !== null && low.q3 !== null &&
    high.median !== null && high.q1 !== null && high.q3 !== null;
  return (
    <View style={{ paddingVertical: space.md, gap: space.sm }}>
      <Text variant="subheading">{title}</Text>
      {shown ? (
        <>
          <RangeStrip comparison={comparison} labels={labels} format={format} />
          <GroupLine label={labels.low} n={low.n} median={low.median as number} q1={low.q1 as number} q3={low.q3 as number} format={format} />
          <GroupLine label={labels.high} n={high.n} median={high.median as number} q1={high.q1 as number} q3={high.q3 as number} format={format} />
          <View style={{ gap: 2 }}>
            <Text variant="body">
              {t('compare.difference', { value: formatDifference(outcome, comparison.difference as number) })}
            </Text>
            <Text variant="caption" tone="secondary">
              {t('compare.differenceHow', { high: labels.high, low: labels.low })}
            </Text>
            {mixed ? <Text variant="bodySm" tone="secondary">{t('compare.mixed')}</Text> : null}
          </View>
        </>
      ) : (
        <View style={{ gap: space.xxs }}>
          <Text variant="bodySm" tone="secondary">{t('compare.insufficient')}</Text>
          <Text variant="metricSm" tone="secondary">
            {t('compare.insufficientCounts', { low: labels.low, nLow: low.n, high: labels.high, nHigh: high.n })}
          </Text>
          <Text variant="caption" tone="tertiary">
            {t('compare.insufficientHint', { min: comparison.minPerGroup })}
          </Text>
        </View>
      )}
      <ComparisonDays comparison={comparison} variableLabel={variableLabel} outcome={outcome} />
    </View>
  );
}
