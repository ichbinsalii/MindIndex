import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { isEligibleForTrend, TASK_SCORING } from '@/core/scoring-engine';
import { Button, Divider, ErrorState, LoadingState, Screen, Section, Tag, Text, space } from '@/design-system';
import { formatTaskValue } from '@/features/analytics/format';
import { MeasurementAnatomy } from '@/features/analytics/MeasurementAnatomy';
import { useAnalytics } from '@/features/data/hooks';
import { PersonalOnly } from '@/features/demo/PersonalOnly';
import { t } from '@/i18n';
import { runChecksRepo, sessionsRepo, type StoredSession } from '@/services/database/repositories';
import { formatHour } from '@/utils/time';

const REASONS = [
  'interrupted',
  'abandoned',
  'too_few_valid_trials',
  'timing_poor',
  'too_many_false_starts',
  'high_omission_rate',
  'no_responses',
  'high_error_rate',
  'low_valid_trial_ratio',
  'too_few_go_trials',
  'too_few_nogo_trials',
  'too_few_targets',
  'too_few_nontargets',
  'too_few_responses',
  'no_duration',
  'no_scored_trials',
] as const;

export default function Result() {
  return <PersonalOnly><ResultContent /></PersonalOnly>;
}

function ResultContent() {
  const params = useLocalSearchParams<{ batteryId: string }>();
  const batteryId = typeof params.batteryId === 'string' ? params.batteryId : '';
  const q = useQuery({
    queryKey: ['battery', batteryId],
    queryFn: async (): Promise<StoredSession[]> => {
      if (!batteryId || batteryId === 'session:') return [];
      if (batteryId.startsWith('session:')) {
        const s = await sessionsRepo.get(batteryId.slice('session:'.length), false);
        return s ? [s] : [];
      }
      return sessionsRepo.byBattery(batteryId);
    },
  });
  const check = useQuery({
    queryKey: ['runCheck', batteryId],
    queryFn: () => runChecksRepo.get(batteryId),
    enabled: !!batteryId && !batteryId.startsWith('session:'),
  });
  const { data: a, isError, refetch } = useAnalytics();
  const close = () => router.replace('/(tabs)/today');

  if (q.isError || isError) {
    return (
      <Screen title={t('result.title')}>
        <ErrorState onRetry={() => { refetch(); void q.refetch(); }} />
        <Button kind="quiet" label={t('common.close')} onPress={close} />
      </Screen>
    );
  }
  if (!q.data || !a) return <Screen title={t('result.title')}><LoadingState /></Screen>;
  if (!q.data.length) {
    return (
      <Screen title={t('result.title')}>
        <Text variant="body" tone="secondary">{t('result.unavailable')}</Text>
        <Button label={t('common.close')} onPress={close} style={{ marginTop: space.lg }} />
      </Screen>
    );
  }

  const sessions = q.data;
  // A practice run never counts, so it must not read as calibration progress or an index.
  const practice = sessions.every((s) => !isEligibleForTrend(s));
  const calibrating = a.overallBaselineStatus === 'calibrating';
  // Avoid attributing an earlier battery's index to a repeat, single task or historical link.
  const belongsToRun = !practice && !batteryId.startsWith('session:') && Object.values(a.tasks).every((task) =>
    !task.todayScore || task.todaySession?.batteryId === batteryId,
  );
  const composite = belongsToRun ? a.todayComposite : null;

  return (
    <Screen title={t('tasks.batteryDone')}>
      {practice ? (
        <Text variant="body" tone="secondary">
          {t('result.practiceNote')}
        </Text>
      ) : calibrating ? (
        <View style={{ gap: space.xs }}>
          <Text variant="body" tone="secondary">
            {t('result.calibratingNote', { n: a.calibrationDone, m: a.calibrationRequired })}
          </Text>
          <Text variant="bodySm" tone="secondary">
            {t('result.calibratingWhat')}
          </Text>
        </View>
      ) : composite?.status === 'ok' ? (
        <View>
          <Text variant="label" tone="secondary">
            {t('today.indexLabel')}
          </Text>
          <Text variant="figure">{composite.index}</Text>
          <Text variant="caption" tone="tertiary">
            {t('today.indexCaption')}
          </Text>
        </View>
      ) : null}

      <Section title={t('result.title')}>
        {sessions.map((s, i) => {
          const scored = s.status === 'completed';
          const v = s.metrics[TASK_SCORING[s.assessmentId].primaryMetric];
          const task = a.tasks[s.assessmentId];
          const isTodaysScored = task.todaySession?.id === s.id;
          const reason = s.invalidReasons[0] ?? s.status;
          const reasonKey = (REASONS as readonly string[]).includes(reason) ? (reason as (typeof REASONS)[number]) : 'default';
          return (
            <View key={s.id}>
              {i > 0 ? <Divider /> : null}
              <View style={{ paddingVertical: space.md, gap: space.xxs }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.sm }}>
                  <Text variant="body">{t(`domains.${task.domain}`)}</Text>
                  <Text variant="metric" tone={scored ? 'primary' : 'tertiary'}>
                    {scored && v !== undefined ? formatTaskValue(s.assessmentId, v) : t('result.invalidTask')}
                  </Text>
                </View>
                {scored ? (
                  isTodaysScored && task.baseline.status === 'calibrating' ? (
                    <Text variant="bodySm" tone="secondary">
                      {t('result.countsToward', { n: Math.min(task.baseline.validSessions, task.baseline.required), m: task.baseline.required })}
                    </Text>
                  ) : isTodaysScored && task.todayScore ? (
                    <Text variant="bodySm" tone="secondary">
                      {t(`today.bands.${task.todayScore.band}`)}
                    </Text>
                  ) : null
                ) : (
                  <Text variant="bodySm" tone="secondary">
                    {t(`result.invalidReason.${reasonKey}`)}
                  </Text>
                )}
                {s.quality === 'limited' ? <Tag label={t('quality.limited')} /> : null}
                {isTodaysScored && task.todayTimeOfDay?.status === 'ok' && task.todayTimeOfDay.unusual ? (
                  <Text variant="caption" tone="tertiary">
                    {t('timeOfDay.unusual', {
                      hour: formatHour(task.todayTimeOfDay.hour),
                      usual: formatHour(task.todayTimeOfDay.typicalHour),
                    })}
                  </Text>
                ) : null}
                <MeasurementAnatomy session={s} />
              </View>
            </View>
          );
        })}
        {sessions.some((s) => s.status !== 'completed') ? (
          <Text variant="caption" tone="tertiary" style={{ marginTop: space.xs }}>
            {t('result.notPenalised')}
          </Text>
        ) : null}
        {check.data && (check.data.focus || check.data.setting) ? (
          <View style={{ marginTop: space.sm, gap: 2 }}>
            <Text variant="bodySm" tone="secondary">
              {t('check.resultNote', {
                items: [
                  check.data.focus ? t(`check.resultFocus.${check.data.focus}`) : null,
                  check.data.setting ? t(`check.resultSetting.${check.data.setting}`) : null,
                ]
                  .filter(Boolean)
                  .join(', '),
              })}
            </Text>
            <Text variant="caption" tone="tertiary">
              {t('check.resultCaveat')}
            </Text>
          </View>
        ) : null}
      </Section>

      <Section title={t('result.logPrompt')}>
        <View style={{ gap: space.xs, paddingTop: space.xs }}>
          <Button kind="secondary" label={t('result.logCta')} onPress={() => router.push('/lifestyle')} />
          <Button label={t('result.finish')} onPress={close} />
        </View>
      </Section>
    </Screen>
  );
}
