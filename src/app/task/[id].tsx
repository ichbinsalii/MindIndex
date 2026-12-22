import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { TASKS } from '@/core/assessment-engine/registry';
import type { AssessmentId } from '@/core/assessment-engine/types';
import { TASK_SCORING, buildDailySeries, type RunLength } from '@/core/scoring-engine';
import { CloseAction } from '@/components/CloseAction';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Row,
  Screen,
  Section,
  Text,
  TrendChart,
  space,
} from '@/design-system';
import { formatTaskValue } from '@/features/analytics/format';
import { MeasurementAnatomy } from '@/features/analytics/MeasurementAnatomy';
import { RunLengthSwitch } from '@/features/analytics/RunLengthSwitch';
import { summarizeQuality } from '@/features/analytics/taskDetail';
import { useAnalytics, useSessions } from '@/features/data/hooks';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { formatDate, t } from '@/i18n';
import { en } from '@/i18n/en';
import { usePreferences } from '@/stores/preferences';
import { addDays } from '@/utils/time';

const isTask = (id: string | undefined): id is AssessmentId => typeof id === 'string' && Object.prototype.hasOwnProperty.call(TASKS, id);

export default function TaskDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const demo = usePreferences((s) => s.demoMode);
  const { data: a, isError, refetch } = useAnalytics();
  const sessions = useSessions();
  const taskId = isTask(id) ? id : null;
  const [pickedLength, setLength] = useState<RunLength | null>(null);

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
  const scoring = TASK_SCORING[taskId];
  const length = pickedLength ?? a.mainLength;
  const { baseline, points } = task.byLength[length];
  const ref = baseline.status === 'calibrating' ? null : baseline.reference;
  const series = buildDailySeries(points, addDays(a.today, -29), a.today);
  const quality = summarizeQuality(own);
  const fmt = (v: number) => formatTaskValue(taskId, v);
  const title = t(`tasks.${taskId}.name`);
  const domainLabel = t(`domains.${task.domain}`);

  return (
    // In some languages the domain and the task share a name (tr: "İşlem hızı"); show it once.
    <Screen kicker={domainLabel !== title ? domainLabel : undefined} title={title} accessory={header}>
      <Section title={t('task.history')}>
        <RunLengthSwitch analytics={a} value={length} onChange={setLength} />
        <TrendChart
          series={taskId}
          points={series}
          band={ref ? { lo: ref.median - ref.scale, hi: ref.median + ref.scale, mid: ref.median } : null}
          higherIsBetter={scoring.higherIsBetter}
          height={150}
          formatValue={fmt}
          formatDate={(d) => formatDate(d)}
          accessibilityLabel={`${t(`domains.${task.domain}`)}: ${series.filter((p) => p.value !== null).length}`}
          emptyLabel={t('trends.inspectEmpty')}
        />
        <View style={{ marginTop: space.sm, gap: 2 }}>
          <Text variant="bodySm">{t(`task.baseline.${baseline.status}`)}</Text>
          {baseline.status !== 'calibrating' && baseline.learningTrend !== 'none' ? (
            <Text variant="caption" tone="secondary">
              {t(`task.learning.${baseline.learningTrend}`)}
            </Text>
          ) : null}
          {baseline.status !== 'calibrating' && baseline.familiarizationUsed > 1 ? (
            <Text variant="caption" tone="tertiary">
              {t('task.learning.familiarization', { n: baseline.familiarizationUsed })}
            </Text>
          ) : null}
          {ref ? (
            <Text variant="caption" tone="secondary">
              {t('task.usualRange', {
                lo: fmt(ref.median - ref.scale),
                hi: fmt(ref.median + ref.scale),
              })}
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
          title={t('task.latest')}
          accessory={
            <Text variant="caption" tone="tertiary">
              {formatDate(latest.localDate)}
            </Text>
          }
        >
          {demo || latest.status !== 'completed' || latest.quality === 'invalid' ? (
            <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.xs }}>
              {t(demo ? 'task.demoTrials' : 'result.invalidTask')}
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

type Reason = keyof typeof en.result.invalidReason;
function reasonText(reason: string): string {
  return t(`result.invalidReason.${(reason in en.result.invalidReason ? reason : 'default') as Reason}`);
}
