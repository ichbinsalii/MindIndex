/**
 * Reproducible simulated daily series for testing temporal association methods. Test-only.
 * Exposure and outcome noise are AR(1); the outcome may depend on the mean exposure over a
 * window of earlier days (a known effect). Missing days are dropped, never filled in.
 */
import { mulberry32 } from '@/core/statistics';
import type { AssociationDay } from '@/core/scoring-engine';
import type { DomainId } from '@/core/assessment-engine/types';
import { addDays } from '@/utils/time';

export interface SimSpec {
  days: number;
  seed: number;
  /** AR(1) coefficient of the exposure series. */
  phiX: number;
  /** AR(1) coefficient of the outcome noise. */
  phiY: number;
  /** Outcome change per SD of mean exposure over `effectWindow` days before (0 = null). */
  beta: number;
  effectWindow: { from: number; to: number };
  /** Probability that a day's exposure log is missing (independent days). */
  missX: number;
  /** Probability that a day's outcome is missing (independent days). */
  missY: number;
  today: string;
  domain?: DomainId;
}

function normal(rand: () => number): () => number {
  let spare: number | null = null;
  return () => {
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
}

/** Stationary AR(1) with unit marginal variance. */
function ar1(n: number, phi: number, z: () => number): number[] {
  const out: number[] = [];
  let prev = z();
  for (let i = 0; i < n; i++) {
    prev = i === 0 ? prev : phi * prev + Math.sqrt(1 - phi * phi) * z();
    out.push(prev);
  }
  return out;
}

export function simulateDays(spec: SimSpec): AssociationDay[] {
  const rand = mulberry32(spec.seed);
  const z = normal(rand);
  const burn = 14;
  const total = spec.days + burn;
  const x = ar1(total, spec.phiX, z);
  const e = ar1(total, spec.phiY, z);
  const domain = spec.domain ?? 'reaction';
  const out: AssociationDay[] = [];
  for (let i = burn; i < total; i++) {
    let s = 0;
    for (let k = spec.effectWindow.from; k <= spec.effectWindow.to; k++) s += x[i - k] as number;
    const w = spec.effectWindow.to - spec.effectWindow.from + 1;
    const y = spec.beta * (s / w) * Math.sqrt(w) + (e[i] as number);
    const date = addDays(spec.today, i - (total - 1));
    const keepX = rand() >= spec.missX;
    const keepY = rand() >= spec.missY;
    // Minutes-like exposure: 60 + 20·x, kept non-negative.
    out.push({
      localDate: date,
      lifestyle: { shortVideoMin: keepX ? Math.max(0, 60 + 20 * (x[i] as number)) : null },
      domainZ: { [domain]: keepY ? y : null },
    });
  }
  return out;
}
