import { router } from 'expo-router';
import { View } from 'react-native';

import { BrandMark } from '@/components/BrandMark';
import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { isEligibleForTrend } from '@/core/scoring-engine';
import {
  Button,
  Disclosure,
  Divider,
  ErrorState,
  LoadingState,
  Row,
  Screen,
  Section,
  Tag,
  Text,
  radius,
  space,
  useTheme,
} from '@/design-system';
import { CalibrationTally, IndexScale } from '@/features/dashboard/IndexScale';
import { dailyCompletionTime } from '@/features/dashboard/dailyCompletion';
import { TaskMark } from '@/features/dashboard/TaskMark';
import { useAnalytics, useLifestyleLogs, useSessions } from '@/features/data/hooks';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { ActiveExperimentRow } from '@/features/experiments/ActiveExperimentRow';
import { DailyCheckIn } from '@/features/rhythm/DailyCheckIn';
import { hasDailyLog, logFor, yesterdayOf } from '@/features/rhythm/checkin';
import { formatDate, t } from '@/i18n';
import { usePreferences } from '@/stores/preferences';
import { greetingKey } from '@/utils/time';

export default function Today() {
  const { color } = useTheme();
  const { data: a, isLoading, isError, refetch } = useAnalytics();
  const logs = useLifestyleLogs();
  const sessions = useSessions();
  const demo = usePreferences((s) => s.demoMode);
  const title = t(`today.${greetingKey(new Date().getHours())}`);

  if (isLoading || !a) {
    return (
      <Screen title={title} bottomInset={false}>
        {isError ? <ErrorState onRetry={refetch} /> : <LoadingState />}
      </Screen>
    );
  }

  const composite = a.todayComposite;
  const calibrating = a.overallBaselineStatus === 'calibrating';
  // useAnalytics derives a.today from useLocalToday, including midnight and foreground refreshes.
  const todayLog = logs.data ? logFor(logs.data, a.today) : null;
  const yesterdayLog = logs.data ? logFor(logs.data, yesterdayOf(a.today)) : null;
  const logsReady = !demo && !logs.isLoading && !logs.isError && logs.data !== undefined;
  const completionTime = a.dailyDoneToday && sessions.data
    ? dailyCompletionTime(sessions.data, a.today, demo)
    : null;
  const openDailyLog = () => router.push('/lifestyle');

  // The repository returns sessions in ascending start-time order. Never link
  // into a personal Result from demo mode or substitute a practice run.
  const latest = demo
    ? undefined
    : sessions.data?.filter((s) =>
        !s.isDemo &&
        isEligibleForTrend(s) &&
        (calibrating || s.localDate === a.today),
      ).at(-1);
  const resultId = latest ? latest.batteryId ?? `session:${latest.id}` : null;
  const startDaily = () => router.push({ pathname: '/assessment/[mode]', params: { mode: 'daily' } });

  return (
    <Screen
      kicker={formatDate(a.today, { weekday: 'long', month: 'long', day: 'numeric' })}
      title={title}
      accessory={demo ? <DemoBadge /> : <BrandMark size={56} />}
      onRefresh={() => {
        refetch();
        void logs.refetch();
      }}
      bottomInset={false}
    >
      {demo ? (
        <Text variant="caption" tone="secondary" style={{ marginBottom: space.md }}>
          {t('common.demoNote')}
        </Text>
      ) : null}

      <Divider />
      <View style={{ paddingTop: space.md, paddingBottom: space.lg }}>
        {calibrating ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <Text variant="label" tone="secondary">{t('brand.name')}</Text>
              <Text variant="metricSm" aria-hidden>
                {t('today.calibrationDays', { done: a.calibrationDone, total: a.calibrationRequired })}
              </Text>
            </View>
            <Text variant="statement" style={{ marginTop: space.xs }}>
              {t('today.establishing')}
            </Text>
            <CalibrationTally done={a.calibrationDone} required={a.calibrationRequired} />
          </>
        ) : composite && composite.status === 'ok' ? (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <Text variant="label" tone="secondary">{t('today.indexLabel')}</Text>
              {a.overallBaselineStatus === 'provisional' ? <Tag label={t('today.provisional')} /> : null}
            </View>
            <Text
              variant="figure"
              accessibilityLabel={`${t('today.indexLabel')} ${composite.index}`}
              style={{ marginTop: space.xxs }}
            >
              {composite.index}
            </Text>
            <Text variant="subheading" tone="secondary">
              {t(`today.bands.${composite.zMean >= 1 ? 'above_usual' : composite.zMean <= -1 ? 'below_usual' : 'within_usual'}`)}
            </Text>
            <IndexScale value={composite.index} />
          </>
        ) : (
          <>
            <Text variant="label" tone="secondary">{t('today.indexLabel')}</Text>
            <Text variant="figure" tone="tertiary" style={{ marginTop: space.xxs }}>
              —
            </Text>
            <Text variant="bodySm" tone="secondary">
              {composite ? t('today.noIndexReason.too_few_domains') : t('today.notYetToday')}
            </Text>
          </>
        )}
      </View>

      {a.dailyDoneToday ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: space.xs,
          }}
        >
          <Text variant="subheading" style={{ flexShrink: 1 }}>{t('today.doneToday')}</Text>
          {completionTime ? (
            <Text variant="metricSm" tone="secondary">{completionTime}</Text>
          ) : null}
        </View>
      ) : (
        <Button label={t('today.ctaDaily')} meta={t('today.ctaDailyMeta')} onPress={startDaily} disabled={demo} />
      )}

      {latest && resultId ? (
        <Row
          label={t('today.latestResult')}
          detail={latest.localDate === a.today ? undefined : formatDate(latest.localDate)}
          onPress={() => router.push({ pathname: '/result/[batteryId]', params: { batteryId: resultId } })}
        />
      ) : null}

      {logsReady ? (
        hasDailyLog(todayLog) ? (
          <Row label={t('today.editDailyLog')} onPress={openDailyLog} />
        ) : (
          <View
            style={{
              marginTop: space.md,
              padding: space.md,
              backgroundColor: color.bg,
              borderWidth: 1,
              borderColor: color.outline,
              borderRadius: radius.lg,
              gap: space.xs,
            }}
          >
            <Text variant="subheading">{t('today.lifestyleCta')}</Text>
            <Text variant="bodySm" tone="secondary">{t('today.lifestyleSummary')}</Text>
            <Button
              kind="secondary"
              block={false}
              label={t('today.openDailyLog')}
              onPress={openDailyLog}
              style={{ alignSelf: 'flex-end', marginTop: space.xs }}
            />
          </View>
        )
      ) : null}

      {!demo ? (
        logs.isError ? (
          <ErrorState onRetry={() => { void logs.refetch(); }} />
        ) : logsReady ? (
          <DailyCheckIn today={a.today} todayLog={todayLog} yesterdayLog={yesterdayLog} />
        ) : (
          <LoadingState />
        )
      ) : null}

      <ActiveExperimentRow />

      <Section>
        <Disclosure title={t('today.domains')}>
          {BATTERY_ORDER.map((id, i) => (
            <View key={id}>
              {i > 0 ? <Divider inset={44} /> : null}
              <Row
                leading={<TaskMark id={id} />}
                label={t(`domains.${a.tasks[id].domain}`)}
                onPress={() => router.push({ pathname: '/task/[id]', params: { id } })}
              />
            </View>
          ))}
        </Disclosure>
      </Section>
    </Screen>
  );
}
