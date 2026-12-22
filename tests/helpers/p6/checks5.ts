/**
 * Phase 6 session 5 exploratory checks (docs/phase6/EXPLORATORY_S5_PLAN.md). Research only.
 *
 * check5  P3R calibration at the design null, nine looks (also the safety side of Check 6).
 * check6  flatQ policies: usefulness side, the eight β = 0.20 core cells.
 * check7  R01 bias: OLS only, paired variants of the same datasets.
 * check8  small-sample reference distributions of P3R.
 * check9  randomized-design feasibility benchmark (synthetic data only).
 *
 * One block = one replicate index across all cells of a check. A run stops only between blocks, so the cells stay
 * balanced. Seeds: `${stage}|check<k>|s5v1|<cell id>|<cell key>|<rep>`; no earlier check used these prefixes.
 */
import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { hashStringToSeed } from '@/core/statistics';
import { isWeekendDay } from '@/core/scoring-engine';
import { localDateToDayNumber } from '@/core/scoring-engine/dates';
import { denseQuadratic, olsFit, P6_DEFAULTS } from './estimators';
import { p3rPath, type FastFit, type FastOptions } from './fast';
import { p6CellKey, simulateP6, type P6Assignment, type P6Cell } from './generatorV3';
import { analyseRandomized } from './randomized';
import { buildE3Rows, type E3Rows } from './rows';

export const CHECKS5_VERSION = 'p6-checks5-1.0';
export const SPEC5 = 's5v1';
export type Check5Id = 'check5' | 'check6' | 'check7' | 'check8' | 'check9';
export type S5Stage = 'p6dev' | 'p6smoke';
export interface NamedCell {
  id: string;
  cell: P6Cell;
}

/** Two-sided nominal tail of the proposed boundary c = 2.948 (nine looks, D = 4, E = 1; boundary_v02.py). */
export const ADJUSTED_TAIL = 0.0031984;
export const INFERENTIAL_LOOKS = [120, 150, 180, 210, 240, 270, 300, 330, 360] as const;
export const CHECK5_CELLS = ['C02', 'C04', 'C06', 'C08'] as const;
export const CHECK6_CELLS = ['C17', 'C18', 'C19', 'C20', 'C21', 'C22', 'C23', 'C24'] as const;
export const CHECK7_CELLS = ['R01', 'C24'] as const;
export const CHECK7_LOOKS = [60, 90, 120, 180, 240, 360] as const;
/** Datasets per cell in one Check 7 block. */
export const CHECK7_CHUNK = 250;
export const CHECK8_CELLS = ['C02', 'C04', 'C06', 'C08'] as const;
export const CHECK8_LOOKS = [60, 90, 120, 180, 360] as const;

const { log, max, round, sqrt } = Math;
const dec = (v: number, k: number) => round(v * k) / k;

export const s5Seed = (stage: S5Stage, check: Check5Id, c: NamedCell, rep: number) => `${stage}|${check}|${SPEC5}|${c.id}|${p6CellKey(c.cell)}|${rep}`;

/** Rows of the four domains share the test days, so t and Z are common; checked here because p3rPath relies on it. */
export function pathRows(rows: readonly E3Rows[], looks: readonly number[]) {
  const first = rows[0] as E3Rows;
  for (const r of rows) {
    if (r.t.length !== first.t.length) throw new Error('domains with different test days');
    for (let i = 0; i < r.t.length; i++) if (r.t[i] !== first.t[i]) throw new Error('domains with different test days');
  }
  const prefixes = looks.map((L) => {
    let n = 0;
    while (n < first.offset.length && (first.offset[n] as number) < L) n++;
    return n;
  });
  return { t: first.t, Z: first.Z, ys: rows.map((r) => r.y), xIndex: first.xIndex, prefixes };
}

export function fitPath(cell: P6Cell, seed: string, looks: readonly number[], options: FastOptions = {}) {
  const ds = simulateP6(cell, seed);
  const rows = DOMAIN_IDS.map((d) => buildE3Rows(ds.days, d, { conditioning: 'm1', windowDays: max(...looks) }));
  const input = pathRows(rows, looks);
  return { input, fits: p3rPath(input, options) };
}

const REASON = { too_few_rows: 1, singular: 2, leverage: 3 } as const;
/** [n, then per domain: θ̂, SE, ψ̂, q̂, flatQ] or, when refused, [n, −reason]. */
const packLook = (fits: readonly FastFit[]): number[] => {
  const n = (fits[0] as FastFit).n;
  const bad = fits.find((f) => !f.ok);
  if (bad) return [n, -(bad.reason ? REASON[bad.reason] : 9)];
  return [n, ...fits.flatMap((f) => [dec(f.est, 1e5), dec(f.se, 1e5), dec(f.psi, 1e4), dec(f.q, 1e4), f.flatQ ? 1 : 0])];
};

/** Checks 5 and 6: one dataset, nine looks, four domains. */
export function runPath(stage: S5Stage, check: 'check5' | 'check6', c: NamedCell, rep: number): number[][] {
  return fitPath(c.cell, s5Seed(stage, check, c, rep), INFERENTIAL_LOOKS).fits.map(packLook);
}

// ------------------------------------------------------------------------------------------------------- Check 7

export const CHECK7_EXPOSURES = ['true', 'reported', 'rounded'] as const;
export const CHECK7_OUTCOMES = ['raw', 'recorded'] as const;
export const CHECK7_SAMPLING = ['complete', 'mcar'] as const;

/** A c = e_x for a symmetric positive definite k × k matrix (Jacobi-scaled Cholesky); null if singular. */
function unitSolve(A: Float64Array, k: number, x: number, rhs?: Float64Array): Float64Array | null {
  const d = new Float64Array(k);
  for (let i = 0; i < k; i++) d[i] = sqrt(max(A[i * k + i] as number, 1e-300));
  const L = new Float64Array(k * k);
  for (let i = 0; i < k; i++)
    for (let j = 0; j <= i; j++) {
      let s = (A[j * k + i] as number) / ((d[i] as number) * (d[j] as number));
      for (let p = 0; p < j; p++) s -= (L[i * k + p] as number) * (L[j * k + p] as number);
      if (i === j) {
        if (!(s > 1e-11)) return null;
        L[i * k + i] = sqrt(s);
      } else L[i * k + j] = s / (L[j * k + j] as number);
    }
  const v = new Float64Array(k);
  for (let i = 0; i < k; i++) {
    let s = (rhs ? (rhs[i] as number) : i === x ? 1 : 0) / (d[i] as number);
    for (let p = 0; p < i; p++) s -= (L[i * k + p] as number) * (v[p] as number);
    v[i] = s / (L[i * k + i] as number);
  }
  for (let i = k - 1; i >= 0; i--) {
    let s = v[i] as number;
    for (let p = i + 1; p < k; p++) s -= (L[p * k + i] as number) * (v[p] as number);
    v[i] = s / (L[i * k + i] as number);
  }
  for (let i = 0; i < k; i++) v[i] = (v[i] as number) / (d[i] as number);
  return v;
}

/**
 * Check 7 block: CHECK7_CHUNK datasets of one cell. Each dataset is generated once with its latent series; the variants
 * differ only in the series the rows are built from. Output per variant × look (order of the constants above):
 * [N with an OLS fit, N after the refusal rules, then per domain: Σθ̂, Σθ̂² (all fits), Σθ̂ (after refusals),
 *  pooled-moment θ of the chunk]. Refusals: rows ≥ 30 and partial leverage ≤ 0.5, as P3R.
 */
export function runR01Chunk(stage: S5Stage, c: NamedCell, chunk: number, size = CHECK7_CHUNK): number[][] {
  const nl = CHECK7_LOOKS.length;
  const nd = DOMAIN_IDS.length;
  const variants = CHECK7_EXPOSURES.flatMap((e) => CHECK7_OUTCOMES.flatMap((o) => CHECK7_SAMPLING.map((s) => ({ e, o, s }))));
  const K = 7;
  const acc = variants.map(() => CHECK7_LOOKS.map(() => ({ nAll: 0, nOk: 0, s: new Float64Array(3 * nd), A: new Float64Array(K * K), b: new Float64Array(K * nd) })));
  const D = c.cell.days;
  const X = new Float64Array(K * D);
  const Y = new Float64Array(nd * D);
  const A = new Float64Array(K * K);
  const b = new Float64Array(K * nd);
  let weekend: number[] | null = null;
  for (let r = 0; r < size; r++) {
    const ds = simulateP6(c.cell, s5Seed(stage, 'check7', c, chunk * size + r), { latent: true });
    const lat = ds.latent!;
    weekend ??= ds.days.map((x) => (isWeekendDay(localDateToDayNumber(x.localDate) as number) ? 1 : 0));
    const we = weekend;
    const recY = lat.yRaw.map((y) => y.map((v) => round(max(-4, v > 4 ? 4 : v) * 100) / 100));
    variants.forEach((v, vi) => {
      const xs = v.e === 'true' ? lat.xTrue : lat.xReported;
      const src = v.o === 'raw' ? lat.yRaw : recY;
      A.fill(0);
      b.fill(0);
      let n = 0;
      let d = 1;
      CHECK7_LOOKS.forEach((look, li) => {
        for (; d < look; d++) {
          if (v.s === 'mcar' && !(lat.test[d] && lat.log[d - 1] && lat.sleepField[d - 1])) continue;
          const xm = xs[d - 1] as number;
          const row = [1, log(1 + d), d / 100, (v.e === 'rounded' ? round(xm / 15) * 15 : xm) / 30, lat.sleep[d - 1] as number, we[d - 1] as number, we[d] as number];
          for (let p = 0; p < K; p++) {
            const zp = row[p] as number;
            X[p * D + n] = zp;
            for (let q = p; q < K; q++) A[p * K + q] = (A[p * K + q] as number) + zp * (row[q] as number);
            for (let j = 0; j < nd; j++) b[j * K + p] = (b[j * K + p] as number) + zp * ((src[d] as number[])[j] as number);
          }
          for (let j = 0; j < nd; j++) Y[j * D + n] = (src[d] as number[])[j] as number;
          n++;
        }
        const a = acc[vi]![li]!;
        for (let p = 0; p < K * K; p++) a.A[p] = (a.A[p] as number) + (A[p] as number);
        for (let p = 0; p < K * nd; p++) a.b[p] = (a.b[p] as number) + (b[p] as number);
        if (n <= K) return;
        const cx = unitSolve(A, K, 3);
        if (!cx) return;
        const sxx = 1 / (cx[3] as number);
        let lev = 0;
        for (let i = 0; i < n; i++) {
          let g = 0;
          for (let p = 0; p < K; p++) g += (cx[p] as number) * (X[p * D + i] as number);
          lev = max(lev, g * g * sxx);
        }
        const ok = n >= P6_DEFAULTS.minRows && lev <= P6_DEFAULTS.maxPartialLeverage;
        a.nAll++;
        if (ok) a.nOk++;
        for (let j = 0; j < nd; j++) {
          let th = 0;
          for (let p = 0; p < K; p++) th += (cx[p] as number) * (b[j * K + p] as number);
          a.s[3 * j] = (a.s[3 * j] as number) + th;
          a.s[3 * j + 1] = (a.s[3 * j + 1] as number) + th * th;
          if (ok) a.s[3 * j + 2] = (a.s[3 * j + 2] as number) + th;
        }
      });
    });
  }
  return acc.flatMap((perLook) =>
    perLook.map((a) => {
      const out = [a.nAll, a.nOk];
      const cx = unitSolve(a.A, K, 3);
      for (let j = 0; j < nd; j++) {
        let th = NaN;
        if (cx) {
          th = 0;
          for (let p = 0; p < K; p++) th += (cx[p] as number) * (a.b[j * K + p] as number);
        }
        out.push(dec(a.s[3 * j] as number, 1e6), dec(a.s[3 * j + 1] as number, 1e6), dec(a.s[3 * j + 2] as number, 1e6), dec(th, 1e7));
      }
      return out;
    }),
  );
}
export const CHECK7_VARIANTS = CHECK7_EXPOSURES.flatMap((e) => CHECK7_OUTCOMES.flatMap((o) => CHECK7_SAMPLING.map((s) => `${e}|${o}|${s}`)));
export const CHECK7_N_LOOKS = CHECK7_LOOKS.length;

// ------------------------------------------------------------------------------------------------------- Check 8

/**
 * One dataset: per look [n, oracle SE, then per domain: θ̂, SE, ψ̂, q̂, flatQ, Satterthwaite df (0 = undefined),
 * integrated critical values at 0.05 and at ADJUSTED_TAIL], or [n, −reason]. The oracle SE uses the generator's
 * covariance and the same design (β = 0 cells only; clipping and rounding of the outcome are ignored).
 */
export function runSmallSample(stage: S5Stage, c: NamedCell, rep: number): number[][] {
  if (c.cell.beta !== 0 || c.cell.stress !== 'none') throw new Error('check8 needs design-null cells without stress');
  const { input, fits } = fitPath(c.cell, s5Seed(stage, 'check8', c, rep), CHECK8_LOOKS, { satt: true, integLevels: [0.05, ADJUSTED_TAIL] });
  return fits.map((fs, l) => {
    const n = input.prefixes[l] as number;
    const bad = fs.find((f) => !f.ok);
    if (bad) return [n, -(bad.reason ? REASON[bad.reason] : 9)];
    const ols = olsFit(input.Z.map((z) => z.slice(0, n)), (input.ys[0] as number[]).slice(0, n), input.xIndex);
    if (!ols) return [n, -2];
    const v = denseQuadratic(input.t.slice(0, n), ols.xTilde, c.cell.psi, c.cell.reliability) / c.cell.reliability;
    return [
      n,
      dec(sqrt(v) / ols.sxx, 1e5),
      ...fs.flatMap((f) => [
        dec(f.est, 1e5),
        dec(f.se, 1e5),
        dec(f.psi, 1e4),
        dec(f.q, 1e4),
        f.flatQ ? 1 : 0,
        f.sattDf === null ? 0 : dec(f.sattDf, 100),
        dec(f.integC[0] as number, 1000),
        dec(f.integC[1] as number, 1000),
      ]),
    ];
  });
}

// ------------------------------------------------------------------------------------------------------- Check 9

const A4_BASE: P6Cell = { days: 120, psi: 0.8, reliability: 0.8, rhoX: 0.9, beta: 0.2, missing: 'mcar', reportRatio: 0.2, stress: 'none' };
export const A4_HORIZONS = [60, 120] as const;
export const A4_REDRAWS = 999;
const daily30: P6Assignment = { p: 0.5, shiftMin: 30 };
const zero: P6Assignment = { p: 0.5, shiftMin: 0, capMin: 0 };
const blocks = (a: P6Assignment, blockDays: number): P6Assignment => ({ ...a, blockDays });
const a4 = (id: string, assignment: P6Assignment, over: Partial<P6Cell> = {}) => ({ id, cell: { ...A4_BASE, ...over, assignment } });

/** Feasibility configurations (docs/phase6/A4_DESIGN_SPEC_v0.1.md §6). `zero` = no short video on an assigned day. */
export const CHECK9_CELLS: readonly NamedCell[] = [
  // Size: sharp null, and the one violation the test cannot absorb (missingness that depends on the assigned exposure).
  a4('Z-daily30', daily30, { beta: 0 }),
  a4('Z-weekzero', blocks(zero, 7), { beta: 0 }),
  a4('Z-daily60-mnar', { p: 0.5, shiftMin: 60 }, { beta: 0, missing: 'informative' }),
  // Design comparison at two effect sizes.
  ...[0.2, 0.4].flatMap((beta) => [
    a4(`E${beta}-daily30`, daily30, { beta }),
    a4(`E${beta}-week30`, blocks(daily30, 7), { beta }),
    a4(`E${beta}-dailyzero`, zero, { beta }),
    a4(`E${beta}-3dayzero`, blocks(zero, 3), { beta }),
    a4(`E${beta}-weekzero`, blocks(zero, 7), { beta }),
  ]),
  // Sensitivities of the daily zero-video design at β = 0.4.
  a4('E0.4-dailyzero-adh70', { ...zero, adherence: 0.7 }, { beta: 0.4 }),
  a4('E0.4-dailyzero-carry50', zero, { beta: 0.4, carryover: 0.5 }),
  a4('E0.4-weekzero-carry50', blocks(zero, 7), { beta: 0.4, carryover: 0.5 }),
  a4('E0.4-dailyzero-rebound30', { ...zero, rebound: 0.3 }, { beta: 0.4 }),
  a4('E0.4-dailyzero-psi0.3', zero, { beta: 0.4, psi: 0.3 }),
  a4('E0.4-dailyzero-r0.5', zero, { beta: 0.4, reliability: 0.5 }),
];

/** The design as text, appended to the seed label because p6CellKey does not carry the assignment. */
export const designKey = (a: P6Assignment) => `p${a.p}-s${a.shiftMin}-b${a.blockDays ?? 1}-c${a.capMin ?? 'none'}-a${a.adherence ?? 1}-r${a.rebound ?? 0}`;

/**
 * One randomized dataset. Per horizon: [rows, mean true exposure difference A = 0 minus A = 1 (minutes), first-stage
 * coefficient on the recorded exposure (minutes), first-stage F, then per domain: OLS θ̂, OLS p, GLS θ̂, GLS p].
 */
export function runA4(stage: S5Stage, c: NamedCell, rep: number): number[][] {
  const design = c.cell.assignment!;
  const seed = `${s5Seed(stage, 'check9', c, rep)}|${designKey(design)}`;
  const ds = simulateP6(c.cell, seed, { latent: true });
  const res = analyseRandomized(ds, design, A4_HORIZONS, hashStringToSeed(`${seed}|redraw`), A4_REDRAWS);
  const A = ds.assignment!;
  return res.map((r) => {
    const s = [0, 0];
    const n = [0, 0];
    for (let d = 0; d < r.horizon; d++) {
      const a = A[d] as 0 | 1;
      s[a] = (s[a] as number) + (ds.latent!.xTrue[d] as number);
      n[a] = (n[a] as number) + 1;
    }
    const diff = (s[0] as number) / max(1, n[0] as number) - (s[1] as number) / max(1, n[1] as number);
    return [r.n, dec(diff, 100), dec(r.firstStage.minutes, 100), dec(r.firstStage.F, 100), ...r.domains.flatMap(([a, b2, g, h]) => [dec(a, 1e5), dec(b2, 1e4), dec(g, 1e5), dec(h, 1e4)])];
  });
}

