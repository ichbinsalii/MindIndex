/**
 * Phase 6 cost benchmark and the Wald-versus-profile comparison (docs/phase6/EXPLORATORY_S3_PLAN.md, Check 2).
 * Research only.
 *
 * - runBench (Check 2a, smoke seeds, cost only): one dataset, every monthly look × every domain; wall time of P2
 *   (B = 499), P3 and P7-Wald with the fine and the coarse ψ grid, B1 and R1 (999 redraws, on a randomized twin).
 * - runTargetBench (Check 2a): wall time and MCSE of the pooled-moment targets at all looks and domains.
 * - runWaldProfile (Check 2b, development seeds): P7 Wald and profile-likelihood 95% intervals on design-null cells.
 */
import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import { hashStringToSeed } from '@/core/statistics';
import { denseQuadratic, olsFit, p2FixedB, p3Reml, p3Sandwich, p7StateSpace, type Estimate } from './estimators';
import { simulateP6, type P6Cell, p6CellKey } from './generatorV3';
import { b1Prequential, buildIttRows, r1Randomization } from './prototypes';
import { buildE3Rows, type Conditioning } from './rows';
import { estimateTargets } from './target';

export const MONTHLY_LOOKS = [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360] as const;

const cellOf = (over: Partial<P6Cell>): P6Cell => ({
  days: 365,
  psi: 0.8,
  reliability: 0.5,
  rhoX: 0.5,
  beta: 0.3,
  missing: 'mcar',
  reportRatio: 0,
  stress: 'none',
  ...over,
});

export const BENCH_CELLS: readonly { name: string; cell: P6Cell; conditioning: Conditioning }[] = [
  { name: 'B-mcar-v0', cell: cellOf({}), conditioning: 'v0' },
  { name: 'B-mcar-m1', cell: cellOf({}), conditioning: 'm1' },
  { name: 'B-none-m1', cell: cellOf({ missing: 'none' }), conditioning: 'm1' },
];

/** Design-null cells (β = 0, no confounding, MCAR): the θ_E3 target is exactly 0 in every domain. */
export const WVP_CELLS: readonly { name: string; cell: P6Cell }[] = [
  { name: 'W-psi0.8-r0.5', cell: cellOf({ beta: 0 }) },
  { name: 'W-psi0.8-r1', cell: cellOf({ beta: 0, reliability: 1 }) },
  { name: 'W-psi0.3-r0.5', cell: cellOf({ beta: 0, psi: 0.3 }) },
];
export const WVP_LOOKS = [120, 360] as const;

/** Compact estimate: [ok, estimate, se, p, lo95, hi95, extra…]. */
function pack(e: Estimate, extra: (number | boolean | undefined)[] = []): (number | null)[] {
  if (e.status !== 'ok') return [0];
  return [1, e.estimate, e.se, e.p, e.ci95.lo, e.ci95.hi, ...extra.map((v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v))];
}

function timed<T>(f: () => T): [T, number] {
  const t0 = performance.now();
  const v = f();
  return [v, performance.now() - t0];
}

const ms = (v: number) => Math.round(v * 10) / 10;
const info = (e: Estimate, key: string) => (e.status === 'ok' ? (e.info[key] as number) : undefined);

export interface BenchRecord {
  cell: string;
  simMs: number;
  /**
   * One entry per look × domain: [look, domain index, n, p2Ms, p3FineMs, p3CoarseMs, p7FineMs, p7CoarseMs, b1Ms, r1Ms,
   * p2, p3Fine, p3Coarse, p7Fine, p7Coarse] (estimates packed; P3/P7 with ψ̂, q̂, and P7 with its log-likelihood).
   */
  analyses: unknown[];
}

export function runBench(cellIndex: number, rep: number, stage: 'p6smoke' | 'p6dev'): BenchRecord {
  const { name, cell, conditioning } = BENCH_CELLS[cellIndex]!;
  const label = `${stage}|bench|${name}|${rep}`;
  const [ds, simMs] = timed(() => simulateP6(cell, label));
  const rnd = simulateP6({ ...cell, assignment: { p: 0.5, shiftMin: 30 } }, `${label}|rnd`);
  const analyses: unknown[] = [];
  for (const look of MONTHLY_LOOKS) {
    DOMAIN_IDS.forEach((domain, di) => {
      const rows = buildE3Rows(ds.days, domain, { conditioning, windowDays: look });
      const [p2, p2Ms] = timed(() => p2FixedB(rows, hashStringToSeed(`${label}|p2|${look}|${domain}`)));
      const [p3f, p3fMs] = timed(() => p3Sandwich(rows, 'fine'));
      const [p3c, p3cMs] = timed(() => p3Sandwich(rows, 'coarse'));
      const [p7f, p7fMs] = timed(() => p7StateSpace(rows, { grid: 'fine' }));
      const [p7c, p7cMs] = timed(() => p7StateSpace(rows, { grid: 'coarse' }));
      const lagRows = buildE3Rows(ds.days, domain, { conditioning, windowDays: look, laggedOutcome: true });
      const [, b1Ms] = timed(() => b1Prequential(lagRows));
      const itt = buildIttRows(
        rnd.days.filter((_, i) => i < look),
        rnd.assignment!,
        domain,
      );
      const [, r1Ms] = timed(() => r1Randomization(itt, 0.5, hashStringToSeed(`${label}|r1|${look}|${domain}`)));
      analyses.push([
        look,
        di,
        rows.y.length,
        ms(p2Ms),
        ms(p3fMs),
        ms(p3cMs),
        ms(p7fMs),
        ms(p7cMs),
        ms(b1Ms),
        ms(r1Ms),
        pack(p2),
        pack(p3f, [info(p3f, 'psi'), info(p3f, 'q')]),
        pack(p3c, [info(p3c, 'psi'), info(p3c, 'q')]),
        pack(p7f, [info(p7f, 'psi'), info(p7f, 'q'), info(p7f, 'logLik')]),
        pack(p7c, [info(p7c, 'psi'), info(p7c, 'q'), info(p7c, 'logLik')]),
      ]);
    });
  }
  return { cell: name, simMs: ms(simMs), analyses };
}

/** Target-cost job: one call of estimateTargets for `datasets` datasets at all monthly looks and domains. */
export function runTargetBench(
  cellIndex: number,
  datasets: number,
  stage: 'p6smoke' | 'p6dev',
): { cell: string; datasets: number; ms: number; targets: [number, number, number, number, number][] } {
  const { name, cell, conditioning } = BENCH_CELLS[cellIndex]!;
  const [est, t] = timed(() =>
    estimateTargets(cell, {
      looks: MONTHLY_LOOKS,
      domains: DOMAIN_IDS as readonly DomainId[],
      conditioning,
      datasets,
      batches: 20,
      seedPrefix: `${stage}|target-bench|${p6CellKey(cell)}|${conditioning}`,
    }),
  );
  return {
    cell: name,
    datasets,
    ms: Math.round(t),
    // [look, domain index, θ̂, MCSE, mean rows]
    targets: est.map((e) => [e.look, DOMAIN_IDS.indexOf(e.domain), e.theta, e.mcse, e.meanRows]),
  };
}

/**
 * Check 2b job: for one design-null dataset, at looks 120 and 360 and every domain, P7 (coarse grid, ML) Wald and
 * profile 95% intervals. Entry: [look, domain index, n, ok, θ̂, se, waldLo, waldHi, profLo, profHi, profileOk, ψ̂, q̂, ms].
 */
export function runWaldProfile(cellIndex: number, rep: number, stage: 'p6dev' | 'p6smoke'): unknown[] {
  const { name, cell } = WVP_CELLS[cellIndex]!;
  const ds = simulateP6(cell, `${stage}|wvp|${name}|${rep}`);
  const out: unknown[] = [];
  for (const look of WVP_LOOKS) {
    DOMAIN_IDS.forEach((domain, di) => {
      const rows = buildE3Rows(ds.days, domain, { conditioning: 'm1', windowDays: look });
      const [e, t] = timed(() => p7StateSpace(rows, { grid: 'coarse', profile: true }));
      if (e.status !== 'ok') {
        out.push([look, di, rows.y.length, 0]);
        return;
      }
      out.push([
        look,
        di,
        e.n,
        1,
        e.estimate,
        e.se,
        e.ci95.lo,
        e.ci95.hi,
        e.info.profileLo95,
        e.info.profileHi95,
        e.info.profileOk ? 1 : 0,
        e.info.psi,
        e.info.q,
        ms(t),
      ]);
    });
  }
  return out;
}

// ------------------------------------------------------------------------------------------ session 4: P7 remedy checks

/** Remedy-check looks (docs/phase6/EXPLORATORY_S4_PLAN.md). */
export const REMEDY_LOOKS = [60, 120, 240, 360] as const;

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/**
 * Check 4 job: one dataset of `cell`, at every remedy look and domain (m1 rows, fine grid):
 * [look, domain index, n, k,
 *  P3: ok, est, se,
 *  P3R: ok, est, se, ψ̂, q̂, flatQ,
 *  P7-REML (same fit as P3R): glsEst, glsSeDf,
 *  P7-ML: ok, est, se (ML scale, Wald normal), seDf, ψ̂, q̂, flatQ,
 *  profile (ML, only if `profile`): lo95, hi95, ok,
 *  ms P3, ms P3R, ms P7-ML, ms profile].
 */
export function runRemedy(cell: P6Cell, cellId: string, rep: number, stage: 'p6dev' | 'p6smoke', profile: boolean): unknown[] {
  const ds = simulateP6(cell, `${stage}|remedy|${cellId}|${p6CellKey(cell)}|${rep}`);
  const out: unknown[] = [];
  for (const look of REMEDY_LOOKS) {
    DOMAIN_IDS.forEach((domain, di) => {
      const rows = buildE3Rows(ds.days, domain, { conditioning: 'm1', windowDays: look });
      const [p3, t3] = timed(() => p3Sandwich(rows, 'fine'));
      const [p3r, t3r] = timed(() => p3Reml(rows, 'fine'));
      const [p7, t7] = timed(() => p7StateSpace(rows, { likelihood: 'ml', grid: 'fine' }));
      let prof: (number | null)[] = [null, null, null];
      let tp = 0;
      if (profile && p7.status === 'ok') {
        const [pp, t] = timed(() => p7StateSpace(rows, { likelihood: 'ml', grid: 'fine', profile: true }));
        tp = t;
        if (pp.status === 'ok') prof = [num(pp.info.profileLo95), num(pp.info.profileHi95), pp.info.profileOk ? 1 : 0];
      }
      const ok = (e: Estimate) => (e.status === 'ok' ? 1 : 0);
      out.push([
        look,
        di,
        rows.y.length,
        rows.Z.length,
        ok(p3),
        p3.status === 'ok' ? p3.estimate : null,
        p3.status === 'ok' ? p3.se : null,
        ok(p3r),
        p3r.status === 'ok' ? p3r.estimate : null,
        p3r.status === 'ok' ? p3r.se : null,
        num(info(p3r, 'psi')),
        num(info(p3r, 'q')),
        p3r.status === 'ok' && p3r.info.flatQ ? 1 : 0,
        num(info(p3r, 'glsEstimate')),
        num(info(p3r, 'glsSeDf')),
        ok(p7),
        p7.status === 'ok' ? p7.estimate : null,
        p7.status === 'ok' ? p7.se : null,
        num(info(p7, 'seDf')),
        num(info(p7, 'psi')),
        num(info(p7, 'q')),
        p7.status === 'ok' && p7.info.flatQ ? 1 : 0,
        ...prof,
        ms(t3),
        ms(t3r),
        ms(t7),
        ms(tp),
      ]);
    });
  }
  return out;
}

/** Check 4 plan (docs/phase6/EXPLORATORY_S4_PLAN.md): manifest cell ids, datasets, and datasets with the profile subset. */
export const REMEDY_PLAN: Record<'remedy4a' | 'remedy4b', { id: string; reps: number; profileReps: number }[]> = {
  remedy4a: [
    { id: 'C04', reps: 150, profileReps: 10 },
    { id: 'D01', reps: 150, profileReps: 10 },
  ],
  remedy4b: [
    { id: 'C24', reps: 160, profileReps: 0 },
    { id: 'R01', reps: 160, profileReps: 0 },
    { id: 'D02', reps: 90, profileReps: 0 },
  ],
};

/**
 * Check 4c job (EXPLORATORY_S4_PLAN.md §6; descriptive): oracle SE of the OLS coefficient at every analysed look, i.e.
 * √(x̃'Σx̃) / x̃'x̃ with the generator's true error covariance (AR(1) state of variance 1 at ψ, session variance
 * (1 − r) / r). β = 0 cells only, so the outcome error is exactly that process. One domain: the rows of the four domains
 * share the calendar scheme. Entry: [look, rows, SE].
 */
export function runOracleSe(cell: P6Cell, cellId: string, rep: number, stage: 'p6dev' | 'p6smoke'): [number, number, number][] {
  if (cell.beta !== 0 || cell.stress !== 'none') throw new Error('oracle SE needs a design-null cell without stress');
  const ds = simulateP6(cell, `${stage}|oracle-se|${cellId}|${p6CellKey(cell)}|${rep}`);
  const out: [number, number, number][] = [];
  for (const look of MONTHLY_LOOKS) {
    const rows = buildE3Rows(ds.days, 'reaction', { conditioning: 'm1', windowDays: look });
    if (rows.y.length < 30) continue;
    const ols = olsFit(rows.Z, rows.y, rows.xIndex);
    if (!ols) continue;
    const quad = denseQuadratic(rows.t, ols.xTilde, cell.psi, cell.reliability);
    out.push([look, rows.y.length, Math.sqrt(quad / cell.reliability) / ols.sxx]);
  }
  return out;
}

export const ORACLE_SE_CELLS = ['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08', 'D01'] as const;
export const ORACLE_SE_REPS = 100;
