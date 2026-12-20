/**
 * Numerical reference targets for protocol v2 (docs/STATISTICAL_ENGINE_PHASE3_1.md §6.2).
 *
 * τ_O for one cell and one group: a pooled profile-ML GLS fit with common coefficients over
 * R = ⌈60,000 / D⌉ independent series of the cell's design, stacked with 10,000-day gaps so that
 * φ^gap = 0 and each series starts with the stationary treatment. Columns: intercept, within-series
 * day, exposure in units of 30 minutes, the model's raw covariates. φ is profiled on the same grid
 * as the estimators. The OLS benchmark target is the same fit at φ = 0. Seeds:
 * `p3v2target|<cell>|g<group>|s<series>`, independent of the smoke and pilot seeds.
 */
import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import { buildV2Samples, MULTIVARIABLE_MODELS, MULTIVARIABLE_V2_PARAMETERS, type AlignedRow, type ModelSpec } from '@/core/scoring-engine';
import { localDateToDayNumber } from '@/core/scoring-engine/dates';
import { choleskyFactor, choleskySolveFactor, whiteningCoefficients } from '@/core/statistics';

import { cellKey, P3_TODAY, simulateP3, type P3Cell } from './multivariableSim';

export const TARGET_SERIES_OBS = 60_000;
export const TARGET_GROUPS = 10;
export const TARGET_GAP_DAYS = 10_000;

export type DesignKey = 'M1:model_complete' | 'M0:common_complete' | 'M1:common_complete' | 'M2:common_complete';
export const PRIMARY_DESIGN: DesignKey = 'M1:model_complete';
export const ALL_DESIGNS: readonly DesignKey[] = ['M1:model_complete', 'M0:common_complete', 'M1:common_complete', 'M2:common_complete'];

const modelOf = (d: DesignKey) => MULTIVARIABLE_MODELS.find((m) => m.id === d.slice(0, 2)) as ModelSpec;

export const targetSeed = (cell: P3Cell, group: number, series: number) => `p3v2target|${cellKey(cell)}|g${group}|s${series}`;

export interface DesignTarget {
  /** Per domain: GLS coefficient per 30 min at the profiled φ, and that φ. */
  gls: Record<DomainId, { beta: number; phi: number }>;
  /** OLS (φ = 0) coefficient per 30 min; only for the primary design. */
  ols: Record<DomainId, number> | null;
  n: number;
}

export interface GroupTarget {
  cell: string;
  contamination: boolean;
  group: number;
  series: number;
  designs: Partial<Record<DesignKey, DesignTarget>>;
}

interface Stack {
  t: number[];
  columns: number[][];
  ys: number[][];
}

function emptyStack(k: number): Stack {
  return { t: [], columns: Array.from({ length: k }, () => []), ys: DOMAIN_IDS.map(() => []) };
}

/** Grid identical to the estimators' (createCalendarWildFitter, createCalendarAr1Fitter). */
export function phiGrid(phiMin = MULTIVARIABLE_V2_PARAMETERS.phiMin, phiMax = MULTIVARIABLE_V2_PARAMETERS.phiMax, step = 0.01): number[] {
  const phis: number[] = [];
  const steps = Math.round((phiMax - phiMin) / step);
  for (let s = 0; s <= steps; s++) phis.push(Math.min(phiMax, phiMin + s * step));
  if (phis[phis.length - 1] !== phiMax) phis.push(phiMax);
  return phis;
}

/** Cross-products of the whitened columns and outcomes at one φ. */
function crossProducts(stack: Stack, phi: number) {
  const n = stack.t.length;
  const k = stack.columns.length;
  const wc = whiteningCoefficients(stack.t, phi);
  if (!wc) return null;
  const all = [...stack.columns, ...stack.ys];
  const q = all.length;
  const z = all.map(() => new Float64Array(n));
  let logDet = 0;
  for (let i = 0; i < n; i++) {
    const a = wc.a[i] as number;
    const r = wc.root[i] as number;
    if (i > 0) logDet += 2 * Math.log(r);
    for (let c = 0; c < q; c++) {
      const w = all[c] as number[];
      (z[c] as Float64Array)[i] = i === 0 ? (w[0] as number) : ((w[i] as number) - a * (w[i - 1] as number)) / r;
    }
  }
  const S = Array.from({ length: q }, () => new Array<number>(q).fill(0));
  for (let c = 0; c < q; c++) {
    const zc = z[c] as Float64Array;
    for (let d = c; d < q; d++) {
      const zd = z[d] as Float64Array;
      let s = 0;
      for (let i = 0; i < n; i++) s += (zc[i] as number) * (zd[i] as number);
      (S[c] as number[])[d] = s;
      (S[d] as number[])[c] = s;
    }
  }
  return { S, k, logDet, n };
}

function solveDomains(cp: NonNullable<ReturnType<typeof crossProducts>>) {
  const { S, k, n, logDet } = cp;
  const XtX = S.slice(0, k).map((row) => row.slice(0, k));
  const L = choleskyFactor(XtX, 1e-12);
  if (!L) return null;
  return DOMAIN_IDS.map((_, j) => {
    const col = k + j;
    const Xty = S.slice(0, k).map((row) => row[col] as number);
    const beta = choleskySolveFactor(L, Xty);
    let rss = (S[col] as number[])[col] as number;
    for (let a = 0; a < k; a++) rss -= (beta[a] as number) * (Xty[a] as number);
    return { beta, rss, logLik: -(n / 2) * Math.log(rss / n) - 0.5 * logDet };
  });
}

/** Profile-ML pooled GLS for every domain; the exposure is column 2 (units of 30 minutes). */
export function pooledFit(stack: Stack, phis: readonly number[] = phiGrid()) {
  const best = DOMAIN_IDS.map(() => ({ logLik: -Infinity, beta: NaN, phi: NaN }));
  for (const phi of phis) {
    const cp = crossProducts(stack, phi);
    if (!cp) continue;
    const sol = solveDomains(cp);
    if (!sol) continue;
    sol.forEach((s, j) => {
      const b = best[j] as { logLik: number; beta: number; phi: number };
      if (s.rss > 0 && s.logLik > b.logLik) Object.assign(b, { logLik: s.logLik, beta: s.beta[2] as number, phi });
    });
  }
  const cp0 = crossProducts(stack, 0);
  const sol0 = cp0 ? solveDomains(cp0) : null;
  return {
    gls: Object.fromEntries(DOMAIN_IDS.map((d, j) => [d, { beta: (best[j] as { beta: number }).beta, phi: (best[j] as { phi: number }).phi }])) as Record<
      DomainId,
      { beta: number; phi: number }
    >,
    ols: Object.fromEntries(DOMAIN_IDS.map((d, j) => [d, sol0 ? (sol0[j]!.beta[2] as number) : NaN])) as Record<DomainId, number>,
  };
}

/** Appends one series' rows of one design to the stack (rows identical across domains). */
function appendSeries(stack: Stack, rowsByDomain: readonly AlignedRow[][], model: ModelSpec, offset: number, startDay: number) {
  const ref = rowsByDomain[0] as AlignedRow[];
  for (const rows of rowsByDomain) {
    if (rows.length !== ref.length || rows.some((r, i) => r.t !== (ref[i] as AlignedRow).t)) {
      throw new Error('target stacking expects the same complete-case days in every domain');
    }
  }
  ref.forEach((row, i) => {
    stack.t.push(offset + (row.t - startDay));
    const cols = [1, row.t - startDay, row.x / 30, ...model.covariates.map((c) => row.covariates[c.id] as number)];
    cols.forEach((v, c) => (stack.columns[c] as number[]).push(v));
    DOMAIN_IDS.forEach((_, j) => (stack.ys[j] as number[]).push((rowsByDomain[j] as AlignedRow[])[i]!.y));
  });
}

/** One group of the numerical reference target for `cell` (generator version 2). */
export function targetGroup(cell: P3Cell, group: number, options: { contamination: boolean; designs: readonly DesignKey[]; seriesObs?: number }): GroupTarget {
  const R = Math.ceil((options.seriesObs ?? TARGET_SERIES_OBS) / cell.days);
  const stacks = new Map(options.designs.map((d) => [d, emptyStack(3 + modelOf(d).covariates.length)]));
  const startDay = (localDateToDayNumber(P3_TODAY) as number) - (cell.days - 1);
  for (let s = 0; s < R; s++) {
    const { days } = simulateP3(cell, targetSeed(cell, group, s), { generator: 2, contamination: options.contamination });
    const samples = DOMAIN_IDS.map((d) => buildV2Samples(days, P3_TODAY, d)!);
    const offset = s * (cell.days + TARGET_GAP_DAYS);
    for (const design of options.designs) {
      const rows = samples.map((x) => (design === PRIMARY_DESIGN ? x.primary.rows : x.common.rows));
      appendSeries(stacks.get(design) as Stack, rows, modelOf(design), offset, startDay);
    }
  }
  const designs: GroupTarget['designs'] = {};
  for (const design of options.designs) {
    const stack = stacks.get(design) as Stack;
    const fit = pooledFit(stack);
    designs[design] = { gls: fit.gls, ols: design === PRIMARY_DESIGN ? fit.ols : null, n: stack.t.length };
  }
  return { cell: cellKey(cell), contamination: options.contamination, group, series: R, designs };
}

export interface TargetSummary {
  mean: number;
  se: number;
  sd: number;
  groups: number;
  phiMean?: number;
}

/** Mean over groups with SE = SD / √G, per design × domain × estimator. */
export function summarizeGroups(groups: readonly GroupTarget[]) {
  const out: Partial<Record<DesignKey, { gls: Record<DomainId, TargetSummary>; ols: Record<DomainId, TargetSummary> | null }>> = {};
  const designs = new Set(groups.flatMap((g) => Object.keys(g.designs) as DesignKey[]));
  const summarize = (v: number[], phis?: number[]): TargetSummary => {
    const G = v.length;
    const mean = v.reduce((a, b) => a + b, 0) / G;
    const sd = G > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / (G - 1)) : NaN;
    const s: TargetSummary = { mean, sd, se: sd / Math.sqrt(G), groups: G };
    if (phis) s.phiMean = phis.reduce((a, b) => a + b, 0) / phis.length;
    return s;
  };
  for (const design of designs) {
    const gs = groups.map((g) => g.designs[design]).filter((x): x is DesignTarget => x !== undefined);
    out[design] = {
      gls: Object.fromEntries(DOMAIN_IDS.map((d) => [d, summarize(gs.map((g) => g.gls[d].beta), gs.map((g) => g.gls[d].phi))])) as Record<DomainId, TargetSummary>,
      ols: gs.every((g) => g.ols) ? (Object.fromEntries(DOMAIN_IDS.map((d) => [d, summarize(gs.map((g) => g.ols![d]))])) as Record<DomainId, TargetSummary>) : null,
    };
  }
  return out;
}
