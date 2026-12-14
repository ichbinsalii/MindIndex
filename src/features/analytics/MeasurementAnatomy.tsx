import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { TrialOutcome } from '@/core/assessment-engine/types';
import { VALIDITY_RULES } from '@/core/scoring-engine';
import { Divider, ErrorState, LoadingState, Text, space, touchTarget, useTheme } from '@/design-system';
import { formatNumber, t } from '@/i18n';
import { sessionsRepo, type StoredSession } from '@/services/database/repositories';
import { usePreferences } from '@/stores/preferences';

import { summarizeTrials } from './taskDetail';

const OUTCOMES: TrialOutcome[] = ['hit', 'correct', 'correct_rejection', 'miss', 'incorrect', 'false_alarm', 'false_start'];
const ms = (v: number) => t('common.ms', { n: formatNumber(v) });
const eligible = (s: StoredSession) => !s.isDemo && s.status === 'completed' && s.quality !== 'invalid';

interface AnatomyProps {
  session: StoredSession;
  initiallyExpanded?: boolean;
}

/** Summary rows never load raw trials until opened. The task page starts open. */
export function MeasurementAnatomy({ session, initiallyExpanded = false }: AnatomyProps) {
  const demo = usePreferences((s) => s.demoMode);
  const [open, setOpen] = useState(initiallyExpanded);
  if (demo || !eligible(session)) return null;
  return (
    <View>
      <Disclosure
        label={t('anatomy.title')}
        task={t(`tasks.${session.assessmentId}.name`)}
        open={open}
        toggle={() => setOpen(!open)}
      />
      {open ? <Breakdown key={session.id} session={session} /> : null}
    </View>
  );
}

function Disclosure({ label, task, open, toggle }: { label: string; task: string; open: boolean; toggle: () => void }) {
  const { color } = useTheme();
  const Icon = open ? ChevronUp : ChevronDown;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} · ${task}`}
      accessibilityState={{ expanded: open }}
      onPress={toggle}
      style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.sm }}
    >
      <Text variant="bodySm" style={{ flex: 1 }}>{label}</Text>
      <Icon color={color.textSecondary} size={17} />
    </Pressable>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}, ${value}`}
      style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.sm, paddingVertical: space.xs }}
    >
      <Text variant="bodySm" tone="secondary">{label}</Text>
      <Text variant="metricSm">{value}</Text>
    </View>
  );
}

function Breakdown({ session }: { session: StoredSession }) {
  const { color } = useTheme();
  const [inspect, setInspect] = useState(false);
  const query = useQuery({
    queryKey: ['sessionTrials', false, session.id],
    queryFn: () => sessionsRepo.get(session.id, true),
    gcTime: 0,
  });
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  if (query.isPending) return <LoadingState />;

  const loaded = query.data;
  const id = session.assessmentId;
  const summary = loaded && loaded.id === session.id && loaded.assessmentId === id && eligible(loaded) && loaded.trials
    ? summarizeTrials(loaded.trials, id)
    : null;
  // Do not explain a different measurement if an old record is partial or inconsistent.
  if (!summary?.trials ||
      (session.metrics.scored_trial_count != null && session.metrics.scored_trial_count !== summary.trials) ||
      (id === 'reaction_time' && (summary.rts.length < VALIDITY_RULES.reaction_time.minValidRts ||
        summary.rtMedian !== session.metrics.rt_median_ms))) {
    return <Text variant="bodySm" tone="secondary">{t('task.noTrials')}</Text>;
  }
  const { outcomes, rts, rtMedian, rtP10, rtP90, rows } = summary;
  const mid = Math.floor(rts.length / 2);
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="bodySm" tone="secondary">{t(`anatomy.${id}`)}</Text>
      <View>
        <Detail label={t('anatomy.total')} value={formatNumber(summary.trials)} />
        {id === 'reaction_time' ? null : (
          OUTCOMES.filter((outcome) => outcomes[outcome]).map((outcome) => (
            <Detail key={outcome} label={t(`task.outcomes.${outcome}`)} value={formatNumber(outcomes[outcome]!)} />
          ))
        )}
        {id === 'reaction_time' ? (
          <>
            <Detail label={t('task.outcomes.false_start')} value={formatNumber(outcomes.false_start ?? 0)} />
            {outcomes.miss ? <Detail label={t('task.outcomes.miss')} value={formatNumber(outcomes.miss)} /> : null}
          </>
        ) : null}
        <Detail label={t('anatomy.timed')} value={formatNumber(rts.length)} />
      </View>
      {rtMedian !== null && rtP10 !== null && rtP90 !== null && rts.length >= 3 ? (
        <>
          <Divider />
          <Text variant="label" tone="secondary">{t('task.spread')}</Text>
          <RtStrip rts={rts} median={rtMedian} lineColor={color.hairline} dotColor={color.textSecondary} medianColor={color.text} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.xs }}>
            {([['fastest', rts[0]!], ['median', rtMedian], ['slowest', rts.at(-1)!]] as const).map(([key, time]) => (
              <View key={key} accessible accessibilityLabel={`${t(`anatomy.${key}`)}, ${ms(time)}`}>
                <Text variant="caption" tone="secondary">{t(`anatomy.${key}`)}</Text>
                <Text variant="metricSm" tone={key === 'median' ? 'primary' : 'secondary'}>{ms(time)}</Text>
              </View>
            ))}
          </View>
          <Text variant="bodySm">
            {rts.length % 2
              ? t('anatomy.odd', { rank: mid + 1, median: ms(rtMedian) })
              : t('anatomy.even', { first: mid, second: mid + 1, median: ms(rtMedian) })}
          </Text>
          <Text variant="caption" tone="secondary">{t('task.spreadCaption', { lo: ms(rtP10), hi: ms(rtP90) })}</Text>
        </>
      ) : null}
      <Disclosure label={t('anatomy.inspect')} task={t(`tasks.${id}.name`)} open={inspect} toggle={() => setInspect(!inspect)} />
      {inspect ? (
        <View>
          <Text variant="caption" tone="secondary">{t('anatomy.note')}</Text>
          {rows.map((row, i) => (
            <Detail
              key={i}
              label={t('anatomy.number', { n: i + 1 })}
              value={[
                t(`task.outcomes.${row.outcome}`),
                row.time === null ? null : ms(row.time),
                row.middle && rts.length >= 3 ? t('anatomy.middle') : null,
              ].filter(Boolean).join(' · ')}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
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
