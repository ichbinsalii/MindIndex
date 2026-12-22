/**
 * Phase 6 generator v3 (docs/phase6/05_SIMULATION_PROTOCOL_v0.1.md §3). Research only; nothing in production
 * imports it.
 *
 * It is the protocol v2 generator (tests/helpers/multivariableSim.ts, `simulateP3` with `generator: 2`) for the
 * P-null / P-effect / E-unmeasured / R-feedback / R-error-slip paths, made parametric:
 * - state persistence ψ (v2: φ), exposure persistence ρ_x (v2: 0.3), effect β per 30 min in the two effect domains
 *   (reaction, working memory; v2: 0 or 0.3);
 * - NEW session measurement error m (reliability r = 1 / (1 + σ_m²), the state having unit variance), NEW reporting
 *   error in the exposure, NEW device level shift. Each new source draws from its own random stream, so with all new
 *   sources off the main stream is untouched and the output equals v2 bit for bit (continuity tests in
 *   tests/research/phase6/p6-generator.test.ts);
 * - t(5) innovations (stress cell; changes the main stream by design).
 * Day order, recording, rounding and clamping are exactly those of v2.
 *
 * Version 3.1 (session 5, review S4 §3.5 and §6) adds opt-in sources, each on its own stream or without random numbers.
 * With all of them off, the output is that of version 3.0 bit for bit (golden hash over the 47 cells of manifest v0.2):
 * - `early`: under-recording when the daily log is saved before the day ends;
 * - `carryover`: a second lag of the exposure in the outcome;
 * - `assignment` extensions for the randomized design: blocks, a cap, adherence, rebound;
 * - option `latent`: also returns the unrecorded series of the same dataset (diagnostics only).
 */
import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import { DURATION_CEILING } from '@/core/lifestyle/durationLimits';
import type { AssociationDay } from '@/core/scoring-engine';
import { isWeekendDay } from '@/core/scoring-engine';
import { localDateToDayNumber } from '@/core/scoring-engine/dates';
import { hashStringToSeed, mulberry32 } from '@/core/statistics';
import { addDays } from '@/utils/time';

export const GENERATOR_V3_VERSION = 'p6-generator-3.1';
export const P6_TODAY = '2026-12-18';

export type P6Missing = 'none' | 'mcar' | 'informative';
export type P6Stress = 'none' | 'confound-weak' | 'confound-strong' | 'feedback' | 'slip' | 'level-shift' | 't5';

export interface P6Cell {
  days: number;
  psi: number;
  /** Var(state) / (Var(state) + σ_m²), state variance 1. 1 = no session error (v2). */
  reliability: number;
  rhoX: number;
  /** Structural effect of +30 min of X_{t−1} in the effect domains (z units). */
  beta: number;
  missing: P6Missing;
  /** Var(reporting error) / Var(true exposure). 0 = none (v2). */
  reportRatio: number;
  stress: P6Stress;
  /** Effect of X_{t−2} as a share of β (carryover of the exposure beyond lag 1). Absent or 0 = none (v2). */
  carryover?: number;
  early?: P6Early;
  /**
   * Randomized design (R1/R2 prototypes): each kept day is assigned A_t ~ Bernoulli(p) from its own stream; an
   * assigned day lowers the true exposure by `shiftMin` minutes (x̃ −= shiftMin / 30). Absent = observational (v2).
   */
  assignment?: P6Assignment;
}

/**
 * Early saving of the daily log (docs/phase6/TARGET_RUN_SPEC_v0.3.md §3). On day d the log is saved early with
 * probability expit(a − stateSlope · z_d), z_d the person's latent state that day (mean of the four domain states, no
 * session error, standardised), and a set so that the marginal probability is `share`. An early log records the
 * exposure so far, S · X_d with S ~ U(sMin, 1). Order: floor at 0 → S → reporting error → floor at 0 → 15-min
 * rounding. The outcome always depends on the full exposure. Positive slope: worse days are cut short more often.
 */
export interface P6Early {
  share: number;
  sMin: number;
  stateSlope: number;
}

export interface P6Assignment {
  /** P(A_t = 1) for the daily design; must be 0.5 for blocks. */
  p: number;
  /** Minutes taken off the exposure of an assigned, adhered day. */
  shiftMin: number;
  /** Absent or 1: independent daily assignment. b > 1: blocks of b days in pairs, one assigned, random order. */
  blockDays?: number;
  /** The exposure of an assigned, adhered day is also capped at this many minutes. */
  capMin?: number;
  /** Probability that an assigned day is followed (independent of everything else). Absent = 1. */
  adherence?: number;
  /** Share of a day's achieved reduction that is added to the next day's exposure. Absent = 0. */
  rebound?: number;
}

/** SD of the mean of the four domain states: Var = 0.3 + 0.7 / 4. */
export const STATE_MEAN_SD = Math.sqrt(0.3 + 0.7 / 4);

const interceptCache = new Map<string, number>();
/** a with E expit(a − slope · Z) = share, Z ~ N(0, 1) (trapezoid on ±8, bisection). */
export function earlyIntercept(share: number, slope: number): number {
  const key = `${share}|${slope}`;
  const hit = interceptCache.get(key);
  if (hit !== undefined) return hit;
  const mean = (a: number) => {
    let s = 0;
    let w = 0;
    for (let i = 0; i <= 1600; i++) {
      const z = -8 + i * 0.01;
      const d = Math.exp(-0.5 * z * z);
      w += d;
      s += d / (1 + Math.exp(-(a - slope * z)));
    }
    return s / w;
  };
  let lo = -20;
  let hi = 20;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (mean(mid) < share) lo = mid;
    else hi = mid;
  }
  interceptCache.set(key, (lo + hi) / 2);
  return (lo + hi) / 2;
}

export const EFFECT_DOMAINS: readonly DomainId[] = ['reaction', 'working_memory'];

export function p6CellKey(c: P6Cell): string {
  const base = `T${c.days}|psi${c.psi}|r${c.reliability}|rho${c.rhoX}|b${c.beta}|${c.missing}|rep${c.reportRatio}|${c.stress}`;
  const early = c.early ? `|early${c.early.share}-${c.early.sMin}-${c.early.stateSlope}` : '';
  return `${base}${early}${c.carryover ? `|carry${c.carryover}` : ''}`;
}

export function structuralBeta(c: P6Cell): Record<DomainId, number> {
  return Object.fromEntries(DOMAIN_IDS.map((k) => [k, EFFECT_DOMAINS.includes(k) ? c.beta : 0])) as Record<DomainId, number>;
}

function gaussian(rand: () => number): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    let u = 0;
    while (u === 0) u = rand();
    const r = Math.sqrt(-2 * Math.log(u));
    const a = 2 * Math.PI * rand();
    spare = r * Math.sin(a);
    return r * Math.cos(a);
  };
}

class Ar1 {
  private v: number | null = null;
  constructor(private readonly rho: number, private readonly innov: () => number) {}
  next(): number {
    const e = this.innov();
    this.v = this.v === null ? e : this.rho * this.v + Math.sqrt(1 - this.rho * this.rho) * e;
    return this.v;
  }
}

const expit = (z: number) => 1 / (1 + Math.exp(-z));
const roundStep = (v: number, step: number) => Math.round(v / step) * step;
const clip = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ceilStep = (v: number, step: number) => Math.ceil(v / step - 1e-9) * step;
/** Variance of x̃ = 0.5·(weekend − 2/7) + ν with Var ν = 1 (as v2). */
const VX = 1 + 0.25 * (2 / 7) * (5 / 7);

export interface P6Dataset {
  days: AssociationDay[];
  beta: Record<DomainId, number>;
  /** A_t for each kept day (same order as `days`), only for a randomized cell. */
  assignment?: number[];
  /** Only with `options.latent`. One entry per kept day. */
  latent?: P6Latent;
}

export interface P6Latent {
  /** True exposure (minutes), after the floor, assignment and cap. */
  xTrue: number[];
  /** Exposure before 15-minute rounding: after early saving, reporting error and the floor. */
  xReported: number[];
  /** Outcomes before clipping and rounding, per domain (DOMAIN_IDS order). */
  yRaw: number[][];
  sleep: number[];
  test: boolean[];
  log: boolean[];
  sleepField: boolean[];
  /** 1 when the log was saved early. */
  early: number[];
}

/** Seed namespaces the generator accepts (docs/phase6/SEED_REGISTRY.md); p6confirm| stays sealed. */
export function assertP6Namespace(label: string): void {
  if (!/^p6(dev|smoke|target)\|/.test(label)) throw new Error(`seed namespace not allowed: ${label.split('|')[0]}|`);
}

/** One dataset of `cell.days` calendar days ending on P6_TODAY. */
export function simulateP6(cell: P6Cell, seedLabel: string, options: { latent?: boolean } = {}): P6Dataset {
  const { days: D, psi, missing, stress } = cell;
  assertP6Namespace(seedLabel);
  if (!(cell.reliability > 0 && cell.reliability <= 1)) throw new Error('reliability must be in (0, 1]');
  const burn = 60;
  const total = D + burn;
  const rand = mulberry32(hashStringToSeed(seedLabel));
  const normal = gaussian(rand);
  const t5 = () => {
    const z = normal();
    let chi = 0;
    for (let i = 0; i < 5; i++) chi += normal() ** 2;
    return z / Math.sqrt(chi / 5) / Math.sqrt(5 / 3);
  };
  const innov = stress === 't5' ? t5 : normal;
  // Independent streams for the sources v2 does not have.
  const sessionNormal = gaussian(mulberry32(hashStringToSeed(`${seedLabel}|v3-session`)));
  const reportNormal = gaussian(mulberry32(hashStringToSeed(`${seedLabel}|v3-report`)));
  const shiftRand = mulberry32(hashStringToSeed(`${seedLabel}|v3-shift`));
  const assignRand = cell.assignment ? mulberry32(hashStringToSeed(`${seedLabel}|v3-assign`)) : null;
  const design = cell.assignment;
  const adherence = design?.adherence ?? 1;
  const adhereRand = design && adherence < 1 ? mulberry32(hashStringToSeed(`${seedLabel}|v3-adhere`)) : null;
  const blockDays = design?.blockDays ?? 1;
  if (design && blockDays > 1 && design.p !== 0.5) throw new Error('paired blocks need p = 0.5');
  const early = cell.early;
  const earlyRand = early ? mulberry32(hashStringToSeed(`${seedLabel}|v3-early`)) : null;
  const earlyA = early ? earlyIntercept(early.share, early.stateSlope) : 0;
  const carryover = cell.carryover ?? 0;
  const latent: P6Latent | null = options.latent
    ? { xTrue: [], xReported: [], yRaw: [], sleep: [], test: [], log: [], sleepField: [], early: [] }
    : null;
  const assignment: number[] = [];
  const sigmaM = Math.sqrt((1 - cell.reliability) / cell.reliability);
  const sigmaU = 30 * Math.sqrt(cell.reportRatio * VX);

  const ar = (rho: number) => new Ar1(rho, innov);
  const U = ar(0.7);
  const sB = ar(0.4);
  const rB = ar(0.5);
  const wB = ar(0.3);
  const nu = ar(cell.rhoX);
  const c = ar(psi);
  const e = DOMAIN_IDS.map(() => ar(psi));
  const beta = structuralBeta(cell);
  const start = addDays(P6_TODAY, -(D - 1))!;

  const drawSecondHalf = () => Math.floor(D / 2) + Math.floor(rand() * (D - 1 - Math.floor(D / 2)));
  const slipDays = new Set<number>();
  if (stress === 'slip') slipDays.add(drawSecondHalf());
  const shiftDay = stress === 'level-shift' ? Math.floor(D / 2) + Math.floor(shiftRand() * (D - 1 - Math.floor(D / 2))) : Infinity;
  const kappa = stress === 'confound-strong' ? { y: 0.3, x: 0.5 } : stress === 'confound-weak' ? { y: 0.15, x: 0.25 } : null;

  const recordedVideo = (video: number, d: number) => {
    const rec = roundStep(video, 15);
    return slipDays.has(d) ? Math.min(DURATION_CEILING.shortVideo, 10 * rec) : rec;
  };
  const recordedScreen = (video: number, extra: number, d: number) => {
    const rec = recordedVideo(video, d);
    const base = slipDays.has(d) ? rec : video;
    return Math.max(ceilStep(rec, 30), roundStep(base + extra, 30));
  };

  let prevXt = 0;
  let prevXTrue = 45;
  let prev2XTrue = 45;
  let prevReduction = 0;
  let firstOfPair = 0;
  const out: AssociationDay[] = [];
  for (let i = 0; i < total; i++) {
    const d = i - burn;
    const date = addDays(start, d)!;
    const weekend = isWeekendDay(localDateToDayNumber(date)!) ? 1 : 0;
    const u = U.next();
    const r = rB.next();
    const w = wB.next();
    const s = sB.next();
    const ci = c.next();
    const tau = (0.3 * Math.max(0, d)) / D;
    const eps = DOMAIN_IDS.map((_, k) => Math.sqrt(0.3) * ci + Math.sqrt(0.7) * (e[k] as Ar1).next());
    const m = sigmaM > 0 ? DOMAIN_IDS.map(() => sigmaM * sessionNormal()) : null;
    const terms = kappa ? kappa.y * u : 0;
    const shift = d >= shiftDay ? 0.5 : 0;
    const y = DOMAIN_IDS.map((k, j) => {
      let v = tau + (beta[k] * (prevXTrue - 45)) / 30 + terms + (eps[j] as number);
      if (carryover) v += (carryover * beta[k] * (prev2XTrue - 45)) / 30;
      if (m) v += m[j] as number;
      if (shift) v += shift;
      return v;
    });
    const epsMean = eps.reduce((a, b) => a + b, 0) / eps.length;
    const obsMean = m ? epsMean + m.reduce((a, b) => a + b, 0) / m.length : epsMean;

    let xt = 0.5 * (weekend - 2 / 7) + nu.next();
    if (kappa) xt += kappa.x * u;
    else if (stress === 'feedback') xt += -0.4 * obsMean;
    let assigned = 0;
    let reduction = 0;
    let xTrue: number;
    if (assignRand && design && d >= 0) {
      if (blockDays === 1) assigned = assignRand() < design.p ? 1 : 0;
      else {
        const pos = d % (2 * blockDays);
        if (pos === 0) firstOfPair = assignRand() < 0.5 ? 1 : 0;
        assigned = pos < blockDays ? firstOfPair : 1 - firstOfPair;
      }
      const follows = assigned === 1 && (!adhereRand || adhereRand() < adherence);
      if (design.rebound) xt += (design.rebound * prevReduction) / 30;
      const without = Math.max(0, 45 + 30 * xt);
      if (follows) xt -= design.shiftMin / 30;
      xTrue = Math.max(0, 45 + 30 * xt);
      if (follows && design.capMin !== undefined) xTrue = Math.min(xTrue, design.capMin);
      reduction = without - xTrue;
    } else xTrue = Math.max(0, 45 + 30 * xt);

    if (d >= 0) {
      let saved = 1;
      let savedEarly = 0;
      if (early && earlyRand) {
        // Both numbers are always drawn, so the stream position does not depend on the state.
        const u1 = earlyRand();
        const u2 = earlyRand();
        savedEarly = u1 < expit(earlyA - (early.stateSlope * epsMean) / STATE_MEAN_SD) ? 1 : 0;
        if (savedEarly) saved = early.sMin + (1 - early.sMin) * u2;
      }
      const soFar = savedEarly ? saved * xTrue : xTrue;
      const video = sigmaU > 0 ? Math.max(0, soFar + sigmaU * reportNormal()) : soFar;
      const allExtra = Math.max(0, 150 + 60 * normal());
      const extra = savedEarly ? saved * allExtra : allExtra;
      let logPresent = true;
      let testPresent = true;
      const fieldPresent = { sleep: true, stress: true, work: true };
      if (missing === 'mcar') {
        testPresent = rand() >= 0.25;
        logPresent = rand() >= 0.2;
        fieldPresent.sleep = rand() >= 0.05;
        fieldPresent.stress = rand() >= 0.05;
        fieldPresent.work = rand() >= 0.05;
      } else if (missing === 'informative') {
        testPresent = rand() >= expit(-1.2 + 0.7 * prevXt - 0.6 * epsMean);
        logPresent = rand() >= expit(-1.5 + 0.6 * xt);
      }
      const lifestyle: Record<string, number | null> = logPresent
        ? {
            shortVideoMin: recordedVideo(video, d),
            sleepHours: fieldPresent.sleep ? roundStep(clip(7 + 0.9 * s, 3, 11), 0.5) : null,
            stress: fieldPresent.stress ? clip(Math.round(4 + 1.8 * r), 0, 10) : null,
            workHours: fieldPresent.work ? roundStep(clip(5 + 2 * w, 0, 16), 0.5) : null,
            screenTimeMin: recordedScreen(video, extra, d),
          }
        : {};
      const domainZ: Partial<Record<DomainId, number | null>> = {};
      DOMAIN_IDS.forEach((k, j) => {
        domainZ[k] = testPresent ? Math.round(clip(y[j] as number, -4, 4) * 100) / 100 : null;
      });
      out.push({ localDate: date, lifestyle, domainZ });
      if (assignRand) assignment.push(assigned);
      if (latent) {
        latent.xTrue.push(xTrue);
        latent.xReported.push(video);
        latent.yRaw.push([...y]);
        latent.sleep.push(roundStep(clip(7 + 0.9 * s, 3, 11), 0.5));
        latent.test.push(testPresent);
        latent.log.push(logPresent);
        latent.sleepField.push(fieldPresent.sleep);
        latent.early.push(savedEarly);
      }
    }
    prevXt = xt;
    prev2XTrue = prevXTrue;
    prevXTrue = xTrue;
    prevReduction = reduction;
  }
  const result: P6Dataset = assignRand ? { days: out, beta, assignment } : { days: out, beta };
  if (latent) result.latent = latent;
  return result;
}
