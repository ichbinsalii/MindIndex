import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { isEligibleForTrend } from '@/core/scoring-engine';
import { Button, Divider, ErrorState, LoadingState, Row, Screen, Section, Tag, Text, space } from '@/design-system';
import type { Analytics } from '@/features/analytics/buildAnalytics';
import { MeasurementAnatomy } from '@/features/analytics/MeasurementAnatomy';
import { useResultLines } from '@/features/analytics/ResultLines';
import { hasResult, resultValue } from '@/features/analytics/results';
import { useAnalytics } from '@/features/data/hooks';
import { PersonalOnly } from '@/features/demo/PersonalOnly';
import { t } from '@/i18n';
import { sessionsRepo, type StoredSession } from '@/services/database/repositories';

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
  const calibrating = a.overallBaselineStatus === 'calibrating';

  return (
    <Screen title={t('tasks.batteryDone')}>
      {practice ? (
        <Text variant="body" tone="secondary">
          {t('result.practiceNote')}
        </Text>
      ) : calibrating ? (
        <Text variant="bodySm" tone="secondary">
          {t('result.calibratingWhat')}
        </Text>
      ) : null}

      <Section title={t('result.title')}>
        {sessions.map((s, i) => (
          <View key={s.id}>
            {i > 0 ? <Divider /> : null}
            <RunResult analytics={a} session={s} />
          </View>
        ))}
        {sessions.some((s) => !hasResult(s)) ? (
          <Text variant="caption" tone="tertiary" style={{ marginTop: space.xs }}>
            {t('result.notPenalised')}
          </Text>
        ) : null}

      </Section>

      <Button label={t('result.finish')} onPress={close} style={{ marginTop: space.lg }} />
    </Screen>
  );
}

function RunResult({ analytics, session: s }: { analytics: Analytics; session: StoredSession }) {
  const task = analytics.tasks[s.assessmentId];
  const lines = useResultLines(analytics, s.assessmentId, s);
  const unusualTime = isEligibleForTrend(s) && task.todaySession?.id === s.id &&
    task.todayTimeOfDay?.status === 'ok' && task.todayTimeOfDay.unusual;
  return (
    <View style={{ paddingVertical: space.md, gap: space.xxs }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.sm }}>
        <Text variant="body">{t(`domains.${task.domain}`)}</Text>
        <Text variant="metric" tone={hasResult(s) ? 'primary' : 'tertiary'}>{resultValue(s)}</Text>
      </View>
      {lines.map((line) => <Text key={line} variant="bodySm" tone="secondary">{line}</Text>)}
      {hasResult(s) && s.quality === 'limited' ? <Tag label={t('quality.limited')} tone="info" /> : null}
      {unusualTime ? (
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
  );
}
