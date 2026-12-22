/**
 * Phase 6 numerical targets for θ_E3 (and θ_dyn) at every look (docs/phase6/05_SIMULATION_PROTOCOL_v0.1.md §4).
 * Research only.
 *
 * θ_E3(look) = e_x' [Σ_datasets Σ_rows z zᵀ]⁻¹ Σ_datasets Σ_rows z y, pooled over M generated datasets of the cell,
 * rows built exactly as the analysis builds them (rows.ts). Looks share the window start, so the rows of a look are
 * a prefix of the full rows and one pass fills every look.
 * Monte Carlo error: batch means over `batches` equal groups of datasets, MCSE = sd(θ_b) / √batches.
 *
 * Null rule (explicit, review S2 item 5). A target is an EXACT null only by design: the domain's structural β is 0,
 * the cell has no common cause of X and Y (no confounding stress), no feedback, and missingness that does not depend
 * on the outcome (none or MCAR). Then Y ⟂ (X, C) and E[X_{t−1} | t] is linear in (1, weekend(t − 1)), so the X
 * coefficient of the population projection is exactly 0. The MC estimate is then only a check (|θ̂| < 4·MCSE).
 * Any other target is never treated as an exact null.
 * Session 5: early saving whose probability depends on the latent state (generator 3.1, `early.stateSlope` ≠ 0) links the
 * recorded exposure to the persistent state of every domain, so no domain of such a cell is a design null, whatever
 * its β. State-independent early saving keeps the design null: S is independent of Y, and E[S·X_{t−1} | t] is still
 * linear in (1, weekend(t − 1)).
 */
import type { DomainId } from '@/core/assessment-engine/types';
import { buildE3Rows, type Conditioning } from './rows';
import { simulateP6, type P6Cell } from './generatorV3';

export interface TargetOptions {
  looks: readonly number[];
  domains: readonly DomainId[];
  conditioning: Conditioning;
  laggedOutcome?: boolean;
  datasets: number;
  batches: number;
  /** Seed prefix, e.g. 'p6target|v0.1|<cell>' or 'p6smoke|bench|<cell>'. */
  seedPrefix: string;
}

export interface TargetEstimate {
  look: number;
  domain: DomainId;
  theta: number;
  mcse: number;
  /** Mean complete-case rows per dataset at this look. */
  meanRows: number;
  designNull: boolean;
}

export function isDesignNull(cell: P6Cell, beta: number): boolean {
  return (
    beta === 0 &&
    !['confound-weak', 'confound-strong', 'feedback'].includes(cell.stress) &&
    cell.missing !== 'informative' &&
    (!cell.early || cell.early.stateSlope === 0)
  );
}

function solveSym(A: Float64Array, b: Float64Array, k: number): Float64Array | null {
  // Gaussian elimination with partial pivoting on a copy (k ≤ 11).
  const M = new Float64Array(k * (k + 1));
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) M[i * (k + 1) + j] = A[i * k + j] as number;
    M[i * (k + 1) + k] = b[i] as number;
  }
  for (let c = 0; c < k; c++) {
    let p = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(M[r * (k + 1) + c] as number) > Math.abs(M[p * (k + 1) + c] as number)) p = r;
    if (Math.abs(M[p * (k + 1) + c] as number) < 1e-12) return null;
    if (p !== c) for (let j = 0; j <= k; j++) [M[c * (k + 1) + j], M[p * (k + 1) + j]] = [M[p * (k + 1) + j] as number, M[c * (k + 1) + j] as number];
    for (let r = c + 1; r < k; r++) {
      const f = (M[r * (k + 1) + c] as number) / (M[c * (k + 1) + c] as number);
      for (let j = c; j <= k; j++) M[r * (k + 1) + j] = (M[r * (k + 1) + j] as number) - f * (M[c * (k + 1) + j] as number);
    }
  }
  const x = new Float64Array(k);
  for (let r = k - 1; r >= 0; r--) {
    let s = M[r * (k + 1) + k] as number;
    for (let j = r + 1; j < k; j++) s -= (M[r * (k + 1) + j] as number) * (x[j] as number);
    x[r] = s / (M[r * (k + 1) + r] as number);
  }
  return x;
}

export function estimateTargets(cell: P6Cell, options: TargetOptions): TargetEstimate[] {
  const { looks, domains, batches, datasets } = options;
  const sortedLooks = [...looks].sort((a, b) => a - b);
  if (datasets % batches !== 0) throw new Error('datasets must be a multiple of batches');
  const perBatch = datasets / batches;
  // Moment sums per batch × look × domain.
  let k = 0;
  let xIndex = 3;
  const sums = new Map<string, { A: Float64Array; b: Float64Array; rows: number }>();
  const key = (bi: number, li: number, d: DomainId) => `${bi}|${li}|${d}`;
  for (let i = 0; i < datasets; i++) {
    const bi = Math.floor(i / perBatch);
    const ds = simulateP6(cell, `${options.seedPrefix}|${i}`);
    for (const domain of domains) {
      const rows = buildE3Rows(ds.days, domain, {
        conditioning: options.conditioning,
        laggedOutcome: options.laggedOutcome,
      });
      k = rows.Z.length;
      xIndex = rows.xIndex;
      const offsets = rows.offset;
      let r = 0;
      const A = new Float64Array(k * k);
      const b = new Float64Array(k);
      let count = 0;
      for (let li = 0; li < sortedLooks.length; li++) {
        const L = sortedLooks[li] as number;
        while (r < rows.y.length && (offsets[r] as number) < L) {
          const y = rows.y[r] as number;
          for (let p = 0; p < k; p++) {
            const zp = (rows.Z[p] as number[])[r] as number;
            b[p] = (b[p] as number) + zp * y;
            for (let q = p; q < k; q++) A[p * k + q] = (A[p * k + q] as number) + zp * ((rows.Z[q] as number[])[r] as number);
          }
          count++;
          r++;
        }
        const kk = key(bi, li, domain);
        let acc = sums.get(kk);
        if (!acc) {
          acc = { A: new Float64Array(k * k), b: new Float64Array(k), rows: 0 };
          sums.set(kk, acc);
        }
        for (let p = 0; p < k * k; p++) acc.A[p] = (acc.A[p] as number) + (A[p] as number);
        for (let p = 0; p < k; p++) acc.b[p] = (acc.b[p] as number) + (b[p] as number);
        acc.rows += count;
      }
    }
  }
  const sym = (A: Float64Array) => {
    const S = new Float64Array(A);
    for (let p = 0; p < k; p++) for (let q = 0; q < p; q++) S[p * k + q] = S[q * k + p] as number;
    return S;
  };
  const out: TargetEstimate[] = [];
  const beta = (d: DomainId) => (['reaction', 'working_memory'].includes(d) ? cell.beta : 0);
  sortedLooks.forEach((L, li) => {
    for (const domain of domains) {
      const totA = new Float64Array(k * k);
      const totB = new Float64Array(k);
      let rowsTotal = 0;
      const thetas: number[] = [];
      for (let bi = 0; bi < batches; bi++) {
        const acc = sums.get(key(bi, li, domain));
        if (!acc) continue;
        for (let p = 0; p < k * k; p++) totA[p] = (totA[p] as number) + (acc.A[p] as number);
        for (let p = 0; p < k; p++) totB[p] = (totB[p] as number) + (acc.b[p] as number);
        rowsTotal += acc.rows;
        const th = solveSym(sym(acc.A), acc.b, k);
        if (th) thetas.push(th[xIndex] as number);
      }
      const all = solveSym(sym(totA), totB, k);
      const mean = thetas.reduce((s, v) => s + v, 0) / thetas.length;
      const sd = Math.sqrt(thetas.reduce((s, v) => s + (v - mean) ** 2, 0) / (thetas.length - 1));
      out.push({
        look: L,
        domain,
        theta: all ? (all[xIndex] as number) : NaN,
        mcse: sd / Math.sqrt(thetas.length),
        meanRows: rowsTotal / datasets,
        designNull: isDesignNull(cell, beta(domain)),
      });
    }
  });
  return out;
}

export type TargetClass = 'design-null' | 'positive' | 'negative' | 'indeterminate';

/** Sign classification of a non-design target: decided only when |θ̂| ≥ 3·MCSE. */
export function classifyTarget(t: TargetEstimate): TargetClass {
  if (t.designNull) return 'design-null';
  if (Math.abs(t.theta) < 3 * t.mcse) return 'indeterminate';
  return t.theta > 0 ? 'positive' : 'negative';
}

/** Equivalence classification against ±SESOI: inside/outside only when θ̂ ± 3·MCSE is on one side of the bound. */
export function equivalenceTruth(t: TargetEstimate, sesoi: number): 'inside' | 'outside' | 'indeterminate' {
  if (t.designNull) return 'inside';
  const a = Math.abs(t.theta);
  if (a + 3 * t.mcse < sesoi) return 'inside';
  if (a - 3 * t.mcse > sesoi) return 'outside';
  return 'indeterminate';
}

// ------------------------------------------------------------------------------- session 4: target run (manifest v0.2)

/** One row specification: θ_E3 (m1 or v0 conditioning) or θ_dyn (laggedOutcome). */
export interface TargetSpec {
  name: string;
  conditioning: Conditioning;
  laggedOutcome?: boolean;
}

/** Moment sums of one block of consecutive datasets, per spec × look × domain (cumulative over looks). */
export interface TargetBlock {
  datasets: number;
  /** key `${spec}|${look}|${domain}` → [A (k×k, upper triangle filled), b (k), rows]. */
  sums: Map<string, { A: Float64Array; b: Float64Array; rows: number; k: number; xIndex: number }>;
}

/**
 * Simulates datasets [from, to) of a cell once and fills the moment sums of every spec from the same rows, in blocks of
 * `blockSize` consecutive datasets. Seeds: `${seedPrefix}|${i}`. Blocks can later be grouped into equal batches.
 */
export function accumulateTargetBlocks(
  cell: P6Cell,
  specs: readonly TargetSpec[],
  looks: readonly number[],
  domains: readonly DomainId[],
  seedPrefix: string,
  from: number,
  to: number,
  blockSize: number,
  /** Called before every dataset; may throw to stop the accumulation (CPU limit of the target run v0.3). */
  tick: () => void = () => undefined,
): TargetBlock[] {
  if ((to - from) % blockSize !== 0) throw new Error('the dataset range must be a multiple of the block size');
  const sortedLooks = [...looks].sort((a, b) => a - b);
  const blocks: TargetBlock[] = [];
  let block: TargetBlock | null = null;
  for (let i = from; i < to; i++) {
    if ((i - from) % blockSize === 0) {
      block = { datasets: 0, sums: new Map() };
      blocks.push(block);
    }
    tick();
    const cur = block as TargetBlock;
    cur.datasets++;
    const ds = simulateP6(cell, `${seedPrefix}|${i}`);
    for (const spec of specs) {
      for (const domain of domains) {
        const rows = buildE3Rows(ds.days, domain, { conditioning: spec.conditioning, laggedOutcome: spec.laggedOutcome });
        const k = rows.Z.length;
        const A = new Float64Array(k * k);
        const b = new Float64Array(k);
        let r = 0;
        let count = 0;
        for (const L of sortedLooks) {
          while (r < rows.y.length && (rows.offset[r] as number) < L) {
            const y = rows.y[r] as number;
            for (let p = 0; p < k; p++) {
              const zp = (rows.Z[p] as number[])[r] as number;
              b[p] = (b[p] as number) + zp * y;
              for (let q = p; q < k; q++) A[p * k + q] = (A[p * k + q] as number) + zp * ((rows.Z[q] as number[])[r] as number);
            }
            count++;
            r++;
          }
          const key = `${spec.name}|${L}|${domain}`;
          let acc = cur.sums.get(key);
          if (!acc) {
            acc = { A: new Float64Array(k * k), b: new Float64Array(k), rows: 0, k, xIndex: rows.xIndex };
            cur.sums.set(key, acc);
          }
          for (let p = 0; p < k * k; p++) acc.A[p] = (acc.A[p] as number) + (A[p] as number);
          for (let p = 0; p < k; p++) acc.b[p] = (acc.b[p] as number) + (b[p] as number);
          acc.rows += count;
        }
      }
    }
  }
  return blocks;
}

export interface MultiTargetEstimate extends TargetEstimate {
  spec: string;
  /** θ of each batch (for the record; MCSE = sd / √batches). */
  batchThetas: number[];
}

/** Groups consecutive blocks into `batches` equal batches and returns pooled θ and batch-means MCSE per spec × look × domain. */
export function finalizeTargets(
  cell: P6Cell,
  blocks: readonly TargetBlock[],
  specs: readonly TargetSpec[],
  looks: readonly number[],
  domains: readonly DomainId[],
  batches: number,
): MultiTargetEstimate[] {
  if (blocks.length % batches !== 0) throw new Error('the number of blocks must be a multiple of the number of batches');
  const perBatch = blocks.length / batches;
  const datasets = blocks.reduce((s, b) => s + b.datasets, 0);
  const beta = (d: DomainId) => (['reaction', 'working_memory'].includes(d) ? cell.beta : 0);
  const out: MultiTargetEstimate[] = [];
  const sym = (A: Float64Array, k: number) => {
    const S = new Float64Array(A);
    for (let p = 0; p < k; p++) for (let q = 0; q < p; q++) S[p * k + q] = S[q * k + p] as number;
    return S;
  };
  for (const spec of specs) {
    for (const L of [...looks].sort((a, b) => a - b)) {
      for (const domain of domains) {
        const key = `${spec.name}|${L}|${domain}`;
        const first = blocks[0]?.sums.get(key);
        if (!first) continue;
        const { k, xIndex } = first;
        const totA = new Float64Array(k * k);
        const totB = new Float64Array(k);
        let rowsTotal = 0;
        const thetas: number[] = [];
        for (let bi = 0; bi < batches; bi++) {
          const A = new Float64Array(k * k);
          const b = new Float64Array(k);
          for (let j = bi * perBatch; j < (bi + 1) * perBatch; j++) {
            const acc = blocks[j]?.sums.get(key);
            if (!acc) continue;
            for (let p = 0; p < k * k; p++) A[p] = (A[p] as number) + (acc.A[p] as number);
            for (let p = 0; p < k; p++) b[p] = (b[p] as number) + (acc.b[p] as number);
            rowsTotal += acc.rows;
          }
          for (let p = 0; p < k * k; p++) totA[p] = (totA[p] as number) + (A[p] as number);
          for (let p = 0; p < k; p++) totB[p] = (totB[p] as number) + (b[p] as number);
          const th = solveSym(sym(A, k), b, k);
          thetas.push(th ? (th[xIndex] as number) : NaN);
        }
        const all = solveSym(sym(totA, k), totB, k);
        const ok = thetas.filter(Number.isFinite);
        const mean = ok.reduce((s, v) => s + v, 0) / ok.length;
        const sd = Math.sqrt(ok.reduce((s, v) => s + (v - mean) ** 2, 0) / (ok.length - 1));
        out.push({
          spec: spec.name,
          look: L,
          domain,
          theta: all ? (all[xIndex] as number) : NaN,
          mcse: ok.length === batches ? sd / Math.sqrt(batches) : NaN,
          meanRows: rowsTotal / datasets,
          designNull: isDesignNull(cell, beta(domain)),
          batchThetas: thetas,
        });
      }
    }
  }
  return out;
}

/** Stage-2 size rule of manifest v0.2: M = min(M_max, max(M1, M1 · (MCSE_max / target)² rounded up to a multiple of `unit`)). */
export function stageTwoDatasets(stage1: number, mcseMax: number, mcseTarget: number, unit: number, maxDatasets: number): number {
  if (!Number.isFinite(mcseMax)) return maxDatasets;
  const need = stage1 * (mcseMax / mcseTarget) ** 2;
  return Math.min(maxDatasets, Math.max(stage1, Math.ceil(need / unit) * unit));
}
