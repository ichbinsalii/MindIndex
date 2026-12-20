/**
 * Phase 3 validation generator (docs/STATISTICAL_ENGINE_PHASE3.md §10.2). Test-only and
 * reproducible. Implements the pre-registered scenarios exactly; any change is a protocol change.
 *
 * Days are generated sequentially (60 burn-in days discarded) so that same-day and lagged
 * dependencies (feedback, mediation) follow the stated order. Recorded values are clipped,
 * rounded to the log control steps, and the scores are clamped and rounded like relativeScore.
 */
import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import type { AssociationDay } from '@/core/scoring-engine';
import { isWeekendDay } from '@/core/scoring-engine';
import { localDateToDayNumber } from '@/core/scoring-engine/dates';
import { DURATION_CEILING } from '@/core/lifestyle/durationLimits';
import { hashStringToSeed, mulberry32 } from '@/core/statistics';
import { addDays } from '@/utils/time';

export const P3_TODAY = '2026-12-18';

export const P3_SCENARIOS = [
  'P-null',
  'P-effect',
  'P-confound',
  'P-mediator',
  'R-correlated',
  'R-feedback',
  'R-practice',
  'R-informative',
  'R-ar2',
  'R-t3',
  'R-hetero',
  'R-drift',
  'R-influential',
  'E-unmeasured',
  'E-stress-confound',
  'E-stress-mediator',
  'E-meas-error',
] as const;
/** Scenarios added by generator version 2 (docs/STATISTICAL_ENGINE_PHASE3_1.md §7). */
export const P3V2_NEW_SCENARIOS = [
  'P-null-c6',
  'P-effect-c6',
  'R-hetero2',
  'R-hetero-ar',
  'R-highexp',
  'R-influential-inconsistent',
  'R-error-slip',
  'R-error-multi',
] as const;
export const P3V2_SCENARIOS = [...P3_SCENARIOS, ...P3V2_NEW_SCENARIOS] as const;
export type P3Scenario = (typeof P3_SCENARIOS)[number] | (typeof P3V2_NEW_SCENARIOS)[number];
/** Scenarios whose recorded data are contaminated (judged against the clean-data target). */
export const CONTAMINATION_SCENARIOS: readonly P3Scenario[] = ['R-influential', 'R-influential-inconsistent', 'R-error-slip', 'R-error-multi'];
export type P3Missing = 'none' | 'mcar' | 'informative';

export interface P3Cell {
  scenario: P3Scenario;
  days: number;
  phi: number;
  missing: P3Missing;
}

export function tierOf(s: P3Scenario): 'P' | 'R' | 'E' {
  return s[0] as 'P' | 'R' | 'E';
}

export function cellKey(c: P3Cell): string {
  return `${c.scenario}|d${c.days}|phi${c.phi}|${c.missing}`;
}

const EFFECT: Record<DomainId, number> = { reaction: 0.3, attention: 0, working_memory: 0.3, processing_speed: 0 };
const NULL: Record<DomainId, number> = { reaction: 0, attention: 0, working_memory: 0, processing_speed: 0 };

/** Structural β per 30 min (direct path). */
function directBeta(s: P3Scenario): Record<DomainId, number> {
  return s === 'P-null' || s === 'P-null-c6' || s === 'R-influential' || s === 'R-influential-inconsistent' ? NULL : EFFECT;
}

/** Truth: total effect of +30 min of X_{d−1} on Y_{k,d}, including mediated paths. */
export function truthOf(s: P3Scenario): Record<DomainId, number> {
  const b = directBeta(s);
  const mediated = s === 'P-mediator' ? -0.4 * 0.35 : s === 'E-stress-mediator' ? 0.6 * -0.3 : 0;
  return Object.fromEntries(DOMAIN_IDS.map((k) => [k, Math.round((b[k] + mediated) * 1e12) / 1e12])) as Record<DomainId, number>;
}

/** Protocol v2 name for v1's truth: the structural total effect (τ_S, §6). */
export const structuralTruth = truthOf;

function draws(seed: number, t3: boolean) {
  const rand = mulberry32(seed);
  let spare: number | null = null;
  const normal = () => {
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
  // Student t(3) scaled to unit variance (Var t3 = 3).
  const t3draw = () => {
    const z = normal();
    const chi = normal() ** 2 + normal() ** 2 + normal() ** 2;
    return z / Math.sqrt(chi / 3) / Math.sqrt(3);
  };
  return { rand, normal, innov: t3 ? t3draw : normal };
}

class Ar1 {
  private v: number | null = null;
  constructor(private readonly rho: number, private readonly innov: () => number) {}
  /** `scale` multiplies the innovation (1 leaves v1 output bit-identical). */
  next(scale = 1): number {
    const e = this.innov() * scale;
    this.v = this.v === null ? e : this.rho * this.v + Math.sqrt(1 - this.rho * this.rho) * e;
    return this.v;
  }
}

/** AR(2) with unit marginal variance. */
class Ar2 {
  private a = 0;
  private b = 0;
  private readonly sigma: number;
  constructor(private readonly a1: number, private readonly a2: number, private readonly innov: () => number) {
    const g0 = (1 - a2) / ((1 + a2) * ((1 - a2) ** 2 - a1 * a1));
    this.sigma = 1 / Math.sqrt(g0);
  }
  next(): number {
    const v = this.a1 * this.a + this.a2 * this.b + this.sigma * this.innov();
    this.b = this.a;
    this.a = v;
    return v;
  }
}

const expit = (z: number) => 1 / (1 + Math.exp(-z));
const roundStep = (v: number, step: number) => Math.round(v / step) * step;
const clip = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ceilStep = (v: number, step: number) => Math.ceil(v / step - 1e-9) * step;
/** Variance of x̃ = 0.5·(weekend − 2/7) + ν with Var ν = 1 (§7). */
const VX = 1 + 0.25 * (2 / 7) * (5 / 7);

export interface SimOptions {
  /** 1 (default): the v1 generator, byte-for-byte. 2: protocol v2 §7. */
  generator?: 1 | 2;
  /** false switches the recording errors off; their random draws are still made (§6 τ_C). */
  contamination?: boolean;
}

export interface P3Dataset {
  days: AssociationDay[];
  truth: Record<DomainId, number>;
}

/** One dataset of `cell.days` calendar days ending on P3_TODAY. */
export function simulateP3(cell: P3Cell, seedLabel: string, options: SimOptions = {}): P3Dataset {
  const { scenario: sc, days: D, phi, missing } = cell;
  const v2 = options.generator === 2;
  const contaminate = options.contamination !== false;
  if (!v2 && (P3V2_NEW_SCENARIOS as readonly string[]).includes(sc)) throw new Error(`${sc} needs generator 2`);
  const burn = 60;
  const total = D + burn;
  const { rand, normal, innov } = draws(hashStringToSeed(seedLabel), sc === 'R-t3');
  const ar = (rho: number) => new Ar1(rho, innov);
  const U = ar(0.7);
  const sB = ar(0.4);
  const rB = ar(0.5);
  const wB = ar(0.3);
  const nu = ar(0.3);
  const noise = () => (sc === 'R-ar2' ? new Ar2(0.2, 0.5, innov) : ar(phi));
  const c = noise();
  const e = DOMAIN_IDS.map(() => noise());
  const drift = DOMAIN_IDS.map(() => 0);
  const beta = directBeta(sc);
  const start = addDays(P3_TODAY, -(D - 1))!;

  // Influential data-entry error on a random kept day j in the second half (j + 1 still kept).
  const drawSecondHalf = () => Math.floor(D / 2) + Math.floor(rand() * (D - 1 - Math.floor(D / 2)));
  const jDrawn = sc === 'R-influential' || sc === 'R-influential-inconsistent' ? drawSecondHalf() : -1;
  const jInfluential = contaminate ? jDrawn : -1;
  // Decimal slips (v2): one day in the second half, or three distinct days over the history.
  const slipDays = new Set<number>();
  if (sc === 'R-error-slip') slipDays.add(drawSecondHalf());
  if (sc === 'R-error-multi') while (slipDays.size < 3) slipDays.add(Math.floor(rand() * D));
  if (!contaminate) slipDays.clear();

  // Version 2 recording (§7a): screen time ≥ recorded video, except the deliberate D-041 violation.
  const recordedVideo = (video: number, d: number) => {
    const rec = roundStep(video, 15);
    return slipDays.has(d) ? Math.min(DURATION_CEILING.shortVideo, 10 * rec) : rec;
  };
  const recordedScreen = (video: number, xTrue: number, extra: number, d: number) => {
    if (sc === 'R-influential-inconsistent') return Math.max(ceilStep(roundStep(xTrue, 15), 30), roundStep(xTrue + extra, 30));
    const rec = recordedVideo(video, d);
    const base = slipDays.has(d) ? rec : video;
    return Math.max(ceilStep(rec, 30), roundStep(base + extra, 30));
  };

  let prevS = 0;
  let prevR = 0;
  let prevXt = 0; // x̃_{d−1}
  let prevXTrue = 45;
  const out: AssociationDay[] = [];
  for (let i = 0; i < total; i++) {
    const d = i - burn; // kept day index (0 … D − 1)
    const date = addDays(start, d)!;
    const weekend = isWeekendDay(localDateToDayNumber(date)!) ? 1 : 0;
    const u = U.next();
    let r = rB.next();
    let w = wB.next();
    let s = sB.next();
    if (sc === 'R-correlated') {
      w = 0.7 * r + Math.sqrt(0.51) * w;
      s = -0.5 * r + Math.sqrt(0.75) * s;
    }
    if (sc === 'P-mediator') s += -0.4 * prevXt;
    const hetScale = sc === 'R-hetero-ar' ? Math.exp(0.4 * prevXt - 0.08) : 1;
    const ci = sc === 'R-hetero-ar' ? (c as Ar1).next(hetScale) : c.next();
    const c6 = sc === 'P-null-c6' || sc === 'P-effect-c6';
    const tau = sc === 'R-practice' ? 1.2 * (1 - Math.exp(-Math.max(0, d) / 25)) : (0.3 * Math.max(0, d)) / D;
    const eps = DOMAIN_IDS.map((_, k) => {
      const ek = sc === 'R-hetero-ar' ? (e[k] as Ar1).next(hetScale) : (e[k] as Ar1 | Ar2).next();
      let v = c6 ? Math.sqrt(0.6) * ci + Math.sqrt(0.4) * ek : Math.sqrt(0.3) * ci + Math.sqrt(0.7) * ek;
      if (sc === 'R-drift') {
        drift[k] = (drift[k] as number) + 0.08 * normal();
        v += drift[k] as number;
      }
      if (sc === 'R-hetero') v *= Math.exp(0.4 * prevXt - 0.08);
      if (sc === 'R-hetero2') v *= Math.sqrt(0.5 + (0.5 * prevXt * prevXt) / VX);
      return v;
    });
    let terms = 0;
    if (sc === 'P-confound') terms = 0.35 * s + 0.3 * prevS + 0.3 * weekend;
    else if (sc === 'P-mediator') terms = 0.35 * s;
    else if (sc === 'R-correlated') terms = 0.35 * s + 0.3 * prevS;
    else if (sc === 'E-unmeasured') terms = 0.3 * u;
    else if (sc === 'E-stress-confound') terms = -0.3 * prevR - 0.2 * r;
    else if (sc === 'E-stress-mediator') terms = -0.3 * prevR;
    const y = DOMAIN_IDS.map((k, j) => tau + (beta[k] * (prevXTrue - 45)) / 30 + terms + (eps[j] as number));
    const epsMean = eps.reduce((a, b) => a + b, 0) / eps.length;

    // Exposure on day i (after that day's test, for the feedback scenario).
    let xt = 0.5 * (weekend - 2 / 7) + nu.next();
    if (sc === 'P-confound') xt += -0.5 * s;
    else if (sc === 'R-correlated') xt += -0.3 * s + 0.3 * r - 0.3 * w;
    else if (sc === 'E-unmeasured') xt += 0.5 * u;
    else if (sc === 'E-stress-confound') xt += 0.5 * r;
    else if (sc === 'R-feedback') xt += -0.4 * epsMean;
    else if (sc === 'R-practice') xt += (0.8 * Math.max(0, d)) / D - 0.4;
    if (sc === 'E-stress-mediator') r += 0.6 * xt;
    let xTrue = Math.max(0, 45 + 30 * xt);
    // Legitimate unusual days (v2): +120 to +300 true minutes with probability 0.03.
    if (sc === 'R-highexp' && rand() < 0.03) xTrue += 30 * (4 + 6 * rand());

    if (d >= 0) {
      let video = sc === 'E-meas-error' ? Math.max(0, xTrue + 20 * normal()) : xTrue;
      if (d === jInfluential) video = 600;
      const yObs = y.map((v) => (d === jInfluential + 1 && jInfluential >= 0 ? v - 3.5 : v));
      const extra = Math.max(0, 150 + 60 * normal());
      const screen = video + extra;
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
            shortVideoMin: v2 ? recordedVideo(video, d) : roundStep(video, 15),
            sleepHours: fieldPresent.sleep ? roundStep(clip(7 + 0.9 * s, 3, 11), 0.5) : null,
            stress: fieldPresent.stress ? clip(Math.round(4 + 1.8 * r), 0, 10) : null,
            workHours: fieldPresent.work ? roundStep(clip(5 + 2 * w, 0, 16), 0.5) : null,
            screenTimeMin: v2 ? recordedScreen(video, xTrue, extra, d) : roundStep(screen, 30),
          }
        : {};
      const domainZ: Partial<Record<DomainId, number | null>> = {};
      DOMAIN_IDS.forEach((k, j) => {
        domainZ[k] = testPresent ? Math.round(clip(yObs[j] as number, -4, 4) * 100) / 100 : null;
      });
      out.push({ localDate: date, lifestyle, domainZ });
    }
    prevS = s;
    prevR = r;
    prevXt = xt;
    prevXTrue = xTrue;
  }
  return { days: out, truth: truthOf(sc) };
}

/** The pre-registered pilot grid (§10.8) with replications per cell. */
export function pilotCells(): { cell: P3Cell; reps: number }[] {
  const out: { cell: P3Cell; reps: number }[] = [];
  const add = (scenario: P3Scenario, days: number, phi: number, missing: P3Missing, reps: number) =>
    out.push({ cell: { scenario, days, phi, missing }, reps });
  for (const days of [60, 120, 365]) for (const phi of [0.3, 0.6]) for (const m of ['none', 'mcar'] as const) add('P-null', days, phi, m, 200);
  add('P-null', 30, 0.3, 'none', 200);
  add('P-null', 90, 0.3, 'none', 200);
  for (const days of [60, 120, 365]) for (const phi of [0.3, 0.6]) add('P-effect', days, phi, 'none', 200);
  for (const days of [120, 365]) add('P-confound', days, 0.3, 'none', 200);
  add('P-mediator', 120, 0.3, 'none', 200);
  for (const s of ['R-correlated', 'R-feedback', 'R-practice', 'R-informative', 'R-ar2', 'R-t3', 'R-hetero', 'R-drift'] as const) {
    add(s, 120, 0.3, s === 'R-informative' ? 'informative' : 'none', 120);
  }
  for (const s of ['R-feedback', 'R-practice', 'R-drift'] as const) add(s, 365, 0.3, 'none', 120);
  add('R-influential', 60, 0.3, 'none', 120);
  add('R-influential', 120, 0.3, 'none', 120);
  for (const s of ['E-unmeasured', 'E-stress-confound', 'E-stress-mediator', 'E-meas-error'] as const) add(s, 120, 0.3, 'none', 100);
  return out;
}

/**
 * The protocol v2 pilot grid (docs/STATISTICAL_ENGINE_PHASE3_1.md §12): Tier P 24 cells × 200,
 * Tier R 23 cells × 150, Tier E 4 cells × 100. Run with generator version 2.
 */
export function pilotCellsV2(): { cell: P3Cell; reps: number }[] {
  const out: { cell: P3Cell; reps: number }[] = [];
  const add = (scenario: P3Scenario, days: number, phi: number, missing: P3Missing, reps: number) =>
    out.push({ cell: { scenario, days, phi, missing }, reps });
  for (const days of [60, 120, 365]) for (const phi of [0.3, 0.6]) for (const m of ['none', 'mcar'] as const) add('P-null', days, phi, m, 200);
  add('P-null', 90, 0.3, 'none', 200);
  for (const days of [60, 120, 365]) for (const phi of [0.3, 0.6]) add('P-effect', days, phi, 'none', 200);
  for (const days of [120, 365]) add('P-confound', days, 0.3, 'none', 200);
  add('P-mediator', 120, 0.3, 'none', 200);
  add('P-null-c6', 120, 0.3, 'none', 200);
  add('P-effect-c6', 120, 0.3, 'none', 200);
  for (const s of [
    'R-correlated',
    'R-feedback',
    'R-practice',
    'R-informative',
    'R-ar2',
    'R-t3',
    'R-hetero',
    'R-hetero2',
    'R-hetero-ar',
    'R-drift',
    'R-highexp',
    'R-influential',
    'R-influential-inconsistent',
    'R-error-slip',
    'R-error-multi',
  ] as const) {
    add(s, 120, 0.3, s === 'R-informative' ? 'informative' : 'none', 150);
  }
  for (const s of ['R-feedback', 'R-practice', 'R-drift', 'R-hetero', 'R-hetero-ar', 'R-highexp', 'R-influential'] as const) add(s, 365, 0.3, 'none', 150);
  add('R-influential', 60, 0.3, 'none', 150);
  for (const s of ['E-unmeasured', 'E-stress-confound', 'E-stress-mediator', 'E-meas-error'] as const) add(s, 120, 0.3, 'none', 100);
  return out;
}

/**
 * τ_O = 0 by the analytic argument of §6.1, for every model and sample definition. For the
 * contamination scenarios this is the clean-data target τ_C.
 */
export function analyticZeroDomains(s: P3Scenario): readonly DomainId[] {
  if (s === 'P-null' || s === 'P-null-c6' || s === 'R-influential' || s === 'R-influential-inconsistent') return DOMAIN_IDS;
  const partial: readonly P3Scenario[] = [
    'P-effect',
    'P-effect-c6',
    'R-correlated',
    'R-ar2',
    'R-t3',
    'R-drift',
    'R-hetero',
    'R-hetero2',
    'R-hetero-ar',
    'R-highexp',
    'R-error-slip',
    'R-error-multi',
  ];
  return partial.includes(s) ? ['attention', 'processing_speed'] : [];
}
