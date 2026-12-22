/// <reference types="node" />
/**
 * Negative security tests for the backup import path (docs/SECURITY_AUDIT.md, F-05, F-06).
 * An export file is untrusted input: the user can be handed a crafted "backup".
 * Synthetic data only. The gaps F-05 and F-06 were closed on 2026-12-22.
 */
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { MAX_IMPORT_BYTES, parseExport } from '@/features/backup/parseExport';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { generateDemo } from '@/features/demo/generateDemo';
import { getDb } from '@/services/database/db';
import { migrate } from '@/services/database/migrations';
import { sessionsRepo } from '@/services/database/repositories';
import { restoreFromExport } from '@/services/database/restore';

jest.mock('@/services/database/db', () => ({ getDb: jest.fn() }));

const today = '2026-12-14';
const demo = generateDemo(today, 10);
const trial = {
  index: 0, practice: false, stimulus: 'go', expectsResponse: true, response: 'tap',
  onsetMs: 1000, responseMs: 1300, rtMs: 300, outcome: 'hit', flags: [],
};
const baseSession = () => ({ ...JSON.parse(JSON.stringify(demo.sessions[0])), id: 'sec-1', isDemo: false, trials: [{ ...trial }] });
const file = (extra: Record<string, unknown>) =>
  JSON.stringify({ format: 'mindindex-export', formatVersion: 1, sessions: [baseSession()], ...extra });
const withSession = (patch: Record<string, unknown>) =>
  JSON.stringify({ format: 'mindindex-export', formatVersion: 1, sessions: [{ ...baseSession(), ...patch }] });
const verdict = (text: string) => {
  const r = parseExport(text);
  return r.ok ? 'ok' : r.error;
};

let sql: DatabaseSync;
beforeEach(async () => {
  sql = new DatabaseSync(':memory:');
  const db = {
    execAsync: async (s: string) => sql.exec(s),
    getFirstAsync: async (s: string, ...p: SQLInputValue[]) => sql.prepare(s).get(...p) ?? null,
    getAllAsync: async (s: string, ...p: SQLInputValue[]) => sql.prepare(s).all(...p),
    runAsync: async (s: string, ...p: SQLInputValue[]) => sql.prepare(s).run(...p),
    withTransactionAsync: async (fn: () => Promise<void>) => {
      sql.exec('BEGIN');
      try {
        await fn();
        sql.exec('COMMIT');
      } catch (e) {
        sql.exec('ROLLBACK');
        throw e;
      }
    },
    prepareAsync: async (s: string) => {
      const stmt = sql.prepare(s);
      return { executeAsync: async (...p: SQLInputValue[]) => stmt.run(...p), finalizeAsync: async () => {} };
    },
  } as unknown as SQLiteDatabase;
  jest.mocked(getDb).mockResolvedValue(db);
  sql.exec('PRAGMA foreign_keys = ON');
  await migrate(db);
});
afterEach(() => sql.close());

describe('import rejects malformed or hostile files before any write', () => {
  it('accepts the synthetic baseline file (control)', () => {
    expect(verdict(file({}))).toBe('ok');
  });

  it.each([
    ['empty string', ''],
    ['JSON null', 'null'],
    ['JSON array', '[]'],
    ['number', '42'],
    ['truncated JSON', file({}).slice(0, -5)],
  ])('rejects %s', (_label, text) => {
    expect(verdict(text)).not.toBe('ok');
  });

  it('rejects an oversized file without parsing it', () => {
    const spy = jest.spyOn(JSON, 'parse');
    expect(verdict(' '.repeat(MAX_IMPORT_BYTES + 1))).toBe('too_large');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it.each([
    ['formatVersion as string', { formatVersion: '1' }],
    ['formatVersion NaN-like', { formatVersion: null }],
    ['formatVersion huge', { formatVersion: Number.MAX_SAFE_INTEGER + 2 }],
    ['negative formatVersion', { formatVersion: -1 }],
  ])('rejects %s', (_label, patch) => {
    expect(verdict(file(patch))).not.toBe('ok');
  });

  it('rejects too many records in one list', () => {
    const many = Array.from({ length: 50_001 }, () => null);
    expect(verdict(file({ lifestyleLogs: many }))).toBe('invalid_records');
  });

  it.each([
    ['demo flag', { isDemo: true }],
    ['raw demo column', { is_demo: 1 }],
  ])('rejects demo records smuggled in as personal data (%s)', (_label, patch) => {
    expect(verdict(withSession(patch))).toBe('demo_records');
  });

  it.each([
    ['unknown task id', { assessmentId: 'shell_exec' }],
    ['unknown status', { status: 'admin' }],
    ['unknown quality', { quality: 'perfect' }],
    ['non-finite metric', { metrics: { median_rt_ms: 'Infinity' } }],
    ['metric as object', { metrics: { median_rt_ms: { $gt: 0 } } }],
    ['bad local date', { localDate: "2026-12-14'; DROP TABLE assessment_sessions; --" }],
    ['id too long', { id: 'x'.repeat(10_001) }],
    ['device as array', { device: [] }],
    ['negative time limit', { timeLimitMs: -1 }],
    ['duplicate trial index', { trials: [trial, trial] }],
    ['negative trial index', { trials: [{ ...trial, index: -1 }] }],
    ['flags not an array', { trials: [{ ...trial, flags: 'interrupted' }] }],
  ])('rejects a session with %s', (_label, patch) => {
    expect(verdict(withSession(patch))).toBe('invalid_records');
  });

  it('rejects duplicate session ids (would otherwise overwrite rows)', () => {
    const s = baseSession();
    expect(verdict(JSON.stringify({ format: 'mindindex-export', formatVersion: 1, sessions: [s, s] }))).toBe('invalid_records');
  });

  it('does not let __proto__ keys pollute Object.prototype', () => {
    const text = withSession({}).replace('"metrics":{', '"metrics":{"__proto__":{"polluted":1},');
    parseExport(text);
    parseExport('{"__proto__":{"polluted":1},"format":"mindindex-export","formatVersion":1}');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('restore keeps hostile strings as data', () => {
  it('stores SQL metacharacters literally and leaves the schema intact', async () => {
    const hostile = "x'); DROP TABLE assessment_sessions; --";
    const r = parseExport(withSession({ id: hostile, variant: hostile, assessmentVersion: hostile }));
    if (!r.ok) throw new Error(r.error);
    await restoreFromExport(r.data);
    const rows = await sessionsRepo.list({ isDemo: false });
    expect(rows.map((s) => s.id)).toEqual([hostile]);
    expect(sql.prepare("SELECT name FROM sqlite_master WHERE name = 'assessment_sessions'").get()).toBeDefined();
  });

  it('a crafted but schema-valid file does not crash analytics on read', async () => {
    const r = parseExport(
      withSession({
        device: { ...baseSession().device, model: '<script>', installId: '../../etc' },
        localHour: 23,
        utcOffsetMin: -840,
        metrics: { median_rt: -1e300, unknown_metric: 1e300 },
        trials: [{ ...trial, rtMs: -1e300, onsetMs: 1e300, flags: ['interrupted', 'interrupted'] }],
      }),
    );
    if (!r.ok) throw new Error(r.detail);
    await restoreFromExport(r.data);
    const sessions = await sessionsRepo.list({ isDemo: false });
    expect(() => buildAnalytics(sessions, today)).not.toThrow();
  });
});

describe('nested fields are checked (F-05, F-06)', () => {
  // PRIVACY.md: the personal question is "one optional preset id, no free text".
  it('F-05: rejects a free-text research question from an import file', () => {
    expect(verdict(file({ researchQuestion: 'Free text written by someone else' }))).not.toBe('ok');
  });

  it('F-05: rejects an oversized research question (5 MB string)', () => {
    expect(verdict(file({ researchQuestion: 'q'.repeat(5 * 1024 * 1024) }))).toBe('invalid_records');
  });

  it('F-05: keeps preset ids, also retired ones from older files', () => {
    for (const id of ['video', 'retired_question', null]) {
      const r = parseExport(file({ researchQuestion: id }));
      expect(r.ok && r.data.researchQuestion).toBe(id);
    }
  });

  it('F-06: rejects a trial outcome outside the known set', () => {
    expect(verdict(withSession({ trials: [{ ...trial, outcome: 'not-an-outcome' }] }))).toBe('invalid_records');
  });

  it('F-06: rejects non-string trial flags', () => {
    expect(verdict(withSession({ trials: [{ ...trial, flags: [1, null, {}] }] }))).toBe('invalid_records');
  });

  it('F-06: rejects an out-of-range local hour or UTC offset', () => {
    for (const localHour of [1e9, 24, -1, 8.5]) expect(verdict(withSession({ localHour }))).toBe('invalid_records');
    for (const utcOffsetMin of [841, -841]) expect(verdict(withSession({ utcOffsetMin }))).toBe('invalid_records');
  });

  it('F-06: rejects timestamps that are not ISO-8601', () => {
    expect(verdict(withSession({ startedAtUtc: 'yesterday-ish' }))).toBe('invalid_records');
  });

  it('F-06: rejects device/timing objects without the expected shape', () => {
    expect(verdict(withSession({ device: { installId: { nested: true } }, timing: { quality: 42 } }))).toBe('invalid_records');
    expect(verdict(withSession({ device: {} }))).toBe('invalid_records');
    expect(verdict(withSession({ timing: {} }))).toBe('invalid_records');
    expect(verdict(withSession({ timing: { ...baseSession().timing, longFrameRatio: 2 } }))).toBe('invalid_records');
    expect(verdict(withSession({}))).toBe('ok');
    expect(verdict(withSession({ device: { ...baseSession().device, osVersion: '', model: null } }))).toBe('ok');
  });
});
