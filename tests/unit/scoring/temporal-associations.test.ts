import { describe, expect, it } from '@jest/globals';
import fc from 'fast-check';

import {
  addDays,
  analyzeAssociations,
  localDateToDayNumber,
  type AssociationDay,
} from '@/core/scoring-engine';
import {
  analyzeTemporalAssociations,
  buildLaggedPairs,
  calendarLag1Autocorrelation,
  isValidWindow,
  SHORT_VIDEO_WINDOWS,
  TEMPORAL_ANALYSIS_VERSION,
  TEMPORAL_FAMILY,
  type ExposureWindow,
  type TemporalTest,
} from '@/core/scoring-engine/temporal-associations';
import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { benjaminiHochberg, benjaminiYekutieli } from '@/core/statistics';

import { simulateDays } from '../../helpers/temporalSim';

// Every property in this file draws the same cases on every run (reproducible CI).
fc.configureGlobal({ seed: 20261219 });

const today = '2026-12-18';
const W = (id: string): ExposureWindow => SHORT_VIDEO_WINDOWS.find((w) => w.id === id)!;
const prevDay = W('prev_day');
const prior3 = W('prior_3_days');
const prior7 = W('prior_7_days');
const reaction = (d: AssociationDay) => d.domainZ.reaction;

function day(date: string, video: number | null | undefined, z: number | null | undefined): AssociationDay {
  return { localDate: date, lifestyle: video === undefined ? {} : { shortVideoMin: video }, domainZ: z === undefined ? {} : { reaction: z } };
}

/** Consecutive days ending `today`, with video v(i) and outcome z(i) for i = 0 … n−1. */
function series(n: number, v: (i: number) => number | null, z: (i: number) => number | null, end = today): AssociationDay[] {
  return Array.from({ length: n }, (_, i) => day(addDays(end, i - (n - 1))!, v(i), z(i)));
}

/**
 * Reference implementation for the property test, written without the module's helpers: dates
 * are handled as strings and Date.UTC, rows are filtered and de-duplicated in input order, and
 * windows are looked up by date label.
 */
const REF_DAY_MS = 86_400_000;
function refDayNum(date: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(ms).toISOString().slice(0, 10) === date ? ms / REF_DAY_MS : null;
}
function refAddDays(date: string, k: number): string {
  return new Date(refDayNum(date)! * REF_DAY_MS + k * REF_DAY_MS).toISOString().slice(0, 10);
}
function referencePairs(days: readonly AssociationDay[], todayLabel: string, w: ExposureWindow) {
  const byDate = new Map<string, AssociationDay>();
  for (const d of days) {
    if (refDayNum(d.localDate) === null || d.localDate > todayLabel || byDate.has(d.localDate)) continue;
    byDate.set(d.localDate, d);
  }
  const video = (date: string) => {
    const v = byDate.get(date)?.lifestyle.shortVideoMin;
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
  };
  const pairs: { dayNum: number; x: number; y: number }[] = [];
  let outcomeDays = 0;
  let incomplete = 0;
  for (const date of [...byDate.keys()].sort()) {
    const y = byDate.get(date)!.domainZ.reaction;
    if (typeof y !== 'number' || !Number.isFinite(y)) continue;
    outcomeDays++;
    const values: number[] = [];
    for (let k = w.fromDaysBefore; k <= w.toDaysBefore; k++) {
      const v = video(refAddDays(date, -k));
      if (v !== null) values.push(v);
    }
    if (values.length !== w.toDaysBefore - w.fromDaysBefore + 1) {
      incomplete++;
      continue;
    }
    pairs.push({ dayNum: refDayNum(date)!, x: values.reduce((a, b) => a + b, 0) / values.length, y });
  }
  return { pairs, outcomeDays, incomplete };
}

describe('predefined family', () => {
  it('is short-form video × {previous day, prior 3 days, prior 7 days} × 4 domains, all strictly before the outcome day', () => {
    expect(SHORT_VIDEO_WINDOWS.map((w) => [w.id, w.fromDaysBefore, w.toDaysBefore, w.role])).toEqual([
      ['prev_day', 1, 1, 'primary'],
      ['prior_3_days', 1, 3, 'supplementary'],
      ['prior_7_days', 1, 7, 'supplementary'],
    ]);
    expect(TEMPORAL_FAMILY).toHaveLength(12);
    expect(new Set(TEMPORAL_FAMILY.map((f) => `${f.window.id}:${f.domain}`)).size).toBe(12);
    for (const f of TEMPORAL_FAMILY) {
      expect(f.exposure).toBe('shortVideoMin');
      expect(f.window.fromDaysBefore).toBeGreaterThanOrEqual(1);
      expect(DOMAIN_IDS).toContain(f.domain);
    }
    expect(Object.isFrozen(TEMPORAL_FAMILY)).toBe(true);
    expect(Object.isFrozen(SHORT_VIDEO_WINDOWS[0])).toBe(true);
    expect(TEMPORAL_ANALYSIS_VERSION).toBe('temporal-0.1.0');
  });

  it('rejects windows that include the outcome day, run backwards or are not whole days', () => {
    expect(isValidWindow({ id: 'same_day', fromDaysBefore: 0, toDaysBefore: 0, role: 'supplementary' })).toBe(false);
    expect(isValidWindow({ id: 'future', fromDaysBefore: -1, toDaysBefore: 1, role: 'supplementary' })).toBe(false);
    expect(isValidWindow({ id: 'backwards', fromDaysBefore: 3, toDaysBefore: 1, role: 'supplementary' })).toBe(false);
    expect(isValidWindow({ id: 'half', fromDaysBefore: 1, toDaysBefore: 1.5, role: 'supplementary' })).toBe(false);
    expect(buildLaggedPairs([], today, 'shortVideoMin', { id: 'same_day', fromDaysBefore: 0, toDaysBefore: 0, role: 'primary' }, reaction)).toBeNull();
    const bad: TemporalTest[] = [{ exposure: 'shortVideoMin', window: { id: 'x', fromDaysBefore: 0, toDaysBefore: 2, role: 'supplementary' }, domain: 'reaction' }];
    expect(analyzeTemporalAssociations([], today, undefined, bad).status).toBe('invalid_today');
  });
});

describe('buildLaggedPairs: exact calendar alignment', () => {
  it('pairs the outcome on D with the exposure on D − 1, by date and not by position', () => {
    const days = [
      day('2026-12-10', 30, 0.1),
      day('2026-12-11', 40, 0.2),
      day('2026-12-12', 50, 0.3),
    ];
    const p = buildLaggedPairs(days, today, 'shortVideoMin', prevDay, reaction)!;
    expect(p.x).toEqual([30, 40]);
    expect(p.y).toEqual([0.2, 0.3]);
    expect(p.t).toEqual([localDateToDayNumber('2026-12-11'), localDateToDayNumber('2026-12-12')]);
    expect(p.outcomeDays).toBe(3);
    expect(p.incompleteWindows).toBe(1);
  });

  it('drops an outcome whose previous day is missing instead of pairing it with an older day', () => {
    // 2026-12-11 has no row at all and 2026-12-13 has no video: neither gap is bridged, so the
    // outcomes on 12-12 and 12-14 are dropped (not paired with 12-10 or 12-12).
    const days = [day('2026-12-10', 30, 0.1), day('2026-12-12', 50, 0.3), day('2026-12-13', null, 0.4), day('2026-12-14', 70, 0.5)];
    const p = buildLaggedPairs(days, today, 'shortVideoMin', prevDay, reaction)!;
    expect(p.x).toEqual([50]);
    expect(p.y).toEqual([0.4]);
    expect(p.outcomeDays).toBe(4);
    expect(p.incompleteWindows).toBe(3);
    // With 12-11 recorded (video only), the outcome on 12-12 gains its pair.
    const filled = [...days, day('2026-12-11', 40, null)];
    const q = buildLaggedPairs(filled, today, 'shortVideoMin', prevDay, reaction)!;
    expect(q.x).toEqual([40, 50]);
    expect(q.y).toEqual([0.3, 0.4]);
  });

  it('averages a 3-day window only when all three days are recorded; zero minutes is a value', () => {
    const days = series(6, (i) => [10, 0, 20, null, 30, 60][i]!, (i) => i / 10);
    const p = buildLaggedPairs(days, today, 'shortVideoMin', prior3, reaction)!;
    // Outcome i uses days i−3, i−2, i−1. Only i = 3 has a complete window (10, 0, 20).
    expect(p.x).toEqual([10]);
    expect(p.y).toEqual([0.3]);
    expect(p.incompleteWindows).toBe(5);
  });

  it('ignores rows dated after today, invalid dates, ineligible values and later duplicates', () => {
    const days = [
      day('2026-12-17', 40, 0.1),
      day('2026-12-18', 50, 0.2),
      day('2026-12-19', 60, 0.3), // after today: neither exposure nor outcome
      day('2026-12-20', 70, 0.4),
      day('2026-02-30', 80, 0.5), // impossible date
      day('2026-12-17', 999, 9), // duplicate: the first row of the date wins
      day('2026-12-16', Number.NaN, 0), // ineligible exposure
    ];
    const p = buildLaggedPairs(days, today, 'shortVideoMin', prevDay, reaction)!;
    expect(p.x).toEqual([40]);
    expect(p.y).toEqual([0.2]);
    expect(p.outcomeDays).toBe(3);
  });

  it('is unaffected by input order and by DST changes', () => {
    const days = series(10, (i) => 10 * i, (i) => i, '2026-03-31');
    const shuffled = [...days].reverse();
    expect(buildLaggedPairs(shuffled, today, 'shortVideoMin', prevDay, reaction)).toEqual(
      buildLaggedPairs(days, today, 'shortVideoMin', prevDay, reaction),
    );
    const p = buildLaggedPairs(days, today, 'shortVideoMin', prevDay, reaction)!;
    // Across 2026-03-29 every outcome still pairs with the label one day earlier.
    p.x.forEach((x, i) => expect(x).toBe(10 * (p.y[i]! - 1)));
  });

  it('never uses exposure from the outcome day or later (property)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.option(fc.integer({ min: 0, max: 300 }), { nil: null }), { minLength: 20, maxLength: 40 }),
        fc.array(fc.option(fc.double({ min: -3, max: 3, noNaN: true }), { nil: null }), { minLength: 40, maxLength: 40 }),
        fc.integer({ min: 0, max: 39 }),
        fc.array(fc.integer({ min: 0, max: 300 }), { minLength: 40, maxLength: 40 }),
        (videos, zs, cut, replacement) => {
          const n = videos.length;
          const days = series(n, (i) => videos[i] ?? null, (i) => zs[i] ?? null);
          // Change every exposure on or after day `cut`, and every outcome after it.
          const changed = series(
            n,
            (i) => (i >= cut ? replacement[i]! : videos[i] ?? null),
            (i) => (i > cut ? 0 : zs[i] ?? null),
          );
          for (const w of SHORT_VIDEO_WINDOWS) {
            const a = buildLaggedPairs(days, today, 'shortVideoMin', w, reaction)!;
            const b = buildLaggedPairs(changed, today, 'shortVideoMin', w, reaction)!;
            const cutDay = localDateToDayNumber(addDays(today, cut - (n - 1))!)!;
            const upTo = (p: typeof a) => p.t.map((t, i) => [t, p.x[i], p.y[i]]).filter(([t]) => t! <= cutDay);
            expect(upTo(b)).toEqual(upTo(a));
          }
        },
      ),
      { numRuns: 60 },
    );
  });

  it('matches an independently written reference on the whole pair set (property)', () => {
    const pairsSeen: Record<string, number> = {};
    let incompleteSeen = 0;
    const value = fc.oneof(
      { weight: 8, arbitrary: fc.integer({ min: 0, max: 300 }) },
      { weight: 1, arbitrary: fc.constant(null) },
      { weight: 1, arbitrary: fc.constant(Number.NaN) },
      { weight: 1, arbitrary: fc.constant(undefined) },
    );
    const z = fc.option(fc.double({ min: -3, max: 3, noNaN: true }), { nil: null, freq: 6 });
    // A dense run of consecutive days (so 3- and 7-day windows complete) plus noise rows:
    // duplicates of those dates, future dates and an impossible date. All rows are shuffled, so
    // which duplicate comes first is random too.
    const base = fc.array(fc.record({ video: value, z }), { minLength: 10, maxLength: 35 });
    const extra = fc.array(
      fc.record({
        offset: fc.integer({ min: -36, max: 3 }),
        video: value,
        z,
        bad: fc.integer({ min: 0, max: 9 }).map((k) => k === 0),
      }),
      { maxLength: 12 },
    );
    fc.assert(
      fc.property(base, extra, fc.array(fc.nat(), { minLength: 50, maxLength: 50 }), (core, noise, keys) => {
        const rows = [
          ...core.map((r, i) => day(refAddDays(today, i - (core.length - 1)), r.video, r.z)),
          ...noise.map((r) => day(r.bad ? '2026-02-30' : refAddDays(today, r.offset), r.video, r.z)),
        ];
        const days = rows
          .map((d, i) => ({ d, k: keys[i % keys.length]! }))
          .sort((a, b) => a.k - b.k)
          .map((r) => r.d);
        for (const w of SHORT_VIDEO_WINDOWS) {
          const got = buildLaggedPairs(days, today, 'shortVideoMin', w, reaction)!;
          const want = referencePairs(days, today, w);
          expect(got.t.map((t, i) => ({ dayNum: t, x: got.x[i], y: got.y[i] }))).toEqual(want.pairs);
          expect(got.outcomeDays).toBe(want.outcomeDays);
          expect(got.incompleteWindows).toBe(want.incomplete);
          pairsSeen[w.id] = (pairsSeen[w.id] ?? 0) + want.pairs.length;
          incompleteSeen += want.incomplete;
        }
      }),
      { numRuns: 150 },
    );
    // Not vacuous: every window forms many pairs and many incomplete windows are dropped.
    // Measured with the fixed seed: 1641, 739 and 174 pairs; 5300 incomplete windows.
    expect(pairsSeen.prev_day).toBeGreaterThan(1000);
    expect(pairsSeen.prior_3_days).toBeGreaterThan(400);
    expect(pairsSeen.prior_7_days).toBeGreaterThan(100);
    expect(incompleteSeen).toBeGreaterThan(2500);
  });
});

describe('analyzeTemporalAssociations', () => {
  const strong = simulateDays({
    days: 60, seed: 7, phiX: 0, phiY: 0, beta: -1, effectWindow: { from: 1, to: 1 }, missX: 0.1, missY: 0.1, today,
  });

  it('reports every member of the family, adjusted together with untested members counted as p = 1', () => {
    const a = analyzeTemporalAssociations(strong, today);
    expect(a.status).toBe('ok');
    expect(a.familySize).toBe(12);
    expect(a.inference).toBe('independence_t_approximation');
    expect(a.rows.map((r) => `${r.windowId}:${r.domain}`)).toEqual(TEMPORAL_FAMILY.map((f) => `${f.window.id}:${f.domain}`));
    // The simulation has only a reaction outcome: the other three domains have no pairs.
    const tested = a.rows.filter((r) => r.status === 'tested');
    expect(tested.map((r) => r.domain)).toEqual(['reaction', 'reaction', 'reaction']);
    for (const r of a.rows) if (r.status === 'untested') expect(r).toMatchObject({ reason: 'insufficient_pairs', n: 0 });
    const ps = a.rows.map((r) => (r.status === 'tested' ? r.p : Number.NaN));
    const bh = benjaminiHochberg(ps);
    const by = benjaminiYekutieli(ps);
    a.rows.forEach((r, i) => {
      if (r.status !== 'tested') return;
      expect(r.q).toBe(bh[i]);
      expect(r.qBY).toBe(by[i]);
      expect(r.qBY).toBeGreaterThanOrEqual(r.q);
    });
  });

  it('finds a strong simulated previous-day effect with the right sign', () => {
    const a = analyzeTemporalAssociations(strong, today);
    const r = a.rows.find((x) => x.windowId === 'prev_day' && x.domain === 'reaction')!;
    expect(r.status).toBe('tested');
    if (r.status !== 'tested') return;
    expect(r.n).toBeGreaterThanOrEqual(40);
    expect(r.direction).toBe('negative');
    expect(r.rho).toBeLessThanOrEqual(-0.5);
    expect(r.meetsExploratoryCriteria).toBe(true);
    expect(r.n + r.incompleteWindows).toBe(r.outcomeDays);
  });

  it('returns insufficient_pairs below 14 pairs and no_variation for constant exposure', () => {
    const few = series(14, (i) => 10 * i, (i) => i % 3);
    const r1 = analyzeTemporalAssociations(few, today).rows.find((x) => x.windowId === 'prev_day' && x.domain === 'reaction')!;
    // 14 days give 13 previous-day pairs.
    expect(r1).toMatchObject({ status: 'untested', reason: 'insufficient_pairs', n: 13 });
    const flat = series(30, () => 45, (i) => Math.sin(i));
    const r2 = analyzeTemporalAssociations(flat, today).rows.find((x) => x.windowId === 'prev_day' && x.domain === 'reaction')!;
    expect(r2).toMatchObject({ status: 'untested', reason: 'no_variation', n: 29 });
  });

  it('returns invalid_today for an invalid reference date', () => {
    expect(analyzeTemporalAssociations(strong, '2026-02-30')).toMatchObject({ status: 'invalid_today', rows: [] });
  });

  it('is deterministic and leaves the production association output unchanged', () => {
    const before = JSON.stringify(analyzeAssociations(strong));
    const a = analyzeTemporalAssociations(strong, today);
    const b = analyzeTemporalAssociations([...strong].reverse(), today);
    expect(b).toEqual(a);
    expect(JSON.stringify(analyzeAssociations(strong))).toBe(before);
  });

  it('reports calendar-exact lag-1 autocorrelation diagnostics', () => {
    expect(calendarLag1Autocorrelation([1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5]).pairs).toBe(5);
    expect(calendarLag1Autocorrelation([1, 2, 3, 4, 5, 6], [0, 2, 4, 6, 8, 10])).toEqual({ r: null, pairs: 0 });
    const persistent = simulateDays({
      days: 60, seed: 11, phiX: 0.8, phiY: 0.8, beta: 0, effectWindow: { from: 1, to: 1 }, missX: 0, missY: 0, today,
    });
    const r = analyzeTemporalAssociations(persistent, today).rows.find((x) => x.windowId === 'prev_day' && x.domain === 'reaction')!;
    expect(r.status).toBe('tested');
    if (r.status !== 'tested') return;
    expect(r.diagnostics.exposureLag1.pairs).toBeGreaterThanOrEqual(50);
    expect(r.diagnostics.exposureLag1.r!).toBeGreaterThan(0.4);
    expect(r.diagnostics.outcomeLag1.r!).toBeGreaterThan(0.4);
  });
});

describe('calibration on fixed simulated seeds (deterministic)', () => {
  function rejectRate(window: ExposureWindow, phi: number, beta: number, reps: number) {
    const family: TemporalTest[] = [{ exposure: 'shortVideoMin', window, domain: 'reaction' }];
    let tested = 0;
    let rejected = 0;
    for (let rep = 0; rep < reps; rep++) {
      const data = simulateDays({
        days: 60, seed: 50_000 + rep, phiX: phi, phiY: phi, beta,
        effectWindow: { from: window.fromDaysBefore, to: window.toDaysBefore }, missX: 0, missY: 0, today,
      });
      const r = analyzeTemporalAssociations(data, today, undefined, family).rows[0]!;
      if (r.status !== 'tested') continue;
      tested++;
      if (r.p < 0.05) rejected++;
    }
    return { tested, rate: rejected / Math.max(1, tested) };
  }

  it('holds the nominal 5% level under a null effect with independent days', () => {
    const { tested, rate } = rejectRate(prevDay, 0, 0, 400);
    expect(tested).toBe(400);
    // 0.05 ± 3.3 binomial SE for 400 tests.
    expect(rate).toBeGreaterThan(0.014);
    expect(rate).toBeLessThan(0.086);
  });

  it('detects a known previous-day effect more often than the null', () => {
    const { rate } = rejectRate(prevDay, 0, 0.3, 200);
    expect(rate).toBeGreaterThan(0.3);
  });

  it('is anti-conservative under autocorrelation: the known limitation that Phase 2 must address', () => {
    // AR(1) φ = 0.5 in exposure and outcome, 7-day window, null effect.
    const { tested, rate } = rejectRate(prior7, 0.5, 0, 300);
    expect(tested).toBe(300);
    expect(rate).toBeGreaterThan(0.1);
  });
});

describe('prototype isolation', () => {
  it('is not imported by any screen, feature or service', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('node:fs') as typeof import('node:fs');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('node:path') as typeof import('node:path');
    const root = path.resolve(__dirname, '../../../src');
    const names = /temporal-associations|analyzeTemporalAssociations|buildLaggedPairs|TEMPORAL_FAMILY|SHORT_VIDEO_WINDOWS/;
    const offenders: string[] = [];
    let scanned = 0;
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) {
          scanned++;
          const rel = path.relative(root, full);
          if (rel === path.join('core', 'scoring-engine', 'temporal-associations.ts')) continue;
          if (rel === path.join('core', 'scoring-engine', 'index.ts')) continue;
          if (names.test(fs.readFileSync(full, 'utf8'))) offenders.push(rel);
        }
      }
    };
    walk(root);
    expect(scanned).toBeGreaterThan(100);
    expect(offenders).toEqual([]);
  });
});
