import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { AssessmentId } from '@/core/assessment-engine/types';
import { isQualifiedForCalibration } from '@/core/scoring-engine';
import type { StoredSession } from '@/services/database/repositories';
import type { LifestyleLog } from '@/types/lifestyle';

import { buildAnalytics, type Analytics } from './buildAnalytics';
import { COMPARISON_DOMAINS, COMPARISON_VARIABLES, comparisonSource, domainComparison, zToPoints } from './dayComparisons';

/**
 * Mechanical effect of the consistency-eligibility filter (D-060, migration impact disclosure
 * spec revision 1, R1.3). The existing analytics rules are applied twice to the same personal
 * data: as counted (score-1.7.0), and without the additional consistency filter, every other
 * eligibility rule unchanged. The difference measures what the filter does to the numbers; the
 * second version is not a measurement and not an alternative estimate of performance. Pure.
 */

export interface ChangeCounts {
  /** Days on which the engine value changed (task z or composite zMean, engine precision). */
  engineChanged: number;
  /** Days on which the value the app shows changed (points via zToPoints; composite index). */
  displayedChanged: number;
  /** Days scored without the filter and unscored with it. */
  lost: number;
  /** Days unscored without the filter and scored with it. */
  gained: number;
}

export interface ImpactDiff {
  referenceChanged: AssessmentId[];
  task: ChangeCounts;
  composite: ChangeCounts;
  comparisons: { lost: number; gained: number };
}

export interface RecordCounts {
  total: number;
  qualified: number;
  excluded: number;
  version: number;
  malformed: number;
  mismatch: number;
}

export type ImpactSummary =
  | ({
      v: 1;
      status: 'determined';
      /** `full`: computed on the event's own dataset. `no_excluded_at_event`: nothing was excluded at the event, so the filter had no effect then. */
      basis: 'full' | 'no_excluded_at_event';
      eventDate: string;
      /**
       * Counts at the event. `otherwiseEligible`: excluded records that, with the consistency
       * filter removed and every other rule unchanged (daily or full mode, completed, not invalid,
       * the task's daily variant, first session of the day), would be the counted measurement of
       * their task for their day. Exact for `full`; 0 for `no_excluded_at_event` (nothing excluded).
       */
      event: RecordCounts & { otherwiseEligible: number | null };
    } & ImpactDiff)
  | {
      v: 1;
      status: 'undetermined';
      reason: 'attribution' | 'changed_since_event' | 'failed';
      eventDate?: string;
      event?: RecordCounts;
    };

const ENGINE_TOLERANCE = 1e-9;
const zero = (): ChangeCounts => ({ engineChanged: 0, displayedChanged: 0, lost: 0, gained: 0 });

/** Every personal record treated as consistency-checked; demo rows untouched. In memory only. */
export function withoutConsistencyFilter(sessions: readonly StoredSession[]): StoredSession[] {
  return sessions.map((s) => (s.isDemo ? s : { ...s, consistency: 'consistent' as const, consistencyReason: null }));
}

function referenceKey(a: Analytics, id: AssessmentId): string {
  const b = a.tasks[id].baseline;
  return b.status === 'calibrating'
    ? JSON.stringify([b.status])
    : JSON.stringify([b.status, b.reference.sessionIds, b.reference.median, b.reference.scale]);
}

function countChanges<T>(
  counted: Map<string, T>,
  without: Map<string, T>,
  engine: (v: T) => number,
  displayed: (v: T) => number,
  into: ChangeCounts,
): void {
  for (const date of new Set([...counted.keys(), ...without.keys()])) {
    const c = counted.get(date);
    const w = without.get(date);
    if (c === undefined && w !== undefined) into.lost += 1;
    else if (c !== undefined && w === undefined) into.gained += 1;
    else if (c !== undefined && w !== undefined) {
      if (Math.abs(engine(c) - engine(w)) > ENGINE_TOLERANCE) into.engineChanged += 1;
      if (displayed(c) !== displayed(w)) into.displayedChanged += 1;
    }
  }
}

/** Counts the differences between the analytics as counted and without the filter (M4). */
export function diffAnalytics(
  counted: Analytics,
  without: Analytics,
  logs: readonly LifestyleLog[],
): ImpactDiff {
  const task = zero();
  const composite = zero();
  const referenceChanged: AssessmentId[] = [];
  for (const id of BATTERY_ORDER) {
    if (referenceKey(counted, id) !== referenceKey(without, id)) referenceChanged.push(id);
    const scored = (a: Analytics) => new Map(a.tasks[id].dailyScores.flatMap((d) => (d.score ? [[d.date, d.score.z] as const] : [])));
    countChanges(scored(counted), scored(without), (z) => z, zToPoints, task);
  }
  const composites = (a: Analytics) =>
    new Map(a.composites.flatMap((c) => (c.composite.status === 'ok' ? [[c.date, { zMean: c.composite.zMean, index: c.composite.index }] as const] : [])));
  countChanges(composites(counted), composites(without), (c) => c.zMean, (c) => c.index, composite);

  const sc = comparisonSource(counted, logs);
  const sw = comparisonSource(without, logs);
  const comparisons = { lost: 0, gained: 0 };
  for (const variable of COMPARISON_VARIABLES) {
    for (const domain of COMPARISON_DOMAINS) {
      const okCounted = domainComparison(sc, variable, domain)?.status === 'ok';
      const okWithout = domainComparison(sw, variable, domain)?.status === 'ok';
      if (okWithout && !okCounted) comparisons.lost += 1;
      if (okCounted && !okWithout) comparisons.gained += 1;
    }
  }
  return { referenceChanged, task, composite, comparisons };
}

/**
 * Record counts of the personal data. `otherwiseEligible` needs the analytics without the filter
 * (D-060 review R2): an excluded record counts only if it is a selected daily point there, so the
 * daily variant and the first-session-of-the-day rule apply exactly as in scoring.
 */
export function recordCounts(sessions: readonly StoredSession[], without?: Analytics): RecordCounts & { otherwiseEligible: number } {
  const personal = sessions.filter((s) => !s.isDemo);
  const selected = new Set(without ? BATTERY_ORDER.flatMap((id) => without.tasks[id].points.map((p) => p.sessionId)) : []);
  const counts = { total: personal.length, qualified: 0, excluded: 0, version: 0, malformed: 0, mismatch: 0, otherwiseEligible: 0 };
  for (const s of personal) {
    if (isQualifiedForCalibration(s)) {
      counts.qualified += 1;
      continue;
    }
    counts.excluded += 1;
    if (s.consistencyReason) counts[s.consistencyReason] += 1;
    if (selected.has(s.id)) counts.otherwiseEligible += 1;
  }
  return counts;
}

/** The full determined summary for one event's personal data, analysed at the event's local date. */
export function measureConsistencyImpact(input: {
  sessions: readonly StoredSession[];
  logs: readonly LifestyleLog[];
  recalibrations: readonly string[];
  eventDate: string;
}): ImpactSummary {
  const personal = input.sessions.filter((s) => !s.isDemo);
  const logs = input.logs.filter((l) => !l.isDemo);
  const counted = buildAnalytics(personal, input.eventDate, input.recalibrations);
  const without = buildAnalytics(withoutConsistencyFilter(personal), input.eventDate, input.recalibrations);
  return { v: 1, status: 'determined', basis: 'full', eventDate: input.eventDate, event: recordCounts(personal, without), ...diffAnalytics(counted, without, logs) };
}

/** Banner rule (spec R1.4): uncertainty, an exclusion or any visible or availability change. */
export function isMateriallyRelevant(summary: ImpactSummary | null): boolean {
  if (!summary) return false;
  if (summary.status === 'undetermined') return true;
  const s = summary;
  return (
    s.event.excluded > 0 ||
    s.referenceChanged.length > 0 ||
    s.task.displayedChanged + s.task.lost + s.task.gained > 0 ||
    s.composite.displayedChanged + s.composite.lost + s.composite.gained > 0 ||
    s.comparisons.lost + s.comparisons.gained > 0
  );
}

/** A stored summary, validated; anything else reads as not yet computed. */
export function parseImpactSummary(value: unknown): ImpactSummary | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (v.v !== 1) return null;
  if (v.status === 'undetermined' && (v.reason === 'attribution' || v.reason === 'changed_since_event' || v.reason === 'failed')) {
    return value as ImpactSummary;
  }
  if (v.status === 'determined' && typeof v.event === 'object' && v.event !== null && typeof v.task === 'object' && typeof v.composite === 'object') {
    return value as ImpactSummary;
  }
  return null;
}
