/**
 * Mechanical effect of the consistency filter (D-060, disclosure spec revision 1, R1.3;
 * acceptance A1–A6, A21, A22). Uses the committed P0-4 fixture and declared sets, read-only.
 */
import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { AssessmentId } from '@/core/assessment-engine/types';
import type { Analytics } from '@/features/analytics/buildAnalytics';
import {
  diffAnalytics,
  isMateriallyRelevant,
  measureConsistencyImpact,
  parseImpactSummary,
  withoutConsistencyFilter,
  type ImpactSummary,
} from '@/features/analytics/consistencyImpact';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import type { StoredSession } from '@/services/database/repositories';
import { addDays } from '@/utils/time';

import { D5_DECLARED } from '../../evaluation/p0-4-declared';
import { FIXTURE_DAYS, FIXTURE_TODAY, personalLogs, personalSessions } from '../../helpers/personalFixture';

/** The fixture's sessions are consistent by construction (P0-4 evaluation, D2); label them so. */
const personal = (): StoredSession[] => personalSessions().map((s) => ({ ...s, provenance: 'local', consistency: 'consistent', consistencyReason: null }));
const dayDate = (k: number) => addDays(FIXTURE_TODAY, k - (FIXTURE_DAYS - 1)) as string;
const dailyId = (k: number, task: AssessmentId) => `p-${dayDate(k)}-daily-${task}`;
const label = (sessions: StoredSession[], ids: Set<string>, consistency: 'not_verifiable' | 'inconsistent', reason: 'version' | 'mismatch') =>
  sessions.map((s) => (ids.has(s.id) ? { ...s, consistency, consistencyReason: reason } : s));
const measure = (sessions: StoredSession[]) =>
  measureConsistencyImpact({ sessions, logs: personalLogs(), recalibrations: [], eventDate: FIXTURE_TODAY });
const determined = (s: ImpactSummary) => {
  if (s.status !== 'determined') throw new Error('expected determined');
  return s;
};

describe('measureConsistencyImpact', () => {
  it('A1: nothing excluded, nothing changes; no banner', () => {
    const s = determined(measure(personal()));
    expect(s).toMatchObject({
      basis: 'full', eventDate: FIXTURE_TODAY,
      event: { total: 140, qualified: 140, excluded: 0, version: 0, malformed: 0, mismatch: 0, otherwiseEligible: 0 },
      referenceChanged: [],
      task: { engineChanged: 0, displayedChanged: 0, lost: 0, gained: 0 },
      composite: { engineChanged: 0, displayedChanged: 0, lost: 0, gained: 0 },
      comparisons: { lost: 0, gained: 0 },
    });
    expect(isMateriallyRelevant(s)).toBe(false);
  });

  it('A2: an excluded record after the reference period changes no reference, but its day loses its score', () => {
    const late = dailyId(FIXTURE_DAYS - 1, 'reaction_time');
    const sessions = label(personal(), new Set([late]), 'inconsistent', 'mismatch');
    expect(sessions.some((x) => x.id === late)).toBe(true);
    const s = determined(measure(sessions));
    expect(s.event).toMatchObject({ excluded: 1, mismatch: 1, otherwiseEligible: 1 });
    expect(s.referenceChanged).toEqual([]);
    expect(s.task.lost).toBe(1);
    expect(isMateriallyRelevant(s)).toBe(true);
  });

  it('A3–A6: the declared D5 unknown-version records reproduce the pinned P0-4 evidence', () => {
    const ids = new Set(D5_DECLARED.map((d) => dailyId(d.day, d.task)));
    const s = determined(measure(label(personal(), ids, 'not_verifiable', 'version')));
    expect(s.event).toMatchObject({ excluded: 6, version: 6 });
    // docs/validation/p0-4-evaluation-r1.json, D5: references of reaction time, attention and
    // working memory rebuilt; 49 task days shifted; 6 task days and 1 composite day lost; 3
    // comparisons lost.
    expect(s.referenceChanged).toEqual(['reaction_time', 'sustained_attention', 'working_memory_nback']);
    expect(s.task).toMatchObject({ engineChanged: 49, lost: 6, gained: 0 });
    expect(s.task.displayedChanged).toBeGreaterThan(0);
    expect(s.task.displayedChanged).toBeLessThanOrEqual(s.task.engineChanged);
    expect(s.composite).toMatchObject({ lost: 1, gained: 0 });
    expect(s.comparisons).toEqual({ lost: 3, gained: 0 });
  });

  it('demo rows are never counted (A12)', () => {
    const ids = new Set(D5_DECLARED.map((d) => dailyId(d.day, d.task)));
    const sessions = label(personal(), ids, 'not_verifiable', 'version');
    const withDemo = [...sessions, ...sessions.slice(0, 20).map((x) => ({ ...x, id: `demo-${x.id}`, isDemo: true, consistency: undefined, consistencyReason: undefined }))];
    expect(measure(withDemo)).toEqual(measure(sessions));
  });

  it('the comparison relabels in memory only: the input sessions are not modified', () => {
    const sessions = label(personal(), new Set([dailyId(3, 'reaction_time')]), 'not_verifiable', 'version');
    const copy = JSON.parse(JSON.stringify(sessions)) as unknown;
    withoutConsistencyFilter(sessions);
    measure(sessions);
    expect(JSON.parse(JSON.stringify(sessions))).toEqual(copy);
  });

  it('without excluded records the analytics are identical to production analytics', () => {
    const sessions = personal();
    expect(buildAnalytics(withoutConsistencyFilter(sessions), FIXTURE_TODAY, [])).toEqual(buildAnalytics(sessions, FIXTURE_TODAY, []));
  });
});

/** A minimal Analytics with the fields the diff reads; constructed values only. */
function stub(scores: Partial<Record<AssessmentId, [string, number][]>>, composites: [string, number, number][]): Analytics {
  const tasks = Object.fromEntries(
    BATTERY_ORDER.map((id) => [id, { baselines: { daily: { status: 'calibrating' }, full: { status: 'calibrating' } }, scoreSetups: new Map(), dailyScores: (scores[id] ?? []).map(([date, z]) => ({ date, score: { z }, quality: 'usable' })) }]),
  );
  return {
    today: '2026-12-14',
    tasks,
    composites: composites.map(([date, zMean, index]) => ({ date, composite: { status: 'ok', zMean, index, domainsUsed: [] } })),
  } as unknown as Analytics;
}

describe('diffAnalytics (constructed cases)', () => {
  it('A21: an engine change below display precision counts as engine-only', () => {
    // z 0.12 → 0.13: engine differs, 1.2 and 1.3 points both display as 1.
    const d = diffAnalytics(stub({ reaction_time: [['2026-12-10', 0.12]] }, [['2026-12-10', 0.12, 101]]), stub({ reaction_time: [['2026-12-10', 0.13]] }, [['2026-12-10', 0.13, 101]]), []);
    expect(d.task).toEqual({ engineChanged: 1, displayedChanged: 0, lost: 0, gained: 0 });
    expect(d.composite).toEqual({ engineChanged: 1, displayedChanged: 0, lost: 0, gained: 0 });
  });

  it('a displayed change is counted as displayed and engine', () => {
    const d = diffAnalytics(stub({ symbol_match: [['2026-12-10', 0.3]] }, []), stub({ symbol_match: [['2026-12-10', -0.4]] }, []), []);
    expect(d.task).toEqual({ engineChanged: 1, displayedChanged: 1, lost: 0, gained: 0 });
  });

  it('A22: score losses and gains are both counted', () => {
    const counted = stub({ reaction_time: [['2026-12-11', 0.5]] }, [['2026-12-11', 0.5, 105]]);
    const without = stub({ reaction_time: [['2026-12-10', 0.2]] }, [['2026-12-10', 0.2, 102]]);
    const d = diffAnalytics(counted, without, []);
    expect(d.task).toEqual({ engineChanged: 0, displayedChanged: 0, lost: 1, gained: 1 });
    expect(d.composite).toEqual({ engineChanged: 0, displayedChanged: 0, lost: 1, gained: 1 });
  });
});

describe('summary parsing and materiality', () => {
  it('an undetermined summary is always materially relevant, even with no known exclusion (A23)', () => {
    expect(isMateriallyRelevant({ v: 1, status: 'undetermined', reason: 'attribution' })).toBe(true);
    expect(isMateriallyRelevant(null)).toBe(false);
  });

  it('only well-formed version-1 summaries are read', () => {
    expect(parseImpactSummary({ v: 1, status: 'undetermined', reason: 'failed' })).not.toBeNull();
    expect(parseImpactSummary({ v: 2, status: 'undetermined', reason: 'failed' })).toBeNull();
    expect(parseImpactSummary({ v: 1, status: 'undetermined', reason: 'other' })).toBeNull();
    expect(parseImpactSummary('x')).toBeNull();
  });

  // GPT review defect: incomplete or malformed objects were accepted and could crash
  // isMateriallyRelevant or the notice text.
  const determined = {
    v: 1, status: 'determined', basis: 'full', eventDate: '2026-12-14',
    event: { total: 3, qualified: 2, excluded: 1, version: 0, malformed: 0, mismatch: 1, otherwiseEligible: 1 },
    referenceChanged: ['reaction_time'],
    task: { engineChanged: 1, displayedChanged: 1, lost: 0, gained: 0 },
    composite: { engineChanged: 0, displayedChanged: 0, lost: 0, gained: 0 },
    comparisons: { lost: 0, gained: 0 },
  };

  it('accepts every form the app writes, including what measureConsistencyImpact returns', () => {
    expect(parseImpactSummary(determined)).toEqual(determined);
    expect(parseImpactSummary({ ...determined, basis: 'no_excluded_at_event', event: { ...determined.event, otherwiseEligible: null } })).not.toBeNull();
    expect(parseImpactSummary({ v: 1, status: 'undetermined', reason: 'changed_since_event', eventDate: '2026-12-14', event: determined.event })).not.toBeNull();
    const measured = measure(personal());
    expect(parseImpactSummary(JSON.parse(JSON.stringify(measured)))).toEqual(measured);
  });

  it.each<[string, Record<string, unknown>]>([
    ['empty nested objects', { ...determined, event: {}, task: {}, composite: {} }],
    ['a null task', { ...determined, task: null }],
    ['a missing referenceChanged', { ...determined, referenceChanged: undefined }],
    ['an unknown task id', { ...determined, referenceChanged: ['not_a_task'] }],
    ['a missing comparisons block', { ...determined, comparisons: undefined }],
    ['a negative count', { ...determined, task: { ...determined.task, lost: -1 } }],
    ['a fractional count', { ...determined, event: { ...determined.event, total: 2.5 } }],
    ['a string count', { ...determined, composite: { ...determined.composite, gained: '1' } }],
    ['an unknown basis', { ...determined, basis: 'partial' }],
    ['a missing event date', { ...determined, eventDate: undefined }],
    ['a malformed undetermined event', { v: 1, status: 'undetermined', reason: 'failed', event: { total: 'x' } }],
    ['an array', [] as unknown as Record<string, unknown>],
  ])('rejects %s, so materiality never reads a partial summary', (_name, value) => {
    expect(parseImpactSummary(value)).toBeNull();
    expect(() => isMateriallyRelevant(parseImpactSummary(value))).not.toThrow();
  });
});

describe('otherwiseEligible follows the scoring selection exactly (review R2)', () => {
  it('counts an excluded record only where it would be the counted measurement of its day', () => {
    const base = personal();
    const k = FIXTURE_DAYS - 3;
    const original = base.find((s) => s.id === dailyId(k, 'reaction_time'))!;
    const shift = (min: number) => new Date(Date.parse(original.startedAtUtc) + min * 60_000).toISOString();
    const excluded = { consistency: 'inconsistent' as const, consistencyReason: 'mismatch' as const };
    const extra: StoredSession[] = [
      // Later than the day's consistent session: never the day's first, so never counted.
      { ...original, ...excluded, id: 'later-same-day', startedAtUtc: shift(30), batteryId: null },
      // Another variant of the task: not the daily variant, so never counted.
      { ...original, ...excluded, id: 'other-variant', variant: 'not-the-daily-variant', startedAtUtc: shift(-30), batteryId: null },
      // A single-task run: outside the trend, never counted.
      { ...original, ...excluded, id: 'single-run', mode: 'single', startedAtUtc: shift(-40), batteryId: null },
      // Earlier than the day's consistent session: it would be the day's first, so it counts.
      { ...original, ...excluded, id: 'earlier-same-day', startedAtUtc: shift(-20), batteryId: null },
    ];
    const s = determined(measure([...base, ...extra]));
    expect(s.event).toMatchObject({ excluded: 4, mismatch: 4, otherwiseEligible: 1 });
  });
});
