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
import { p2FixedB, p3Sandwich, p7StateSpace, type Estimate } from './estimators';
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
