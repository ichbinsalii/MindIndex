import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useMemo } from 'react';
import { View } from 'react-native';
import { FocusPressable as Pressable } from '@/design-system/primitives/Focus';

import { addDays, localDateToDayNumber, weekOverWeek } from '@/core/scoring-engine';
import { CloseAction } from '@/components/CloseAction';
import {
  Divider,
  ErrorState,
  LoadingState,
  Screen,
  Section,
  Text,
  space,
  touchTarget,
  useTheme,
} from '@/design-system';
import {
  buildWeeklySummary,
  hasWeekActivity,
  weekStartOf,
} from '@/features/analytics/weeklySummary';
import {
  useAnalytics,
  useLifestyleLogs,
  useLocalToday,
  useSessions,
  useWeekCalibration,
} from '@/features/data/hooks';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { WeekOverWeekSection } from '@/features/rhythm/Observations';
import { formatDate, formatNumber, t } from '@/i18n';

function isDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    localDateToDayNumber(value) !== null
  );
}

export default function WeekScreen() {
  const { color } = useTheme();
  const params = useLocalSearchParams<{ start?: string }>();
  const today = useLocalToday();
  const current = weekStartOf(today);
  const requested = isDate(params.start)
    ? weekStartOf(params.start)
    : current;
  const start = requested <= current ? requested : current;
  const end = addDays(start, 6)!;

  const { data: a, isError, refetch } = useAnalytics();
  const sessions = useSessions();
  const logs = useLifestyleLogs();
  const calibration = useWeekCalibration(end < today ? end : today);

  const s = useMemo(
    () =>
      a && sessions.data && logs.data
        ? buildWeeklySummary(a, sessions.data, logs.data, start)
        : null,
    [a, sessions.data, logs.data, start],
  );

  // Anchor both seven-day windows to the selected Monday–Sunday week.
  // The current week includes only dates through today.
  const weeks = useMemo(
    () => weekOverWeek((logs.data ?? []).filter((log) => log.localDate <= today), end),
    [logs.data, today, end],
  );

  const header = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
      }}
    >
      <DemoBadge />
      <CloseAction />
    </View>
  );

  if (isError || sessions.isError || logs.isError) {
    return (
      <Screen title={t('week.title')} accessory={header}>
        <ErrorState
          onRetry={() => {
            refetch();
            void logs.refetch();
          }}
        />
      </Screen>
    );
  }

  if (!s || !a || !calibration) {
    return (
      <Screen title={t('week.title')} accessory={header}>
        <LoadingState />
      </Screen>
    );
  }

  const go = (days: number) => {
    const next = addDays(start, days);
    if (next !== null && next <= current) {
      router.setParams({ start: next });
    }
  };

  const canNext = start < current;

  const nav = (dir: -1 | 1, enabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        dir < 0 ? t('week.previous') : t('week.next')
      }
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={() => go(dir * 7)}
      hitSlop={8}
      style={({ pressed }) => ({
        width: touchTarget,
        height: touchTarget,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: enabled && pressed ? color.surfaceAlt : 'transparent',
      })}
    >
      {dir < 0 ? (
        <ChevronLeft size={22} color={enabled ? color.text : color.disabledFg} />
      ) : (
        <ChevronRight size={22} color={enabled ? color.text : color.disabledFg} />
      )}
    </Pressable>
  );

  const label =
    start === current
      ? t('week.thisWeek')
      : t('week.weekOf', {
          date: formatDate(start, {
            month: 'long',
            day: 'numeric',
          }),
        });

  const empty = !hasWeekActivity(s);
  const showScores =
    !calibration.calibrating &&
    a.overallBaselineStatus !== 'calibrating' &&
    s.checkInDays > 0;

  return (
    <Screen title={t('week.title')} accessory={header}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {nav(-1, true)}
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text variant="subheading">{label}</Text>
          <Text variant="caption" tone="secondary">
            {`${formatDate(s.weekStart)} – ${formatDate(s.weekEnd)}`}
          </Text>
        </View>
        {nav(1, canNext)}
      </View>

      {empty ? (
        <Text
          variant="body"
          tone="secondary"
          style={{ marginTop: space.lg }}
        >
          {t('week.empty')}
        </Text>
      ) : (
        <>
          {calibration.calibrating ? (
            <Section title={t('today.establishing')}>
              <View
                style={{
                  paddingVertical: space.sm,
                  gap: space.xs,
                }}
              >
                <Text variant="metric">
                  {t('today.calibrationDays', {
                    done: calibration.done,
                    total: calibration.total,
                  })}
                </Text>
                <Text variant="bodySm" tone="secondary">
                  {start === current
                    ? t('week.calibrationSoFar')
                    : t('week.calibrationAtEnd')}
                </Text>
              </View>
            </Section>
          ) : null}

          {showScores ? (
            <>
              <Section title={t('week.index')}>
                <View
                  style={{
                    paddingVertical: space.sm,
                    gap: space.xs,
                  }}
                >
                  {s.compositeMedian !== null ? (
                    <>
                      <Text variant="figureSm">
                        {formatNumber(s.compositeMedian)}
                      </Text>
                      <Text variant="caption" tone={s.previousCompositeMedian !== null ? 'primary' : 'secondary'}>
                        {s.previousCompositeMedian !== null
                          ? `${t('week.typical')} · ${t('week.typicalPrev', {
                              n: s.previousCompositeMedian,
                            })}`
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
                    <Text variant="bodySm" tone="tertiary">
                      {t('week.noIndex')}
                    </Text>
                  )}
                </View>
              </Section>

              <Section title={t('week.byTask')}>
                {s.domains.map((d, i) => (
                  <View key={d.domain}>
                    {i > 0 ? <Divider /> : null}
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        paddingVertical: space.md,
                        gap: space.sm,
                      }}
                    >
                      <View style={{ flex: 1, gap: space.xs }}>
                        <Text variant="body">
                          {t(`domains.${d.domain}`)}
                        </Text>
                        <Text variant="bodySm" tone={d.band ? 'primary' : 'tertiary'}>
                          {d.band
                            ? t(`today.bands.${d.band}`)
                            : t('week.noDays')}
                        </Text>
                      </View>
                      <Text variant="metricSm" tone="secondary">
                        {t('week.domainDays', { n: d.days })}
                      </Text>
                    </View>
                  </View>
                ))}
              </Section>
            </>
          ) : null}

          <Section title={t('week.checkIns')}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingVertical: space.md,
                gap: space.sm,
              }}
            >
              <Text variant="body">{t('week.checkIns')}</Text>
              <Text variant="metric" tone="secondary">{`${s.checkInDays} / 7`}</Text>
            </View>
            <Divider />
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingVertical: space.md,
                gap: space.sm,
              }}
            >
              <Text variant="body">{t('week.logged')}</Text>
              <Text variant="metric" tone="secondary">{`${s.loggedDays} / 7`}</Text>
            </View>
            {s.unscoredRuns > 0 ? (
              <Text variant="caption" tone="secondary">
                {t('week.unscored', { n: s.unscoredRuns })}
              </Text>
            ) : null}
          </Section>

          <WeekOverWeekSection weeks={weeks} />
        </>
      )}
    </Screen>
  );
}
