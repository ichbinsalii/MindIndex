import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CloseAction } from '@/components/CloseAction';
import { summarizeReaction, type ReactionTimingRun } from '@/core/timing/reactionDiagnosis';
import { Button, Divider, Screen, Text, space } from '@/design-system';
import { hasFrameReports, TIMING_DIAGNOSIS, useTimingRuns } from '@/features/timing-diagnosis/probe';
import { formatNumber, t } from '@/i18n';
import { shareJson } from '@/services/files/shareJson';
import { timingFileName } from '@/services/files/tempFiles';
import { usePreferences } from '@/stores/preferences';
import { todayLocal } from '@/utils/time';

/** The runs that have to confirm the timing of reaction 1.1.0 (docs/release/RT_TIMING_DIAGNOSIS.md §6). */
const RUNS = 5;

const ms = (value: number | null) => (value === null ? '–' : t('common.ms', { n: formatNumber(value, 1) }));

function RunSummary({ run, n }: { run: ReactionTimingRun; n: number }) {
  const s = summarizeReaction(run);
  const share = (count: number) => t('common.of', { a: count, b: s.trials });
  const rows = [
    [t('timingDiagnosis.setAside'), share(s.flagged)],
    [t('timingDiagnosis.longInterval'), share(s.longInterval)],
    [t('timingDiagnosis.lateStamp'), share(s.lateStamp)],
    [t('timingDiagnosis.noStamp'), share(s.noStamp)],
    [t('timingDiagnosis.drawnAfter'), `${ms(s.drawnAfterFlaggedMs)} / ${ms(s.drawnAfterKeptMs)}`],
    [t('timingDiagnosis.touchDelay'), `${ms(s.touchDelayMedianMs)} / ${ms(s.touchDelayP95Ms)}`],
    [t('timingDiagnosis.clockGap'), ms(s.clockGapMs)],
  ] as const;
  return (
    <View style={{ gap: space.xs }}>
      <Divider />
      <Text variant="heading" accessibilityRole="header">{t('timingDiagnosis.run', { n })}</Text>
      {rows.map(([label, value]) => (
        <View key={label} accessible style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.md }}>
          <Text variant="bodySm" tone="secondary" style={{ flexShrink: 1 }}>{label}</Text>
          <Text variant="metricSm">{value}</Text>
        </View>
      ))}
    </View>
  );
}

function ReactionTimingScreen() {
  const demo = usePreferences((s) => s.demoMode);
  const runs = useTimingRuns((s) => s.runs);
  const [failed, setFailed] = useState(false);

  const share = async () => {
    setFailed(false);
    try {
      await shareJson(
        timingFileName(todayLocal()),
        JSON.stringify({ kind: 'mindindex-reaction-timing', version: 1, runs }),
      );
    } catch {
      setFailed(true);
    }
  };
  const enough = runs.length >= RUNS;

  return (
    <Screen title={t('timingDiagnosis.title')} accessory={<CloseAction />}>
      <View style={{ gap: space.md }}>
        <Text>{t('timingDiagnosis.about')}</Text>
        <Text>{t('timingDiagnosis.steps')}</Text>
        {hasFrameReports ? null : <Text variant="bodySm" tone="secondary">{t('timingDiagnosis.noFrames')}</Text>}
        <Text variant="subheading" accessibilityLiveRegion="polite">
          {t('timingDiagnosis.count', { n: runs.length, total: RUNS })}
        </Text>
        <View style={{ gap: space.xs }}>
          <Button
            kind={enough ? 'secondary' : 'primary'}
            label={t('timingDiagnosis.start')}
            disabled={demo}
            onPress={() => router.push({ pathname: '/assessment/[mode]', params: { mode: 'single', task: 'reaction_time' } })}
          />
          <Button
            kind={enough ? 'primary' : 'secondary'}
            label={t('timingDiagnosis.share')}
            disabled={runs.length === 0}
            onPress={() => void share()}
          />
        </View>
        {demo ? <Text variant="bodySm" tone="secondary">{t('common.demoNote')}</Text> : null}
        {failed ? <Text variant="bodySm" accessibilityLiveRegion="polite">{t('common.errorBody')}</Text> : null}
        <Text variant="bodySm" tone="secondary">{t('timingDiagnosis.file')}</Text>
        {runs.map((run, i) => <RunSummary key={run.startedAtUtc} run={run} n={i + 1} />)}
      </View>
    </Screen>
  );
}

/** Reachable only in the build of the EAS profile `diagnosis`. */
export default function ReactionTimingRoute() {
  if (!TIMING_DIAGNOSIS) return <Redirect href="/" />;
  return <ReactionTimingScreen />;
}
