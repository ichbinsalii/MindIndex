import type { AssessmentId, TrialRecord } from '@/core/assessment-engine/types';
import {
  RECENT_MINIMUM,
  answerCounts,
  buildDailySeries,
  dailyTrials,
  isEligibleForTrend,
  isQualifiedForCalibration,
  isScoredTrial,
  resultCounts,
  roundShown,
  shownValue,
  type PeriodResults,
  type RecentResults,
  type ShownPoint,
} from '@/core/scoring-engine';
import { formatDate, formatNumber, t, tPlural, type TKey } from '@/i18n';
import type { StoredSession } from '@/services/database/repositories';

import { latestShown, recentBefore, type Analytics } from './buildAnalytics';

/**
 * The words around a task result, used by every screen and the report so that one result reads the
 * same everywhere (D-067, SCORING_SPEC §9.11). No word here says whether a result is good.
 */

type CountTask = 'sustained_attention' | 'working_memory_nback';
const isCountTask = (id: AssessmentId): id is CountTask => id === 'sustained_attention' || id === 'working_memory_nback';

/** `per` adds the run length mistakes refer to; needed wherever runs of different length can meet. */
export function formatShown(id: AssessmentId, value: number, per = false): string {
  return formatShownRange(id, value, value, per);
}

/** "280–315 ms", "1–4 mistakes", or a single value when both ends are the same. */
export function formatShownRange(id: AssessmentId, lo: number, hi: number, per = false): string {
  const [a, b] = [lo, hi].map((v) => formatNumber(roundShown(id, v), 1));
  const n = a === b ? a! : `${a}–${b}`;
  if (id === 'reaction_time') return t('common.ms', { n });
  if (!isCountTask(id)) return t('common.perMin', { n });
  const mistakes = tPlural('results.mistakes', a === b ? roundShown(id, hi) : 2, { v: n });
  return per ? t(`results.perTrials.${id}`, { value: mistakes, n: dailyTrials(id)! }) : mistakes;
}

/** Charts draw shorter times and fewer mistakes higher; `directionHint` says so next to them. */
export const highValuesUp = (id: AssessmentId) => id === 'symbol_match';

export function directionHint(id: AssessmentId): string | null {
  if (id === 'reaction_time') return t('trends.reactionHint');
  return isCountTask(id) ? t('trends.mistakesHint') : null;
}

/** Chart points of a task, days without a result as gaps. A limited measurement says so where it is read. */
export function chartPoints(shown: readonly ShownPoint[], from: string, to: string): (ReturnType<typeof buildDailySeries>[number] & { note?: string })[] {
  const limited = new Set(shown.filter((p) => p.quality === 'limited').map((p) => p.sessionId));
  return buildDailySeries(shown, from, to).map((p) =>
    p.sessionId !== null && limited.has(p.sessionId) ? { ...p, note: t('quality.limited') } : p);
}

/** A run that counts as a result at all: finished and not invalid. */
export const hasResult = (s: StoredSession) => s.status === 'completed' && s.quality !== 'invalid';

/** A result to be read with care; every screen labels it. */
export const isLimited = (s: StoredSession) => hasResult(s) && s.quality === 'limited';

/** The value of one run, "Not scored", or a note when an old record has no counts. */
export function resultValue(s: StoredSession): string {
  if (!hasResult(s)) return t('result.invalidTask');
  const value = shownValue(s);
  return value === null ? t('results.noCounts') : formatShown(s.assessmentId, value, s.mode !== 'daily');
}

/** The counts behind a value. Null for reaction, whose missed signals are only in the trials. */
export function resultDetail(s: StoredSession): string | null {
  if (!hasResult(s)) return null;
  const answers = answerCounts(s);
  if (answers) return t('results.speed', { ...answers });
  const counts = resultCounts(s);
  return counts ? t(s.assessmentId === 'sustained_attention' ? 'results.attention' : 'results.memory', { ...counts }) : null;
}

/**
 * Shown for every finished reaction run, scored or not: a fast median can hide missed signals.
 * Trials that do not belong to the stored result are not explained.
 */
export function signalDetail(s: StoredSession, trials: readonly TrialRecord[]): string {
  const scored = trials.filter(isScoredTrial);
  const stored = s.metrics.scored_trial_count;
  if (!scored.length || (stored !== undefined && stored !== scored.length)) return t('results.noSignals');
  const count = (outcome: TrialRecord['outcome']) => scored.filter((x) => x.outcome === outcome).length;
  const early = count('false_start');
  return [
    t('results.reaction', { missed: count('miss'), n: scored.length }),
    early > 0 ? t('results.tooEarly', { n: early }) : null,
  ].filter(Boolean).join(' · ');
}

/** Median of a period, or null when there is none to state. Runs of any length can be in it, so mistakes name their run length. */
export const periodValue = (id: AssessmentId, p: PeriodResults) => (p.median === null ? null : formatShown(id, p.median, true));

/** Days and attempts behind a period value, and why there is no median when there is none. */
export function periodDetail(p: PeriodResults & { unscored: number }): string {
  return [
    tPlural('results.usableDays', p.usable),
    p.limited ? tPlural('results.limitedDays', p.limited) : null,
    p.unscored ? tPlural('results.unscored', p.unscored) : null,
    p.mixed ? t('results.mixed') : null,
  ].filter(Boolean).join(' · ');
}

const PROVENANCE_LABEL = {
  local: 'trends.excludedLocal',
  restored: 'trends.excludedRestored',
  unknown: 'trends.excludedEarlier',
} as const;

/** Where a personal run that is kept but not counted comes from, and why it does not count. Else null. */
export function excludedReason(s: Pick<StoredSession, 'isDemo' | 'consistency' | 'consistencyReason' | 'provenance'>): string | null {
  if (s.isDemo || s.consistency === 'consistent') return null;
  return `${t(PROVENANCE_LABEL[s.provenance ?? 'unknown'])} · ${t(`history.excluded.${s.consistencyReason ?? 'malformed'}`)}`;
}

/** Why a run was not scored, for a stored reason key. */
export function reasonText(key: string): string {
  const path = `result.invalidReason.${key}` as TKey;
  const message = t(path);
  return message === path ? t('result.invalidReason.default') : message;
}

/** Every stored reason why a run was not scored, each once. */
export function notScoredReasons(s: Pick<StoredSession, 'invalidReasons' | 'status'>): string[] {
  return [...new Set((s.invalidReasons.length ? s.invalidReasons : [s.status]).map(reasonText))];
}

/** One sentence about earlier results, or null when there are too few. `date` null means today. */
export function recentText(id: AssessmentId, recent: RecentResults, date: string | null, per = false): string | null {
  if (!recent.range) return null;
  const { lo, hi, within } = recent.range;
  const params = { within, n: recent.n, range: formatShownRange(id, lo, hi, per) };
  return date === null ? t('results.recentToday', params) : t('results.recentDay', { ...params, date: formatDate(date) });
}

/**
 * The earlier results next to a run, or next to today's empty row (`s` null). Only for a run that
 * could enter such a range itself: a limited measurement never does, so it is not set beside one.
 * Without a run the set-up is that of the latest result. Too few earlier results are named today only, and not while the baseline tally
 * already counts the same days.
 */
export function recentLine(analytics: Analytics, id: AssessmentId, s: StoredSession | null): string | null {
  if (s && (!hasResult(s) || s.quality !== 'usable' || !isEligibleForTrend(s) || !isQualifiedForCalibration(s) || shownValue(s) === null)) return null;
  const setup = s ? { installId: s.device.installId, assessmentVersion: s.assessmentVersion } : latestShown(analytics, id);
  if (!setup) return null;
  const localDate = s?.localDate ?? analytics.today;
  const recent = recentBefore(analytics, id, { ...setup, localDate });
  const today = localDate === analytics.today;
  if (recent.range) return recentText(id, recent, today ? null : localDate, s !== null && s.mode !== 'daily');
  return today && analytics.overallBaselineStatus !== 'calibrating'
    ? t('results.recentTooFew', { need: RECENT_MINIMUM, n: recent.n })
    : null;
}
