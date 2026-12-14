import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { TASKS } from '@/core/assessment-engine/registry';
import type { AssessmentId, TrialOutcome } from '@/core/assessment-engine/types';
import { TASK_SCORING, buildDailySeries } from '@/core/scoring-engine';
import { CloseAction } from '@/components/CloseAction';
import {
  Button,
  Divider,
  EmptyState,
  ErrorState,
  LoadingState,
  Row,
  Screen,
  Section,
  Text,
  TrendChart,
  space,
  useTheme,
} from '@/design-system';
import { formatTaskValue } from '@/features/analytics/format';
import { summarizeQuality, summarizeTrials } from '@/features/analytics/taskDetail';
import { useAnalytics, useSessions } from '@/features/data/hooks';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { formatDate, formatNumber, t } from '@/i18n';
import { en } from '@/i18n/en';
import { sessionsRepo } from '@/services/database/repositories';
import { usePreferences } from '@/stores/preferences';
import { addDays } from '@/utils/time';

const OUTCOME_ORDER: TrialOutcome[] = ['hit', 'correct', 'correct_rejection', 'miss', 'incorrect', 'false_alarm', 'false_start'];
const isTask = (id: string | undefined): id is AssessmentId => typeof id === 'string' && Object.prototype.hasOwnProperty.call(TASKS, id);

export default function TaskDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { color } = useTheme();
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
  const trialsQ = useQuery({
    queryKey: ['sessionTrials', demo, latest?.id],
    queryFn: () => sessionsRepo.get(latest!.id, true),
    enabled: !!latest && !demo,
  });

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
  const ref = task.baseline.status === 'calibrating' ? null : task.baseline.reference;
  const series = buildDailySeries(task.points, addDays(a.today, -29), a.today);
  const quality = summarizeQuality(own);
  const trials = trialsQ.data?.trials ? summarizeTrials(trialsQ.data.trials) : null;
  const fmt = (v: number) => formatTaskValue(taskId, v);
  const ms = (v: number) => t('common.ms', { n: formatNumber(v, 0) });
  const title = t(`tasks.${taskId}.name`);
  const domainLabel = t(`domains.${task.domain}`);

  return (
    // In some languages the domain and the task share a name (tr: "İşlem hızı"); show it once.
    <Screen kicker={domainLabel !== title ? domainLabel : undefined} title={title} accessory={header}>
      <Section title={t('task.history')}>
        <TrendChart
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
          {ref ? (
            <Text variant="caption" tone="tertiary">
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
          {demo || (trialsQ.isSuccess && !trials?.trials) ? (
            // Sample data and older sessions keep no per-trial records.
            <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.xs }}>
              {t(demo ? 'task.demoTrials' : 'task.noTrials')}
            </Text>
          ) : trials ? (
            <View style={{ gap: space.sm, paddingVertical: space.xs }}>
              {trials.rts.length >= 3 && trials.rtP10 !== null && trials.rtP90 !== null && trials.rtMedian !== null ? (
                <View style={{ gap: space.xs }}>
                  <Text variant="label" tone="secondary">
                    {t('task.spread')}
                  </Text>
                  <RtStrip rts={trials.rts} median={trials.rtMedian} lineColor={color.hairline} dotColor={color.textSecondary} medianColor={color.text} />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text variant="metricSm" tone="tertiary">{ms(trials.rts[0]!)}</Text>
                    <Text variant="metricSm">{ms(trials.rtMedian)}</Text>
                    <Text variant="metricSm" tone="tertiary">{ms(trials.rts.at(-1)!)}</Text>
                  </View>
                  <Text variant="caption" tone="tertiary">
                    {t('task.spreadCaption', { lo: ms(trials.rtP10), hi: ms(trials.rtP90) })}
                  </Text>
                </View>
              ) : null}
              <View>
                {OUTCOME_ORDER.filter((o) => trials.outcomes[o]).map((o, i) => (
                  <View key={o}>
                    {i > 0 ? <Divider /> : null}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: space.sm }}>
                      <Text variant="bodySm">{t(`task.outcomes.${o}`)}</Text>
                      <Text variant="metricSm">{trials.outcomes[o]}</Text>
                    </View>
                  </View>
                ))}
              </View>
              <Text variant="caption" tone="tertiary">
                {t('task.trials', { n: trials.trials })}
              </Text>
            </View>
          ) : trialsQ.isError ? (
            <ErrorState onRetry={() => void trialsQ.refetch()} />
          ) : (
            <LoadingState />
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

function RtStrip({
  rts,
  median,
  lineColor,
  dotColor,
  medianColor,
}: {
  rts: number[];
  median: number;
  lineColor: string;
  dotColor: string;
  medianColor: string;
}) {
  const lo = rts[0]!;
  const hi = rts.at(-1)!;
  const pos = (v: number) => `${hi - lo < 1e-9 ? 50 : ((v - lo) / (hi - lo)) * 100}%` as const;
  return (
    <View aria-hidden style={{ height: 28, justifyContent: 'center' }}>
      <View style={{ height: 1, backgroundColor: lineColor }} />
      {rts.map((v, i) => (
        <View key={i} style={{ position: 'absolute', left: pos(v), width: 1.5, height: 12, marginLeft: -0.75, backgroundColor: dotColor, opacity: 0.6 }} />
      ))}
      <View style={{ position: 'absolute', left: pos(median), width: 2, height: 24, marginLeft: -1, backgroundColor: medianColor }} />
    </View>
  );
}
