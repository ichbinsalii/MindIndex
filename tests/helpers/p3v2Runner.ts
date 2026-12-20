/**
 * Resumable protocol v2 simulation runner (docs/STATISTICAL_ENGINE_PHASE3_1.md §12).
 *
 * - The manifest lists every job of a stage (id, seed). It is written once and verified on restart.
 * - Each shard appends one JSON line per completed job to its own checkpoint file. A line holds
 *   the job id, seed, protocol, method and generator versions, the code commit and the records.
 * - On restart a shard keeps its valid lines, cuts a truncated last line, refuses lines from another
 *   version or commit, and runs only the pending jobs.
 * - `loadStage` refuses to return data unless every manifest job appears exactly once with matching
 *   versions and commit.
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, truncateSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import {
  analyzeMultivariableV2,
  asV1Sample,
  buildV2Samples,
  fitMultivariableModel,
  MULTIVARIABLE_MODELS,
  MULTIVARIABLE_PARAMETERS,
  MULTIVARIABLE_V2_PARAMETERS,
  MULTIVARIABLE_V2_PROTOCOL,
  MULTIVARIABLE_V2_VERSION,
  MULTIVARIABLE_VERSION,
  type AlignedRow,
  type FitterCache,
  type MultivariableParameters,
  type MultivariableV2Parameters,
  type MultivariableV2Result,
} from '@/core/scoring-engine';
import { glsAtPhi, studentTCdf, studentTTwoSidedP } from '@/core/statistics';

import { cellKey, CONTAMINATION_SCENARIOS, P3_TODAY, pilotCellsV2, simulateP3, tierOf, type P3Cell } from './multivariableSim';
import { ALL_DESIGNS, PRIMARY_DESIGN, TARGET_GROUPS, targetGroup, type DesignKey, type GroupTarget } from './p3v2Targets';

export const GENERATOR_VERSION = 2;
export const RUNNER_VERSION = 'p3v2-runner-1';
export type Stage = 'smoke' | 'pilot' | 'targets';

/** W unit keys: role/model/sample. C2 and OLS run the primary M1 only (§8). */
export const W_UNITS = ['W:M1:model_complete', 'W:M0:common_complete', 'W:M1:common_complete', 'W:M2:common_complete'] as const;
export type UnitKey = (typeof W_UNITS)[number] | 'C2:M1:model_complete' | 'OLS:M1:model_complete';

/**
 * One test: [status 0 computed / 1 refused, n, per30, se, ci90 lo, ci90 hi, ci95 lo, ci95 hi, p,
 * reason, test–interval agreement (1, 0, −1 unknown), max partial leverage, max |DFBETAS|, φ̂].
 * Interval bounds are NaN when the interval failed.
 */
export type Rec = [number, number, number, number, number, number, number, number, number, string, number, number, number, number];

export interface DatasetRecord {
  ms: { W: number; C2: number; OLS: number };
  tests: Partial<Record<UnitKey, Record<DomainId, Rec>>>;
}

export interface Job {
  id: string;
  seed: string;
  cell: P3Cell;
  rep?: number;
  group?: number;
  contamination?: boolean;
}

export interface CheckpointLine {
  id: string;
  seed: string;
  protocol: string;
  method: string;
  generator: number;
  runner: string;
  commit: string;
  record: DatasetRecord | GroupTarget;
}

/** Minimum used for the run; larger candidates are applied afterwards to the same datasets (§11). */
export const RUN_V2: MultivariableV2Parameters = { ...MULTIVARIABLE_V2_PARAMETERS, minObservations: 30 };
export const RUN_V1: MultivariableParameters = { ...MULTIVARIABLE_PARAMETERS, minObservations: 30 };

const seedPrefix = (stage: Stage) => (stage === 'smoke' ? 'p3v2smoke' : stage === 'pilot' ? 'p3v2dev' : 'p3v2target');

export function stageCells(stage: 'smoke' | 'pilot') {
  return pilotCellsV2().map(({ cell, reps }) => ({ cell, reps: stage === 'smoke' ? 2 : reps }));
}

/** All jobs of a stage, in a fixed order. */
export function manifestJobs(stage: Stage): Job[] {
  if (stage === 'targets') {
    const jobs: Job[] = [];
    for (const { cell } of pilotCellsV2()) {
      const variants = CONTAMINATION_SCENARIOS.includes(cell.scenario) ? [true, false] : [true];
      for (const contamination of variants) {
        for (let g = 0; g < TARGET_GROUPS; g++) {
          jobs.push({ id: `${cellKey(cell)}|${contamination ? 'observed' : 'clean'}|g${g}`, seed: `p3v2target|${cellKey(cell)}|g${g}|s*`, cell, group: g, contamination });
        }
      }
    }
    return jobs;
  }
  return stageCells(stage).flatMap(({ cell, reps }) =>
    Array.from({ length: reps }, (_, rep) => ({ id: `${cellKey(cell)}|${rep}`, seed: `${seedPrefix(stage)}|${cellKey(cell)}|${rep}`, cell, rep })),
  );
}

const r7 = (v: number) => (Number.isFinite(v) ? Number(v.toPrecision(7)) : NaN);

function refusedRec(n: number, reason: string): Rec {
  return [1, n, NaN, NaN, NaN, NaN, NaN, NaN, NaN, reason, -1, NaN, NaN, NaN];
}

function wRec(r: MultivariableV2Result): Rec {
  const e = r.estimate;
  const d = r.diagnostics;
  const lev = d?.leverage?.maxPartial ?? NaN;
  if (!e) {
    const rec = refusedRec(r.sample.n, r.reasons.join('+'));
    rec[11] = r7(lev);
    return rec;
  }
  const agree = d?.testIntervalAgreement;
  return [
    0,
    r.sample.n,
    r7(e.per30Min),
    r7(e.se),
    r7(e.ci90?.[0] ?? NaN),
    r7(e.ci90?.[1] ?? NaN),
    r7(e.ci95?.[0] ?? NaN),
    r7(e.ci95?.[1] ?? NaN),
    r7(e.p),
    r.intervalReason ?? '',
    agree === true ? 1 : agree === false ? 0 : -1,
    r7(lev),
    r7(d?.influence?.maxAbsDfbetas ?? NaN),
    r7(d?.phi ?? NaN),
  ];
}

function tQuantile(p: number, df: number): number {
  let lo = 0;
  let hi = 50;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if ((studentTCdf(mid, df) as number) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Benchmark: OLS with M1's raw columns on the primary sample and an independence t (df n − k). */
export function olsRec(rows: readonly AlignedRow[]): Rec {
  const n = rows.length;
  if (n < RUN_V2.minObservations) return refusedRec(n, 'insufficient_aligned_observations');
  const covs = (MULTIVARIABLE_MODELS[1] as (typeof MULTIVARIABLE_MODELS)[number]).covariates;
  const tMean = rows.reduce((a, r) => a + r.t, 0) / n;
  const X = [rows.map(() => 1), rows.map((r) => r.t - tMean), rows.map((r) => r.x), ...covs.map((c) => rows.map((r) => r.covariates[c.id] as number))];
  const fit = glsAtPhi(X, rows.map((r) => r.t), rows.map((r) => r.y), 0);
  if (!fit) return refusedRec(n, 'singular_design');
  const df = n - X.length;
  const b = 30 * (fit.beta[2] as number);
  const se = 30 * (fit.se[2] as number);
  const q90 = tQuantile(0.95, df);
  const q95 = tQuantile(0.975, df);
  const p = studentTTwoSidedP(b / se, df) ?? NaN;
  return [0, n, r7(b), r7(se), r7(b - q90 * se), r7(b + q90 * se), r7(b - q95 * se), r7(b + q95 * se), r7(p), '', p < 0.05 === (b - q95 * se > 0 || b + q95 * se < 0) ? 1 : 0, NaN, NaN, 0];
}

/** Analyses one simulated dataset with W (protocol v2 §8), C2 and OLS. */
export function runDataset(cell: P3Cell, seed: string): DatasetRecord {
  const { days } = simulateP3(cell, seed, { generator: 2 });
  const tier = tierOf(cell.scenario);
  const tests: DatasetRecord['tests'] = {};
  const t0 = performance.now();
  const analysis = analyzeMultivariableV2(days, P3_TODAY, RUN_V2, { comparison: tier !== 'R' });
  if (!analysis) throw new Error('invalid analysis date');
  for (const r of analysis.results) {
    const key = `W:${r.model.id}:${r.sample.definition}` as UnitKey;
    (tests[key] ??= {} as Record<DomainId, Rec>)[r.outcome] = wRec(r);
  }
  const t1 = performance.now();
  const M1 = MULTIVARIABLE_MODELS[1] as (typeof MULTIVARIABLE_MODELS)[number];
  const cache: FitterCache = new Map();
  const c2 = {} as Record<DomainId, Rec>;
  const ols = {} as Record<DomainId, Rec>;
  const samples = DOMAIN_IDS.map((d) => buildV2Samples(days, P3_TODAY, d)!);
  DOMAIN_IDS.forEach((d, j) => {
    const sample = asV1Sample(samples[j]!.primary);
    const o = fitMultivariableModel(sample, M1, d, RUN_V1, cache);
    const e = o.estimate;
    c2[d] = e
      ? [0, sample.summary.n, r7(e.per30Min), r7(e.se), r7(e.ci90[0]), r7(e.ci90[1]), r7(e.ci95[0]), r7(e.ci95[1]), r7(e.p), '', e.p < 0.05 === (e.ci95[0] > 0 || e.ci95[1] < 0) ? 1 : 0, NaN, r7(o.diagnostics?.influence?.maxAbsDfbetas ?? NaN), r7(o.diagnostics?.phi ?? NaN)]
      : refusedRec(sample.summary.n, o.reasons.join('+'));
  });
  const t2 = performance.now();
  DOMAIN_IDS.forEach((d, j) => (ols[d] = olsRec(samples[j]!.primary.rows)));
  const t3 = performance.now();
  tests['C2:M1:model_complete'] = c2;
  tests['OLS:M1:model_complete'] = ols;
  return { ms: { W: Math.round(t1 - t0), C2: Math.round(t2 - t1), OLS: Math.round(t3 - t2) }, tests };
}

export function runTargetJob(job: Job): GroupTarget {
  const designs: readonly DesignKey[] = tierOf(job.cell.scenario) === 'R' ? [PRIMARY_DESIGN] : ALL_DESIGNS;
  return targetGroup(job.cell, job.group as number, { contamination: job.contamination as boolean, designs });
}

// ---------------------------------------------------------------------------------------------
// Checkpoints
// ---------------------------------------------------------------------------------------------

export interface Expect {
  commit: string;
}

const header = (e: Expect) => ({ protocol: MULTIVARIABLE_V2_PROTOCOL, method: MULTIVARIABLE_V2_VERSION, generator: GENERATOR_VERSION, runner: RUNNER_VERSION, commit: e.commit });

/** Same check as the line writer: every version field and the commit must match. */
function matches(line: CheckpointLine, e: Expect): boolean {
  const h = header(e);
  return line.protocol === h.protocol && line.method === h.method && line.generator === h.generator && line.runner === h.runner && line.commit === h.commit;
}

/** JSON with NaN kept as null and restored. */
export const encodeLine = (line: CheckpointLine) => JSON.stringify(line, (_k, v) => (typeof v === 'number' && !Number.isFinite(v) ? null : v));
export function decodeLine(text: string): CheckpointLine {
  // Only array entries (record fields) encode NaN as null; other nulls (e.g. `ols: null`) stay null.
  return JSON.parse(text, function (this: unknown, _k, v) {
    return v === null && Array.isArray(this) ? NaN : v;
  }) as CheckpointLine;
}

/**
 * Reads a checkpoint, cutting a truncated last line (a crash during a write). Throws on a corrupt
 * line elsewhere, or on a line from another version or commit.
 */
export function readCheckpoint(file: string, e: Expect): { lines: CheckpointLine[]; repaired: boolean } {
  if (!existsSync(file)) return { lines: [], repaired: false };
  const text = readFileSync(file, 'utf8');
  const parts = text.split('\n');
  const lines: CheckpointLine[] = [];
  let validBytes = 0;
  let repaired = false;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i] as string;
    const isLast = i === parts.length - 1;
    if (part === '') {
      if (!isLast) throw new Error(`${file}: empty line ${i + 1}`);
      continue;
    }
    let line: CheckpointLine;
    try {
      line = decodeLine(part);
      if (isLast) throw new Error('no newline');
    } catch (err) {
      // Only the last, unterminated line may be incomplete.
      if (isLast) {
        repaired = true;
        break;
      }
      throw new Error(`${file}: corrupt line ${i + 1}: ${(err as Error).message}`);
    }
    if (!matches(line, e)) throw new Error(`${file}: line ${i + 1} has another version or commit (${line.commit})`);
    lines.push(line);
    validBytes += Buffer.byteLength(part, 'utf8') + 1;
  }
  if (repaired) truncateSync(file, validBytes);
  return { lines, repaired };
}

export const checkpointFile = (dir: string, stage: Stage, k: number, of: number) => join(dir, `${stage}-shard${k}of${of}.jsonl`);
export const manifestFile = (dir: string, stage: Stage) => join(dir, `${stage}-manifest.json`);

/** Writes the manifest on first use; afterwards verifies that it is unchanged. */
export function ensureManifest(dir: string, stage: Stage, e: Expect): Job[] {
  const jobs = manifestJobs(stage);
  const body = JSON.stringify({ stage, ...header(e), jobs: jobs.map((j) => ({ id: j.id, seed: j.seed })) });
  const file = manifestFile(dir, stage);
  if (existsSync(file)) {
    if (readFileSync(file, 'utf8') !== body) throw new Error(`${file} differs from this code's manifest (other version, commit or grid)`);
  } else {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, body);
  }
  return jobs;
}

/**
 * Runs the pending jobs of shard k of `of` (jobs i with i mod of = k), appending one line each.
 * `maxJobs` stops early (tests). Returns counts.
 */
export function runShard(stage: Stage, k: number, of: number, dir: string, e: Expect, options: { maxJobs?: number; onProgress?: (done: number, total: number) => void } = {}) {
  const jobs = ensureManifest(dir, stage, e).filter((_, i) => i % of === k);
  const file = checkpointFile(dir, stage, k, of);
  const { lines, repaired } = readCheckpoint(file, e);
  const done = new Set(lines.map((l) => l.id));
  const ids = new Set(jobs.map((j) => j.id));
  for (const id of done) if (!ids.has(id)) throw new Error(`${file}: job ${id} is not in this shard`);
  let ran = 0;
  for (const job of jobs) {
    if (done.has(job.id)) continue;
    if (options.maxJobs !== undefined && ran >= options.maxJobs) break;
    const record = stage === 'targets' ? runTargetJob(job) : runDataset(job.cell, job.seed);
    appendFileSync(file, encodeLine({ id: job.id, seed: job.seed, ...header(e), record }) + '\n');
    ran++;
    options.onProgress?.(done.size + ran, jobs.length);
  }
  return { total: jobs.length, previouslyDone: done.size, ran, repaired };
}

/**
 * Loads every checkpoint line of a stage and verifies integrity against the manifest: each job
 * exactly once, seeds as listed, versions and commit matching. Throws otherwise.
 */
export function loadStage(dir: string, stage: Stage, e: Expect): Map<string, CheckpointLine> {
  const file = manifestFile(dir, stage);
  const manifest = JSON.parse(readFileSync(file, 'utf8')) as { jobs: { id: string; seed: string }[] } & ReturnType<typeof header>;
  const h = header(e);
  if (manifest.protocol !== h.protocol || manifest.method !== h.method || manifest.generator !== h.generator || manifest.runner !== h.runner || manifest.commit !== h.commit) {
    throw new Error(`${file}: manifest version or commit does not match`);
  }
  const expected = manifestJobs(stage);
  if (JSON.stringify(expected.map((j) => ({ id: j.id, seed: j.seed }))) !== JSON.stringify(manifest.jobs)) throw new Error(`${file}: manifest jobs differ from the grid`);
  const seen = new Map<string, CheckpointLine>();
  const files = readdirSync(dir).filter((f) => f.startsWith(`${stage}-shard`) && f.endsWith('.jsonl'));
  for (const f of files) {
    const text = readFileSync(join(dir, f), 'utf8');
    if (text.length > 0 && !text.endsWith('\n')) throw new Error(`${f}: truncated last line (resume the shard to repair it)`);
    for (const [i, part] of text.split('\n').entries()) {
      if (part === '') continue;
      const line = decodeLine(part);
      if (!matches(line, e)) throw new Error(`${f}: line ${i + 1} has another version or commit`);
      if (seen.has(line.id)) throw new Error(`${f}: job ${line.id} appears more than once`);
      seen.set(line.id, line);
    }
  }
  const seeds = new Map(manifest.jobs.map((j) => [j.id, j.seed]));
  const missing = manifest.jobs.filter((j) => !seen.has(j.id)).map((j) => j.id);
  if (missing.length) throw new Error(`${stage}: ${missing.length} of ${manifest.jobs.length} jobs missing (first: ${missing[0]})`);
  for (const [id, line] of seen) {
    if (!seeds.has(id)) throw new Error(`${stage}: job ${id} is not in the manifest`);
    if (seeds.get(id) !== line.seed) throw new Error(`${stage}: job ${id} has seed ${line.seed}, manifest says ${seeds.get(id)}`);
  }
  return seen;
}

/** Progress summary for a stage (does not require completeness). */
export function stageProgress(dir: string, stage: Stage): { done: number; total: number } {
  const total = manifestJobs(stage).length;
  if (!existsSync(dir)) return { done: 0, total };
  let done = 0;
  for (const f of readdirSync(dir).filter((x) => x.startsWith(`${stage}-shard`) && x.endsWith('.jsonl'))) {
    done += readFileSync(join(dir, f), 'utf8').split('\n').filter((l) => l.endsWith('}')).length;
  }
  return { done, total };
}

export { MULTIVARIABLE_VERSION };
