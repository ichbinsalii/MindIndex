/**
 * Phase 6 session 6, Check 11 (docs/phase6/EXPLORATORY_S6_PLAN.md): a paired re-analysis of Check 9 datasets with estimators whose
 * estimate, test and interval belong together. Research only, synthetic data only.
 *
 * It opens no new seed: every dataset is regenerated from its Check 9 label, so the results are paired with the recorded ones.
 */
import { hashStringToSeed } from '@/core/statistics';
import { A4_HORIZONS, A4_REDRAWS, CHECK9_CELLS, designKey, s5Seed, type NamedCell, type S5Stage } from './checks5';
import { simulateP6, type P6Assignment } from './generatorV3';
import { analysePrimary, type EffectResult } from './randomizedPrimary';

export const CHECKS6_VERSION = 'p6-checks6-1.0';

const IDS = [
  'Z-daily30',
  'Z-daily60-mnar',
  'E0.2-daily30',
  'E0.2-dailyzero',
  'E0.4-daily30',
  'E0.4-dailyzero',
  'E0.4-dailyzero-adh70',
  'E0.4-dailyzero-carry50',
  'E0.4-dailyzero-psi0.3',
  'E0.4-dailyzero-r0.5',
];
/** Daily designs of Check 9 without rebound (the reduction of a day then does not depend on earlier assignments). */
export const CHECK11_CELLS: readonly NamedCell[] = IDS.map((id) => {
  const c = CHECK9_CELLS.find((x) => x.id === id);
  if (!c) throw new Error(`no Check 9 cell ${id}`);
  return c;
});

/** Reduction (minutes) that an assigned day would cause, given the exposure without the assignment; averaged over adherence. */
export function reductionOf(free: number, a: P6Assignment): number {
  const assigned = Math.min(Math.max(0, free - a.shiftMin), a.capMin ?? Infinity);
  return (a.adherence ?? 1) * (free - assigned);
}

const dec = (v: number, k: number) => Math.round(v * k) / k;
const pack = (r: EffectResult) => [dec(r.est, 1e5), dec(r.p, 1e4), dec(r.lo, 1e4), dec(r.hi, 1e4), dec(r.se, 1e5)];

/** Per horizon: [rows, mean reduction (minutes), then per domain: OLS (est, p, lo, hi, se), forward (est, p, lo, hi, se), ψ̂, q̂]. */
export function runA4Primary(stage: S5Stage, c: NamedCell, rep: number, redraws = A4_REDRAWS): number[][] {
  const design = c.cell.assignment!;
  if (design.rebound || (design.blockDays ?? 1) !== 1) throw new Error('daily designs without rebound only');
  const seed = `${s5Seed(stage, 'check9', c, rep)}|${designKey(design)}`;
  const ds = simulateP6(c.cell, seed, { latent: true });
  const free = simulateP6({ ...c.cell, assignment: { p: design.p, shiftMin: 0 } }, seed, { latent: true });
  const reduction = free.latent!.xTrue.map((x) => reductionOf(x, design));
  return analysePrimary(ds, design, A4_HORIZONS, hashStringToSeed(`${seed}|redraw`), redraws, reduction).map((r) => [
    r.n,
    dec(r.meanReduction, 1e3),
    ...r.domains.flatMap((d) => [...pack(d.ols), ...pack(d.fwd), dec(d.psi, 1e4), dec(d.q, 1e4)]),
  ]);
}
