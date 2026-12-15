import type {
  AssessmentMode,
  SessionStatus,
  TimingReport,
  TrialPlan,
  TrialRecord,
} from '@/core/assessment-engine/types';
import { TASKS } from '@/core/assessment-engine/registry';
import { SCORING_VERSION, computeSessionMetrics } from '@/core/scoring-engine';
import { getDeviceInfo, newId } from '@/services/device';
import { sessionsRepo, type StoredSession } from '@/services/database/repositories';
import { reviewActivityChanged } from '@/services/notifications/reviewActivity';
import { toLocalDate, utcOffsetMinutes } from '@/utils/time';

export interface FinishedRun {
  plan: TrialPlan<unknown>;
  mode: AssessmentMode;
  batteryId: string | null;
  startedAt: Date;
  endedAt: Date;
  trials: TrialRecord[];
  timing: TimingReport;
  interruptionCount: number;
  /** What happened to the run. 'completed' may still be downgraded to 'invalid' by validity rules. */
  outcome: Extract<SessionStatus, 'completed' | 'interrupted' | 'abandoned'>;
}

/**
 * Score (deterministically) and persist one task run. Raw trials are always stored, even for
 * runs that are not scored, so nothing is lost and re-scoring later is possible.
 */
export async function saveRun(run: FinishedRun): Promise<StoredSession> {
  const task = TASKS[run.plan.assessmentId];
  const device = await getDeviceInfo();
  const result = computeSessionMetrics({
    assessmentId: run.plan.assessmentId,
    trials: run.trials,
    timeLimitMs: run.plan.timeLimitMs,
    timing: run.timing,
    interruptionCount: run.interruptionCount,
    status: run.outcome,
  });
  const status: SessionStatus =
    run.outcome === 'completed' ? (result.validity.valid ? 'completed' : 'invalid') : run.outcome;
  const session: StoredSession & { trials: TrialRecord[] } = {
    id: newId(),
    assessmentId: run.plan.assessmentId,
    assessmentVersion: task.version,
    variant: run.plan.variant,
    mode: run.mode,
    batteryId: run.batteryId,
    seed: run.plan.seed,
    startedAtUtc: run.startedAt.toISOString(),
    endedAtUtc: run.endedAt.toISOString(),
    localDate: toLocalDate(run.startedAt),
    utcOffsetMin: utcOffsetMinutes(run.startedAt),
    localHour: run.startedAt.getHours(),
    device,
    status,
    invalidReasons: result.validity.reasons,
    interruptionCount: run.interruptionCount,
    timing: run.timing,
    trials: run.trials,
    metrics: result.metrics,
    quality: status === 'completed' ? result.quality : 'invalid',
    scoringVersion: SCORING_VERSION,
    timeLimitMs: run.plan.timeLimitMs,
    isDemo: false,
  };
  await sessionsRepo.save(session);
  if (session.mode !== 'single') reviewActivityChanged();
  return session;
}
