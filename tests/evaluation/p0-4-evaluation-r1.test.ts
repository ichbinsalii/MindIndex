/// <reference types="node" />
/**
 * P0-4 evaluation, revision 1 (independent review round 2: E1–E5). The original evaluation,
 * tests/evaluation/p0-4-evaluation.test.ts with docs/validation/p0-4-evaluation.json (checkpoint
 * 43b3b62), is preserved unchanged and still runs. This revision changes how results are measured
 * and reported, never the frozen criteria (docs/PHASE5_P0-4_PROVENANCE.md §3, revision 1):
 *
 * - E1: C6 and C7 are decided on full-precision values; rounding is for the report only. A shift is
 *   measured in points for tasks (10·z) and for the composite (index points), with one tolerance,
 *   1e-9 points.
 * - E2: C1 and C8 run with every personal table populated (logs, experiments, experiment days,
 *   baseline events, run checks, profile, research question, consent) plus a demo row, compared
 *   row by row and field by field.
 * - E3: every declared D5/D6 record must have the exact expected state and reason, and every
 *   undeclared record must be `consistent` with no reason.
 * - E4: the "before" emulation (the 1.7.0 rule with every record qualified) is compared with the
 *   outputs of the ACTUAL pre-1.7.0 production code (49d6ddf), pinned in
 *   tests/fixtures/p0-4-pre-1.7.0-analytics.json by scripts/provenance/pre-1.7.0-analytics.sh.
 * - E5: C7 is reported both availability-inclusive and numeric-only; C9 is broken down into task
 *   score days, composite days and comparison-ready states. The stricter reading decides; both are
 *   reported.
 *
 * Output: docs/validation/p0-4-evaluation-r1.json. Regenerate with
 * `P0_4_WRITE=1 npx jest tests/evaluation/p0-4-evaluation-r1.test.ts`.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { ASSESSMENT_DOMAIN, type AssessmentId, type DomainId } from '@/core/assessment-engine/types';
import {
  checkConsistency,
  isEligibleForTrend,
  isQualifiedForCalibration,
  MATCHING_SCORING_VERSIONS,
  SCORING_VERSION,
  type ConsistencyReason,
  type ConsistencyState,
} from '@/core/scoring-engine';
import { buildAnalytics, toPoint, type Analytics } from '@/features/analytics/buildAnalytics';
import { COMPARISON_VARIABLES, comparisonSource, domainComparison } from '@/features/analytics/dayComparisons';
import { parseExport, type RestoreData } from '@/features/backup/parseExport';
import { generateDemo } from '@/features/demo/generateDemo';
import { getDb } from '@/services/database/db';
import { MIGRATIONS, migrate } from '@/services/database/migrations';
import {
  baselineEventsRepo,
  consentRepo,
  consistencyCheckDates,
  exportAll,
  lifestyleRepo,
  migrationEventsRepo,
  profileRepo,
  questionRepo,
  runChecksRepo,
  sessionsRepo,
  type StoredSession,
} from '@/services/database/repositories';
import { RestoreRejectedError, restoreFromExport } from '@/services/database/restore';
import type { LifestyleLog } from '@/types/lifestyle';
import { addDays } from '@/utils/time';

import { projectAnalytics } from '../../scripts/provenance/analyticsProjection';
import { FIXTURE_DAYS, FIXTURE_TODAY, personalLogs, personalSessions, type FixtureSession } from '../helpers/personalFixture';
import { dumpAllTables as dumpEveryTable, wrapSqlite } from '../helpers/testDb';
import { asEvaluated, D5_DECLARED, D6_DECLARED } from './p0-4-declared';
import { storedPlans } from '../helpers/storedPlans';

jest.mock('@/services/database/db', () => ({ getDb: jest.fn() }));

/**
 * D-060: this evaluation is defined over the tables of schema 8, the schema it evaluated. Schema 9
 * adds `integrity_notices`, which is outside P0-4 and is tested in
 * tests/unit/storage/integrity-notices.test.ts. Restricting the dumps to the schema-8 tables keeps
 * the measured results and the pinned output byte-identical.
 */
const P0_4_TABLES = new Set(MIGRATIONS.slice(0, 8).flatMap((m) => [...m.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(\w+)/g)].map((x) => x[1]!)));
const dumpAllTables = (db: DatabaseSync) => Object.fromEntries(Object.entries(dumpEveryTable(db)).filter(([t]) => P0_4_TABLES.has(t)));

const NOW = '2026-12-20T10:00:00.000Z';
const ROOT = path.join(__dirname, '..', '..');
const RESULTS = path.join(ROOT, 'docs', 'validation', 'p0-4-evaluation-r1.json');
const PRE_170 = path.join(ROOT, 'tests', 'fixtures', 'p0-4-pre-1.7.0-analytics.json');
const DUMP = process.env.P0_4_DUMP_INPUTS;
const DOMAINS: DomainId[] = BATTERY_ORDER.map((id) => ASSESSMENT_DOMAIN[id]);
/** One tolerance for every score shift, in points (task points = 10·z; composite index points). */
const SHIFT_TOLERANCE_POINTS = 1e-9;
/** For the report only; criteria are decided before rounding (E1). */
const r6 = (v: number) => Math.round(v * 1e6) / 1e6;

let sql: DatabaseSync;
let isOpen = false;
afterEach(() => {
  if (isOpen) sql.close();
  isOpen = false;
});

function open(version: number): void {
  sql = new DatabaseSync(':memory:');
  isOpen = true;
  sql.exec('PRAGMA foreign_keys = ON');
  for (const statement of MIGRATIONS.slice(0, version)) sql.exec(statement);
  sql.exec(`PRAGMA user_version = ${version}`);
  jest.mocked(getDb).mockResolvedValue(wrapSqlite(sql));
}

/** A row exactly as the schema-7 writeSession stored it (old column set only). */
function insertV7(s: StoredSession): void {
  sql.prepare(
    `INSERT INTO assessment_sessions (id, assessment_id, assessment_version, variant, mode, battery_id, seed, started_at_utc, ended_at_utc,
      local_date, utc_offset_min, local_hour, device_json, status, invalid_reasons_json, interruption_count, timing_json, metrics_json,
      quality, scoring_version, time_limit_ms, is_demo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(
    s.id, s.assessmentId, s.assessmentVersion, s.variant, s.mode, s.batteryId, s.seed, s.startedAtUtc, s.endedAtUtc,
    s.localDate, s.utcOffsetMin, s.localHour, JSON.stringify(s.device), s.status, JSON.stringify(s.invalidReasons),
    s.interruptionCount, JSON.stringify(s.timing), JSON.stringify(s.metrics), s.quality, s.scoringVersion, s.timeLimitMs,
    s.isDemo ? 1 : 0,
  );
  const ins = sql.prepare(
    'INSERT INTO assessment_trials (session_id, idx, practice, stimulus, expects_response, response, onset_ms, response_ms, rt_ms, outcome, flags_json) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
  );
  for (const t of s.trials ?? []) {
    ins.run(s.id, t.index, t.practice ? 1 : 0, t.stimulus, t.expectsResponse === null ? null : t.expectsResponse ? 1 : 0, t.response, t.onsetMs, t.responseMs, t.rtMs, t.outcome, JSON.stringify(t.flags));
  }
}

/**
 * Populates every non-session table (E2). These tables have the same schema in v7 and v8 (the v8
 * step only alters assessment_sessions and adds migration_events), so the current repositories
 * write them correctly at either version. Includes demo rows, which must stay untouched too.
 */
async function seedOtherTables(): Promise<void> {
  for (const l of personalLogs()) await lifestyleRepo.upsert(l);
  const demo = generateDemo(FIXTURE_TODAY, 5);
  for (const l of demo.logs.slice(0, 2)) await lifestyleRepo.upsert({ ...l, isDemo: true });
  await storedPlans.create({
    id: 'exp-eval', kind: 'more_reading', durationDays: 14, referenceStart: '2026-11-20', startDate: '2026-11-27',
    endDate: '2026-12-10', status: 'completed', createdAtUtc: '2026-11-20T08:00:00Z', endedAtUtc: '2026-12-10T21:00:00Z',
    ifThenPlan: 'If I finish dinner, then I read.', setupDone: ['a'], isDemo: false,
  });
  await storedPlans.setDay('exp-eval', '2026-11-28', 'yes', '2026-11-28T20:00:00Z');
  await storedPlans.setDay('exp-eval', '2026-11-29', 'partly', '2026-11-29T20:00:00Z');
  await baselineEventsRepo.add({ id: 'recal-eval', kind: 'recalibration', atUtc: '2026-10-01T10:00:00Z', note: null });
  await runChecksRepo.save({ batteryId: `battery-${addDays(FIXTURE_TODAY, -1)}`, localDate: addDays(FIXTURE_TODAY, -1) as string, focus: 'some', setting: 'quiet', createdAtUtc: NOW, isDemo: false });
  await profileRepo.save({ goals: ['focus'], habits: { sleepHours: 7 }, createdAtUtc: '2026-11-01T09:00:00Z' });
  await questionRepo.set('sleep');
  await consentRepo.record('terms', true, '1', 'consent-eval', '2026-11-01T09:00:00Z');
}

const NEW_COLUMNS = new Set(['provenance', 'consistency', 'consistency_reason']);
/** Every table except the migration event, with the approved new columns removed (C1 / item 7). */
function historicalState(): Record<string, Record<string, unknown>[]> {
  const dump = dumpAllTables(sql);
  delete dump.migration_events;
  return Object.fromEntries(
    Object.entries(dump).map(([table, rows]) => [
      table,
      (rows as Record<string, unknown>[]).map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !NEW_COLUMNS.has(k)))),
    ]),
  );
}
const rowCounts = (d: Record<string, unknown[]>) => Object.fromEntries(Object.entries(d).map(([t, rows]) => [t, rows.length]));

function c1(before: Record<string, Record<string, unknown>[]>, after: Record<string, Record<string, unknown>[]>) {
  let deleted = 0;
  let added = 0;
  let changedFields = 0;
  for (const [table, rows] of Object.entries(before)) {
    const next = after[table] ?? [];
    deleted += Math.max(0, rows.length - next.length);
    added += Math.max(0, next.length - rows.length);
    rows.forEach((row, i) => {
      const other = next[i];
      for (const [k, v] of Object.entries(row)) if (!other || other[k] !== v) changedFields += 1;
    });
  }
  const emptyTables = Object.entries(before).filter(([, rows]) => rows.length === 0).map(([t]) => t);
  return { rowsDeleted: deleted, rowsAdded: added, historicalFieldsChanged: changedFields, rowsCompared: rowCounts(before), emptyTables, exceeded: deleted + added + changedFields > 0 };
}

const qualifyAll = (list: readonly StoredSession[]) =>
  list.map((s) => (s.isDemo ? s : { ...s, consistency: 'consistent' as const, consistencyReason: null }));

interface Declared {
  expected: Map<string, { state: ConsistencyState; reason: ConsistencyReason }>;
  taskDays: Map<AssessmentId, Set<string>>;
  anyDays: Set<string>;
}
function declaredOf(sessions: readonly StoredSession[], expected: Map<string, { state: ConsistencyState; reason: ConsistencyReason }>): Declared {
  const taskDays = new Map<AssessmentId, Set<string>>(BATTERY_ORDER.map((id) => [id, new Set<string>()]));
  const anyDays = new Set<string>();
  for (const s of sessions) {
    if (!expected.has(s.id)) continue;
    taskDays.get(s.assessmentId)!.add(s.localDate);
    anyDays.add(s.localDate);
  }
  return { expected, taskDays, anyDays };
}
const NONE: Declared = { expected: new Map(), taskDays: new Map(BATTERY_ORDER.map((id) => [id, new Set()])), anyDays: new Set() };

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** E3: every personal record against its expected state and reason. */
function classification(sessions: readonly StoredSession[], declared: Declared) {
  const personal = sessions.filter((s) => !s.isDemo);
  const missed: string[] = [];
  const wrongReason: string[] = [];
  const undeclaredFlagged: string[] = [];
  for (const s of personal) {
    const want = declared.expected.get(s.id) ?? { state: 'consistent' as const, reason: null };
    if (s.consistency === want.state && (s.consistencyReason ?? null) === want.reason) continue;
    if (!declared.expected.has(s.id)) undeclaredFlagged.push(`${s.id}: ${s.consistency}/${s.consistencyReason}`);
    else if (s.consistency !== want.state) missed.push(`${s.id}: ${s.consistency}/${s.consistencyReason}`);
    else wrongReason.push(`${s.id}: ${s.consistencyReason}`);
  }
  const perRecord = [...declared.expected.keys()].sort().map((id) => {
    const s = personal.find((x) => x.id === id);
    return { id, expected: declared.expected.get(id), actual: s ? { state: s.consistency, reason: s.consistencyReason ?? null } : 'missing' };
  });
  return { declared: declared.expected.size, undeclaredChecked: personal.length - declared.expected.size, perRecord, missed, wrongReason, undeclaredFlagged };
}

/** Items 1–6 and 8 of protocol §3.3, on full-precision values (E1). */
function measure(sessions: readonly StoredSession[], before: Analytics, after: Analytics, logs: readonly LifestyleLog[], declared: Declared) {
  const personal = sessions.filter((s) => !s.isDemo);
  const states: Record<string, number> = {};
  for (const s of sessions) {
    const key = s.isDemo ? 'demo (no labels)' : `${s.provenance}/${s.consistency}${s.consistencyReason ? `/${s.consistencyReason}` : ''}`;
    states[key] = (states[key] ?? 0) + 1;
  }
  const excluded = sessions.filter((s) => isEligibleForTrend(s) && toPoint(s) !== null && !isQualifiedForCalibration(s)).map((s) => s.id).sort();

  const perTask = BATTERY_ORDER.map((id) => {
    const b = before.tasks[id];
    const a = after.tasks[id];
    const ref = (r: Analytics['tasks'][AssessmentId]['baseline']) =>
      r.status === 'calibrating' ? { status: r.status, sessionIds: [] as string[], median: null as number | null, scale: null as number | null, familiarizationUsed: null as number | null }
        : { status: r.status, sessionIds: r.reference.sessionIds, median: r.reference.median, scale: r.reference.scale, familiarizationUsed: r.familiarizationUsed };
    const rb = ref(b.baseline);
    const ra = ref(a.baseline);
    const zb = new Map(b.dailyScores.filter((d) => d.score).map((d) => [d.date, d.score!.z]));
    const za = new Map(a.dailyScores.filter((d) => d.score).map((d) => [d.date, d.score!.z]));
    const days = new Set([...zb.keys(), ...za.keys()]);
    const shifts: { date: string; points: number }[] = [];
    const lost: string[] = [];
    const gained: string[] = [];
    for (const date of days) {
      const x = zb.get(date);
      const y = za.get(date);
      if (x !== undefined && y === undefined) lost.push(date);
      else if (x === undefined && y !== undefined) gained.push(date);
      else if (x !== undefined && y !== undefined) {
        const points = 10 * (y - x);
        if (Math.abs(points) > SHIFT_TOLERANCE_POINTS) shifts.push({ date, points });
      }
    }
    const own = declared.taskDays.get(id)!;
    const abs = shifts.map((s) => Math.abs(s.points));
    const displayed = shifts.map((s) => Math.abs(Math.round(10 * za.get(s.date)!) - Math.round(10 * zb.get(s.date)!)));
    return {
      task: id,
      baselineBefore: { status: rb.status, referenceN: rb.sessionIds.length, median: rb.median === null ? null : r6(rb.median), scale: rb.scale === null ? null : r6(rb.scale), familiarizationUsed: rb.familiarizationUsed },
      baselineAfter: { status: ra.status, referenceN: ra.sessionIds.length, median: ra.median === null ? null : r6(ra.median), scale: ra.scale === null ? null : r6(ra.scale), familiarizationUsed: ra.familiarizationUsed },
      referenceChanged: JSON.stringify(rb) !== JSON.stringify(ra),
      referenceIdsRemoved: rb.sessionIds.filter((x) => !ra.sessionIds.includes(x)).length,
      referenceIdsAdded: ra.sessionIds.filter((x) => !rb.sessionIds.includes(x)).length,
      calibrationReset: b.baseline.status !== 'calibrating' && a.baseline.status === 'calibrating',
      scoredDaysBeforeOrAfter: days.size,
      shiftedDays: shifts.length,
      lostDays: lost.length,
      gainedDays: gained.length,
      maxAbsShiftPoints: abs.length ? r6(Math.max(...abs)) : 0,
      medianAbsShiftPoints: r6(median(abs)),
      maxAbsDisplayedShift: displayed.length ? Math.max(...displayed) : 0,
      shiftsAtLeast5OutsideDeclared: shifts.filter((s) => Math.abs(s.points) >= 5 && !own.has(s.date)).length,
      lostOutsideDeclared: lost.filter((d) => !own.has(d)).length,
    };
  });

  const cb = new Map(before.composites.flatMap((c) => (c.composite.status === 'ok' ? [[c.date, c.composite.index] as const] : [])));
  const ca = new Map(after.composites.flatMap((c) => (c.composite.status === 'ok' ? [[c.date, c.composite.index] as const] : [])));
  const cdays = new Set([...cb.keys(), ...ca.keys()]);
  const cshifts: { date: string; points: number }[] = [];
  const clost: string[] = [];
  const cgained: string[] = [];
  for (const date of cdays) {
    const x = cb.get(date);
    const y = ca.get(date);
    if (x !== undefined && y === undefined) clost.push(date);
    else if (x === undefined && y !== undefined) cgained.push(date);
    else if (x !== undefined && y !== undefined && Math.abs(y - x) > SHIFT_TOLERANCE_POINTS) cshifts.push({ date, points: y - x });
  }
  const cabs = cshifts.map((s) => Math.abs(s.points));
  const composite = {
    scoredDaysBeforeOrAfter: cdays.size,
    shiftedDays: cshifts.length,
    lostDays: clost.length,
    gainedDays: cgained.length,
    maxAbsShiftPoints: cabs.length ? r6(Math.max(...cabs)) : 0,
    medianAbsShiftPoints: r6(median(cabs)),
    shiftsAtLeast5OutsideDeclared: cshifts.filter((s) => Math.abs(s.points) >= 5 && !declared.anyDays.has(s.date)).length,
    lostOutsideDeclared: clost.filter((d) => !declared.anyDays.has(d)).length,
  };

  const sb = comparisonSource(before, logs);
  const sa = comparisonSource(after, logs);
  let comparisonValueDays = 0;
  for (const domain of DOMAINS) {
    const x = sb.domainZ.get(domain)!;
    const y = sa.domainZ.get(domain)!;
    for (const date of new Set([...x.keys(), ...y.keys()])) {
      const u = x.get(date);
      const v = y.get(date);
      if (u === undefined || v === undefined ? u !== v : Math.abs(10 * (v - u)) > SHIFT_TOLERANCE_POINTS) comparisonValueDays += 1;
    }
  }
  const readinessLost: string[] = [];
  const readinessGained: string[] = [];
  for (const variable of COMPARISON_VARIABLES) {
    for (const domain of DOMAINS) {
      const okB = domainComparison(sb, variable, domain)?.status === 'ok';
      const okA = domainComparison(sa, variable, domain)?.status === 'ok';
      if (okB && !okA) readinessLost.push(`${variable}×${domain}`);
      if (!okB && okA) readinessGained.push(`${variable}×${domain}`);
    }
  }

  return {
    sessions: sessions.length,
    states,
    excludedSessions: excluded.length,
    excludedShare: personal.length ? r6(excluded.length / personal.length) : 0,
    excludedIds: excluded,
    perTask,
    composite,
    comparisonValueDays,
    comparisonReadyLost: readinessLost,
    comparisonReadyGained: readinessGained,
  };
}
type Measured = ReturnType<typeof measure>;

type Criterion = { value: unknown; exceeded: boolean; blocking: boolean };
function criteria(m: Measured, cls: ReturnType<typeof classification>, kind: 'control' | 'declared'): Record<string, Criterion> {
  const anyChange =
    m.excludedSessions > 0 ||
    m.perTask.some((t) => t.referenceChanged || t.calibrationReset || t.shiftedDays + t.lostDays + t.gainedDays > 0) ||
    m.composite.shiftedDays + m.composite.lostDays + m.composite.gainedDays > 0 ||
    m.comparisonValueDays > 0;
  // E5: C9 broken down; every component counts (the stricter reading).
  const c9 = {
    taskScoreDaysLostOutsideDeclared: Object.fromEntries(m.perTask.map((t) => [t.task, t.lostOutsideDeclared])),
    compositeDaysLostOutsideDeclared: m.composite.lostOutsideDeclared,
    comparisonReadyLost: m.comparisonReadyLost,
  };
  const c9Total = m.perTask.reduce((n, t) => n + t.lostOutsideDeclared, 0) + m.composite.lostOutsideDeclared + m.comparisonReadyLost.length;
  const out: Record<string, Criterion> = {};
  if (kind === 'control') {
    const flagged = cls.undeclaredFlagged.length;
    out.C2 = { value: flagged, exceeded: flagged > 0, blocking: false };
    out.C3 = { value: anyChange, exceeded: anyChange, blocking: false };
  } else {
    const wrong = cls.missed.length + cls.wrongReason.length + cls.undeclaredFlagged.length;
    out.C4 = { value: { declared: cls.declared, undeclaredChecked: cls.undeclaredChecked, missed: cls.missed, wrongReason: cls.wrongReason, undeclaredFlagged: cls.undeclaredFlagged }, exceeded: wrong > 0, blocking: true };
    const resets = m.perTask.filter((t) => t.calibrationReset).map((t) => t.task);
    out.C5 = { value: resets, exceeded: resets.length > 0, blocking: false };
    const c6 = m.perTask.reduce((n, t) => n + t.shiftsAtLeast5OutsideDeclared, 0) + m.composite.shiftsAtLeast5OutsideDeclared;
    out.C6 = { value: { total: c6, perTask: Object.fromEntries(m.perTask.map((t) => [t.task, t.shiftsAtLeast5OutsideDeclared])), composite: m.composite.shiftsAtLeast5OutsideDeclared }, exceeded: c6 > 0, blocking: false };
    // E5: both readings, decided before rounding (E1).
    const rows = [...m.perTask.map((t) => [t.task, t] as const), ['composite', m.composite] as const];
    const inclusive = Object.fromEntries(rows.map(([k, t]) => [k, t.scoredDaysBeforeOrAfter ? (t.shiftedDays + t.lostDays + t.gainedDays) / t.scoredDaysBeforeOrAfter : 0]));
    const numeric = Object.fromEntries(rows.map(([k, t]) => [k, t.scoredDaysBeforeOrAfter ? t.shiftedDays / t.scoredDaysBeforeOrAfter : 0]));
    const exceededInclusive = Object.values(inclusive).some((v) => v > 0.1);
    const exceededNumeric = Object.values(numeric).some((v) => v > 0.1);
    const round = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r6(v)]));
    out.C7 = { value: { availabilityInclusive: round(inclusive), numericOnly: round(numeric), exceededAvailabilityInclusive: exceededInclusive, exceededNumericOnly: exceededNumeric }, exceeded: exceededInclusive || exceededNumeric, blocking: false };
  }
  out.C9 = { value: { total: c9Total, ...c9 }, exceeded: c9Total > 0, blocking: false };
  return out;
}

const inputs: Record<string, { today: string; sessions: StoredSession[] }> = {};
const pre170 = DUMP ? null : (JSON.parse(fs.readFileSync(PRE_170, 'utf8')) as { revision: string; datasets: Record<string, unknown> });

/** E4: the emulated "before" equals the actual pre-1.7.0 code's output on the same input. */
function checkBefore(name: string, input: readonly StoredSession[], today: string, emulated: Analytics) {
  inputs[name] = { today, sessions: [...input] };
  if (!pre170) return { checked: false };
  const historical = pre170.datasets[name];
  const same = JSON.stringify(projectAnalytics(emulated)) === JSON.stringify(historical);
  return { checked: true, revision: pre170.revision, matches: same };
}

async function viaMigration(name: string, stored: readonly StoredSession[], today: string, demo: boolean) {
  open(7);
  for (const s of stored) insertV7(s);
  if (!demo) insertV7({ ...generateDemo(FIXTURE_TODAY, 3).sessions[0]!, isDemo: true });
  await seedOtherTables();
  const before = historicalState();
  await migrate(wrapSqlite(sql), NOW);
  const after = historicalState();
  const events = await migrationEventsRepo.list();
  const sessions = await sessionsRepo.list({ isDemo: demo });
  const markers = demo ? [] : consistencyCheckDates(events);
  const beforeAnalytics = buildAnalytics(qualifyAll(sessions), today, []);
  return {
    c1: c1(before, after),
    event: events.map((e) => ({ kind: e.kind, schemaVersion: e.schemaVersion, scoringVersion: e.scoringVersion, counts: e.counts })),
    sessions,
    beforeCheck: checkBefore(name, sessions, today, beforeAnalytics),
    before: beforeAnalytics,
    after: buildAnalytics(sessions, today, [], markers),
  };
}

const dayDate = (k: number) => addDays(FIXTURE_TODAY, k - (FIXTURE_DAYS - 1)) as string;
const dailyId = (k: number, task: AssessmentId) => `p-${dayDate(k)}-daily-${task}`;

function d5(): { sessions: FixtureSession[]; expected: Declared['expected'] } {
  const expected = new Map(D5_DECLARED.map((d) => [dailyId(d.day, d.task), { state: 'not_verifiable' as ConsistencyState, reason: 'version' as ConsistencyReason }]));
  const sessions = personalSessions().map((s): FixtureSession => {
    const d = D5_DECLARED.find((x) => dailyId(x.day, x.task) === s.id);
    return d ? { ...s, [d.field]: d.value } : s;
  });
  return { sessions, expected };
}
function alter<T extends StoredSession>(s: T): T {
  const d = D6_DECLARED.find((x) => dailyId(x.day, x.task) === s.id);
  if (!d) return s;
  const v = s.metrics[d.metric];
  if (v === undefined) throw new Error(`${s.id} has no ${d.metric}`);
  return { ...s, metrics: { ...s.metrics, [d.metric]: v + d.delta } };
}
const d6Expected = () => new Map(D6_DECLARED.map((d) => [dailyId(d.day, d.task), { state: 'inconsistent' as ConsistencyState, reason: 'mismatch' as ConsistencyReason }]));

describe('P0-4 evaluation r1: D1–D6 against C1–C9 (review round 2)', () => {
  const results: Record<string, unknown> = {
    protocol: 'docs/PHASE5_P0-4_PROVENANCE.md revision 1 (sections 1–4 frozen)',
    revision: 'r1 (independent review round 2: E1–E5); r0 preserved in docs/validation/p0-4-evaluation.json',
    scoringVersion: SCORING_VERSION,
    shiftTolerancePoints: SHIFT_TOLERANCE_POINTS,
    note: 'Generated by tests/evaluation/p0-4-evaluation-r1.test.ts; synthetic data only. Criteria decided on full-precision values; numbers rounded to 1e-6 for the report.',
  };
  const blocking: string[] = [];
  const record = (id: string, value: Record<string, unknown> & { criteria: Record<string, Criterion> }) => {
    results[id] = value;
    for (const [c, r] of Object.entries(value.criteria)) if (r.exceeded && r.blocking) blocking.push(`${id} ${c}`);
  };
  const migrationCase = async (name: string, stored: readonly StoredSession[], today: string, demo: boolean, logs: readonly LifestyleLog[], expected: Declared['expected'] | null) => {
    const r = await viaMigration(name, stored, today, demo);
    const declared = expected ? declaredOf(r.sessions, expected) : NONE;
    const m = measure(r.sessions, r.before, r.after, logs, declared);
    const cls = classification(r.sessions, declared);
    const extra: Record<string, Criterion> = {};
    if (r.beforeCheck.checked) extra.E4 = { value: r.beforeCheck, exceeded: !r.beforeCheck.matches, blocking: true };
    record(name, {
      c1: r.c1,
      migrationEvent: r.event,
      ...(expected ? { classification: cls } : {}),
      ...m,
      criteria: { C1: { value: r.c1, exceeded: r.c1.exceeded, blocking: true }, ...criteria(m, cls, expected ? 'declared' : 'control'), ...extra },
    });
    return r;
  };

  it('D1: the stored demo through the migration', async () => {
    const demo = generateDemo(FIXTURE_TODAY);
    await migrationCase('D1', demo.sessions, FIXTURE_TODAY, true, demo.logs, null);
  });

  it('D2: the personal fixture through the migration', async () => {
    await migrationCase('D2', personalSessions(), FIXTURE_TODAY, false, personalLogs(), null);
  });

  it('D3: the personal fixture exported, parsed and restored', async () => {
    open(0);
    await migrate(wrapSqlite(sql), NOW);
    for (const s of personalSessions()) await sessionsRepo.save(s);
    await seedOtherTables();
    const local = await sessionsRepo.list({ isDemo: false });
    const exported = await exportAll();
    const parsed = parseExport(JSON.stringify(exported));
    if (!parsed.ok) throw new Error(`D3 export did not parse: ${parsed.error}`);
    await restoreFromExport(parsed.data);
    const restored = await sessionsRepo.list({ isDemo: false });
    const logs = await lifestyleRepo.list({ isDemo: false });
    const before = buildAnalytics(local, FIXTURE_TODAY, []);
    const after = buildAnalytics(restored, FIXTURE_TODAY, []);
    const beforeCheck = checkBefore('D3-local', local, FIXTURE_TODAY, before);
    const m = measure(restored, before, after, logs, NONE);
    const cls = classification(restored, NONE);
    const sameApartFromProvenance = JSON.stringify(local.map(({ provenance: _p, ...s }) => s)) === JSON.stringify(restored.map(({ provenance: _p, ...s }) => s));
    const extra: Record<string, Criterion> = beforeCheck.checked ? { E4: { value: beforeCheck, exceeded: !beforeCheck.matches, blocking: true } } : {};
    record('D3', {
      importSummary: parsed.summary,
      localStates: [...new Set(local.map((s) => `${s.provenance}/${s.consistency}`))],
      restoredEqualsLocalApartFromProvenance: sameApartFromProvenance,
      ...m,
      criteria: { ...criteria(m, cls, 'control'), ...extra },
    });
    expect(sameApartFromProvenance).toBe(true);
  });

  it('D4: every matching historical scoring version through the migration', async () => {
    const stored = personalSessions().map((s, i) => ({ ...s, scoringVersion: MATCHING_SCORING_VERSIONS[i % MATCHING_SCORING_VERSIONS.length]! }));
    expect([...new Set(stored.map((s) => s.scoringVersion))]).toEqual([...MATCHING_SCORING_VERSIONS]);
    await migrationCase('D4', stored, FIXTURE_TODAY, false, personalLogs(), null);
  });

  it('D5: declared unknown versions through the migration', async () => {
    const { sessions, expected } = d5();
    await migrationCase('D5', sessions, FIXTURE_TODAY, false, personalLogs(), expected);
  });

  it('D6 (database): declared altered metrics through the migration', async () => {
    await migrationCase('D6-database', personalSessions().map(alter), FIXTURE_TODAY, false, personalLogs(), d6Expected());
  });

  it('D6 (import): the altered file is rejected and no populated table changes (E2, C8)', async () => {
    open(0);
    await migrate(wrapSqlite(sql), NOW);
    for (const s of personalSessions()) await sessionsRepo.save(s);
    await sessionsRepo.save({ ...generateDemo(FIXTURE_TODAY, 3).sessions[0]!, isDemo: true });
    await seedOtherTables();
    const exported = (await exportAll()) as { sessions: (StoredSession & { trials: never[] })[] } & Record<string, unknown>;
    const altered = { ...exported, sessions: exported.sessions.map(alter) };
    // E3 on the import path: every record's own classification.
    const expected = d6Expected();
    const caught: string[] = [];
    const wrong: string[] = [];
    for (const s of altered.sessions) {
      const r = checkConsistency({ ...s, trials: s.trials ?? [] });
      const want = expected.get(s.id) ?? { state: 'consistent', reason: null };
      if (r.state !== 'consistent') caught.push(s.id);
      if (r.state !== want.state || r.reason !== want.reason) wrong.push(`${s.id}: ${r.state}/${r.reason}`);
    }
    const before = dumpAllTables(sql);
    const emptyBefore = Object.entries(before).filter(([, rows]) => rows.length === 0).map(([t]) => t);
    const parsed = parseExport(JSON.stringify(altered));
    const afterParse = dumpAllTables(sql);
    const good = parseExport(JSON.stringify(exported));
    if (!good.ok) throw new Error(good.error);
    const byId = new Map(altered.sessions.map((s) => [s.id, s]));
    const bypass: RestoreData = { ...good.data, sessions: good.data.sessions.map((s) => ({ ...s, metrics: byId.get(s.id)!.metrics, consistency: 'consistent' as const })) };
    let restoreError = 'none';
    try {
      await restoreFromExport(bypass);
    } catch (e) {
      restoreError = e instanceof RestoreRejectedError ? 'RestoreRejectedError' : String(e);
    }
    const afterRestore = dumpAllTables(sql);
    const unchanged = JSON.stringify(before) === JSON.stringify(afterParse) && JSON.stringify(before) === JSON.stringify(afterRestore);
    record('D6-import', {
      parseResult: parsed.ok ? 'accepted' : parsed.error,
      restoreResult: restoreError,
      caught: caught.sort(),
      tablesCompared: rowCounts(before),
      emptyTablesBefore: emptyBefore,
      criteria: {
        C4: { value: { declared: expected.size, checked: altered.sessions.length, wrong }, exceeded: wrong.length > 0, blocking: true },
        C8: { value: { parseRejected: !parsed.ok, restoreRejected: restoreError === 'RestoreRejectedError', everyRowAndFieldUnchanged: unchanged, emptyTablesBefore: emptyBefore }, exceeded: parsed.ok || restoreError !== 'RestoreRejectedError' || !unchanged || emptyBefore.length > 0, blocking: true },
      },
    });
  });

  afterAll(() => {
    if (DUMP) fs.writeFileSync(DUMP, JSON.stringify(inputs));
    if (process.env.P0_4_WRITE === '1') {
      results.blockingDefects = blocking;
      fs.writeFileSync(RESULTS, `${JSON.stringify(results, null, 1)}\n`);
    }
  });

  it('pins the reported results and has no blocking defect', () => {
    if (DUMP) return;
    results.blockingDefects = blocking;
    expect(blocking).toEqual([]);
    if (process.env.P0_4_WRITE !== '1') {
      expect(asEvaluated(results)).toEqual(JSON.parse(fs.readFileSync(RESULTS, 'utf8')));
    }
  });
});
