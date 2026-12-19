/**
 * Opt-in Phase 3 validation runner (docs/STATISTICAL_ENGINE_PHASE3.md §10). Skipped unless
 * P3_STAGE or P3_AGGREGATE is set.
 *
 *   P3_STAGE=pilot P3_SHARD=k/4 P3_OUT=<dir> npx jest tests/unit/scoring/multivariable-validation.test.ts
 *   P3_AGGREGATE=pilot P3_OUT=<dir> npx jest tests/unit/scoring/multivariable-validation.test.ts
 *   P3_STAGE=smoke …   (2 replications per cell on p3smoke seeds: plumbing and timing only)
 *
 * Each dataset is analysed once with the smallest candidate minimum (30); the other minimums are
 * applied afterwards to the same datasets (§10.6). The aggregate step applies the verdict and
 * selection rules in code.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import {
  analyzeMultivariable,
  buildAlignedSample,
  MIN_OBSERVATION_CANDIDATES,
  MULTIVARIABLE_MODELS,
  MULTIVARIABLE_PARAMETERS,
  type MultivariableParameters,
} from '@/core/scoring-engine';
import { benjaminiHochberg, glsAtPhi, studentTCdf, studentTTwoSidedP } from '@/core/statistics';

import { cellKey, P3_TODAY, pilotCells, simulateP3, tierOf, truthOf, type P3Cell } from '../../helpers/multivariableSim';

const STAGE = process.env.P3_STAGE as 'pilot' | 'smoke' | undefined;
const AGG = process.env.P3_AGGREGATE as 'pilot' | 'smoke' | undefined;
const OUT = process.env.P3_OUT ?? '';
const SHARD = (process.env.P3_SHARD ?? '0/1').split('/').map(Number) as [number, number];
const METHODS = ['M0', 'M1', 'M2', 'OLS'] as const;
type Method = (typeof METHODS)[number];

/** One test: status 0 ok / 1 refused, n, per30, se, ci90, ci95, p, reason. */
type Rec = [number, number, number, number, number, number, number, number, number, string];

interface DatasetRecord {
  ms: number;
  tests: Record<Method, Record<DomainId, Rec>>;
}

const RUN_PARAMS: MultivariableParameters = { ...MULTIVARIABLE_PARAMETERS, minObservations: Math.min(...MIN_OBSERVATION_CANDIDATES) };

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

/** Benchmark: OLS with M1's columns and an independence t (df n − k). */
function olsBenchmark(days: Parameters<typeof buildAlignedSample>[0], domain: DomainId): Rec {
  const s = buildAlignedSample(days, P3_TODAY, domain)!;
  const rows = s.rows;
  const n = rows.length;
  const covs = MULTIVARIABLE_MODELS[1]!.covariates;
  if (n < RUN_PARAMS.minObservations) return [1, n, NaN, NaN, NaN, NaN, NaN, NaN, NaN, 'insufficient_aligned_observations'];
  const tMean = rows.reduce((a, r) => a + r.t, 0) / n;
  const X = [rows.map(() => 1), rows.map((r) => r.t - tMean), rows.map((r) => r.x), ...covs.map((c) => rows.map((r) => r.covariates[c.id] as number))];
  const fit = glsAtPhi(X, rows.map((r) => r.t), rows.map((r) => r.y), 0);
  if (!fit) return [1, n, NaN, NaN, NaN, NaN, NaN, NaN, NaN, 'singular_design'];
  const df = n - X.length;
  const b = 30 * (fit.beta[2] as number);
  const se = 30 * (fit.se[2] as number);
  const q90 = tQuantile(0.95, df);
  const q95 = tQuantile(0.975, df);
  const p = studentTTwoSidedP(b / se, df) ?? NaN;
  return [0, n, b, se, b - q90 * se, b + q90 * se, b - q95 * se, b + q95 * se, p, ''];
}

function runDataset(cell: P3Cell, seedLabel: string): DatasetRecord {
  const t0 = performance.now();
  const { days } = simulateP3(cell, seedLabel);
  const analysis = analyzeMultivariable(days, P3_TODAY, RUN_PARAMS)!;
  const ms = performance.now() - t0;
  const tests = {} as Record<Method, Record<DomainId, Rec>>;
  for (const m of METHODS) tests[m] = {} as Record<DomainId, Rec>;
  for (const r of analysis.results) {
    const e = r.estimate;
    tests[r.model.id][r.outcome] = e
      ? [0, r.sample.n, e.per30Min, e.se, e.ci90[0], e.ci90[1], e.ci95[0], e.ci95[1], e.p, '']
      : [1, r.sample.n, NaN, NaN, NaN, NaN, NaN, NaN, NaN, r.reasons.join('+')];
  }
  for (const k of DOMAIN_IDS) tests.OLS[k] = olsBenchmark(days, k);
  return { ms, tests };
}

function stageCells(stage: 'pilot' | 'smoke') {
  return pilotCells().map(({ cell, reps }) => ({ cell, reps: stage === 'smoke' ? 2 : reps }));
}

const seedOf = (stage: 'pilot' | 'smoke', cell: P3Cell, rep: number) => `${stage === 'smoke' ? 'p3smoke' : 'p3dev'}|${cellKey(cell)}|${rep}`;

const runStage = STAGE ? it : it.skip;
runStage('Phase 3 simulation shard', () => {
  const stage = STAGE!;
  const [k, of] = SHARD;
  mkdirSync(OUT, { recursive: true });
  // Interleave (cell, rep) pairs across shards so that heavy 365-day cells are shared.
  const jobs = stageCells(stage).flatMap(({ cell, reps }) => Array.from({ length: reps }, (_, rep) => ({ cell, rep })));
  const mine = jobs.filter((_, i) => i % of === k);
  const out: Record<string, Record<number, DatasetRecord>> = {};
  let done = 0;
  const t0 = performance.now();
  for (const { cell, rep } of mine) {
    const key = cellKey(cell);
    (out[key] ??= {})[rep] = runDataset(cell, seedOf(stage, cell, rep));
    done++;
    if (done % 100 === 0) {
      writeFileSync(join(OUT, `${stage}-progress${k}of${of}.txt`), `${done}/${mine.length} ${((performance.now() - t0) / 1000).toFixed(0)}s\n`);
    }
  }
  writeFileSync(join(OUT, `${stage}-shard${k}of${of}.json`), JSON.stringify(out));
}, 1e9);

// ---------------------------------------------------------------------------------------------
// Aggregation
// ---------------------------------------------------------------------------------------------

function wilson(k: number, m: number): [number, number] {
  if (m === 0) return [NaN, NaN];
  const z = 1.959963984540054;
  const p = k / m;
  const den = 1 + (z * z) / m;
  const c = (p + (z * z) / (2 * m)) / den;
  const h = (z * Math.sqrt((p * (1 - p)) / m + (z * z) / (4 * m * m))) / den;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}

type Verdict = 'pass' | 'fail' | 'inconclusive' | 'insufficient data' | 'n/a';
const upper = (ci: [number, number], T: number, m: number): Verdict => (m < 100 ? 'insufficient data' : ci[0] > T ? 'fail' : ci[1] <= T ? 'pass' : 'inconclusive');
const lower = (ci: [number, number], T: number, m: number): Verdict => (m < 100 ? 'insufficient data' : ci[1] < T ? 'fail' : ci[0] >= T ? 'pass' : 'inconclusive');

interface UnitStats {
  cell: P3Cell;
  method: Method;
  domain: DomainId;
  truth: number;
  reps: number;
  m: number;
  refusal: number;
  reasons: Record<string, number>;
  rej05: number | null;
  rej10: number | null;
  power05: number | null;
  cov90: number | null;
  cov95: number | null;
  bias: number | null;
  biasMcse: number | null;
  relBias: number | null;
  stdBias: number | null;
  empSe: number | null;
  meanSe: number | null;
  rmse: number | null;
  v: Record<string, Verdict>;
}

function unitStats(cell: P3Cell, method: Method, domain: DomainId, truth: number, recs: Rec[], min: number): UnitStats {
  const ok = recs.filter((r) => r[0] === 0 && r[1] >= min);
  const reasons: Record<string, number> = {};
  for (const r of recs) {
    const reason = r[1] < min ? 'insufficient_aligned_observations' : r[0] === 1 ? r[9] : null;
    if (reason) reasons[reason] = (reasons[reason] ?? 0) + 1;
  }
  const m = ok.length;
  const est = ok.map((r) => r[2]);
  const mean = m ? est.reduce((a, b) => a + b, 0) / m : NaN;
  const sd = m > 1 ? Math.sqrt(est.reduce((a, b) => a + (b - mean) ** 2, 0) / (m - 1)) : NaN;
  const count = (f: (r: Rec) => boolean) => ok.filter(f).length;
  const rej05 = count((r) => r[8] < 0.05);
  const rej10 = count((r) => r[8] < 0.1);
  const c90 = count((r) => r[4] <= truth && truth <= r[5]);
  const c95 = count((r) => r[6] <= truth && truth <= r[7]);
  const zero = truth === 0;
  const tier = tierOf(cell.scenario);
  const v: Record<string, Verdict> = {};
  const bias = m ? mean - truth : null;
  const biasMcse = m > 1 ? sd / Math.sqrt(m) : null;
  const relBias = !zero && bias !== null ? bias / truth : null;
  const stdBias = zero && m > 1 && sd > 0 ? mean / sd : null;
  if (tier === 'P') {
    v.rej05 = zero ? upper(wilson(rej05, m), 0.065, m) : 'n/a';
    v.rej10 = zero ? upper(wilson(rej10, m), 0.12, m) : 'n/a';
    v.cov95 = lower(wilson(c95, m), 0.93, m);
    v.cov90 = lower(wilson(c90, m), 0.88, m);
    if (m < 100) v.bias = 'insufficient data';
    else if (!zero && relBias !== null && biasMcse !== null) {
      const h = (1.96 * biasMcse) / Math.abs(truth);
      v.bias = Math.abs(relBias) - h > 0.1 ? 'fail' : Math.abs(relBias) + h <= 0.1 ? 'pass' : 'inconclusive';
    } else if (zero && stdBias !== null) {
      const h = 1.96 / Math.sqrt(m);
      v.bias = Math.abs(stdBias) - h > 0.2 ? 'fail' : Math.abs(stdBias) + h <= 0.2 ? 'pass' : 'inconclusive';
    } else v.bias = 'inconclusive';
  } else if (tier === 'R') {
    v.robustRej05 = zero ? upper(wilson(rej05, m), 0.1, m) : 'n/a';
    v.robustCov95 = lower(wilson(c95, m), 0.85, m);
  }
  return {
    cell,
    method,
    domain,
    truth,
    reps: recs.length,
    m,
    refusal: recs.length ? 1 - m / recs.length : NaN,
    reasons,
    rej05: zero && m ? rej05 / m : null,
    rej10: zero && m ? rej10 / m : null,
    power05: !zero && m ? rej05 / m : null,
    cov90: m ? c90 / m : null,
    cov95: m ? c95 / m : null,
    bias,
    biasMcse,
    relBias,
    stdBias,
    empSe: m > 1 ? sd : null,
    meanSe: m ? ok.reduce((a, r) => a + r[3], 0) / m : null,
    rmse: m ? Math.sqrt(est.reduce((a, b) => a + (b - truth) ** 2, 0) / m) : null,
    v,
  };
}

/** Pooled rate over datasets with SE clustered by dataset (ratio estimator). */
function pooled(clusters: { hits: number; tests: number }[]) {
  const C = clusters.filter((c) => c.tests > 0);
  const T = C.reduce((a, c) => a + c.tests, 0);
  const H = C.reduce((a, c) => a + c.hits, 0);
  if (T === 0 || C.length < 2) return null;
  const rate = H / T;
  const ss = C.reduce((a, c) => a + (c.hits - rate * c.tests) ** 2, 0);
  const se = (Math.sqrt(ss) / T) * Math.sqrt(C.length / (C.length - 1));
  return { rate, se, lo: rate - 1.96 * se, hi: rate + 1.96 * se, tests: T, datasets: C.length };
}

const fmt = (v: number | null | undefined, dp = 3) => (v === null || v === undefined || !Number.isFinite(v) ? '–' : v.toFixed(dp));

const runAgg = AGG ? it : it.skip;
runAgg('Phase 3 aggregate', () => {
  const stage = AGG!;
  const files = readdirSync(OUT).filter((f) => f.startsWith(`${stage}-shard`) && f.endsWith('.json'));
  const data: Record<string, Record<number, DatasetRecord>> = {};
  for (const f of files) {
    const part = JSON.parse(readFileSync(join(OUT, f), 'utf8')) as typeof data;
    for (const [key, reps] of Object.entries(part)) Object.assign((data[key] ??= {}), reps);
  }
  const cells = stageCells(stage);
  const md: string[] = [`## Stage B: ${stage} results (seeds \`${stage === 'smoke' ? 'p3smoke' : 'p3dev'}|…\`)`, ''];
  const missingCells = cells.filter(({ cell, reps }) => Object.keys(data[cellKey(cell)] ?? {}).length !== reps);
  md.push(`Shards: ${files.length}. Cells with missing replications: ${missingCells.length}.`, '');

  // Runtime.
  const byDays = new Map<number, number[]>();
  for (const { cell } of cells) for (const r of Object.values(data[cellKey(cell)] ?? {})) (byDays.get(cell.days) ?? byDays.set(cell.days, []).get(cell.days)!).push(r.ms);
  md.push('### Runtime per dataset (3 models × 4 domains, 499 bootstrap replicates each, plus leave-one-day-out; this container, one core)', '');
  md.push('| Days | datasets | median s | 90th percentile s |', '|---|---|---|---|');
  for (const [d, ms] of [...byDays.entries()].sort((a, b) => a[0] - b[0])) {
    const s = [...ms].sort((a, b) => a - b);
    md.push(`| ${d} | ${s.length} | ${fmt(s[Math.floor(s.length / 2)]! / 1000, 2)} | ${fmt(s[Math.floor(s.length * 0.9)]! / 1000, 2)} |`);
  }
  md.push('');

  const statsFor = (min: number) => {
    const out: UnitStats[] = [];
    for (const { cell } of cells) {
      const reps = Object.values(data[cellKey(cell)] ?? {});
      const truth = truthOf(cell.scenario);
      for (const method of METHODS) for (const k of DOMAIN_IDS) out.push(unitStats(cell, method, k, truth[k], reps.map((r) => r.tests[method][k]), min));
    }
    return out;
  };

  const family = (min: number, method: Method) => {
    const rows: { cell: P3Cell; reps: number; fdr: number; se: number; fwer: number; found: number | null }[] = [];
    for (const { cell } of cells) {
      if (!['P-null', 'P-effect'].includes(cell.scenario)) continue;
      const truth = truthOf(cell.scenario);
      const fdps: number[] = [];
      let anyFalse = 0;
      let found = 0;
      let nonNull = 0;
      for (const r of Object.values(data[cellKey(cell)] ?? {})) {
        const p = DOMAIN_IDS.map((k) => {
          const rec = r.tests[method][k];
          return rec[0] === 0 && rec[1] >= min ? rec[8] : 1;
        });
        const q = benjaminiHochberg(p);
        const disc = DOMAIN_IDS.map((_, i) => (q[i] as number) < 0.1);
        const F = DOMAIN_IDS.filter((k, i) => disc[i] && truth[k] === 0).length;
        const R = disc.filter(Boolean).length;
        fdps.push(R ? F / R : 0);
        if (F > 0) anyFalse++;
        DOMAIN_IDS.forEach((k, i) => {
          if (truth[k] !== 0) {
            nonNull++;
            if (disc[i]) found++;
          }
        });
      }
      const n = fdps.length;
      const mean = fdps.reduce((a, b) => a + b, 0) / n;
      const sd = Math.sqrt(fdps.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
      rows.push({ cell, reps: n, fdr: mean, se: sd / Math.sqrt(n), fwer: anyFalse / n, found: nonNull ? found / nonNull : null });
    }
    return rows;
  };

  // Selection (§10.6), M1.
  md.push('### Minimum-observation selection (§10.6, M1; provisional)', '');
  md.push('| Minimum | S1 calibration fails | S2 bias fails | S3 robustness fails | S4 assessable share (≥ 90 d) | meets S1–S4 |', '|---|---|---|---|---|---|');
  let selected: number | null = null;
  const perMin: Record<number, UnitStats[]> = {};
  for (const min of MIN_OBSERVATION_CANDIDATES) {
    const st = statsFor(min);
    perMin[min] = st;
    const m1 = st.filter((s) => s.method === 'M1');
    const P = m1.filter((s) => tierOf(s.cell.scenario) === 'P');
    const R = m1.filter((s) => tierOf(s.cell.scenario) === 'R');
    const s1 = P.filter((s) => ['rej05', 'rej10', 'cov95', 'cov90'].some((k) => s.v[k] === 'fail'));
    const s2 = P.filter((s) => s.v.bias === 'fail');
    const s3 = R.filter((s) => s.v.robustRej05 === 'fail' || s.v.robustCov95 === 'fail');
    const big = P.filter((s) => s.cell.days >= 90);
    const share = big.filter((s) => s.m >= 100).length / big.length;
    const meets = s1.length === 0 && s2.length === 0 && s3.length === 0 && share >= 0.5;
    if (meets && selected === null) selected = min;
    const list = (u: UnitStats[]) => (u.length ? `${u.length}: ${u.map((s) => `${cellKey(s.cell)}·${s.domain}`).join('; ')}` : '0');
    md.push(`| ${min} | ${list(s1)} | ${list(s2)} | ${list(s3)} | ${fmt(share)} | ${meets ? 'yes' : 'no'} |`);
  }
  md.push('', `**Provisional selection:** ${selected === null ? 'none (no candidate meets S1–S4)' : `minimum ${selected}`}.`, '');
  const showMin = selected ?? 30;
  md.push(`Tables below apply minimum ${showMin}${selected === null ? ' (smallest candidate; nothing selected)' : ''}.`, '');
  const st = perMin[showMin]!;

  // Pooled (descriptive in the pilot; Q1p in confirmation).
  md.push('### Pooled Tier P calibration (clustered by dataset)', '');
  md.push('| Method | null rejection α .05 [95% CI] | verdict | 95% coverage [95% CI] | verdict |', '|---|---|---|---|---|');
  for (const method of METHODS) {
    const rejC: { hits: number; tests: number }[] = [];
    const covC: { hits: number; tests: number }[] = [];
    for (const { cell } of cells) {
      if (tierOf(cell.scenario) !== 'P') continue;
      const truth = truthOf(cell.scenario);
      for (const r of Object.values(data[cellKey(cell)] ?? {})) {
        let rh = 0;
        let rt = 0;
        let ch = 0;
        let ct = 0;
        for (const k of DOMAIN_IDS) {
          const rec = r.tests[method][k];
          if (rec[0] !== 0 || rec[1] < showMin) continue;
          ct++;
          if (rec[6] <= truth[k] && truth[k] <= rec[7]) ch++;
          if (truth[k] === 0) {
            rt++;
            if (rec[8] < 0.05) rh++;
          }
        }
        rejC.push({ hits: rh, tests: rt });
        covC.push({ hits: ch, tests: ct });
      }
    }
    const a = pooled(rejC);
    const b = pooled(covC);
    const va = a ? (a.lo > 0.065 ? 'fail' : a.hi <= 0.065 ? 'pass' : 'inconclusive') : '–';
    const vb = b ? (b.hi < 0.93 ? 'fail' : b.lo >= 0.93 ? 'pass' : 'inconclusive') : '–';
    md.push(`| ${method} | ${fmt(a?.rate)} [${fmt(a?.lo)}, ${fmt(a?.hi)}] (${a?.tests ?? 0} tests) | ${va} | ${fmt(b?.rate)} [${fmt(b?.lo)}, ${fmt(b?.hi)}] | ${vb} |`);
  }
  md.push('');

  md.push('### Family (four domains, BH q < 0.10; SE from replicate FDP)', '');
  md.push('| Cell | Method | reps | FDR | SE | verdict | FWER | non-null found |', '|---|---|---|---|---|---|---|---|');
  for (const method of METHODS) {
    for (const f of family(showMin, method)) {
      const v = f.fdr - 1.96 * f.se > 0.1 ? 'fail' : f.fdr + 1.96 * f.se <= 0.1 ? 'pass' : 'inconclusive';
      md.push(`| ${cellKey(f.cell)} | ${method} | ${f.reps} | ${fmt(f.fdr)} | ${fmt(f.se)} | ${v} | ${fmt(f.fwer)} | ${fmt(f.found)} |`);
    }
  }
  md.push('');

  const header = '| Cell | Method | Domain | truth | m/reps | refusal | rej .05 | rej .10 | power .05 | cov 95 | cov 90 | bias (MCSE) | rel. bias | std. bias | emp. SE | mean SE | RMSE | verdicts |';
  const sep = '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|';
  const line = (s: UnitStats) =>
    `| ${cellKey(s.cell)} | ${s.method} | ${s.domain} | ${fmt(s.truth, 2)} | ${s.m}/${s.reps} | ${fmt(s.refusal)} | ${fmt(s.rej05)} | ${fmt(s.rej10)} | ${fmt(s.power05)} | ${fmt(s.cov95)} | ${fmt(s.cov90)} | ${fmt(s.bias)} (${fmt(s.biasMcse)}) | ${fmt(s.relBias)} | ${fmt(s.stdBias)} | ${fmt(s.empSe)} | ${fmt(s.meanSe)} | ${fmt(s.rmse)} | ${Object.entries(s.v).map(([k, v]) => `${k}:${v}`).join(' ') || '–'} |`;
  for (const tier of ['P', 'R', 'E'] as const) {
    md.push(`### Tier ${tier}, every method and domain`, '', header, sep);
    for (const s of st.filter((u) => tierOf(u.cell.scenario) === tier)) md.push(line(s));
    md.push('');
  }
  md.push('### Refusal reasons (minimum applied)', '', '| Cell | Method | reasons |', '|---|---|---|');
  for (const s of st.filter((u) => u.domain === 'reaction' && Object.keys(u.reasons).length)) {
    md.push(`| ${cellKey(s.cell)} | ${s.method} | ${Object.entries(s.reasons).map(([k, v]) => `${k} ${v}`).join(', ')} |`);
  }
  md.push('');
  writeFileSync(join(OUT, `${stage}-report.md`), md.join('\n') + '\n');
  const round = (v: unknown) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e6) / 1e6 : v);
  writeFileSync(
    join(OUT, `${stage}-rows.json`),
    JSON.stringify({ selected, perMin: Object.fromEntries(Object.entries(perMin).map(([k, v]) => [k, v])) }, (_k, v) => round(v)),
  );
});
