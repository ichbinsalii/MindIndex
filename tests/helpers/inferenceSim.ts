/**
 * Scenario generator for validating temporal inference (Phase 2). Test-only, reproducible.
 *
 * Exposure x_d: stationary AR(1), unit variance; recorded minutes = 60 + 20·x (no clipping, so
 * window means are an exact linear transform and Spearman's estimand is unaffected).
 * Outcomes y_{k,d} for the four domains: β_k · Z_d + e_{k,d}, where Z_d is the standardized mean
 * of x over the effect window and e_k are AR(1) noise series that share a common component
 * (cross-domain correlation `domainCorrelation`).
 * Options add a nonlinear common trend and MCAR or informative missingness.
 * Misspecification options (Phase 2.1, spec §3.6) leave the default stream untouched:
 * - 'ar2_noise': outcome noise is AR(2) with a₁ = 0.2, a₂ = 0.5 (unit variance; lag-1
 *   autocorrelation 0.4, lag-2 0.58), so an AR(1) error model is wrong;
 * - 't3_innovations': exposure and noise innovations are Student t with 3 df, scaled to unit
 *   variance;
 * - 'lognormal_exposure': recorded minutes = 60·exp(0.5·x), a skewed exposure.
 */
import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import type { AssociationDay } from '@/core/scoring-engine';
import { hashStringToSeed, mulberry32 } from '@/core/statistics';
import { addDays } from '@/utils/time';

export type Missingness = 'none' | 'mcar' | 'informative';
export type Trend = 'none' | 'nonlinear';
export type Misspecification = 'none' | 'ar2_noise' | 't3_innovations' | 'lognormal_exposure';

export interface Scenario {
  days: number;
  phi: number;
  /** Effect per domain (outcome SD units per SD of the window mean). */
  beta: Partial<Record<DomainId, number>>;
  effectWindow: { from: number; to: number };
  domainCorrelation: number;
  missing: Missingness;
  trend: Trend;
  misspecification?: Misspecification;
}

export const TODAY = '2026-12-18';

function normals(seed: number) {
  const rand = mulberry32(seed);
  let spare: number | null = null;
  const z = () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    let u = 0;
    while (u === 0) u = rand();
    const v = rand();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  };
  return { z, rand };
}

/** Variance of the mean of w consecutive values of a unit-variance AR(1) with coefficient φ. */
export function ar1MeanVariance(w: number, phi: number): number {
  let s = w;
  for (let k = 1; k < w; k++) s += 2 * (w - k) * phi ** k;
  return s / (w * w);
}

/**
 * Population Spearman correlation between the analysed window mean and the outcome when the
 * analysed window equals the effect window and the scenario is stationary (no trend, no
 * informative selection): Pearson r = β/√(β² + 1), Spearman = (6/π)·asin(r/2) for Gaussian pairs.
 */
export function trueSpearman(beta: number): number {
  const r = beta / Math.sqrt(beta * beta + 1);
  return (6 / Math.PI) * Math.asin(r / 2);
}

const logistic = (v: number) => 1 / (1 + Math.exp(-v));

export function simulateScenario(s: Scenario, seed: number): AssociationDay[] {
  const { z, rand } = normals(seed);
  const mis = s.misspecification ?? 'none';
  // Student t(3) scaled to unit variance; draws extra normals only in that mode.
  const draw =
    mis === 't3_innovations'
      ? () => {
          const num = z();
          const chi = z() ** 2 + z() ** 2 + z() ** 2;
          return num / Math.sqrt(chi / 3) / Math.sqrt(3);
        }
      : z;
  const burn = 30;
  const total = s.days + burn;
  const innov = Math.sqrt(1 - s.phi * s.phi);
  const x: number[] = [];
  let prev = draw();
  for (let i = 0; i < total; i++) {
    prev = i === 0 ? prev : s.phi * prev + innov * draw();
    x.push(prev);
  }
  const A1 = 0.2;
  const A2 = 0.5;
  const ar2Innov = Math.sqrt(((1 + A2) * ((1 - A2) ** 2 - A1 * A1)) / (1 - A2));
  const prevE: Record<string, number> = {};
  const noise: Record<string, number[]> = {};
  const lastE: Record<string, number> = {};
  const c = s.domainCorrelation;
  for (const d of DOMAIN_IDS) {
    noise[d] = [];
    lastE[d] = 0;
  }
  for (let i = 0; i < total; i++) {
    const common = draw();
    for (const d of DOMAIN_IDS) {
      const shock = Math.sqrt(c) * common + Math.sqrt(1 - c) * draw();
      let e: number;
      if (mis === 'ar2_noise') {
        e = i < 2 ? shock : A1 * lastE[d]! + A2 * prevE[d]! + ar2Innov * shock;
        prevE[d] = lastE[d]!;
      } else {
        e = i === 0 ? shock : s.phi * lastE[d]! + innov * shock;
      }
      lastE[d] = e;
      noise[d]!.push(e);
    }
  }
  const w = s.effectWindow.to - s.effectWindow.from + 1;
  const sdMean = Math.sqrt(ar1MeanVariance(w, s.phi));
  const out: AssociationDay[] = [];
  for (let i = burn; i < total; i++) {
    const day = i - burn; // 0 … days − 1
    let m = 0;
    for (let k = s.effectWindow.from; k <= s.effectWindow.to; k++) m += x[i - k]!;
    const Z = m / w / sdMean;
    const trendY = s.trend === 'nonlinear' ? 1.0 * (1 - Math.exp(-day / 15)) : 0;
    const trendX = s.trend === 'nonlinear' ? 0.8 * (day / s.days) ** 2 : 0;
    const xv = x[i]! + trendX;
    let logMissing = false;
    let outcomeMissing = false;
    if (s.missing === 'mcar') {
      logMissing = rand() < 0.2;
      outcomeMissing = rand() < 0.2;
    } else if (s.missing === 'informative') {
      // High-video days are logged less often; worse outcome days are assessed less often.
      logMissing = rand() < logistic(-1.5 + 0.8 * x[i]!);
      outcomeMissing = rand() < logistic(-1.5 - 0.8 * noise.reaction![i]!);
    } else {
      // Keep the random stream aligned across missingness settings.
      rand();
      rand();
    }
    const domainZ: Partial<Record<DomainId, number | null>> = {};
    for (const d of DOMAIN_IDS) {
      domainZ[d] = outcomeMissing ? null : (s.beta[d] ?? 0) * Z + noise[d]![i]! + trendY;
    }
    out.push({
      localDate: addDays(TODAY, day - (s.days - 1)),
      lifestyle: {
        shortVideoMin: logMissing ? null : mis === 'lognormal_exposure' ? 60 * Math.exp(0.5 * xv) : 60 + 20 * xv,
      },
      domainZ,
    });
  }
  return out;
}

/**
 * Seeds for each phase never overlap (different string prefixes): Phase 2 'dev' and 'val';
 * Phase 2.1 'dev21' and 'confirm21' ('smoke21' only checks the plumbing).
 */
export function scenarioSeed(
  phase: 'dev' | 'val' | 'dev21' | 'confirm21' | 'smoke21',
  cell: string,
  rep: number,
): number {
  return hashStringToSeed(`${phase}|${cell}|${rep}`);
}
