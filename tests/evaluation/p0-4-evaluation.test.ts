/// <reference types="node" />
/**
 * P0-4 evaluation of D1–D6 against C1–C9 (docs/PHASE5_P0-4_PROVENANCE.md §3, frozen at
 * revision 1). Runs only the real paths: the schema-7 → 8 migration on a pre-existing database
 * (D1, D2, D4, D5, D6 as a database), and export → parseExport → restore (D3, D6 as an import).
 *
 * "Before" is the pre-`score-1.7.0` rule, which is the `score-1.7.0` rule with every record
 * qualified: the consistency gate in `buildAnalytics` is the only analytics change
 * (tests/unit/analytics/consistency-gate.test.ts proves the equivalence for consistent records).
 *
 * The measured results are pinned in docs/validation/p0-4-evaluation.json. Regenerate with
 * `P0_4_WRITE=1 npx jest tests/evaluation/p0-4-evaluation.test.ts`. Blocking criteria (C1, C4,
 * C8) fail the test; owner-review thresholds are recorded, never asserted away.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { AssessmentId, DomainId } from '@/core/assessment-engine/types';
import { ASSESSMENT_DOMAIN } from '@/core/assessment-engine/types';
import {
  checkConsistency,
  isEligibleForTrend,
  isQualifiedForCalibration,
  MATCHING_SCORING_VERSIONS,
  SCORING_VERSION,
} from '@/core/scoring-engine';
import { buildAnalytics, toPoint, type Analytics } from '@/features/analytics/buildAnalytics';
import { COMPARISON_VARIABLES, comparisonSource, domainComparison } from '@/features/analytics/dayComparisons';
import { parseExport, type RestoreData } from '@/features/backup/parseExport';
import { generateDemo } from '@/features/demo/generateDemo';
import { getDb } from '@/services/database/db';
import { MIGRATIONS, migrate } from '@/services/database/migrations';
import {
  consistencyCheckDates,
  exportAll,
  lifestyleRepo,
  migrationEventsRepo,
  sessionsRepo,
  type StoredSession,
} from '@/services/database/repositories';
import { RestoreRejectedError, restoreFromExport } from '@/services/database/restore';
import type { LifestyleLog } from '@/types/lifestyle';
import { addDays } from '@/utils/time';

import { FIXTURE_DAYS, FIXTURE_TODAY, personalLogs, personalSessions } from '../helpers/personalFixture';
import { dumpAllTables as dumpEveryTable, wrapSqlite } from '../helpers/testDb';
import { D5_DECLARED, D6_DECLARED } from './p0-4-declared';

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
const RESULTS = path.join(__dirname, '..', '..', 'docs', 'validation', 'p0-4-evaluation.json');
const DOMAINS: DomainId[] = BATTERY_ORDER.map((id) => ASSESSMENT_DOMAIN[id]);
const round = (v: number) => Math.round(v * 1e6) / 1e6;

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

const NEW_COLUMNS = new Set(['provenance', 'consistency', 'consistency_reason']);
/** Every table except the migration event, with the approved new columns removed (C1 / item 7). */
function historicalState(): Record<string, unknown[]> {
  const dump = dumpAllTables(sql);
  delete dump.migration_events;
  return Object.fromEntries(
    Object.entries(dump).map(([table, rows]) => [
      table,
      (rows as Record<string, unknown>[]).map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !NEW_COLUMNS.has(k)))),
    ]),
  );
}

function c1(before: Record<string, unknown[]>, after: Record<string, unknown[]>) {
  let deleted = 0;
  let changedFields = 0;
  for (const [table, rows] of Object.entries(before)) {
    const next = after[table] ?? [];
    deleted += Math.max(0, rows.length - next.length);
    rows.forEach((row, i) => {
      const other = next[i] as Record<string, unknown> | undefined;
      for (const [k, v] of Object.entries(row as Record<string, unknown>)) if (!other || other[k] !== v) changedFields += 1;
    });
  }
  return { rowsDeleted: deleted, historicalFieldsChanged: changedFields, exceeded: deleted > 0 || changedFields > 0 };
}

const qualifyAll = (list: readonly StoredSession[]) =>
  list.map((s) => (s.isDemo ? s : { ...s, consistency: 'consistent' as const, consistencyReason: null }));

interface Declared {
  ids: Set<string>;
  /** Days carrying a declared session of each task, and of any task. */
  taskDays: Map<AssessmentId, Set<string>>;
  anyDays: Set<string>;
}
function declaredOf(sessions: readonly StoredSession[], ids: Set<string>): Declared {
  const taskDays = new Map<AssessmentId, Set<string>>(BATTERY_ORDER.map((id) => [id, new Set<string>()]));
  const anyDays = new Set<string>();
  for (const s of sessions) {
    if (!ids.has(s.id)) continue;
    taskDays.get(s.assessmentId)!.add(s.localDate);
    anyDays.add(s.localDate);
  }
  return { ids, taskDays, anyDays };
}
const NONE: Declared = { ids: new Set(), taskDays: new Map(BATTERY_ORDER.map((id) => [id, new Set()])), anyDays: new Set() };

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Items 1–6 and 8 of protocol §3.3, plus the criteria that depend on them. */
function measure(sessions: readonly StoredSession[], before: Analytics, after: Analytics, logs: readonly LifestyleLog[], declared: Declared) {
  const personal = sessions.filter((s) => !s.isDemo);
  // 1. states
  const states: Record<string, number> = {};
  for (const s of sessions) {
    const key = s.isDemo ? 'demo (no labels)' : `${s.provenance}/${s.consistency}${s.consistencyReason ? `/${s.consistencyReason}` : ''}`;
    states[key] = (states[key] ?? 0) + 1;
  }
  const flagged = personal.filter((s) => s.consistency !== 'consistent').map((s) => s.id).sort();
  // 2. calibration-eligible before, excluded after
  const excluded = sessions.filter((s) => isEligibleForTrend(s) && toPoint(s) !== null && !isQualifiedForCalibration(s)).map((s) => s.id).sort();

  const perTask = BATTERY_ORDER.map((id) => {
    const b = before.tasks[id];
    const a = after.tasks[id];
    // 3. baseline
    const ref = (r: Analytics['tasks'][AssessmentId]['baseline']) =>
      r.status === 'calibrating' ? { status: r.status, sessionIds: [] as string[], median: null, scale: null, familiarizationUsed: null }
        : { status: r.status, sessionIds: r.reference.sessionIds, median: round(r.reference.median), scale: round(r.reference.scale), familiarizationUsed: r.familiarizationUsed };
    const rb = ref(b.baseline);
    const ra = ref(a.baseline);
    const referenceChanged = JSON.stringify(rb) !== JSON.stringify(ra);
    // 4. reset
    const reset = b.baseline.status !== 'calibrating' && a.baseline.status === 'calibrating';
    // 5. and 8. per scored day
    const zb = new Map(b.dailyScores.filter((d) => d.score).map((d) => [d.date, d.score!.z]));
    const za = new Map(a.dailyScores.filter((d) => d.score).map((d) => [d.date, d.score!.z]));
    const days = new Set([...zb.keys(), ...za.keys()]);
    const shifts: { date: string; points: number; displayed: number }[] = [];
    const lost: string[] = [];
    const gained: string[] = [];
    for (const date of days) {
      const x = zb.get(date);
      const y = za.get(date);
      if (x !== undefined && y === undefined) lost.push(date);
      else if (x === undefined && y !== undefined) gained.push(date);
      else if (x !== undefined && y !== undefined && Math.abs(y - x) > 1e-9) {
        shifts.push({ date, points: round((y - x) * 10), displayed: Math.round(y * 10) - Math.round(x * 10) });
      }
    }
    const own = declared.taskDays.get(id)!;
    const abs = shifts.map((s) => Math.abs(s.points));
    const changedDays = shifts.length + lost.length + gained.length;
    return {
      task: id,
      baselineBefore: { status: rb.status, referenceN: rb.sessionIds.length, median: rb.median, scale: rb.scale, familiarizationUsed: rb.familiarizationUsed },
      baselineAfter: { status: ra.status, referenceN: ra.sessionIds.length, median: ra.median, scale: ra.scale, familiarizationUsed: ra.familiarizationUsed },
      referenceChanged,
      referenceIdsRemoved: rb.sessionIds.filter((x) => !ra.sessionIds.includes(x)).length,
      referenceIdsAdded: ra.sessionIds.filter((x) => !rb.sessionIds.includes(x)).length,
      calibrationReset: reset,
      scoredDaysBeforeOrAfter: days.size,
      shiftedDays: shifts.length,
      lostDays: lost.length,
      gainedDays: gained.length,
      changedDayShare: days.size ? round(changedDays / days.size) : 0,
      maxAbsShiftPoints: abs.length ? Math.max(...abs) : 0,
      medianAbsShiftPoints: round(median(abs)),
      maxAbsDisplayedShift: shifts.length ? Math.max(...shifts.map((s) => Math.abs(s.displayed))) : 0,
      shiftsAtLeast5OutsideDeclared: shifts.filter((s) => Math.abs(s.points) >= 5 && !own.has(s.date)).length,
      lostOutsideDeclared: lost.filter((d) => !own.has(d)).length,
    };
  });

  // Composite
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
    else if (x !== undefined && y !== undefined && Math.abs(y - x) > 1e-9) cshifts.push({ date, points: round(y - x) });
  }
  const cabs = cshifts.map((s) => Math.abs(s.points));
  const composite = {
    scoredDaysBeforeOrAfter: cdays.size,
    shiftedDays: cshifts.length,
    lostDays: clost.length,
    gainedDays: cgained.length,
    changedDayShare: cdays.size ? round((cshifts.length + clost.length + cgained.length) / cdays.size) : 0,
    maxAbsShiftPoints: cabs.length ? Math.max(...cabs) : 0,
    medianAbsShiftPoints: round(median(cabs)),
    shiftsAtLeast5OutsideDeclared: cshifts.filter((s) => Math.abs(s.points) >= 5 && !declared.anyDays.has(s.date)).length,
    lostOutsideDeclared: clost.filter((d) => !declared.anyDays.has(d)).length,
  };

  // 6. and 8. descriptive comparisons
  const sb = comparisonSource(before, logs);
  const sa = comparisonSource(after, logs);
  let comparisonValueDays = 0;
  for (const domain of DOMAINS) {
    const x = sb.domainZ.get(domain)!;
    const y = sa.domainZ.get(domain)!;
    for (const date of new Set([...x.keys(), ...y.keys()])) if (x.get(date) !== y.get(date)) comparisonValueDays += 1;
  }
  const readiness = { lost: [] as string[], gained: [] as string[] };
  for (const variable of COMPARISON_VARIABLES) {
    for (const domain of DOMAINS) {
      const okB = domainComparison(sb, variable, domain)?.status === 'ok';
      const okA = domainComparison(sa, variable, domain)?.status === 'ok';
      if (okB && !okA) readiness.lost.push(`${variable}×${domain}`);
      if (!okB && okA) readiness.gained.push(`${variable}×${domain}`);
    }
  }

  return {
    sessions: sessions.length,
    states,
    flagged,
    excludedSessions: excluded.length,
    excludedShare: personal.length ? round(excluded.length / personal.length) : 0,
    excludedIds: excluded,
    perTask,
    composite,
    comparisonValueDays,
    comparisonReadyLost: readiness.lost,
    comparisonReadyGained: readiness.gained,
  };
}
type Measured = ReturnType<typeof measure>;

function criteria(m: Measured, kind: 'control' | 'declared', declared: Declared) {
  const anyChange =
    m.excludedSessions > 0 ||
    m.perTask.some((t) => t.referenceChanged || t.calibrationReset || t.shiftedDays + t.lostDays + t.gainedDays > 0) ||
    m.composite.shiftedDays + m.composite.lostDays + m.composite.gainedDays > 0 ||
    m.comparisonValueDays > 0;
  const lostOutside =
    m.perTask.reduce((n, t) => n + t.lostOutsideDeclared, 0) + m.composite.lostOutsideDeclared + m.comparisonReadyLost.length;
  const out: Record<string, { value: unknown; exceeded: boolean; blocking: boolean }> = {};
  if (kind === 'control') {
    out.C2 = { value: m.flagged.length, exceeded: m.flagged.length > 0, blocking: false };
    out.C3 = { value: anyChange, exceeded: anyChange, blocking: false };
  } else {
    const ids = [...declared.ids].sort();
    const missed = ids.filter((x) => !m.flagged.includes(x));
    const extra = m.flagged.filter((x) => !declared.ids.has(x));
    out.C4 = { value: { declared: ids.length, missed, extra }, exceeded: missed.length + extra.length > 0, blocking: true };
    const resets = m.perTask.filter((t) => t.calibrationReset).map((t) => t.task);
    out.C5 = { value: resets, exceeded: resets.length > 0, blocking: false };
    const c6 = m.perTask.reduce((n, t) => n + t.shiftsAtLeast5OutsideDeclared, 0) + m.composite.shiftsAtLeast5OutsideDeclared;
    out.C6 = { value: c6, exceeded: c6 > 0, blocking: false };
    const shares = Object.fromEntries([...m.perTask.map((t) => [t.task, t.changedDayShare] as const), ['composite', m.composite.changedDayShare] as const]);
    out.C7 = { value: shares, exceeded: Object.values(shares).some((v) => v > 0.1), blocking: false };
  }
  out.C9 = { value: lostOutside, exceeded: lostOutside > 0, blocking: false };
  return out;
}

/** Runs the schema-8 migration over a pre-existing schema-7 database holding `stored`. */
async function viaMigration(stored: readonly StoredSession[], today: string, demo: boolean) {
  open(7);
  for (const s of stored) insertV7(s);
  const before = historicalState();
  await migrate(wrapSqlite(sql), NOW);
  const after = historicalState();
  const events = await migrationEventsRepo.list();
  const sessions = await sessionsRepo.list({ isDemo: demo });
  const markers = demo ? [] : consistencyCheckDates(events);
  return {
    c1: c1(before, after),
    event: events.map((e) => ({ kind: e.kind, schemaVersion: e.schemaVersion, scoringVersion: e.scoringVersion, counts: e.counts })),
    sessions,
    before: buildAnalytics(qualifyAll(sessions), today, []),
    after: buildAnalytics(sessions, today, [], markers),
  };
}

const dayDate = (k: number) => addDays(FIXTURE_TODAY, k - (FIXTURE_DAYS - 1)) as string;
const dailyId = (k: number, task: AssessmentId) => `p-${dayDate(k)}-daily-${task}`;

function d4(): StoredSession[] {
  return personalSessions().map((s, i) => ({ ...s, scoringVersion: MATCHING_SCORING_VERSIONS[i % MATCHING_SCORING_VERSIONS.length]! }));
}
function d5(): { sessions: StoredSession[]; ids: Set<string> } {
  const ids = new Set(D5_DECLARED.map((d) => dailyId(d.day, d.task)));
  const sessions = personalSessions().map((s): StoredSession => {
    const d = D5_DECLARED.find((x) => dailyId(x.day, x.task) === s.id);
    return d ? { ...s, [d.field]: d.value } : s;
  });
  return { sessions, ids };
}
function d6(): { sessions: StoredSession[]; ids: Set<string> } {
  const ids = new Set(D6_DECLARED.map((d) => dailyId(d.day, d.task)));
  const sessions = personalSessions().map((s): StoredSession => {
    const d = D6_DECLARED.find((x) => dailyId(x.day, x.task) === s.id);
    if (!d) return s;
    const v = s.metrics[d.metric];
    if (v === undefined) throw new Error(`${s.id} has no ${d.metric}`);
    return { ...s, metrics: { ...s.metrics, [d.metric]: v + d.delta } };
  });
  return { sessions, ids };
}

describe('P0-4 evaluation: D1–D6 against C1–C9', () => {
  const results: Record<string, unknown> = {
    protocol: 'docs/PHASE5_P0-4_PROVENANCE.md revision 1 (sections 1–4 frozen)',
    scoringVersion: SCORING_VERSION,
    note: 'Generated by tests/evaluation/p0-4-evaluation.test.ts; synthetic data only.',
  };
  const blocking: string[] = [];
  const record = (id: string, value: Record<string, unknown> & { criteria: Record<string, { value: unknown; exceeded: boolean; blocking: boolean }> }) => {
    results[id] = value;
    for (const [c, r] of Object.entries(value.criteria)) if (r.exceeded && r.blocking) blocking.push(`${id} ${c}`);
  };

  it('D1: the stored demo through the migration', async () => {
    const demo = generateDemo(FIXTURE_TODAY);
    const r = await viaMigration(demo.sessions, FIXTURE_TODAY, true);
    const m = measure(r.sessions, r.before, r.after, demo.logs, NONE);
    record('D1', { c1: r.c1, migrationEvent: r.event, ...m, criteria: { C1: { value: r.c1, exceeded: r.c1.exceeded, blocking: true }, ...criteria(m, 'control', NONE) } });
  });

  it('D2: the personal fixture through the migration', async () => {
    const r = await viaMigration(personalSessions(), FIXTURE_TODAY, false);
    const m = measure(r.sessions, r.before, r.after, personalLogs(), NONE);
    record('D2', { c1: r.c1, migrationEvent: r.event, ...m, criteria: { C1: { value: r.c1, exceeded: r.c1.exceeded, blocking: true }, ...criteria(m, 'control', NONE) } });
  });

  it('D3: the personal fixture exported, parsed and restored', async () => {
    open(0);
    await migrate(wrapSqlite(sql), NOW);
    for (const s of personalSessions()) await sessionsRepo.save(s);
    for (const l of personalLogs()) await lifestyleRepo.upsert(l);
    const local = await sessionsRepo.list({ isDemo: false });
    const exported = await exportAll();
    const parsed = parseExport(JSON.stringify(exported));
    if (!parsed.ok) throw new Error(`D3 export did not parse: ${parsed.error}`);
    await restoreFromExport(parsed.data);
    const restored = await sessionsRepo.list({ isDemo: false });
    const logs = await lifestyleRepo.list({ isDemo: false });
    const before = buildAnalytics(local, FIXTURE_TODAY, []);
    const after = buildAnalytics(restored, FIXTURE_TODAY, []);
    const m = measure(restored, before, after, logs, NONE);
    const fieldsOtherThanProvenance = JSON.stringify(local.map(({ provenance: _p, ...s }) => s)) === JSON.stringify(restored.map(({ provenance: _p, ...s }) => s));
    record('D3', {
      importSummary: parsed.summary,
      localStates: [...new Set(local.map((s) => `${s.provenance}/${s.consistency}`))],
      restoredEqualsLocalApartFromProvenance: fieldsOtherThanProvenance,
      ...m,
      criteria: criteria(m, 'control', NONE),
    });
    expect(fieldsOtherThanProvenance).toBe(true);
  });

  it('D4: every matching historical scoring version through the migration', async () => {
    const stored = d4();
    const r = await viaMigration(stored, FIXTURE_TODAY, false);
    const m = measure(r.sessions, r.before, r.after, personalLogs(), NONE);
    const versions = [...new Set(stored.map((s) => s.scoringVersion))];
    record('D4', { versionsCovered: versions, c1: r.c1, migrationEvent: r.event, ...m, criteria: { C1: { value: r.c1, exceeded: r.c1.exceeded, blocking: true }, ...criteria(m, 'control', NONE) } });
    expect(versions).toEqual([...MATCHING_SCORING_VERSIONS]);
  });

  it('D5: declared unknown versions through the migration', async () => {
    const { sessions, ids } = d5();
    const r = await viaMigration(sessions, FIXTURE_TODAY, false);
    const declared = declaredOf(r.sessions, ids);
    const m = measure(r.sessions, r.before, r.after, personalLogs(), declared);
    record('D5', { c1: r.c1, migrationEvent: r.event, ...m, criteria: { C1: { value: r.c1, exceeded: r.c1.exceeded, blocking: true }, ...criteria(m, 'declared', declared) } });
  });

  it('D6 (database): declared altered metrics through the migration', async () => {
    const { sessions, ids } = d6();
    const r = await viaMigration(sessions, FIXTURE_TODAY, false);
    const declared = declaredOf(r.sessions, ids);
    const m = measure(r.sessions, r.before, r.after, personalLogs(), declared);
    record('D6-database', { c1: r.c1, migrationEvent: r.event, ...m, criteria: { C1: { value: r.c1, exceeded: r.c1.exceeded, blocking: true }, ...criteria(m, 'declared', declared) } });
  });

  it('D6 (import): the altered file is rejected and nothing existing changes', async () => {
    open(0);
    await migrate(wrapSqlite(sql), NOW);
    for (const s of personalSessions()) await sessionsRepo.save(s);
    for (const l of personalLogs()) await lifestyleRepo.upsert(l);
    const exported = (await exportAll()) as { sessions: StoredSession[] } & Record<string, unknown>;
    const { ids } = d6();
    const altered = {
      ...exported,
      sessions: exported.sessions.map((s) => {
        const d = D6_DECLARED.find((x) => dailyId(x.day, x.task) === s.id);
        return d ? { ...s, metrics: { ...s.metrics, [d.metric]: s.metrics[d.metric]! + d.delta } } : s;
      }),
    };
    // Which records the check catches, record by record (C4 for the import path).
    const caught = altered.sessions.filter((s) => checkConsistency({ ...s, trials: s.trials ?? [] }).state !== 'consistent').map((s) => s.id).sort();
    const before = dumpAllTables(sql);
    const parsed = parseExport(JSON.stringify(altered));
    const afterParse = dumpAllTables(sql);
    // The same data handed straight to restore, bypassing parseExport.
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
    const missed = [...ids].sort().filter((x) => !caught.includes(x));
    const extra = caught.filter((x) => !ids.has(x));
    record('D6-import', {
      parseResult: parsed.ok ? 'accepted' : parsed.error,
      restoreResult: restoreError,
      caught,
      existingTables: Object.fromEntries(Object.entries(before).map(([t, rows]) => [t, rows.length])),
      criteria: {
        C4: { value: { declared: ids.size, missed, extra }, exceeded: missed.length + extra.length > 0, blocking: true },
        C8: { value: { parseRejected: !parsed.ok, restoreRejected: restoreError === 'RestoreRejectedError', allTablesUnchanged: unchanged }, exceeded: parsed.ok || restoreError !== 'RestoreRejectedError' || !unchanged, blocking: true },
      },
    });
  });

  afterAll(() => {
    results.blockingDefects = blocking;
    const text = `${JSON.stringify(results, null, 1)}\n`;
    if (process.env.P0_4_WRITE === '1') {
      fs.mkdirSync(path.dirname(RESULTS), { recursive: true });
      fs.writeFileSync(RESULTS, text);
    }
  });

  it('pins the reported results and has no blocking defect', () => {
    // Runs last (Jest runs tests in order within a file).
    results.blockingDefects = blocking;
    expect(blocking).toEqual([]);
    if (process.env.P0_4_WRITE !== '1') {
      const pinned = JSON.parse(fs.readFileSync(RESULTS, 'utf8')) as unknown;
      expect(JSON.parse(JSON.stringify(results))).toEqual(pinned);
    }
  });
});
