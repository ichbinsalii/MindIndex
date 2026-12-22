import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useMemo } from 'react';
import { View } from 'react-native';
import { FocusPressable as Pressable } from '@/design-system/primitives/Focus';

import { ASSESSMENT_DOMAIN } from '@/core/assessment-engine/types';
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
import { periodDetail, periodValue } from '@/features/analytics/results';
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
import { formatDate, t } from '@/i18n';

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

          {s.tasks.some((task) => task.usable + task.limited + task.unscored > 0) ? (
            <Section title={t('week.byTask')}>
              {s.tasks.map((task, i) => {
                const name = t(`domains.${ASSESSMENT_DOMAIN[task.id]}`);
                const value = periodValue(task.id, task);
                const detail = periodDetail(task);
                return (
                  <View key={task.id}>
                    {i > 0 ? <Divider /> : null}
                    <View
                      accessible
                      accessibilityLabel={[name, value ?? t('spoken.noValue'), detail].join('. ')}
                      style={{ paddingVertical: space.md, gap: space.xxs }}
                    >
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.sm }}>
                        <Text variant="body">{name}</Text>
                        <Text variant="metric" tone={value ? 'primary' : 'tertiary'}>{value ?? '—'}</Text>
                      </View>
                      <Text variant="bodySm" tone="secondary">{detail}</Text>
                    </View>
                  </View>
                );
              })}
              <Text variant="caption" tone="secondary">{t('week.medianNote')}</Text>
            </Section>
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
          </Section>

          <WeekOverWeekSection weeks={weeks} />
        </>
      )}
    </Screen>
  );
}
