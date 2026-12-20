/**
 * Deterministic correctness tests for the Phase 3 multivariable prototype
 * (docs/STATISTICAL_ENGINE_PHASE3.md). Statistical performance is measured by the opt-in
 * validation runner, not here.
 */
import fs from 'node:fs';
import path from 'node:path';

import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import {
  analyzeMultivariable,
  buildAlignedSample,
  isWeekendDay,
  MULTIVARIABLE_MODELS,
  MULTIVARIABLE_PARAMETERS,
  MULTIVARIABLE_VERSION,
  SCORING_VERSION,
  type AssociationDay,
  type MultivariableParameters,
  type MultivariableResult,
} from '@/core/scoring-engine';
import { localDateToDayNumber } from '@/core/scoring-engine/dates';
import { benjaminiHochberg, mulberry32, normalGenerator, simulateCalendarAr1 } from '@/core/statistics';
import { addDays } from '@/utils/time';

const TODAY = '2026-12-18';
const FAST: MultivariableParameters = { ...MULTIVARIABLE_PARAMETERS, minObservations: 30, replicates: 199 };

interface Gen {
  n: number;
  seed: number;
  /** Structural effect of +30 min of previous-day video, in score units. */
  beta?: number;
  phi?: number;
  /** Strength of sleep confounding (0 = none). */
  confound?: number;
}

/** Small structural generator for unit tests (independent of the validation simulator). */
function makeDays({ n, seed, beta = 0, phi = 0.3, confound = 0 }: Gen): AssociationDay[] {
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
  const xTrue = t.map((i) => Math.max(0, 45 + 30 * (-confound * s[i]! + 0.4 * (weekend[i]! - 2 / 7) + nu[i]!)));
  const noise = DOMAIN_IDS.map(() => simulateCalendarAr1(t, phi, 1, normal));
  return t.map((i) => {
    const domainZ: Partial<Record<DomainId, number | null>> = {};
    DOMAIN_IDS.forEach((k, j) => {
      if (i === 0) {
        domainZ[k] = null;
        return;
      }
      const y = (beta * (xTrue[i - 1]! - 45)) / 30 + confound * (0.35 * s[i]! + 0.3 * s[i - 1]!) + noise[j]![i]!;
      domainZ[k] = Math.round(Math.max(-4, Math.min(4, y)) * 100) / 100;
    });
    return {
      localDate: dates[i]!,
      lifestyle: {
        shortVideoMin: Math.round(xTrue[i]! / 15) * 15,
        sleepHours: Math.round((7 + 0.9 * s[i]!) * 2) / 2,
        stress: Math.max(0, Math.min(10, Math.round(4 + 1.8 * r[i]!))),
        workHours: Math.max(0, Math.round((5 + 2 * w[i]!) * 2) / 2),
      },
      domainZ,
    };
  });
}

function get(results: readonly MultivariableResult[], model: string, domain: DomainId) {
  return results.find((r) => r.model.id === model && r.outcome === domain)!;
}

describe('alignment and samples', () => {
  it('pairs the outcome on d with video on d − 1 by calendar day, never by position', () => {
    const day = (date: string, video: number | null, z: number | null): AssociationDay => ({
      localDate: date,
      lifestyle: { shortVideoMin: video },
      domainZ: { reaction: z },
    });
    const days = [
      day('2026-03-09', 30, null),
      day('2026-03-10', null, 0.1), // exposure 03-09 = 30
      day('2026-03-11', 45, 0.2), // exposure 03-10 missing → dropped
      day('2026-03-12', null, 0.3), // exposure 03-11 = 45
      day('2026-03-13', 60, null),
      day('2026-03-15', 15, 0.5), // exposure 03-14 not logged → dropped (no shift to 03-13)
    ];
    const s = buildAlignedSample(days, '2026-03-20', 'reaction', [MULTIVARIABLE_MODELS[0]!])!;
    expect(s.rows.map((r) => [r.t, r.x, r.y])).toEqual([
      [localDateToDayNumber('2026-03-10'), 30, 0.1],
      [localDateToDayNumber('2026-03-12'), 45, 0.3],
    ]);
    expect(s.summary.outcomeDays).toBe(4);
    expect(s.summary.lost.shortVideoMin).toBe(2);
    expect(s.summary.spanDays).toBe(3);
  });

  it('ignores every row after today (no future-data leakage)', () => {
    const days = makeDays({ n: 90, seed: 11 });
    const future = [1, 2, 3].map((i) => ({
      localDate: addDays(TODAY, i)!,
      lifestyle: { shortVideoMin: 900, sleepHours: 2, stress: 10, workHours: 16 },
      domainZ: { reaction: -4, attention: -4, working_memory: -4, processing_speed: -4 },
    }));
    const a = analyzeMultivariable(days, TODAY, FAST, { domains: ['reaction'] });
    const b = analyzeMultivariable([...days, ...future], TODAY, FAST, { domains: ['reaction'] });
    expect(b).toEqual(a);
  });

  it('video on the outcome day itself never enters that day', () => {
    const days = makeDays({ n: 90, seed: 12 });
    const changed = days.map((d) => (d.localDate === TODAY ? { ...d, lifestyle: { ...d.lifestyle, shortVideoMin: 720 } } : d));
    expect(analyzeMultivariable(changed, TODAY, FAST, { domains: ['reaction'] })).toEqual(
      analyzeMultivariable(days, TODAY, FAST, { domains: ['reaction'] }),
    );
  });

  it('M0, M1 and M2 use the same complete-case days, and a missing covariate drops the day for all', () => {
    const days = makeDays({ n: 120, seed: 13 }).map((d, i) =>
      i % 9 === 4 ? { ...d, lifestyle: { ...d.lifestyle, stress: null } } : d,
    );
    const res = analyzeMultivariable(days, TODAY, FAST, { domains: ['reaction'] })!.results;
    const samples = res.map((r) => r.sample);
    expect(new Set(samples.map((s) => JSON.stringify(s))).size).toBe(1);
    expect(samples[0]!.n).toBeLessThan(samples[0]!.outcomeDays);
    expect(samples[0]!.lost.stress_exposure_day).toBeGreaterThan(0);
  });
});

describe('estimation', () => {
  it('recovers a known coefficient per 30 minutes', () => {
    const res = analyzeMultivariable(makeDays({ n: 400, seed: 21, beta: 0.4, phi: 0.4 }), TODAY, FAST, {
      domains: ['reaction'],
    })!.results;
    for (const model of ['M0', 'M1', 'M2']) {
      const r = get(res, model, 'reaction');
      expect(r.status).toBe('ok');
      expect(Math.abs(r.estimate!.per30Min - 0.4)).toBeLessThan(3 * r.estimate!.se);
      expect(r.estimate!.ci95[0]).toBeLessThan(0.4);
      expect(r.estimate!.ci95[1]).toBeGreaterThan(0.4);
      expect(r.diagnostics!.phi).toBeGreaterThan(0.2);
      expect(r.diagnostics!.phi).toBeLessThan(0.6);
    }
  });

  it('under a null association the bootstrap test rejects at about the nominal rate', () => {
    let rejections = 0;
    const ps: number[] = [];
    for (let s = 0; s < 30; s++) {
      const r = get(
        analyzeMultivariable(makeDays({ n: 120, seed: 1000 + s, beta: 0, phi: 0.5 }), TODAY, FAST, {
          domains: ['reaction'],
        })!.results,
        'M1',
        'reaction',
      );
      expect(r.status).toBe('ok');
      ps.push(r.estimate!.p);
      if (r.estimate!.p < 0.05) rejections++;
    }
    // Expected 1.5 of 30; P(≥ 6) < 0.005 for a calibrated test.
    expect(rejections).toBeLessThanOrEqual(5);
    expect(new Set(ps).size).toBeGreaterThan(20);
  });

  it('adjusting for the simulated confounder (sleep before the exposure day) removes its bias', () => {
    const res = analyzeMultivariable(makeDays({ n: 700, seed: 31, beta: 0.2, confound: 1 }), TODAY, FAST, {
      domains: ['reaction'],
    })!.results;
    const m0 = get(res, 'M0', 'reaction').estimate!;
    const m1 = get(res, 'M1', 'reaction').estimate!;
    expect(Math.abs(m1.per30Min - 0.2)).toBeLessThan(Math.abs(m0.per30Min - 0.2));
    expect(m1.ci95[0]).toBeLessThan(0.2);
    expect(m1.ci95[1]).toBeGreaterThan(0.2);
    expect(m0.ci95[1]).toBeLessThan(0.2); // M0 is biased downward by construction
  });

  it('reports the standardized slope as β·s_X/s_Y on the analysed days', () => {
    const days = makeDays({ n: 150, seed: 41, beta: 0.3 });
    const r = get(analyzeMultivariable(days, TODAY, FAST, { domains: ['reaction'] })!.results, 'M1', 'reaction');
    const rows = buildAlignedSample(days, TODAY, 'reaction')!.rows;
    const sd = (v: number[]) => {
      const m = v.reduce((a, b) => a + b, 0) / v.length;
      return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length);
    };
    expect(r.estimate!.standardized).toBeCloseTo((r.estimate!.perMinute * sd(rows.map((x) => x.x))) / sd(rows.map((x) => x.y)), 10);
    expect(r.estimate!.per30Min).toBeCloseTo(30 * r.estimate!.perMinute, 12);
  });
});

describe('refusals', () => {
  it('refuses too few aligned observations, an empty history and an invalid date', () => {
    const short = analyzeMultivariable(makeDays({ n: 40, seed: 51 }), TODAY, MULTIVARIABLE_PARAMETERS)!;
    expect(short.results.every((r) => r.reasons[0] === 'insufficient_aligned_observations')).toBe(true);
    const empty = analyzeMultivariable([], TODAY, FAST)!;
    expect(empty.results.every((r) => r.status === 'insufficient_for_inference' && r.sample.n === 0)).toBe(true);
    expect(analyzeMultivariable([], '2026-13-40', FAST)).toBeNull();
  });

  it('refuses zero and near-zero exposure variance', () => {
    const base = makeDays({ n: 100, seed: 52 });
    const constant = base.map((d) => ({ ...d, lifestyle: { ...d.lifestyle, shortVideoMin: 30 } }));
    const res = analyzeMultivariable(constant, TODAY, FAST, { domains: ['reaction'] })!.results;
    expect(res.every((r) => r.reasons.includes('zero_variance'))).toBe(true);
    const mostlyZero = base.map((d, i) => ({ ...d, lifestyle: { ...d.lifestyle, shortVideoMin: i % 20 === 0 ? 60 + i : 0 } }));
    const res2 = analyzeMultivariable(mostlyZero, TODAY, FAST, { domains: ['reaction'] })!.results;
    expect(res2.every((r) => r.reasons.includes('near_zero_variance'))).toBe(true);
  });

  it('refuses a singular design and excessive multicollinearity, but still fits M0', () => {
    const base = makeDays({ n: 150, seed: 53 });
    const exact = base.map((d) => ({ ...d, lifestyle: { ...d.lifestyle, sleepHours: (d.lifestyle.shortVideoMin as number) / 60 } }));
    const r1 = analyzeMultivariable(exact, TODAY, FAST, { domains: ['reaction'] })!.results;
    expect(get(r1, 'M0', 'reaction').status).toBe('ok');
    expect(get(r1, 'M1', 'reaction').reasons).toContain('singular_design');
    const normal = normalGenerator(mulberry32(7));
    const near = base.map((d) => ({
      ...d,
      lifestyle: { ...d.lifestyle, sleepHours: (d.lifestyle.shortVideoMin as number) / 60 + 0.12 * normal() },
    }));
    const r2 = get(analyzeMultivariable(near, TODAY, FAST, { domains: ['reaction'] })!.results, 'M1', 'reaction');
    expect(r2.reasons).toContain('excessive_multicollinearity');
    expect(r2.diagnostics!.vif.shortVideoMin).toBeGreaterThan(5);
  });

  it('refuses an unstable AR estimate on a twice-integrated outcome', () => {
    const days = makeDays({ n: 150, seed: 54 });
    let level = 0;
    let slope = 0;
    const normal = normalGenerator(mulberry32(9));
    const walk = days.map((d) => {
      slope += 0.05 * normal();
      level += slope;
      return { ...d, domainZ: { ...d.domainZ, reaction: d.domainZ.reaction === null ? null : Math.round(level * 100) / 100 } };
    });
    const res = analyzeMultivariable(walk, TODAY, FAST, { domains: ['reaction'] })!.results;
    expect(res.every((r) => r.reasons.includes('unstable_ar_estimate'))).toBe(true);
  });

  // A moderately extreme exposure (240 min, about 6 SD) paired with a floor score moves β̂ by about two
  // SEs. An extreme one (720 min) has so much leverage that the line passes through it and DFBETAS
  // stays below 1: the rule does not catch it (documented; tested in the pilot, R-influential).
  it('refuses when one day dominates the exposure coefficient', () => {
    const days = makeDays({ n: 90, seed: 55 });
    const j = 60;
    const planted = days.map((d, i) => {
      if (i === j) return { ...d, lifestyle: { ...d.lifestyle, shortVideoMin: 240 } };
      if (i === j + 1) return { ...d, domainZ: Object.fromEntries(DOMAIN_IDS.map((k) => [k, -4])) };
      return d;
    });
    const r = get(analyzeMultivariable(planted, TODAY, FAST, { domains: ['reaction'] })!.results, 'M1', 'reaction');
    expect(r.reasons).toContain('excessive_influence');
    expect(r.diagnostics!.influence!.maxAbsDfbetas).toBeGreaterThan(1);
  });

  it('refuses insufficient residual degrees of freedom', () => {
    const r = analyzeMultivariable(makeDays({ n: 30, seed: 56 }), TODAY, { ...FAST, minObservations: 20, minResidualDf: 25 }, {
      domains: ['reaction'],
    })!.results;
    expect(get(r, 'M2', 'reaction').reasons).toContain('insufficient_residual_df');
  });
});

describe('determinism and multiplicity', () => {
  it('is reproducible and invariant to input order', () => {
    const days = makeDays({ n: 100, seed: 61, beta: 0.2 });
    const a = analyzeMultivariable(days, TODAY, FAST, { domains: ['reaction', 'attention'] });
    const b = analyzeMultivariable(days, TODAY, FAST, { domains: ['reaction', 'attention'] });
    const shuffled = [...days].sort((x, y) => (x.localDate < y.localDate ? 1 : -1));
    const c = analyzeMultivariable(shuffled, TODAY, FAST, { domains: ['reaction', 'attention'] });
    expect(b).toEqual(a);
    expect(c).toEqual(a);
  });

  it('different data give different bootstrap draws', () => {
    const days = makeDays({ n: 100, seed: 62 });
    const tweaked = days.map((d, i) => (i === 50 ? { ...d, domainZ: { ...d.domainZ, reaction: (d.domainZ.reaction as number) + 0.01 } } : d));
    const a = get(analyzeMultivariable(days, TODAY, FAST, { domains: ['reaction'] })!.results, 'M1', 'reaction');
    const b = get(analyzeMultivariable(tweaked, TODAY, FAST, { domains: ['reaction'] })!.results, 'M1', 'reaction');
    expect(a.diagnostics!.bootstrap!.critical95).not.toBe(b.diagnostics!.bootstrap!.critical95);
  });

  it('adjusts p with BH over the fixed four-domain family; a refused test counts as p = 1', () => {
    const days = makeDays({ n: 100, seed: 63, beta: 0.3 }).map((d) => ({ ...d, domainZ: { ...d.domainZ, attention: null } }));
    const res = analyzeMultivariable(days, TODAY, FAST)!.results.filter((r) => r.model.id === 'M1');
    expect(res.find((r) => r.outcome === 'attention')!.status).toBe('insufficient_for_inference');
    const raw = DOMAIN_IDS.map((k) => res.find((r) => r.outcome === k)!.estimate?.p ?? 1);
    const adj = benjaminiHochberg(raw);
    DOMAIN_IDS.forEach((k, i) => {
      const r = res.find((x) => x.outcome === k)!;
      if (r.estimate) expect(r.estimate.pAdjusted).toBe(adj[i]);
    });
  });

  it('does not mutate its input', () => {
    const days = makeDays({ n: 60, seed: 64 });
    const copy = JSON.parse(JSON.stringify(days));
    analyzeMultivariable(days, TODAY, FAST, { domains: ['reaction'] });
    expect(days).toEqual(copy);
  });
});

describe('result contract', () => {
  it('labels evidence, assumptions and limitations, and never omits the model spec', () => {
    const res = analyzeMultivariable(makeDays({ n: 80, seed: 71 }), TODAY, FAST, { domains: ['reaction'] })!.results;
    for (const r of res) {
      expect(r.version).toBe(MULTIVARIABLE_VERSION);
      expect(r.evidence).toBe('exploratory_single_person_observational');
      expect(r.assumptions).toContain('no_unmeasured_confounding');
      expect(r.limitations).toContain('observational_not_causal');
      expect(r.exposure).toEqual({ id: 'shortVideoMin', window: 'prev_day', dayOffset: -1 });
    }
    expect(get(res, 'M2', 'reaction').limitations).toContain('ordering_ambiguous_covariates');
    expect(get(res, 'M1', 'reaction').limitations).not.toContain('ordering_ambiguous_covariates');
  });

  it('weekday indicator: 2026-12-19 is a Saturday, 2026-12-21 a Monday', () => {
    expect(isWeekendDay(localDateToDayNumber('2026-12-19')!)).toBe(true);
    expect(isWeekendDay(localDateToDayNumber('2026-12-20')!)).toBe(true);
    expect(isWeekendDay(localDateToDayNumber('2026-12-21')!)).toBe(false);
    expect(isWeekendDay(localDateToDayNumber('1970-01-01')!)).toBe(false);
  });
});

describe('isolation from production', () => {
  it('no screen, feature or service imports the Phase 3 prototype', () => {
    const root = path.join(__dirname, '../../../src');
    const names =
      /multivariable-association|analyzeMultivariable|fitMultivariableModel|buildAlignedSample|calendar-gls|glsAtPhi|leaveOneDayOut|regression-diagnostics|designDiagnostics/;
    const allowed = new Set([
      path.join('core', 'scoring-engine', 'multivariable-association.ts'),
      // Phase 3.1 prototype: reuses the v1 model specs and diagnostics; it has its own isolation guard.
      path.join('core', 'scoring-engine', 'multivariable-association-v2.ts'),
      path.join('core', 'scoring-engine', 'index.ts'),
      path.join('core', 'statistics', 'calendar-gls.ts'),
      // Phase 3.1 prototype primitives (own isolation guard in multivariable-v2.test.ts).
      path.join('core', 'statistics', 'calendar-wild.ts'),
      path.join('core', 'statistics', 'regression-diagnostics.ts'),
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

  it('leaves SCORING_VERSION unchanged', () => {
    expect(SCORING_VERSION).toBe('score-1.6.0');
  });
});
