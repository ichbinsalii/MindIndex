import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { isEligibleForTrend, runLengthOf, TASK_SCORING } from '@/core/scoring-engine';
import { Button, Divider, ErrorState, LoadingState, Row, Screen, Section, Tag, Text, space } from '@/design-system';
import { formatTaskValue } from '@/features/analytics/format';
import { MeasurementAnatomy } from '@/features/analytics/MeasurementAnatomy';
import { lengthNote } from '@/features/dashboard/noIndexReason';
import { useAnalytics } from '@/features/data/hooks';
import { PersonalOnly } from '@/features/demo/PersonalOnly';
import { t } from '@/i18n';
import { sessionsRepo, type StoredSession } from '@/services/database/repositories';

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
        <Text variant="body" tone="tertiary">{t('result.unavailable')}</Text>
        <Button label={t('common.close')} onPress={close} style={{ marginTop: space.lg }} />
      </Screen>
    );
  }

  const sessions = q.data;
  // A practice run never counts, so it must not read as calibration progress or an index.
  const practice = sessions.every((s) => !isEligibleForTrend(s));
  // The run is compared only with runs of its own length, so that baseline decides.
  const length = runLengthOf(sessions[0]!) ?? a.mainLength;
  const calibrating = a.progress[length].status === 'calibrating';
  // Current comparisons belong only to the matching battery and session.
  const belongsToRun = !practice && !batteryId.startsWith('session:') && Object.values(a.tasks).every((task) =>
    !task.todayScore || task.todaySession?.batteryId === batteryId,
  );

  return (
    <Screen title={t('tasks.batteryDone')}>
      {practice ? (
        <Text variant="body" tone="secondary">
          {t('result.practiceNote')}
        </Text>
      ) : calibrating ? (
        <Text variant="bodySm" tone="secondary">
          {length === a.mainLength ? t('result.calibratingWhat') : `${t('result.calibratingWhat')} ${lengthNote(a, length)}`}
        </Text>
      ) : null}

      <Section title={t('result.title')}>
        {sessions.map((s, i) => {
          const scored = s.status === 'completed';
          const v = s.metrics[TASK_SCORING[s.assessmentId].primaryMetric];
          const task = a.tasks[s.assessmentId];
          const isTodaysScored = !practice && isEligibleForTrend(s) && task.todaySession?.id === s.id;
          const reason = s.invalidReasons[0] ?? s.status;
          const reasonKey = (REASONS as readonly string[]).includes(reason) ? (reason as (typeof REASONS)[number]) : 'default';
          return (
            <View key={s.id}>
              {i > 0 ? <Divider /> : null}
              <View style={{ paddingVertical: space.md, gap: space.xxs }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.sm }}>
                  <Text variant="body">{t(`domains.${task.domain}`)}</Text>
                  <Text variant="metric" tone={scored && v !== undefined ? 'primary' : 'tertiary'}>
                    {scored && v !== undefined ? formatTaskValue(s.assessmentId, v) : t('result.invalidTask')}
                  </Text>
                </View>
                {scored ? (
                  !calibrating && belongsToRun && isTodaysScored &&
                  task.byLength[length].baseline.status !== 'calibrating' && task.todayState !== 'calibrating' && task.todayScore ? (
                    <Text variant="bodySm" tone="secondary">
                      {t(`today.bands.${task.todayScore.band}`)}
                    </Text>
                  ) : null
                ) : (
                  <Text variant="bodySm" tone="secondary">
                    {t(`result.invalidReason.${reasonKey}`)}
                  </Text>
                )}
                {s.quality === 'limited' ? <Tag label={t('quality.limited')} tone="info" /> : null}
                {isTodaysScored && task.todayTimeOfDay?.status === 'ok' && task.todayTimeOfDay.unusual ? (
                  <Text variant="caption" tone="tertiary">
                    {t('timeOfDay.unusual')}
                  </Text>
                ) : null}
                <MeasurementAnatomy session={s} />
                <Row
                  label={t('task.guide')}
                  onPress={() => router.push({ pathname: '/guide/[domain]', params: { domain: task.domain } })}
                />
              </View>
            </View>
          );
        })}
        {sessions.some((s) => s.status !== 'completed') ? (
          <Text variant="caption" tone="tertiary" style={{ marginTop: space.xs }}>
            {t('result.notPenalised')}
          </Text>
        ) : null}

      </Section>

      <Button label={t('result.finish')} onPress={close} style={{ marginTop: space.lg }} />
    </Screen>
  );
}
