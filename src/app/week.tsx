import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { addDays } from '@/core/scoring-engine';
import { CloseAction } from '@/components/CloseAction';
import { Divider, ErrorState, LoadingState, Screen, Section, Text, space, touchTarget, useTheme } from '@/design-system';
import { buildWeeklySummary, weekStartOf } from '@/features/analytics/weeklySummary';
import { useAnalytics, useLifestyleLogs, useSessions } from '@/features/data/hooks';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { formatDate, formatNumber, t } from '@/i18n';
import { todayLocal } from '@/utils/time';

const isDate = (s: string | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

export default function WeekScreen() {
  const { color } = useTheme();
  const params = useLocalSearchParams<{ start?: string }>();
  const today = todayLocal();
  const current = weekStartOf(today);
  const start = isDate(params.start) ? weekStartOf(params.start) : current;
  const { data: a, isError, refetch } = useAnalytics();
  const sessions = useSessions();
  const logs = useLifestyleLogs();

  const s = useMemo(
    () => (a && sessions.data && logs.data ? buildWeeklySummary(a, sessions.data, logs.data, start) : null),
    [a, sessions.data, logs.data, start],
  );

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <DemoBadge />
      <CloseAction />
    </View>
  );
  if (isError || sessions.isError || logs.isError) {
    return <Screen title={t('week.title')} accessory={header}><ErrorState onRetry={refetch} /></Screen>;
  }
  if (!s) return <Screen title={t('week.title')} accessory={header}><LoadingState /></Screen>;

  const go = (days: number) => router.setParams({ start: addDays(start, days)! });
  const canNext = start < current;
  const nav = (dir: -1 | 1, enabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dir < 0 ? t('week.previous') : t('week.next')}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={() => go(dir * 7)}
      hitSlop={8}
      style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center', opacity: enabled ? 1 : 0.3 }}
    >
      {dir < 0 ? <ChevronLeft size={22} color={color.text} /> : <ChevronRight size={22} color={color.text} />}
    </Pressable>
  );
  const label = start === current ? t('week.thisWeek') : t('week.weekOf', { date: formatDate(start, { month: 'long', day: 'numeric' }) });

  return (
    <Screen title={t('week.title')} accessory={header}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {nav(-1, true)}
        <View style={{ alignItems: 'center' }}>
          <Text variant="subheading">{label}</Text>
          <Text variant="caption" tone="tertiary">{`${formatDate(s.weekStart)} – ${formatDate(s.weekEnd)}`}</Text>
        </View>
        {nav(1, canNext)}
      </View>

      {s.checkInDays === 0 ? (
        <Text variant="body" tone="secondary" style={{ marginTop: space.lg }}>
          {t('week.empty')}
        </Text>
      ) : (
        <>
          <Section title={t('week.index')}>
            <View style={{ paddingVertical: space.sm, gap: space.xs }}>
              {s.compositeMedian !== null ? (
                <>
                  <Text variant="figureSm">{formatNumber(s.compositeMedian)}</Text>
                  <Text variant="caption" tone="tertiary">
                    {s.previousCompositeMedian !== null
                      ? `${t('week.typical')} · ${t('week.typicalPrev', { n: s.previousCompositeMedian })}`
                      : t('week.typical')}
                  </Text>
                  <Text variant="bodySm" tone="secondary">
                    {t('week.bandDays', {
                      above: s.bandDays.above_usual,
                      within: s.bandDays.within_usual,
                      below: s.bandDays.below_usual,
                    })}
                  </Text>
                </>
              ) : (
                <Text variant="bodySm" tone="secondary">
                  {t('week.noIndex')}
                </Text>
              )}
            </View>
          </Section>

          <Section title={t('week.byTask')}>
            {s.domains.map((d, i) => (
              <View key={d.domain}>
                {i > 0 ? <Divider /> : null}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: space.md, gap: space.sm }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="body">{t(`domains.${d.domain}`)}</Text>
                    <Text variant="bodySm" tone="secondary">
                      {d.band ? t(`today.bands.${d.band}`) : t('week.noDays')}
                    </Text>
                  </View>
                  <Text variant="metricSm" tone="tertiary">
                    {t('week.domainDays', { n: d.days })}
                  </Text>
                </View>
              </View>
            ))}
          </Section>

          <Section title={t('week.checkIns')}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: space.md }}>
              <Text variant="body">{t('week.checkIns')}</Text>
              <Text variant="metric">{`${s.checkInDays} / 7`}</Text>
            </View>
            <Divider />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: space.md }}>
              <Text variant="body">{t('week.logged')}</Text>
              <Text variant="metric">{`${s.loggedDays} / 7`}</Text>
            </View>
            {s.unscoredRuns > 0 ? (
              <Text variant="caption" tone="tertiary">
                {t('week.unscored', { n: s.unscoredRuns })}
              </Text>
            ) : null}
          </Section>
        </>
      )}
      <Text variant="caption" tone="tertiary" style={{ marginTop: space.lg }}>
        {t('week.note')}
      </Text>
    </Screen>
  );
}
