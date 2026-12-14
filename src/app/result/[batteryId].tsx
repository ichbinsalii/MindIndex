import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { TASK_SCORING } from '@/core/scoring-engine';
import { Button, Divider, ErrorState, LoadingState, Screen, Section, Tag, Text, space } from '@/design-system';
import { formatTaskValue } from '@/features/analytics/format';
import { useAnalytics } from '@/features/data/hooks';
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
  const { batteryId } = useLocalSearchParams<{ batteryId: string }>();
  const q = useQuery({
    queryKey: ['battery', batteryId],
    queryFn: async (): Promise<StoredSession[]> => {
      if (batteryId?.startsWith('session:')) {
        const s = await sessionsRepo.get(batteryId.slice('session:'.length), false);
        return s ? [s] : [];
      }
      return sessionsRepo.byBattery(batteryId ?? '');
    },
  });
  const check = useQuery({
    queryKey: ['runCheck', batteryId],
    queryFn: () => runChecksRepo.get(batteryId ?? ''),
    enabled: !!batteryId && !batteryId.startsWith('session:'),
  });
  const { data: a } = useAnalytics();
  const close = () => router.replace('/(tabs)/today');

  if (q.isLoading || !a) return <Screen title={t('result.title')}><LoadingState /></Screen>;
  if (q.isError || !q.data) return <Screen title={t('result.title')}><ErrorState onRetry={() => void q.refetch()} /></Screen>;

  const sessions = q.data;
  const calibrating = a.overallBaselineStatus === 'calibrating';
  const composite = a.todayComposite;

  return (
    <Screen title={t('tasks.batteryDone')}>
      {calibrating ? (
        <Text variant="body" tone="secondary">
          {t('result.calibratingNote', { n: a.calibrationDone, m: a.calibrationRequired })}
        </Text>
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
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <Text variant="body">{t(`domains.${task.domain}`)}</Text>
                  <Text variant="metric" tone={scored ? 'primary' : 'tertiary'}>
                    {scored && v !== undefined ? formatTaskValue(s.assessmentId, v) : t('result.invalidTask')}
                  </Text>
                </View>
                {scored ? (
                  isTodaysScored && task.todayScore ? (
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
