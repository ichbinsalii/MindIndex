import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { AssessmentId } from '@/core/assessment-engine/types';
import { MAX_SERIES_DAYS, buildDailySeries, isValidLocalDate, type RecentResults } from '@/core/scoring-engine';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Row,
  Screen,
  Section,
  Segmented,
  StaleNotice,
  Text,
  TrendChart,
  space,
} from '@/design-system';
import { ChangeMarkers } from '@/features/changes/ChangeMarkers';
import { buildChanges } from '@/features/changes/buildChanges';
import { useAnalytics, useExperiments, useLifestyleLogs } from '@/features/data/hooks';
import { Comparison } from '@/features/analytics/Comparison';
import { DayHistory } from '@/features/history/DayHistory';
import { ExcludedHistory } from '@/features/history/ExcludedHistory';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { LIFESTYLE_LABEL, formatLifestyle } from '@/features/analytics/format';
import { latestShown, recentBefore } from '@/features/analytics/buildAnalytics';
import { chartPoints, formatShown, highValuesUp } from '@/features/analytics/results';
import { formatDate, t, tPlural } from '@/i18n';
import type { LifestyleVariable } from '@/types/lifestyle';
import { addDays } from '@/utils/time';

type Range = 'd7' | 'd30' | 'd90' | 'all';
const RANGE_DAYS: Record<Exclude<Range, 'all'>, number> = { d7: 7, d30: 30, d90: 90 };
const LIFESTYLE_CHOICES = ['sleepHours', 'shortVideoMin', 'screenTimeMin', 'stress'] as const satisfies readonly LifestyleVariable[];

export default function Trends() {
  const { data: a, isLoading, isError, refetch } = useAnalytics();
  const logs = useLifestyleLogs();
  // The charts draw without the marked days when these cannot be read; the section below says so.
  const marked = useExperiments();
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const [view, setView] = useState<'charts' | 'compare'>('charts');
  const [range, setRange] = useState<Range>('d30');
  const [lifeVar, setLifeVar] = useState<LifestyleVariable>('sleepHours');

  const loggedDays = useMemo(() => new Map(
    (logs.data ?? []).filter((log) => isValidLocalDate(log.localDate)).map((log) => [log.localDate, log]),
  ), [logs.data]);
  const changes = useMemo(() => (a ? buildChanges(marked.data ?? [], a.today).map((c) => c.date) : []), [a, marked.data]);
  const start = useMemo(() => {
    if (!a) return '';
    if (range !== 'all') return addDays(a.today, -(RANGE_DAYS[range] - 1));
    const firsts = BATTERY_ORDER.map((id) => a.tasks[id].points[0]?.localDate).filter((d): d is string => !!d);
    for (const day of loggedDays.keys()) firsts.push(day);
    // One bounded calendar for every chart: an anomalously old record must not
    // produce a range the task series reject while the log chart still draws.
    const earliest = addDays(a.today, -(MAX_SERIES_DAYS - 1));
    const first = firsts.filter((d) => d >= earliest).sort()[0];
    return first && first < addDays(a.today, -6) ? first : addDays(a.today, -6);
  }, [a, range, loggedDays]);

  if (isLoading || !a) {
    return (
      <Screen title={t('trends.title')} accessory={<DemoBadge />} bottomInset={false}>
        {isError ? <ErrorState onRetry={refetch} /> : <LoadingState />}
      </Screen>
    );
  }

  const ranges = Object.fromEntries(BATTERY_ORDER.map((id) => {
    const setup = latestShown(a, id);
    return [id, setup ? recentBefore(a, id, { ...setup, localDate: a.today }).range : null];
  })) as Record<AssessmentId, RecentResults['range']>;
  const anyRange = BATTERY_ORDER.some((id) => ranges[id] !== null);
  // Drawn across the whole chart, so say so when the chart also holds results the range leaves out.
  const setupChanged = BATTERY_ORDER.some((id) => ranges[id] !== null && new Set(a.tasks[id].shown
    .filter((p) => p.localDate >= start && p.localDate <= a.today)
    .map((p) => `${p.installId}\u0000${p.assessmentVersion}`)).size > 1);
  const hasAny = BATTERY_ORDER.some((id) => a.tasks[id].points.length > 0);
  const fmtDate = (d: string) => formatDate(d);
  const markers = [...a.deviceChangeDates, ...a.versionChangeDates, ...a.recalibrationDates, ...a.consistencyCheckDates, ...a.restoreDates];
  const sessionsInRange = new Set(
    BATTERY_ORDER.flatMap((id) => a.tasks[id].points
      .filter((p) => p.localDate >= start && p.localDate <= a.today)
      .map((p) => p.localDate)),
  ).size;

  const order = focus && BATTERY_ORDER.includes(focus as never) ? [focus as (typeof BATTERY_ORDER)[number], ...BATTERY_ORDER.filter((x) => x !== focus)] : BATTERY_ORDER;

  // Same calendar as the task charts. Missing days stay null (gaps).
  const lifeSeries = buildDailySeries([], start, a.today)
    .map(({ date }) => ({ date, value: loggedDays.get(date)?.[lifeVar] ?? null }));

  return (
    <Screen title={t('trends.title')} accessory={<DemoBadge />} onRefresh={refetch} bottomInset={false}>
      {isError ? <StaleNotice onRetry={refetch} /> : null}
      <View style={{ marginBottom: space.xs }}>
        <Segmented
          accessibilityLabel={t('trends.view')}
          value={view}
          onChange={setView}
          options={(['charts', 'compare'] as const).map((v) => ({ value: v, label: t(`trends.${v}`) }))}
        />
      </View>
      <Segmented
        accessibilityLabel={t('trends.title')}
        value={range}
        onChange={setRange}
        options={(['d7', 'd30', 'd90', 'all'] as const).map((r) => ({ value: r, label: t(`trends.range.${r}`) }))}
      />

      {view === 'compare' ? (
        logs.isError ? <ErrorState onRetry={() => void logs.refetch()} /> : !logs.data ? <LoadingState /> : (
          <Comparison analytics={a} start={start} logs={loggedDays} markers={markers} changes={changes} />
        )
      ) : (
        <>
          {!hasAny ? (
            <EmptyState
              title={t('trends.empty')}
              action={{ label: t('trends.emptyCta'), onPress: () => router.push({ pathname: '/assessment/[mode]', params: { mode: 'daily' } }) }}
            />
          ) : (
            <>
              <Text variant="caption" tone="tertiary" style={{ marginTop: space.md }}>
                {`${tPlural('trends.sessionsInRange', sessionsInRange)} · ${t('trends.gapNote')}`}
              </Text>

              <Text variant="caption" tone="tertiary" style={{ marginTop: space.xxs }}>
                {[t('trends.reactionHint'), t('trends.mistakesHint'), anyRange && t('trends.recentLegend'), anyRange && setupChanged && t('trends.recentLegendSetup')].filter(Boolean).join(' ')}
              </Text>

              {order.map((id) => {
                const task = a.tasks[id];
                const series = chartPoints(task.shown, start, a.today);
                return (
                  <Section key={id} title={t(`domains.${task.domain}`)} accessory={<Text variant="caption" tone="secondary">{t(`domainUnits.${task.domain}`)}</Text>}>
                    <TrendChart
                      series={id}
                      points={series}
                      band={ranges[id]}
                      highValuesUp={highValuesUp(id)}
                      markers={markers}
                      changes={changes}
                      height={140}
                      formatValue={(v) => formatShown(id, v)}
                      formatDate={fmtDate}
                      accessibilityLabel={tPlural('spoken.taskChart', series.filter((p) => p.value !== null).length, { label: t(`domains.${task.domain}`) })}
                      emptyLabel={t('trends.inspectEmpty')}
                    />
                    {task.baseline.status === 'calibrating' ? (
                      <Text variant="caption" tone="tertiary" style={{ marginTop: space.xs }}>
                        {t('quality.calibrating')}
                      </Text>
                    ) : null}
                  </Section>
                );
              })}

              {markers.length ? (
                <Section title={t('trends.markers')}>
                  {a.deviceChangeDates.map((d) => (
                    <Text key={`dev${d}`} variant="bodySm" tone="secondary">{`${fmtDate(d)} · ${t('trends.markerDevice')}`}</Text>
                  ))}
                  {a.versionChangeDates.map((d) => (
                    <Text key={`ver${d}`} variant="bodySm" tone="secondary">{`${fmtDate(d)} · ${t('trends.markerVersion')}`}</Text>
                  ))}
                  {a.recalibrationDates.map((d) => (
                    <Text key={`rec${d}`} variant="bodySm" tone="secondary">{`${fmtDate(d)} · ${t('trends.markerRecalibration')}`}</Text>
                  ))}
                  {a.consistencyCheckDates.map((d) => (
                    <Text key={`con${d}`} variant="bodySm" tone="secondary">{`${fmtDate(d)} · ${t('trends.markerConsistency')}`}</Text>
                  ))}
                  {a.restoreDates.map((d) => (
                    <Text key={`res${d}`} variant="bodySm" tone="secondary">{`${fmtDate(d)} · ${t('trends.markerRestore')}`}</Text>
                  ))}
                </Section>
              ) : null}
            </>
          )}

          <Section title={t('trends.lifestyleHistory')} accessory={<Text variant="caption" tone="tertiary">{t('lifestyle.selfReported')}</Text>}>
            <Segmented
              accessibilityLabel={t('trends.lifestyleHistory')}
              value={lifeVar}
              onChange={setLifeVar}
              options={LIFESTYLE_CHOICES.map((v) => ({ value: v, label: t(`chartText.${v}`) }))}
            />
            {logs.isError ? <ErrorState onRetry={() => void logs.refetch()} /> : logs.isLoading ? <LoadingState /> : (
              <View style={{ marginTop: space.md }}>
                <TrendChart
                  series="lifestyle"
                  points={lifeSeries}
                  changes={changes}
                  height={110}
                  formatValue={(v) => formatLifestyle(lifeVar, v)}
                  formatDate={fmtDate}
                  accessibilityLabel={t(LIFESTYLE_LABEL[lifeVar])}
                  emptyLabel={t('trends.lifestyleEmpty')}
                />
              </View>
            )}
          </Section>
        </>
      )}
      <ChangeMarkers />
      <ExcludedHistory sessions={a.unverified} onExplain={() => router.push('/data-checks')} />
      <View style={{ marginTop: space.lg }}>
        <DayHistory analytics={a} />
      </View>
      <Section style={{ marginTop: space.xs }}>
        <Row label={t('week.trendsRow')} onPress={() => router.push('/week')} />
      </Section>
    </Screen>
  );
}
