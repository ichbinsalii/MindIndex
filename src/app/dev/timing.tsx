import { useQuery } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { CloseAction } from '@/components/CloseAction';
import {
  timingProtocol,
  type CheckResult,
  type DeviceTimingChecks,
  type SessionTimingCheck,
} from '@/core/timing/timingProtocol';
import {
  Divider,
  ErrorState,
  LoadingState,
  Screen,
  Text,
  space,
} from '@/design-system';
import { useSessions } from '@/features/data/hooks';
import { formatDate, formatNumber, t } from '@/i18n';
import { sessionsRepo } from '@/services/database/repositories';
import { usePreferences } from '@/stores/preferences';

const figures = { fontVariant: ['tabular-nums' as const] };

function milliseconds(value: number | null): string {
  return value === null
    ? t('deviceTiming.missing')
    : t('deviceTiming.ms', { value: formatNumber(value, 2) });
}

function percentage(value: number | null): string {
  return value === null
    ? t('deviceTiming.missing')
    : t('deviceTiming.percent', { value: formatNumber(value * 100, 2) });
}

function verdict(value: CheckResult): string {
  return t(`deviceTiming.${value}`);
}

function Measurement({
  label,
  value,
  result,
}: {
  label: string;
  value: string;
  result?: string;
}) {
  return (
    <View style={{ gap: space.xxs }}>
      <Text variant="bodySm" tone="secondary">{label}</Text>
      <Text style={figures}>{value}</Text>
      {result ? <Text variant="bodySm" tone="secondary">{result}</Text> : null}
    </View>
  );
}

function SessionDetails({
  session,
  run,
}: {
  session: SessionTimingCheck;
  run: number;
}) {
  return (
    <View style={{ gap: space.sm }}>
      <Divider />
      <Text variant="heading" accessibilityRole="header">
        {t(`tasks.${session.assessmentId}.name`)}
      </Text>
      <Text variant="bodySm" tone="secondary" style={figures}>
        {t('deviceTiming.recorded', {
          date: formatDate(session.startedAtUtc.slice(0, 10), {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }),
          time: session.startedAtUtc.slice(11, 19),
        })}
      </Text>
      <Text variant="bodySm" tone="secondary">
        {run > 0
          ? t('deviceTiming.normalRun', { n: run })
          : t('deviceTiming.outside')}
      </Text>
      <Measurement
        label={t('deviceTiming.frameMedian')}
        value={milliseconds(session.frameIntervalMedianMs)}
      />
      <Measurement
        label={t('deviceTiming.frameP95')}
        value={milliseconds(session.frameIntervalP95Ms)}
      />
      <Measurement
        label={t('deviceTiming.longFrames')}
        value={percentage(session.longFrameRatio)}
      />
      <Measurement
        label={t('deviceTiming.quality')}
        value={session.quality === null
          ? t('deviceTiming.missing')
          : t(`deviceTiming.${session.quality}`)}
      />
      <Measurement
        label={t('deviceTiming.unstable')}
        value={session.unstableShare === null
          ? t('deviceTiming.missing')
          : t('deviceTiming.trialShare', {
              share: percentage(session.unstableShare),
              flagged: session.unstableTrials!,
              total: session.scoredTrials!,
            })}
      />
      {session.assessmentId === 'reaction_time' ? (
        <Measurement
          label={t('deviceTiming.reactionMedian')}
          value={milliseconds(session.reactionMedianMs)}
        />
      ) : null}
    </View>
  );
}

function DeviceDetails({
  device,
  index,
}: {
  device: DeviceTimingChecks;
  index: number;
}) {
  const summary = device.summary;
  return (
    <View style={{ gap: space.md }}>
      <Divider />
      <Text variant="heading" accessibilityRole="header">
        {device.installId === 'unknown'
          ? t('deviceTiming.unknownDevice')
          : t('deviceTiming.device', { n: index + 1 })}
      </Text>
      <Text tone="secondary" style={figures}>
        {t('deviceTiming.runCount', { n: summary.normalRunCount })}
      </Text>
      <Measurement
        label={t('deviceTiming.stability')}
        value={summary.frameStability === 'missing'
          ? t('deviceTiming.missing')
          : t('deviceTiming.range', {
              min: milliseconds(summary.frameMedianMinMs),
              max: milliseconds(summary.frameMedianMaxMs),
              spread: milliseconds(summary.frameMedianSpreadMs),
            })}
        result={t('deviceTiming.reference')}
      />
      <Measurement
        label={t('deviceTiming.goodRuns')}
        value={summary.goodRuns === null
          ? t('deviceTiming.missing')
          : t('deviceTiming.goodShare', {
              n: summary.goodRuns,
              share: percentage(summary.goodRunShare),
            })}
        result={verdict(summary.qualityCheck)}
      />
      <Measurement
        label={t('deviceTiming.reactionSpread')}
        value={milliseconds(summary.reactionSpreadMs)}
        result={verdict(summary.reactionCheck)}
      />
      <Measurement
        label={t('deviceTiming.unstableLimit')}
        value={percentage(summary.unstableShare)}
        result={verdict(summary.unstableCheck)}
      />
      <Text variant="heading" accessibilityRole="header">
        {t('deviceTiming.sessions')}
      </Text>
      {device.sessions.map((session) => (
        <SessionDetails
          key={session.id}
          session={session}
          run={session.batteryId === null
            ? 0
            : summary.normalBatteryIds.indexOf(session.batteryId) + 1}
        />
      ))}
    </View>
  );
}

function PersonalTiming() {
  const sessions = useSessions();
  const personal = useMemo(
    () => (sessions.data ?? []).filter((session) => session.isDemo === false),
    [sessions.data],
  );

  // sessionsRepo.list returns summaries without trial rows. Fetch them
  // only while this development screen is mounted. Do not put raw trials
  // into the shared sessions query.
  const details = useQuery({
    queryKey: [
      'dev-device-timing',
      personal.map((session) => session.id),
      sessions.dataUpdatedAt,
    ],
    enabled: personal.length > 0,
    gcTime: 0,
    retry: false,
    queryFn: async () => {
      const hydrated = [];
      for (const session of personal) {
        hydrated.push({
          ...session,
          trials: session.trials ?? await sessionsRepo.trials(session.id),
        });
      }
      return timingProtocol(hydrated);
    },
  });

  if (sessions.isError || details.isError) {
    return (
      <ErrorState
        onRetry={() => {
          if (sessions.isError) void sessions.refetch();
          else void details.refetch();
        }}
      />
    );
  }

  if (sessions.isLoading || !sessions.data) return <LoadingState />;
  if (personal.length === 0) return <Text tone="secondary">{t('deviceTiming.empty')}</Text>;
  if (details.isLoading || !details.data) return <LoadingState />;

  return (
    <View style={{ gap: space.lg }}>
      <Text variant="bodySm" tone="secondary">{t('deviceTiming.assumption')}</Text>
      <Text variant="bodySm" tone="secondary">{t('deviceTiming.stress')}</Text>
      {details.data.map((device, index) => (
        <DeviceDetails key={device.installId} device={device} index={index} />
      ))}
    </View>
  );
}

function TimingScreen() {
  const demo = usePreferences((state) => state.demoMode);

  return (
    <Screen title={t('deviceTiming.title')} accessory={<CloseAction />}>
      <View style={{ gap: space.lg }}>
        <Text>{t('deviceTiming.note')}</Text>
        {demo
          ? <Text tone="secondary">{t('deviceTiming.demo')}</Text>
          : <PersonalTiming />}
      </View>
    </Screen>
  );
}

export default function DevTimingRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <TimingScreen />;
}
