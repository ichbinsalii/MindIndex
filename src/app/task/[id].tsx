import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { TASKS } from '@/core/assessment-engine/registry';
import type { AssessmentId } from '@/core/assessment-engine/types';
import { CloseAction } from '@/components/CloseAction';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Row,
  Screen,
  Section,
  Tag,
  Text,
  TrendChart,
  space,
} from '@/design-system';
import { latestShown, recentBefore } from '@/features/analytics/buildAnalytics';
import { MeasurementAnatomy } from '@/features/analytics/MeasurementAnatomy';
import { useRunLines } from '@/features/analytics/ResultLines';
import { chartPoints, directionHint, excludedReason, formatShown, hasResult, highValuesUp, recentLine, resultValue } from '@/features/analytics/results';
import { summarizeQuality } from '@/features/analytics/taskDetail';
import { useAnalytics, useSessions } from '@/features/data/hooks';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { formatDate, t } from '@/i18n';
import { en } from '@/i18n/en';
import type { StoredSession } from '@/services/database/repositories';
import { usePreferences } from '@/stores/preferences';
import { addDays } from '@/utils/time';

const isTask = (id: string | undefined): id is AssessmentId => typeof id === 'string' && Object.prototype.hasOwnProperty.call(TASKS, id);

export default function TaskDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const demo = usePreferences((s) => s.demoMode);
  const { data: a, isError, refetch } = useAnalytics();
  const sessions = useSessions();
  const taskId = isTask(id) ? id : null;

  const own = useMemo(
    () =>
      taskId && sessions.data && a
        ? sessions.data
            .filter((s) => s.assessmentId === taskId && s.localDate >= addDays(a.today, -29) && s.localDate <= a.today)
            .sort((x, y) => x.startedAtUtc.localeCompare(y.startedAtUtc))
        : [],
    [taskId, sessions.data, a],
  );
  const latest = [...own].reverse().find((s) => s.status === 'completed') ?? own.at(-1) ?? null;
  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <DemoBadge />
      <CloseAction />
    </View>
  );
  if (!taskId) {
    return <Screen title={t('common.errorTitle')} accessory={header}><EmptyState title={t('common.errorBody')} /></Screen>;
  }
  if (isError || sessions.isError) {
    return <Screen title={t(`tasks.${taskId}.name`)} accessory={header}><ErrorState onRetry={refetch} /></Screen>;
  }
  if (!a || !sessions.data) {
    return <Screen title={t(`tasks.${taskId}.name`)} accessory={header}><LoadingState /></Screen>;
  }

  const task = a.tasks[taskId];
  const setup = latestShown(a, taskId);
  const range = setup ? recentBefore(a, taskId, { ...setup, localDate: a.today }).range : null;
  const earlier = recentLine(a, taskId, null);
  const direction = directionHint(taskId);
  const series = chartPoints(task.shown, addDays(a.today, -29), a.today);
  const quality = summarizeQuality(own);
  const title = t(`tasks.${taskId}.name`);
  const domainLabel = t(`domains.${task.domain}`);

  return (
    // In some languages the domain and the task share a name (tr: "İşlem hızı"); show it once.
    <Screen kicker={domainLabel !== title ? domainLabel : undefined} title={title} accessory={header}>
      <Section title={t('task.history')}>
        <TrendChart
          series={taskId}
          points={series}
          band={range}
          highValuesUp={highValuesUp(taskId)}
          height={150}
          formatValue={(v) => formatShown(taskId, v)}
          formatDate={(d) => formatDate(d)}
          accessibilityLabel={`${t(`domains.${task.domain}`)}: ${series.filter((p) => p.value !== null).length}`}
          emptyLabel={t('trends.inspectEmpty')}
        />
        <View style={{ marginTop: space.sm, gap: space.xxs }}>
          <Text variant="caption" tone="tertiary">
            {[t(`domainUnits.${task.domain}`), direction].filter(Boolean).join(' · ')}
          </Text>
          {earlier ? <Text variant="bodySm">{earlier}</Text> : null}
          {range ? (
            <Text variant="caption" tone="secondary">{`${t('trends.recentRange')} ${t('results.recentNote')}`}</Text>
          ) : null}
          <Text variant="bodySm">{t(`task.baseline.${task.baseline.status}`)}</Text>
          {task.baseline.status !== 'calibrating' && task.baseline.learningTrend !== 'none' ? (
            <Text variant="caption" tone="secondary">
              {t(`task.learning.${task.baseline.learningTrend}`)}
            </Text>
          ) : null}
          {task.baseline.status !== 'calibrating' && task.baseline.familiarizationUsed > 1 ? (
            <Text variant="caption" tone="tertiary">
              {t('task.learning.familiarization', { n: task.baseline.familiarizationUsed })}
            </Text>
          ) : null}
        </View>
      </Section>

      {!latest ? (
        <Text variant="body" tone="secondary" style={{ marginTop: space.lg }}>
          {t('task.none')}
        </Text>
      ) : (
        <Section
          title={t(own.at(-1) === latest ? 'task.latest' : 'task.latestScored')}
          accessory={
            <Text variant="caption" tone="tertiary">
              {formatDate(latest.localDate)}
            </Text>
          }
        >
          <LatestRun session={latest} />
          {demo ? (
            <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.xs }}>
              {t('task.demoTrials')}
            </Text>
          ) : (
            <MeasurementAnatomy key={latest.id} session={latest} initiallyExpanded />
          )}
        </Section>
      )}

      {quality.runs > 0 ? (
        <Section title={t('task.quality')}>
          <Text variant="bodySm" style={{ paddingVertical: space.xs }}>
            {t('task.qualityLine', { runs: quality.runs, usable: quality.usable, limited: quality.limited, notScored: quality.notScored })}
          </Text>
          {quality.reasons.length ? (
            <View style={{ gap: 2, marginTop: space.xs }}>
              <Text variant="label" tone="secondary">
                {t('task.reasonsTitle')}
              </Text>
              {quality.reasons.slice(0, 4).map((r) => (
                <Text key={r.reason} variant="bodySm" tone="secondary">
                  {`${reasonText(r.reason)} · ${r.count}`}
                </Text>
              ))}
            </View>
          ) : null}
        </Section>
      ) : null}

      <Section>
        <Row
          label={t('task.guide')}
          onPress={() => router.push({ pathname: '/guide/[domain]', params: { domain: task.domain } })}
        />
      </Section>
      {!demo ? (
        <Button
          kind="secondary"
          label={t('task.practice')}
          onPress={() => router.push({ pathname: '/assessment/[mode]', params: { mode: 'single', task: taskId } })}
          style={{ marginTop: space.md }}
        />
      ) : null}
    </Screen>
  );
}

/** The run itself: how it was taken and whether it counts. The history above states the earlier results. */
function LatestRun({ session }: { session: StoredSession }) {
  const excluded = excludedReason(session);
  const lines = [
    ...useRunLines(session),
    ...(session.mode === 'single' ? [t('assess.singleBody')] : []),
    ...(excluded ? [excluded] : []),
  ];
  return (
    <View style={{ paddingVertical: space.xs, gap: 2 }}>
      <Text variant="label" tone="tertiary">{t(`history.mode.${session.mode}`)}</Text>
      <Text variant="metric">{resultValue(session)}</Text>
      {hasResult(session) && session.quality === 'limited' ? <Tag label={t('quality.limited')} tone="info" /> : null}
      {lines.map((line) => <Text key={line} variant="bodySm" tone="secondary">{line}</Text>)}
    </View>
  );
}

type Reason = keyof typeof en.result.invalidReason;
function reasonText(reason: string): string {
  return t(`result.invalidReason.${(reason in en.result.invalidReason ? reason : 'default') as Reason}`);
}
