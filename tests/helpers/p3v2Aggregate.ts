/**
 * Protocol v2 measures, verdicts and selection (docs/STATISTICAL_ENGINE_PHASE3_1.md §9–§11).
 * Pure functions over the checkpoint records; the tolerances are those of the protocol.
 */
import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import { benjaminiHochberg, benjaminiYekutieli } from '@/core/statistics';

import { analyticZeroDomains, cellKey, CONTAMINATION_SCENARIOS, structuralTruth, tierOf, type P3Cell, type P3Scenario } from './multivariableSim';
import type { DatasetRecord, Rec, UnitKey } from './p3v2Runner';
import type { DesignKey, TargetSummary } from './p3v2Targets';

export const MIN_CANDIDATES_V2 = [30, 45, 60, 90] as const;
const Z = 1.959963984540054;

export function wilson(k: number, m: number): [number, number] {
  if (m === 0) return [NaN, NaN];
  const p = k / m;
  const den = 1 + (Z * Z) / m;
  const c = (p + (Z * Z) / (2 * m)) / den;
  const h = (Z * Math.sqrt((p * (1 - p)) / m + (Z * Z) / (4 * m * m))) / den;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}

export type Verdict = 'pass' | 'fail' | 'inconclusive' | 'insufficient data' | 'target imprecise' | 'n/a';

/** Upper-bounded requirement (rate ≤ T): fail if L > T, pass if U ≤ T. */
export const upperVerdict = (ci: [number, number], T: number, count: number, minCount = 100): Verdict =>
  count < minCount ? 'insufficient data' : ci[0] > T ? 'fail' : ci[1] <= T ? 'pass' : 'inconclusive';
/** Lower-bounded requirement (rate ≥ T): fail if U < T, pass if L ≥ T. */
export const lowerVerdict = (ci: [number, number], T: number, count: number, minCount = 100): Verdict =>
  count < minCount ? 'insufficient data' : ci[1] < T ? 'fail' : ci[0] >= T ? 'pass' : 'inconclusive';

// ---------------------------------------------------------------------------------------------
// Targets
// ---------------------------------------------------------------------------------------------

/** cellKey → observed / clean → design → estimator → domain summary (from the targets stage). */
export type TargetFile = Record<string, { observed: TargetBlock; clean?: TargetBlock }>;
export type TargetBlock = Partial<Record<DesignKey, { gls: Record<DomainId, TargetSummary>; ols: Record<DomainId, TargetSummary> | null }>>;

export interface UnitTarget {
  /** The value calibration is judged against: τ_O, or τ_C for contamination scenarios. */
  value: number;
  se: number;
  kind: 'observational' | 'clean';
  analyticZero: boolean;
  structural: number;
  /** τ_O of the generator as observed (contaminated for contamination scenarios). */
  observed: number;
  observedSe: number;
  /** The numerical value at analytic-zero units (reported as a check). */
  numericCheck: number | null;
}

export const designOf = (unit: UnitKey): DesignKey => unit.slice(unit.indexOf(':') + 1) as DesignKey;
export const methodOf = (unit: UnitKey) => unit.slice(0, unit.indexOf(':')) as 'W' | 'C2' | 'OLS';

export function unitTarget(targets: TargetFile, cell: P3Cell, unit: UnitKey, domain: DomainId): UnitTarget {
  const t = targets[cellKey(cell)];
  if (!t) throw new Error(`no target for ${cellKey(cell)}`);
  const contamination = CONTAMINATION_SCENARIOS.includes(cell.scenario);
  const est = methodOf(unit) === 'OLS' ? 'ols' : 'gls';
  const pick = (b: TargetBlock | undefined) => {
    const d = b?.[designOf(unit)];
    const s = est === 'ols' ? d?.ols?.[domain] : d?.gls[domain];
    if (!s) throw new Error(`no ${est} target for ${cellKey(cell)} ${designOf(unit)} ${domain}`);
    return s;
  };
  const observed = pick(t.observed);
  const judged = contamination ? pick(t.clean) : observed;
  const zero = analyticZeroDomains(cell.scenario).includes(domain);
  return {
    value: zero ? 0 : judged.mean,
    se: zero ? 0 : judged.se,
    kind: contamination ? 'clean' : 'observational',
    analyticZero: zero,
    structural: structuralTruth(cell.scenario)[domain],
    observed: observed.mean,
    observedSe: observed.se,
    numericCheck: zero ? judged.mean : null,
  };
}

// ---------------------------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------------------------

export interface UnitStats {
  cell: P3Cell;
  unit: UnitKey;
  domain: DomainId;
  target: UnitTarget;
  R: number;
  m: number;
  assessable: number;
  assessableCi: [number, number];
  reasons: Record<string, number>;
  intervalFailures: number;
  condRej05: number | null;
  condRej10: number | null;
  uncondFa05: number | null;
  condPower05: number | null;
  uncondPower05: number | null;
  cov95: number | null;
  cov90: number | null;
  bias: number | null;
  biasHalfWidth: number | null;
  relBias: number | null;
  stdBias: number | null;
  gap: number;
  empSe: number | null;
  meanSe: number | null;
  rmse: number | null;
  disagreement: number | null;
  targetImprecise: boolean;
  v: Record<string, Verdict>;
}

const isComputed = (r: Rec, min: number) => r[0] === 0 && r[1] >= min;

export function reasonOf(r: Rec, min: number): string | null {
  if (r[1] < min) return 'insufficient_aligned_observations';
  return r[0] === 1 ? r[9] : null;
}

const coversAt = (r: Rec, lo: 4 | 6, hi: 5 | 7, target: number) => {
  const a = r[lo];
  const b = r[hi];
  return Number.isFinite(a) && Number.isFinite(b) && a <= target && target <= b;
};

/** Assessability requirement (§10) for a unit, or null. */
export function assessabilityRequirement(cell: P3Cell): { code: 'a' | 'b' | 'c'; value: number } | null {
  const tier = tierOf(cell.scenario);
  if (cell.days < 120) return null;
  if (tier === 'P' && cell.missing === 'none') return { code: 'a', value: 0.9 };
  if (tier === 'P' && cell.missing === 'mcar') return { code: 'b', value: 0.5 };
  if (tier === 'R' && !CONTAMINATION_SCENARIOS.includes(cell.scenario)) return { code: 'c', value: 0.7 };
  return null;
}

export function unitStats(cell: P3Cell, unit: UnitKey, domain: DomainId, recs: readonly Rec[], min: number, target: UnitTarget): UnitStats {
  const R = recs.length;
  const ok = recs.filter((r) => isComputed(r, min));
  const m = ok.length;
  const reasons: Record<string, number> = {};
  for (const r of recs) {
    const reason = reasonOf(r, min);
    if (reason) reasons[reason] = (reasons[reason] ?? 0) + 1;
  }
  const tau = target.value;
  const zero = target.analyticZero;
  const est = ok.map((r) => r[2]);
  const mean = m ? est.reduce((a, b) => a + b, 0) / m : NaN;
  const sd = m > 1 ? Math.sqrt(est.reduce((a, b) => a + (b - mean) ** 2, 0) / (m - 1)) : NaN;
  const count = (f: (r: Rec) => boolean) => ok.filter(f).length;
  const rej05 = count((r) => r[8] < 0.05);
  const rej10 = count((r) => r[8] < 0.1);
  const c95 = count((r) => coversAt(r, 6, 7, tau));
  const c90 = count((r) => coversAt(r, 4, 5, tau));
  const known = ok.filter((r) => r[10] !== -1);
  const bias = m ? mean - tau : null;
  const mcse = m > 1 ? sd / Math.sqrt(m) : null;
  const combined = mcse !== null ? Math.sqrt(mcse * mcse + target.se * target.se) : null;
  const targetImprecise = m > 1 && target.se > 0.1 * sd;
  const big = Math.abs(tau) >= 0.05;
  const relBias = big && bias !== null ? bias / tau : null;
  const stdBias = !big && bias !== null && m > 1 && sd > 0 ? bias / sd : null;
  const tier = tierOf(cell.scenario);
  const v: Record<string, Verdict> = {};
  const assessable = R ? m / R : NaN;
  const assessableCi = wilson(m, R);
  const req = assessabilityRequirement(cell);
  const contamination = CONTAMINATION_SCENARIOS.includes(cell.scenario);
  const imprecise = (verdict: Verdict): Verdict => (targetImprecise && verdict !== 'insufficient data' ? 'target imprecise' : verdict);

  let biasHalfWidth: number | null = null;
  let biasVerdict: Verdict = 'insufficient data';
  if (m >= 100 && bias !== null && combined !== null) {
    if (big) {
      biasHalfWidth = (Z * combined) / Math.abs(tau);
      const r = Math.abs(relBias as number);
      biasVerdict = r - biasHalfWidth > 0.1 ? 'fail' : r + biasHalfWidth <= 0.1 ? 'pass' : 'inconclusive';
    } else if (stdBias !== null) {
      biasHalfWidth = (Z * combined) / sd;
      const s = Math.abs(stdBias);
      biasVerdict = s - biasHalfWidth > 0.2 ? 'fail' : s + biasHalfWidth <= 0.2 ? 'pass' : 'inconclusive';
    } else biasVerdict = 'inconclusive';
  }

  if (tier === 'P') {
    v.condRej05 = zero ? upperVerdict(wilson(rej05, m), 0.065, m) : 'n/a';
    v.condRej10 = zero ? upperVerdict(wilson(rej10, m), 0.12, m) : 'n/a';
    v.uncondFa05 = zero ? upperVerdict(wilson(rej05, R), 0.065, R) : 'n/a';
    v.cov95 = imprecise(lowerVerdict(wilson(c95, m), 0.93, m));
    v.cov90 = imprecise(lowerVerdict(wilson(c90, m), 0.88, m));
    v.bias = imprecise(biasVerdict);
  } else if (tier === 'R') {
    v.condRej05 = zero ? upperVerdict(wilson(rej05, m), 0.1, m) : 'n/a';
    v[contamination ? 'spurious05' : 'uncondFa05'] = zero ? upperVerdict(wilson(rej05, R), 0.1, R) : 'n/a';
    v.cov95 = imprecise(lowerVerdict(wilson(c95, m), 0.85, m));
  }
  if (req) v[`assess_${req.code}`] = lowerVerdict(assessableCi, req.value, R);

  return {
    cell,
    unit,
    domain,
    target,
    R,
    m,
    assessable,
    assessableCi,
    reasons,
    intervalFailures: ok.filter((r) => !Number.isFinite(r[6])).length,
    condRej05: zero && m ? rej05 / m : null,
    condRej10: zero && m ? rej10 / m : null,
    uncondFa05: zero && R ? rej05 / R : null,
    condPower05: !zero && m ? rej05 / m : null,
    uncondPower05: !zero && R ? rej05 / R : null,
    cov95: m ? c95 / m : null,
    cov90: m ? c90 / m : null,
    bias,
    biasHalfWidth,
    relBias,
    stdBias,
    // Identification gap of the generator the unit is judged against (the clean one for contamination).
    gap: (target.kind === 'clean' ? target.value : target.observed) - target.structural,
    empSe: m > 1 ? sd : null,
    meanSe: m ? ok.reduce((a, r) => a + r[3], 0) / m : null,
    rmse: m ? Math.sqrt(est.reduce((a, b) => a + (b - tau) ** 2, 0) / m) : null,
    disagreement: known.length ? known.filter((r) => r[10] === 0).length / known.length : null,
    targetImprecise,
    v,
  };
}

// ---------------------------------------------------------------------------------------------
// Families (four domains)
// ---------------------------------------------------------------------------------------------

export interface FamilyStats {
  cell: P3Cell;
  unit: UnitKey;
  R: number;
  nullDomains: number;
  completeNull: boolean;
  bh: { fdr: number; ci: [number, number]; fwer: number; fwerCi: [number, number]; found: number | null; verdict: Verdict };
  by: { fdr: number; ci: [number, number]; fwer: number; fwerCi: [number, number]; found: number | null };
}

/** Refused tests (and n below the minimum) count as p = 1. Null domains are the analytic zeros. */
export function familyStats(cell: P3Cell, unit: UnitKey, reps: readonly Record<DomainId, Rec>[], min: number, q = 0.1): FamilyStats {
  const zero = new Set(analyticZeroDomains(cell.scenario));
  const one = (adjust: (p: number[]) => number[]) => {
    const fdps: number[] = [];
    let anyFalse = 0;
    let found = 0;
    let nonNull = 0;
    for (const r of reps) {
      const p = DOMAIN_IDS.map((k) => (isComputed(r[k], min) ? r[k][8] : 1));
      const adj = adjust(p);
      const disc = DOMAIN_IDS.map((_, i) => (adj[i] as number) < q);
      const F = DOMAIN_IDS.filter((k, i) => disc[i] && zero.has(k)).length;
      const D = disc.filter(Boolean).length;
      fdps.push(D ? F / D : 0);
      if (F > 0) anyFalse++;
      DOMAIN_IDS.forEach((k, i) => {
        if (!zero.has(k)) {
          nonNull++;
          if (disc[i]) found++;
        }
      });
    }
    const n = fdps.length;
    const fwerCi = wilson(anyFalse, n);
    const completeNull = zero.size === DOMAIN_IDS.length;
    let fdr: number;
    let ci: [number, number];
    if (completeNull) {
      // FDR = FWER = P(at least one rejection): Wilson interval.
      fdr = anyFalse / n;
      ci = fwerCi;
    } else {
      fdr = fdps.reduce((a, b) => a + b, 0) / n;
      if (anyFalse === 0) ci = [0, fwerCi[1]];
      else {
        const sd = Math.sqrt(fdps.reduce((a, b) => a + (b - fdr) ** 2, 0) / (n - 1));
        ci = [Math.max(0, fdr - Z * (sd / Math.sqrt(n))), fdr + Z * (sd / Math.sqrt(n))];
      }
    }
    return { fdr, ci, fwer: anyFalse / n, fwerCi, found: nonNull ? found / nonNull : null };
  };
  const bh = one(benjaminiHochberg);
  const by = one(benjaminiYekutieli);
  const tier = tierOf(cell.scenario);
  // Refused tests count as p = 1, so the family measures are unconditional: assessable at R ≥ 100.
  const verdict: Verdict = zero.size === 0 || tier === 'E' ? 'n/a' : upperVerdict(bh.ci, 0.1, reps.length);
  return { cell, unit, R: reps.length, nullDomains: zero.size, completeNull: zero.size === DOMAIN_IDS.length, bh: { ...bh, verdict }, by };
}

// ---------------------------------------------------------------------------------------------
// Pooled Tier P calibration (clustered by dataset)
// ---------------------------------------------------------------------------------------------

export function pooledRate(clusters: readonly { hits: number; tests: number }[]) {
  const C = clusters.filter((c) => c.tests > 0);
  const T = C.reduce((a, c) => a + c.tests, 0);
  const H = C.reduce((a, c) => a + c.hits, 0);
  if (T === 0 || C.length < 2) return null;
  const rate = H / T;
  const ss = C.reduce((a, c) => a + (c.hits - rate * c.tests) ** 2, 0);
  const se = (Math.sqrt(ss) / T) * Math.sqrt(C.length / (C.length - 1));
  return { rate, se, lo: rate - Z * se, hi: rate + Z * se, tests: T, datasets: C.length };
}

export interface CellData {
  cell: P3Cell;
  datasets: DatasetRecord[];
}

/**
 * Pooled conditional rejection and unconditional false alarm over Tier P analytic-zero units, and
 * pooled 95% coverage over Tier P units whose target is precise enough.
 */
export function pooledTierP(
  cells: readonly CellData[],
  unit: UnitKey,
  min: number,
  targets: TargetFile,
  imprecise: ReadonlySet<string>,
  applies: (cell: P3Cell) => boolean = () => true,
) {
  const cond: { hits: number; tests: number }[] = [];
  const fa: { hits: number; tests: number }[] = [];
  const cov: { hits: number; tests: number }[] = [];
  for (const { cell, datasets } of cells) {
    if (tierOf(cell.scenario) !== 'P' || !applies(cell)) continue;
    const tg = DOMAIN_IDS.map((k) => unitTarget(targets, cell, unit, k));
    for (const d of datasets) {
      const recs = d.tests[unit];
      if (!recs) continue;
      const c = { hits: 0, tests: 0 };
      const f = { hits: 0, tests: 0 };
      const v = { hits: 0, tests: 0 };
      DOMAIN_IDS.forEach((k, i) => {
        const r = recs[k];
        const t = tg[i] as UnitTarget;
        const computed = isComputed(r, min);
        if (t.analyticZero) {
          f.tests++;
          if (computed) {
            c.tests++;
            if (r[8] < 0.05) {
              c.hits++;
              f.hits++;
            }
          }
        }
        if (computed && !imprecise.has(`${cellKey(cell)}|${unit}|${k}`)) {
          v.tests++;
          if (coversAt(r, 6, 7, t.value)) v.hits++;
        }
      });
      cond.push(c);
      fa.push(f);
      cov.push(v);
    }
  }
  const a = pooledRate(cond);
  const b = pooledRate(fa);
  const c = pooledRate(cov);
  const up = (x: ReturnType<typeof pooledRate>, T: number): Verdict => (!x ? 'insufficient data' : x.lo > T ? 'fail' : x.hi <= T ? 'pass' : 'inconclusive');
  const low = (x: ReturnType<typeof pooledRate>, T: number): Verdict => (!x ? 'insufficient data' : x.hi < T ? 'fail' : x.lo >= T ? 'pass' : 'inconclusive');
  return { condRej05: a, uncondFa05: b, cov95: c, v: { condRej05: up(a, 0.065), uncondFa05: up(b, 0.065), cov95: low(c, 0.93) } };
}

// ---------------------------------------------------------------------------------------------
// Selection (§11)
// ---------------------------------------------------------------------------------------------

export interface Selection {
  min: number;
  s1: string[];
  s2: string[];
  s3: string[];
  s4: string[];
  s4Share: number;
  s5: string[];
  meets: boolean;
}

const label = (s: { cell: P3Cell; domain?: DomainId }, what: string) => `${cellKey(s.cell)}${s.domain ? `·${s.domain}` : ''}·${what}`;

export function selectionFor(
  min: number,
  units: readonly UnitStats[],
  families: readonly FamilyStats[],
  pooled: ReturnType<typeof pooledTierP>,
): Selection {
  const P = units.filter((s) => tierOf(s.cell.scenario) === 'P');
  const R = units.filter((s) => tierOf(s.cell.scenario) === 'R');
  const fails = (list: readonly UnitStats[], keys: readonly string[]) =>
    list.flatMap((s) => keys.filter((k) => s.v[k] === 'fail').map((k) => label(s, k)));
  const s1 = [
    ...fails(P, ['condRej05', 'condRej10', 'uncondFa05', 'cov95', 'cov90']),
    ...(['condRej05', 'uncondFa05', 'cov95'] as const).filter((k) => pooled.v[k] === 'fail').map((k) => `pooled·${k}`),
  ];
  const s2 = fails(P, ['bias']);
  const s3 = fails(R, ['condRej05', 'uncondFa05', 'spurious05', 'cov95', 'assess_c']);
  // Assessability is a property of the cell; report each cell once (domains share it).
  const s4 = [...new Set(fails(P, ['assess_a', 'assess_b']).map((x) => x.replace(/·[a-z_]+·assess/, '·assess')))];
  const big = P.filter((s) => s.cell.days >= 90);
  const s4Share = big.length ? big.filter((s) => s.m >= 100).length / big.length : NaN;
  const s5 = families
    .filter((f) => tierOf(f.cell.scenario) !== 'E' && f.bh.verdict === 'fail')
    .map((f) => label(f, 'BH FDR'));
  return { min, s1, s2, s3, s4, s4Share, s5, meets: !s1.length && !s2.length && !s3.length && !s4.length && s4Share >= 0.5 && !s5.length };
}

export function isContamination(s: P3Scenario) {
  return CONTAMINATION_SCENARIOS.includes(s);
}
