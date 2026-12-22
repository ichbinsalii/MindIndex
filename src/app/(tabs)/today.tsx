import { router } from 'expo-router';
import { View } from 'react-native';

import { BrandMark } from '@/components/BrandMark';
import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { hasRecordedValue } from '@/core/lifestyle/eligibility';
import { addDays, localDateToDayNumber, isEligibleForTrend } from '@/core/scoring-engine';
import {
  Button,
  Disclosure,
  Divider,
  ErrorState,
  LoadingState,
  Row,
  Screen,
  Section,
  StaleNotice,
  Tag,
  Text,
  space,
} from '@/design-system';
import { hasPersonalWeekActivity, lastCompletedWeekStart } from '@/features/analytics/weeklySummary';
import { CalibrationTally, IndexScale } from '@/features/dashboard/IndexScale';
import { dailyCompletionTime } from '@/features/dashboard/dailyCompletion';
import { lengthNote, noIndexReason, otherLengthToday } from '@/features/dashboard/noIndexReason';
import { TaskMark } from '@/features/dashboard/TaskMark';
import { useAnalytics, useLifestyleLogs, useSessions } from '@/features/data/hooks';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { ActiveExperimentRow } from '@/features/experiments/ActiveExperimentRow';
import { logFor } from '@/features/rhythm/checkin';
import { logSummary } from '@/features/rhythm/logGroups';
import { formatDate, t } from '@/i18n';
import { usePreferences } from '@/stores/preferences';
import { greetingKey } from '@/utils/time';

export default function Today() {
  const { data: a, isLoading, isError, refetch } = useAnalytics();
  const logs = useLifestyleLogs();
  const sessions = useSessions();
  const demo = usePreferences((s) => s.demoMode);
  const setDemoMode = usePreferences((s) => s.setDemoMode);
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
  const otherLength = otherLengthToday(a);
  // useAnalytics derives a.today from useLocalToday, including midnight and foreground refreshes.
  const todayLog = logs.data ? logFor(logs.data, a.today) : null;
  const logsReady = !demo && !logs.isLoading && !logs.isError && logs.data !== undefined;
  const completionTime = a.dailyDoneToday && sessions.data
    ? dailyCompletionTime(sessions.data, a.today, demo)
    : null;
  const start = lastCompletedWeekStart(a.today);
  const personalLogs = logsReady ? logs.data?.filter((log) => !log.isDemo && hasRecordedValue(log)) : undefined;
  const personalSessions = !demo && !sessions.isError ? sessions.data?.filter((s) => !s.isDemo && isEligibleForTrend(s)) : undefined;
  const showReview = personalLogs && personalSessions && hasPersonalWeekActivity(start, personalSessions, personalLogs);
  const previous = personalLogs && personalSessions
    ? [...personalSessions, ...personalLogs].reduce((latest, row) =>
        row.localDate <= a.today && row.localDate > latest && localDateToDayNumber(row.localDate) !== null
          ? row.localDate : latest, '')
    : '';
  const returning = previous && previous < addDays(a.today, -14)!;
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
      {isError ? <StaleNotice onRetry={refetch} /> : null}
      {demo ? (
        <Text variant="caption" tone="secondary" style={{ marginBottom: space.md }}>
          {t('common.demoNote')}
        </Text>
      ) : null}

      <View style={{ paddingTop: space.sm, paddingBottom: space.lg }}>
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
            {otherLength ? (
              <Text variant="caption" tone="secondary" style={{ marginTop: space.sm }}>
                {lengthNote(a, otherLength)}
              </Text>
            ) : null}
          </>
        ) : composite && composite.status === 'ok' ? (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <Text variant="label" tone="secondary">{t('today.indexLabel')}</Text>
              {a.progress[a.todayLength ?? a.mainLength].status === 'provisional' ? <Tag label={t('today.provisional')} /> : null}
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
              {noIndexReason(a)}
            </Text>
          </>
        )}
      </View>

      {returning ? (
        <Text variant="bodySm" tone="secondary" style={{ marginBottom: space.sm }}>
          {t('today.welcomeBack')}
        </Text>
      ) : null}

      {demo ? (
        <Button kind="secondary" label={t('common.useMyData')} onPress={() => setDemoMode(false)} />
      ) : null}

      {a.dailyDoneToday ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: space.xs,
            marginTop: demo ? space.md : 0,
          }}
        >
          <Text variant="subheading" style={{ flexShrink: 1 }}>{t('today.doneToday')}</Text>
          {completionTime ? (
            <Text variant="metricSm" tone="secondary">{completionTime}</Text>
          ) : null}
        </View>
      ) : !demo ? (
        <Button label={t('today.ctaDaily')} meta={t('today.ctaDailyMeta')} onPress={startDaily} />
      ) : null}

      {latest && resultId ? (
        <Row
          label={t('today.latestResult')}
          detail={latest.localDate === a.today ? undefined : formatDate(latest.localDate)}
          onPress={() => router.push({ pathname: '/result/[batteryId]', params: { batteryId: resultId } })}
        />
      ) : null}

      {!demo ? (
        logs.isError ? (
          <ErrorState onRetry={() => { void logs.refetch(); }} />
        ) : logsReady ? (
          <Section title={t('today.todaySection')}>
            <Row
              label={t('lifestyle.title')}
              detail={logSummary(todayLog) ?? t('today.lifestyleSummary')}
              onPress={openDailyLog}
            />
          </Section>
        ) : (
          <LoadingState />
        )
      ) : null}

      {showReview ? (
        <Row
          label={t('today.review')}
          detail={t('chartText.dates', { first: formatDate(start), last: formatDate(addDays(start, 6)!) })}
          onPress={() => router.push({ pathname: '/week', params: { start } })}
        />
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
