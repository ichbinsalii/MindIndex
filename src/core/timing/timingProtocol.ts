import { BATTERY_ORDER } from '../assessment-engine/registry';
import type { SessionRecord, TrialRecord } from '../assessment-engine/types';

/**
 * Engineering checks from docs/release/DEVICE_TIMING_PROTOCOL.md.
 * These are diagnostics only. They never determine a performance score.
 */
export const TIMING_PROTOCOL = {
  normalRuns: 5,
  minimumGoodRuns: 4,
  maximumLongFrameRatio: 0.05,
  maximumReactionSpreadMs: 40,
  maximumUnstableShare: 0.05,
} as const;

/** Structural subset of StoredSession. Keep persistence out of the core. */
export type TimingSession = Pick<
  SessionRecord,
  | 'id'
  | 'assessmentId'
  | 'batteryId'
  | 'mode'
  | 'startedAtUtc'
  | 'status'
  | 'metrics'
  | 'device'
  | 'isDemo'
> & {
  timing?: SessionRecord['timing'] | null;
  trials?: readonly Pick<TrialRecord, 'practice' | 'flags'>[];
};

export type CheckResult = 'pass' | 'fail' | 'missing';

export interface SessionTimingCheck {
  id: string;
  assessmentId: TimingSession['assessmentId'];
  startedAtUtc: string;
  batteryId: string | null;
  frameIntervalMedianMs: number | null;
  frameIntervalP95Ms: number | null;
  longFrameRatio: number | null;
  quality: SessionRecord['timing']['quality'] | null;
  scoredTrials: number | null;
  unstableTrials: number | null;
  unstableShare: number | null;
  reactionMedianMs: number | null;
}

export interface TimingSummary {
  normalRunCount: number;
  normalBatteryIds: string[];
  frameMedianMinMs: number | null;
  frameMedianMaxMs: number | null;
  frameMedianSpreadMs: number | null;
  frameStability: 'review' | 'missing';
  goodRuns: number | null;
  goodRunShare: number | null;
  qualityCheck: CheckResult;
  reactionSpreadMs: number | null;
  reactionCheck: CheckResult;
  unstableShare: number | null;
  unstableCheck: CheckResult;
}

export interface DeviceTimingChecks {
  installId: string;
  sessions: SessionTimingCheck[];
  summary: TimingSummary;
}

function positive(value: number | undefined | null): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : null;
}

function ratio(value: number | undefined | null): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1
    ? value
    : null;
}

function sessionCheck(session: TimingSession): SessionTimingCheck {
  const timing = session.timing;
  const frameIntervalMedianMs = positive(timing?.frameIntervalMedianMs);
  const frameIntervalP95Ms = positive(timing?.frameIntervalP95Ms);
  const longFrameRatio = ratio(timing?.longFrameRatio);

  // frameStats returns "fair" with null measurements when there are too
  // few intervals. That fallback is not evidence of measured quality.
  const measured =
    frameIntervalMedianMs !== null &&
    frameIntervalP95Ms !== null &&
    longFrameRatio !== null;

  const scored = session.trials?.filter((trial) => !trial.practice);
  const scoredTrials = scored?.length ?? null;
  const unstableTrials = scored?.filter((trial) =>
    trial.flags.includes('timing_unstable'),
  ).length ?? null;

  return {
    id: session.id,
    assessmentId: session.assessmentId,
    startedAtUtc: session.startedAtUtc,
    batteryId: session.batteryId,
    frameIntervalMedianMs,
    frameIntervalP95Ms,
    longFrameRatio,
    quality: measured ? timing?.quality ?? null : null,
    scoredTrials,
    unstableTrials,
    unstableShare:
      scoredTrials !== null && scoredTrials > 0 && unstableTrials !== null
        ? unstableTrials / scoredTrials
        : null,
    reactionMedianMs:
      session.assessmentId === 'reaction_time'
        ? positive(session.metrics.rt_median_ms)
        : null,
  };
}

function threshold(value: number | null, maximum: number): CheckResult {
  if (value === null) return 'missing';
  return value <= maximum ? 'pass' : 'fail';
}

function summarize(sessions: readonly TimingSession[]): TimingSummary {
  const batteries = new Map<string, TimingSession[]>();

  for (const session of sessions) {
    if (session.mode !== 'full' || !session.batteryId) continue;
    const battery = batteries.get(session.batteryId) ?? [];
    battery.push(session);
    batteries.set(session.batteryId, battery);
  }

  // The protocol starts with five normal batteries, then three stress
  // batteries. No power-mode or load metadata is persisted. Preserve the
  // original order and never replace an incomplete run with a later one.
  const normal = [...batteries.entries()].slice(0, TIMING_PROTOCOL.normalRuns);
  const complete =
    normal.length === TIMING_PROTOCOL.normalRuns &&
    normal.every(([, battery]) =>
      battery.length === BATTERY_ORDER.length &&
      BATTERY_ORDER.every((task) =>
        battery.some((session) =>
          session.assessmentId === task &&
          (session.status === 'completed' || session.status === 'invalid'),
        ),
      ),
    );

  const runs = normal.map(([, battery]) => battery.map(sessionCheck));
  const rows = runs.flat();

  const haveFrames =
    complete && rows.every((row) => row.frameIntervalMedianMs !== null);
  const medians = rows.map((row) => row.frameIntervalMedianMs!);
  const frameMedianMinMs = haveFrames ? Math.min(...medians) : null;
  const frameMedianMaxMs = haveFrames ? Math.max(...medians) : null;

  // A battery is good only when every task has measured good timing.
  // Do not average task ratios without the original frame counts.
  const haveQuality =
    complete && rows.every((row) => row.quality !== null && row.longFrameRatio !== null);
  const goodRuns = haveQuality
    ? runs.filter((run) =>
        run.every((row) =>
          row.quality === 'good' &&
          row.longFrameRatio !== null &&
          row.longFrameRatio <= TIMING_PROTOCOL.maximumLongFrameRatio,
        ),
      ).length
    : null;

  const reactionMedians = rows
    .filter((row) => row.assessmentId === 'reaction_time')
    .map((row) => row.reactionMedianMs)
    .filter((value): value is number => value !== null);
  const reactionSpreadMs =
    complete && reactionMedians.length === TIMING_PROTOCOL.normalRuns
      ? Math.max(...reactionMedians) - Math.min(...reactionMedians)
      : null;

  // Pool trial counts, not session percentages. A missing trial list
  // must never silently contribute zero unstable trials.
  const haveTrials =
    complete && rows.every((row) => row.unstableShare !== null);
  const unstableShare = haveTrials
    ? rows.reduce((sum, row) => sum + row.unstableTrials!, 0) /
      rows.reduce((sum, row) => sum + row.scoredTrials!, 0)
    : null;

  return {
    normalRunCount: normal.length,
    normalBatteryIds: normal.map(([id]) => id),
    frameMedianMinMs,
    frameMedianMaxMs,
    frameMedianSpreadMs:
      frameMedianMinMs !== null && frameMedianMaxMs !== null
        ? frameMedianMaxMs - frameMedianMinMs
        : null,
    // The protocol specifies approximate reference intervals but no
    // numerical stability tolerance. Leave this judgement to the tester.
    frameStability: haveFrames ? 'review' : 'missing',
    goodRuns,
    goodRunShare: goodRuns === null ? null : goodRuns / TIMING_PROTOCOL.normalRuns,
    qualityCheck:
      goodRuns === null
        ? 'missing'
        : goodRuns >= TIMING_PROTOCOL.minimumGoodRuns
          ? 'pass'
          : 'fail',
    reactionSpreadMs,
    reactionCheck: threshold(reactionSpreadMs, TIMING_PROTOCOL.maximumReactionSpreadMs),
    unstableShare,
    unstableCheck: threshold(unstableShare, TIMING_PROTOCOL.maximumUnstableShare),
  };
}

/**
 * Return chronological, installation-specific diagnostics.
 * Unknown installations retain session details but cannot establish a
 * within-device comparison. Demo sessions are always excluded.
 */
export function timingProtocol(sessions: readonly TimingSession[]): DeviceTimingChecks[] {
  const groups = new Map<string, TimingSession[]>();
  const personal = sessions
    .filter((session) => session.isDemo === false)
    .sort((a, b) =>
      a.startedAtUtc.localeCompare(b.startedAtUtc) || a.id.localeCompare(b.id),
    );

  for (const session of personal) {
    const installId = session.device.installId || 'unknown';
    const group = groups.get(installId) ?? [];
    group.push(session);
    groups.set(installId, group);
  }

  return [...groups.entries()].map(([installId, group]) => ({
    installId,
    sessions: group.map(sessionCheck),
    summary: summarize(installId === 'unknown' ? [] : group),
  }));
}
