/**
 * Deterministic correctness tests for the Phase 3.1 multivariable prototype, protocol v2
 * (docs/STATISTICAL_ENGINE_PHASE3_1.md). Statistical performance is measured by the opt-in
 * validation runner, not here.
 */
import fs from 'node:fs';
import path from 'node:path';

import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import {
  analyzeMultivariable,
  analyzeMultivariableV2,
  buildV2Samples,
  consolidateDays,
  exposureValidity,
  fitModelW,
  isWeekendDay,
  MULTIVARIABLE_MODELS,
  MULTIVARIABLE_PARAMETERS,
  MULTIVARIABLE_V2_PARAMETERS,
  MULTIVARIABLE_V2_PROTOCOL,
  MULTIVARIABLE_V2_VERSION,
  MULTIVARIABLE_VERSION,
  SCORING_VERSION,
  type AssociationDay,
  type MultivariableV2Parameters,
  type MultivariableV2Result,
} from '@/core/scoring-engine';
import { localDateToDayNumber } from '@/core/scoring-engine/dates';
import { benjaminiHochberg, benjaminiYekutieli, mulberry32, normalGenerator, simulateCalendarAr1 } from '@/core/statistics';
import { addDays } from '@/utils/time';

const TODAY = '2026-12-18';
const FAST: MultivariableV2Parameters = { ...MULTIVARIABLE_V2_PARAMETERS, minObservations: 30, replicates: 99 };
const M1 = MULTIVARIABLE_MODELS.find((m) => m.id === 'M1')!;

interface Gen {
  n: number;
  seed: number;
  beta?: number;
  phi?: number;
  /** Multiplies the noise SD by (1 + hetero·|x − 45|/30). */
  hetero?: number;
  screen?: boolean;
}

/** Small structural generator for unit tests (independent of the validation simulator). */
function makeDays({ n, seed, beta = 0, phi = 0.3, hetero = 0, screen = false }: Gen): AssociationDay[] {
  const normal = normalGenerator(mulberry32(seed));
  const total = n + 1;
  const t = Array.from({ length: total }, (_, i) => i);
  const s = simulateCalendarAr1(t, 0.4, 1, normal);
  const r = simulateCalendarAr1(t, 0.5, 1, normal);
  const w = simulateCalendarAr1(t, 0.3, 1, normal);
  const nu = simulateCalendarAr1(t, 0.3, 1, normal);
  const start = addDays(TODAY, -(total - 1))!;
  const dates = t.map((i) => addDays(start, i)!);
  const weekend = dates.map((d) => (isWeekendDay(localDateToDayNumber(d)!) ? 1 : 0));
  const video = t.map((i) => Math.round(Math.max(0, 45 + 30 * (0.4 * (weekend[i]! - 2 / 7) + nu[i]!)) / 15) * 15);
  const noise = DOMAIN_IDS.map(() => simulateCalendarAr1(t, phi, 1, normal));
  return t.map((i) => {
    const domainZ: Partial<Record<DomainId, number | null>> = {};
    DOMAIN_IDS.forEach((k, j) => {
      if (i === 0) {
        domainZ[k] = null;
        return;
      }
      const sd = 1 + (hetero * Math.abs(video[i - 1]! - 45)) / 30;
      const y = (beta * (video[i - 1]! - 45)) / 30 + sd * noise[j]![i]!;
      domainZ[k] = Math.round(Math.max(-4, Math.min(4, y)) * 100) / 100;
    });
    return {
      localDate: dates[i]!,
      lifestyle: {
        shortVideoMin: video[i]!,
        sleepHours: Math.round((7 + 0.9 * s[i]!) * 2) / 2,
        stress: Math.max(0, Math.min(10, Math.round(4 + 1.8 * r[i]!))),
        workHours: Math.max(0, Math.round((5 + 2 * w[i]!) * 2) / 2),
        ...(screen ? { screenTimeMin: video[i]! + 120 } : {}),
      },
      domainZ,
    };
  });
}

const primaryOf = (res: readonly MultivariableV2Result[], domain: DomainId) =>
  res.find((r) => r.role === 'primary' && r.outcome === domain)!;

describe('duplicate dates (protocol v2 §1)', () => {
  const todayNum = localDateToDayNumber(TODAY)!;
  const d = (lifestyle: AssociationDay['lifestyle'], domainZ: AssociationDay['domainZ'] = {}): AssociationDay => ({
    localDate: '2026-12-10',
    lifestyle,
    domainZ,
  });

  it('merges equal values, treats null as absent and never as a conflict', () => {
    const { byDay, conflicts } = consolidateDays(
      [d({ shortVideoMin: 30, sleepHours: null }, { reaction: 0.5 }), d({ shortVideoMin: 30, sleepHours: 7 }, { reaction: null })],
      todayNum,
    );
    const day = byDay.get(localDateToDayNumber('2026-12-10')!)!;
    expect(day.lifestyle).toEqual({ shortVideoMin: 30, sleepHours: 7 });
    expect(day.domainZ).toEqual({ reaction: 0.5 });
    expect(conflicts).toEqual([]);
  });

  it('turns a conflicting field into missing and lists it, leaving other fields intact', () => {
    const { byDay, conflicts } = consolidateDays(
      [d({ shortVideoMin: 30, sleepHours: 7 }, { reaction: 0.5 }), d({ shortVideoMin: 60, sleepHours: 7 }, { reaction: 0.6 })],
      todayNum,
    );
    const day = byDay.get(localDateToDayNumber('2026-12-10')!)!;
    expect(day.lifestyle).toEqual({ sleepHours: 7 });
    expect(day.domainZ).toEqual({});
    expect(conflicts).toEqual([
      { date: '2026-12-10', field: 'domainZ.reaction' },
      { date: '2026-12-10', field: 'lifestyle.shortVideoMin' },
    ]);
  });

  it('applies eligibility before comparing (a legacy out-of-scale rating is absent, not a conflict)', () => {
    const { byDay, conflicts } = consolidateDays([d({ stress: 4 }), d({ stress: 4.5 })], todayNum);
    expect(byDay.get(localDateToDayNumber('2026-12-10')!)!.lifestyle).toEqual({ stress: 4 });
    expect(conflicts).toEqual([]);
  });

  it('gives the same analysis whatever the order of the input rows', () => {
    const days = makeDays({ n: 60, seed: 3 });
    const dup = days.map((x, i) =>
      i % 11 === 5 ? { ...x, lifestyle: { ...x.lifestyle, shortVideoMin: (x.lifestyle.shortVideoMin ?? 0) + 15 } } : x,
    );
    const rows = [...days, ...dup.filter((_, i) => i % 11 === 5)];
    const shuffled = [...rows].reverse();
    const a = analyzeMultivariableV2(rows, TODAY, FAST, { domains: ['reaction'], comparison: false })!;
    const b = analyzeMultivariableV2(shuffled, TODAY, FAST, { domains: ['reaction'], comparison: false })!;
    expect(b).toEqual(a);
    expect(a.results[0]!.sample.conflicts.length).toBeGreaterThan(0);
    expect(a.results[0]!.sample.conflicts.every((c) => c.field === 'lifestyle.shortVideoMin')).toBe(true);
  });

  it('v1 kept the first duplicate (order-dependent); v2 does not', () => {
    const base = makeDays({ n: 60, seed: 4 });
    const i = 30;
    const alt = { ...base[i]!, lifestyle: { ...base[i]!.lifestyle, shortVideoMin: 300 } };
    const p = { ...MULTIVARIABLE_PARAMETERS, minObservations: 30, replicates: 99 };
    const v1a = analyzeMultivariable([...base, alt], TODAY, p, { domains: ['reaction'] })!;
    const v1b = analyzeMultivariable([alt, ...base], TODAY, p, { domains: ['reaction'] })!;
    expect(v1a.results[1]!.estimate?.perMinute).not.toEqual(v1b.results[1]!.estimate?.perMinute);
  });
});

describe('entry validity (D-041, §3.1)', () => {
  const v = (lifestyle: Record<string, number>) => exposureValidity({ lifestyle, domainZ: {} });

  it('uses the app rules with exact minutes', () => {
    expect(v({ shortVideoMin: 720 })).toBeNull();
    expect(v({ shortVideoMin: 721 })).toBe('ceiling');
    expect(v({ shortVideoMin: -15 })).toBe('ceiling');
    expect(v({ shortVideoMin: 200, screenTimeMin: 200 })).toBeNull();
    expect(v({ shortVideoMin: 210, screenTimeMin: 200 })).toBe('screen_time');
    expect(v({ shortVideoMin: 600, sleepHours: 14 })).toBeNull();
    expect(v({ shortVideoMin: 601, sleepHours: 14 })).toBe('day_length');
    expect(v({ screenTimeMin: 10 })).toBeNull();
  });

  it('refuses the analysis and lists the dates instead of deleting the day', () => {
    const days = makeDays({ n: 60, seed: 5, screen: true });
    const bad = days.map((x, i) => (i === 20 ? { ...x, lifestyle: { ...x.lifestyle, screenTimeMin: 0 } } : x));
    const res = primaryOf(analyzeMultivariableV2(bad, TODAY, FAST, { domains: ['reaction'], comparison: false })!.results, 'reaction');
    expect(res.computation).toBe('refused');
    expect(res.reasons).toEqual(['invalid_exposure_entry']);
    expect(res.sample.invalidExposure).toEqual(
      days[20]!.lifestyle.shortVideoMin! > 0 ? [{ date: days[20]!.localDate, rule: 'screen_time' }] : [],
    );
    expect(res.sample.n).toBe(60);
  });

  it('ignores an invalid entry on a day that does not enter the sample', () => {
    const days = makeDays({ n: 60, seed: 6 });
    // Exposure of the last day would only pair with tomorrow's outcome.
    const bad = days.map((x, i) => (i === days.length - 1 ? { ...x, lifestyle: { ...x.lifestyle, shortVideoMin: 900 } } : x));
    const res = primaryOf(analyzeMultivariableV2(bad, TODAY, FAST, { domains: ['reaction'], comparison: false })!.results, 'reaction');
    expect(res.sample.invalidExposure).toEqual([]);
    expect(res.computation).toBe('completed');
  });
});

describe('exposure leverage (§3.2)', () => {
  it('is outcome-independent and refuses only above 0.5', () => {
    const days = makeDays({ n: 60, seed: 7 });
    const flat = days.map((x, i) => ({ ...x, lifestyle: { ...x.lifestyle, shortVideoMin: i === 25 ? 720 : 30 + 15 * (i % 5) } }));
    const res = primaryOf(analyzeMultivariableV2(flat, TODAY, FAST, { domains: ['reaction'], comparison: false })!.results, 'reaction');
    expect(res.reasons).toContain('exposure_leverage_concentrated');
    expect(res.diagnostics!.leverage!.maxPartial).toBeGreaterThan(0.5);
    expect(res.diagnostics!.leverage!.maxPartialDate).toBe(days[25]!.localDate);
    // Changing the outcomes leaves the leverage unchanged.
    const other = flat.map((x) => ({ ...x, domainZ: { reaction: x.domainZ.reaction === null ? null : -(x.domainZ.reaction ?? 0) } }));
    const res2 = primaryOf(analyzeMultivariableV2(other, TODAY, FAST, { domains: ['reaction'], comparison: false })!.results, 'reaction');
    expect(res2.diagnostics!.leverage).toEqual(res.diagnostics!.leverage);
  });

  it('keeps a legitimate high-exposure day that does not dominate', () => {
    const days = makeDays({ n: 120, seed: 8 });
    const high = days.map((x, i) => (i === 40 ? { ...x, lifestyle: { ...x.lifestyle, shortVideoMin: 300 } } : x));
    const res = primaryOf(analyzeMultivariableV2(high, TODAY, FAST, { domains: ['reaction'], comparison: false })!.results, 'reaction');
    expect(res.computation).toBe('completed');
    expect(res.diagnostics!.leverage!.maxPartial).toBeLessThan(0.5);
    expect(res.diagnostics!.leverage!.informativeDays).toBeGreaterThan(1);
    expect(res.diagnostics!.influence!.reportOnly).toBe(true);
  });
});

describe('samples (§1)', () => {
  it('primary M1 uses the M1-complete sample; the comparison block uses the common sample', () => {
    const days = makeDays({ n: 120, seed: 9 }).map((x, i) => (i % 9 === 4 ? { ...x, lifestyle: { ...x.lifestyle, stress: null } } : x));
    const res = analyzeMultivariableV2(days, TODAY, FAST, { domains: ['reaction'] })!.results;
    expect(res.map((r) => `${r.role}:${r.model.id}:${r.sample.definition}`)).toEqual([
      'primary:M1:model_complete',
      'comparison:M0:common_complete',
      'comparison:M1:common_complete',
      'comparison:M2:common_complete',
    ]);
    expect(res[0]!.sample.n).toBeGreaterThan(res[1]!.sample.n);
    expect(res[0]!.sample.lost.stress_exposure_day).toBeUndefined();
    expect(res[1]!.sample.lost.stress_exposure_day).toBeGreaterThan(0);
    expect(new Set(res.slice(1).map((r) => r.sample.n)).size).toBe(1);
  });

  it('the comparison M1 equals the primary fit when both samples hold the same days', () => {
    const res = analyzeMultivariableV2(makeDays({ n: 60, seed: 10 }), TODAY, FAST, { domains: ['reaction'] })!.results;
    const s = buildV2Samples(makeDays({ n: 60, seed: 10 }), TODAY, 'reaction')!;
    expect(s.identical).toBe(true);
    expect(res[2]!.estimate).toEqual(res[0]!.estimate);
  });

  it('pairs the outcome on d with video on d − 1 by calendar day and ignores future rows', () => {
    const days = makeDays({ n: 60, seed: 11 });
    const future = [1, 2].map((i) => ({
      localDate: addDays(TODAY, i)!,
      lifestyle: { shortVideoMin: 900, sleepHours: 2 },
      domainZ: { reaction: -4 },
    }));
    const a = analyzeMultivariableV2(days, TODAY, FAST, { domains: ['reaction'], comparison: false });
    expect(analyzeMultivariableV2([...days, ...future], TODAY, FAST, { domains: ['reaction'], comparison: false })).toEqual(a);
    const s = buildV2Samples(days, TODAY, 'reaction')!.primary;
    const byDate = new Map(days.map((x) => [localDateToDayNumber(x.localDate)!, x]));
    for (const row of s.rows) expect(row.x).toBe(byDate.get(row.t - 1)!.lifestyle.shortVideoMin);
  });
});

describe('result contract v2 (§5)', () => {
  const analysis = analyzeMultivariableV2(makeDays({ n: 90, seed: 12, beta: 0.3 }), TODAY, FAST)!;

  it('separates computation from qualification and labels the prototype', () => {
    expect(analysis.version).toBe(MULTIVARIABLE_V2_VERSION);
    expect(analysis.protocol).toBe(MULTIVARIABLE_V2_PROTOCOL);
    expect(analysis.results).toHaveLength(16);
    for (const r of analysis.results) {
      expect(r.prototype).toBe(true);
      expect(r).not.toHaveProperty('status');
      expect(r.inference).toEqual({
        method: 'calendar_wild_bootstrap_hc3',
        qualification: 'not_qualified',
        validation: 'protocol_v2_development_only',
      });
      expect(r.limitations).toContain('prototype_not_qualified');
      expect(r.prohibitedInterpretations).toEqual(['causal', 'clinical', 'diagnostic', 'population_norm']);
      expect(r.practical.status).toBe('experimental_placeholder');
      expect(r.assumptions).toEqual(expect.arrayContaining(['ar1_calendar_errors', 'whitened_innovations_uncorrelated', 'heteroskedasticity_allowed_hc3']));
      expect(r.evidence).toBe('exploratory_single_person_observational');
    }
  });

  it('reports a completed estimate with HC3, intervals, effective n note and agreement', () => {
    const r = primaryOf(analysis.results, 'reaction');
    expect(r.computation).toBe('completed');
    const e = r.estimate!;
    expect(e.per30Min).toBeCloseTo(30 * e.perMinute, 12);
    expect(e.ci95![0]).toBeLessThan(e.ci90![0]);
    expect(e.ci95![1]).toBeGreaterThan(e.ci90![1]);
    expect((e.ci95![0] + e.ci95![1]) / 2).toBeCloseTo(e.per30Min, 10);
    expect(e.p).toBeGreaterThan(0);
    expect(e.p).toBeLessThanOrEqual(1);
    expect(r.diagnostics!.descriptiveEffectiveN!.note).toBe('ar1_approximation_not_a_validated_sample_size');
    expect(typeof r.diagnostics!.testIntervalAgreement).toBe('boolean');
    expect(r.diagnostics!.bootstrap!.test.replicates).toBe(99);
  });

  it('adjusts BH and BY within each four-domain family', () => {
    const primary = DOMAIN_IDS.map((d) => primaryOf(analysis.results, d));
    const p = primary.map((r) => r.estimate?.p ?? 1);
    expect(primary.map((r) => r.estimate?.pAdjustedBH)).toEqual(benjaminiHochberg(p));
    expect(primary.map((r) => r.estimate?.pAdjustedBY)).toEqual(benjaminiYekutieli(p));
  });

  it('recovers a known coefficient per 30 minutes', () => {
    const res = analyzeMultivariableV2(makeDays({ n: 400, seed: 13, beta: 0.4, phi: 0.4 }), TODAY, FAST, {
      domains: ['reaction'],
      comparison: false,
    })!.results[0]!;
    expect(res.computation).toBe('completed');
    expect(res.estimate!.ci95![0]).toBeLessThan(0.4);
    expect(res.estimate!.ci95![1]).toBeGreaterThan(0.4);
    expect(res.estimate!.p).toBeLessThan(0.05);
  });

  it('refuses below the minimum number of observations with no estimate', () => {
    const r = primaryOf(analyzeMultivariableV2(makeDays({ n: 20, seed: 14 }), TODAY, FAST)!.results, 'reaction');
    expect(r.computation).toBe('refused');
    expect(r.reasons).toEqual(['insufficient_aligned_observations']);
    expect(r.estimate).toBeNull();
    expect(r.practical.classification).toBeNull();
  });

  it('is deterministic and returns null for an invalid date', () => {
    const days = makeDays({ n: 60, seed: 15, hetero: 1 });
    expect(analyzeMultivariableV2(days, TODAY, FAST, { domains: ['attention'] })).toEqual(
      analyzeMultivariableV2(days, TODAY, FAST, { domains: ['attention'] }),
    );
    expect(analyzeMultivariableV2(days, '2026-13-40', FAST)).toBeNull();
  });
});

describe('model W refusals', () => {
  it('refuses an unstable AR estimate before running the bootstrap', () => {
    // Strongly autocorrelated errors with the bound lowered for the test (the rule, not the bound, is tested).
    const s = buildV2Samples(makeDays({ n: 120, seed: 16, phi: 0.9 }), TODAY, 'reaction')!.primary;
    const out = fitModelW(s, M1, 'reaction', { ...FAST, nearUnitRoot: 0.6 });
    expect(out.reasons).toEqual(['unstable_ar_estimate']);
    expect(Math.max(out.diagnostics!.phi!, out.diagnostics!.phiNull!)).toBeGreaterThanOrEqual(0.6);
    expect(out.diagnostics?.bootstrap).toBeUndefined();
  });
});

describe('isolation and production invariants', () => {
  it('leaves SCORING_VERSION and the v1 engine version unchanged', () => {
    expect(SCORING_VERSION).toBe('score-1.6.0');
    expect(MULTIVARIABLE_VERSION).toBe('multivariable-0.1.0');
    expect(MULTIVARIABLE_V2_PARAMETERS.replicates).toBe(499);
    expect(MULTIVARIABLE_V2_PARAMETERS.maxPartialLeverage).toBe(0.5);
  });

  it('no screen, feature or service imports the protocol v2 prototype', () => {
    const root = path.join(__dirname, '../../../src');
    const names = /multivariable-association-v2|analyzeMultivariableV2|fitModelW|calendar-wild|calendarWildTest|createCalendarWildFitter|partialLeverage/;
    const allowed = new Set([
      path.join('core', 'scoring-engine', 'multivariable-association-v2.ts'),
      path.join('core', 'scoring-engine', 'index.ts'),
      path.join('core', 'statistics', 'calendar-wild.ts'),
      path.join('core', 'statistics', 'index.ts'),
    ]);
    const offenders: string[] = [];
    let scanned = 0;
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) {
          scanned++;
          const rel = path.relative(root, full);
          if (!allowed.has(rel) && names.test(fs.readFileSync(full, 'utf8'))) offenders.push(rel);
        }
      }
    };
    walk(root);
    expect(scanned).toBeGreaterThan(100);
    expect(offenders).toEqual([]);
  });
});
