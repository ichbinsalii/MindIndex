/**
 * Phase 6 exploratory checks (docs/phase6/05_SIMULATION_PROTOCOL_v0.md §9). Research only: nothing in
 * production imports this file. Development seeds only (docs/phase6/SEED_REGISTRY.md).
 *
 * - H-1: candidate W (repository implementation, calendarWildTest) when the outcome is an AR(1) state plus
 *   white session error and the exposure is a persistent AR(1), independent of the outcome (null).
 * - S5 replication: the Phase 3.1 S5 cell (P-null|d365|phi0.3|mcar), primary unit W:M1:model_complete,
 *   with new development seeds and the pilot's method parameters.
 */
import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import { analyzeMultivariableV2 } from '@/core/scoring-engine';
import { calendarWildTest, createCalendarWildFitter, hashStringToSeed, mulberry32, studentTTwoSidedP } from '@/core/statistics';
import { normalGenerator } from '@/core/statistics/calendar-ar1';

import { P3_TODAY, simulateP3, type P3Cell } from './multivariableSim';
import { RUN_V2 } from './p3v2Runner';

export const P6_EXPLORE_VERSION = 'p6-explore-1';

/** Seeds for Phase 6 exploratory work. Refuses every namespace except p6dev| and p6smoke|. */
export function p6Seed(label: string): number {
  if (!/^p6(dev|smoke)\|/.test(label)) throw new Error(`seed namespace not allowed for exploratory work: ${label.split('|')[0]}|`);
  return hashStringToSeed(label);
}

export interface H1Condition {
  psi: number;
  reliability: number;
  rhoX: number;
  T: number;
}

export const H1_CONDITIONS: readonly H1Condition[] = [0.9, 0.3].flatMap((rhoX) =>
  [0.5, 1].flatMap((reliability) => (rhoX === 0.3 && reliability === 1 ? [] : [120, 365].map((T) => ({ psi: 0.8, reliability, rhoX, T })))),
);

export const h1Key = (c: H1Condition) => `psi${c.psi}|r${c.reliability}|rho${c.rhoX}|T${c.T}`;

/** Stationary AR(1) with the given marginal variance, started from its stationary distribution. */
function ar1(normal: () => number, phi: number, variance: number, T: number): number[] {
  const out = new Array<number>(T);
  out[0] = normal() * Math.sqrt(variance);
  const sd = Math.sqrt(variance * (1 - phi * phi));
  for (let i = 1; i < T; i++) out[i] = phi * (out[i - 1] as number) + normal() * sd;
  return out;
}

export function simulateH1(c: H1Condition, label: string): { t: number[]; x: number[]; y: number[] } {
  const normal = normalGenerator(mulberry32(p6Seed(label)));
  const s = c.reliability > 0 ? ar1(normal, c.psi, c.reliability, c.T) : new Array<number>(c.T).fill(0);
  const sdM = Math.sqrt(1 - c.reliability);
  const y = s.map((v) => v + normal() * sdM);
  const x = ar1(normal, c.rhoX, 1, c.T);
  return { t: Array.from({ length: c.T }, (_, i) => i + 1), x, y };
}

/** [ok, p, beta, hc3Se, critical95, phi]; NaN where undefined. */
export type H1Record = [number, number, number, number, number, number];

export function runH1(c: H1Condition, rep: number, stage: 'p6dev' | 'p6smoke'): H1Record {
  const label = `${stage}|h1|${h1Key(c)}|${rep}`;
  const { t, x, y } = simulateH1(c, label);
  const ones = t.map(() => 1);
  const full = createCalendarWildFitter([ones, x], t, 1, { phiMin: RUN_V2.phiMin, phiMax: RUN_V2.phiMax });
  const nul = createCalendarWildFitter([ones], t, -1, { phiMin: RUN_V2.phiMin, phiMax: RUN_V2.phiMax });
  if (!full || !nul) return [0, NaN, NaN, NaN, NaN, NaN];
  const w = calendarWildTest(full, nul, 1, y, {
    replicates: RUN_V2.replicates,
    maxFailureShare: RUN_V2.maxFailureShare,
    rngTest: mulberry32(p6Seed(`${label}|test`)),
    rngInterval: mulberry32(p6Seed(`${label}|interval`)),
  });
  if (!w.ok) return [0, NaN, NaN, NaN, NaN, NaN];
  const r = w.result;
  return [1, r.p, r.beta, r.hc3Se, r.interval?.critical95 ?? NaN, r.phi];
}

/** [ok, beta, hc3Se, modelSe, phi, p HC3 t(n−2), p model t(n−2)]; Check 1b of EXPLORATORY_S3_PLAN.md (no bootstrap). */
export type H2bRecord = [number, number, number, number, number, number, number];

export function runH2b(rep: number, stage: 'p6dev' | 'p6smoke'): H2bRecord {
  const c = H2_CONDITION;
  const label = `${stage}|h2b|${h1Key(c)}|${rep}`;
  const { t, x, y } = simulateH1(c, label);
  const ones = t.map(() => 1);
  const full = createCalendarWildFitter([ones, x], t, 1, { phiMin: RUN_V2.phiMin, phiMax: RUN_V2.phiMax });
  const fit = full?.fit(y) ?? null;
  if (!fit || fit.hc3Var === null) return [0, NaN, NaN, NaN, NaN, NaN, NaN];
  const beta = fit.beta[1] as number;
  const hc3Se = Math.sqrt(fit.hc3Var);
  const modelSe = Math.sqrt(fit.modelVar);
  const df = c.T - 2;
  return [1, beta, hc3Se, modelSe, fit.phi, studentTTwoSidedP(beta / hc3Se, df) ?? NaN, studentTTwoSidedP(beta / modelSe, df) ?? NaN];
}

export const S5_CELL: P3Cell = { scenario: 'P-null', days: 365, phi: 0.3, missing: 'mcar' };

/** Per domain: [status 0 computed / 1 refused, n, p]. */
export type S5Record = Record<DomainId, [number, number, number]>;

export function runS5(rep: number, stage: 'p6dev' | 'p6smoke'): S5Record {
  const label = `${stage}|s5rep|P-null|d365|phi0.3|mcar|${rep}`;
  p6Seed(label);
  const { days } = simulateP3(S5_CELL, label, { generator: 2 });
  const analysis = analyzeMultivariableV2(days, P3_TODAY, RUN_V2, { comparison: false });
  if (!analysis) throw new Error('invalid analysis date');
  const out = {} as S5Record;
  for (const d of DOMAIN_IDS) out[d] = [1, 0, NaN];
  for (const r of analysis.results) {
    if (r.model.id !== 'M1' || r.sample.definition !== 'model_complete') continue;
    out[r.outcome] = r.estimate ? [0, r.sample.n, r.estimate.p] : [1, r.sample.n, NaN];
  }
  return out;
}

/** H-2 (session 3): the C3 condition of H-1 at T = 365 with fresh development seeds. */
export const H2_CONDITION: H1Condition = { psi: 0.8, reliability: 0.5, rhoX: 0.3, T: 365 };

/**
 * [ok, W restricted-bootstrap p, beta, hc3Se, critical95, phi, modelSe, p HC3 t(n − 2), p model t(n − 2)].
 * The last two use the same observed fit as W, so W and the analytic tests are paired on each dataset.
 */
export type H2Record = [number, number, number, number, number, number, number, number, number];

export function runH2(rep: number, stage: 'p6dev' | 'p6smoke'): H2Record {
  const c = H2_CONDITION;
  const label = `${stage}|h2|${h1Key(c)}|${rep}`;
  const { t, x, y } = simulateH1(c, label);
  const ones = t.map(() => 1);
  const full = createCalendarWildFitter([ones, x], t, 1, { phiMin: RUN_V2.phiMin, phiMax: RUN_V2.phiMax });
  const nul = createCalendarWildFitter([ones], t, -1, { phiMin: RUN_V2.phiMin, phiMax: RUN_V2.phiMax });
  const bad: H2Record = [0, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN];
  if (!full || !nul) return bad;
  const fit = full.fit(y);
  const w = calendarWildTest(full, nul, 1, y, {
    replicates: RUN_V2.replicates,
    maxFailureShare: RUN_V2.maxFailureShare,
    rngTest: mulberry32(p6Seed(`${label}|test`)),
    rngInterval: mulberry32(p6Seed(`${label}|interval`)),
  });
  if (!w.ok || !fit) return bad;
  const r = w.result;
  const df = c.T - 2;
  const modelSe = Math.sqrt(fit.modelVar);
  return [1, r.p, r.beta, r.hc3Se, r.interval?.critical95 ?? NaN, r.phi, modelSe, studentTTwoSidedP(r.beta / r.hc3Se, df) ?? NaN, studentTTwoSidedP(r.beta / modelSe, df) ?? NaN];
}
