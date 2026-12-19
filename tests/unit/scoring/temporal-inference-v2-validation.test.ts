/**
 * Opt-in staged validation of the Phase 2.1 candidates (docs/STATISTICAL_ENGINE_SPEC.md §3.6).
 * Skipped in CI. Run the shards of a stage in parallel, then aggregate:
 *   INFERENCE21_STAGE=screen INFERENCE21_SHARD=0/4 INFERENCE21_OUT=<dir> npx jest <this file>
 *   INFERENCE21_AGGREGATE=screen INFERENCE21_OUT=<dir> npx jest <this file>
 * Stages: screen and dev use seeds "dev21|…"; confirm uses "confirm21|…" and the frozen
 * V2_SELECTED settings. The aggregate step applies the pre-registered rules in code.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import {
  buildLaggedPairs,
  calendarAr1Test,
  DEVELOPMENT_CANDIDATES_V2,
  fixedBIidBootstrap,
  inferAssociation,
  INFERENCE_PARAMETERS,
  INFERENCE_V2_PARAMETERS,
  SHORT_VIDEO_WINDOWS,
  V2_SELECTED,
  type InferenceInput,
} from '@/core/scoring-engine';
import { benjaminiHochberg } from '@/core/statistics';

import {
  scenarioSeed,
  simulateScenario,
  TODAY,
  trueSpearman,
  type Misspecification,
  type Missingness,
  type Trend,
} from '../../helpers/inferenceSim';

type Stage = 'screen' | 'dev' | 'confirm';
const STAGE = process.env.INFERENCE21_STAGE as Stage | undefined;
const AGG = process.env.INFERENCE21_AGGREGATE as Stage | undefined;
const OUT = process.env.INFERENCE21_OUT ?? '';
const [SHARD, SHARDS] = (process.env.INFERENCE21_SHARD ?? '0/1').split('/').map(Number) as [number, number];
/** Plumbing check only: 3 replications per cell on separate "smoke21|…" seeds; results unused. */
const SMOKE = process.env.INFERENCE21_SMOKE === '1';

/** Spec §3.6.3–3.6.4, fixed before any Phase 2.1 run. */
const TARGET = { rej05: 0.065, rej10: 0.12, cov95: 0.93, cov90: 0.88 } as const;
const MIN_ASSESSABLE = 100;
const Q2_SHARE = 0.5;
const Q3_NONE_MAX_REFUSAL = 0.1;
const Q3_MCAR120_MAX_REFUSAL = 0.5;
const Q4_MIN_POWER = 0.5;
const ROBUSTNESS_FLAG = 0.1;

const MINS = DEVELOPMENT_CANDIDATES_V2.minPairsForInference;
const BS = DEVELOPMENT_CANDIDATES_V2.fixedB;
const PREV_DAY = SHORT_VIDEO_WINDOWS.find((w) => w.id === 'prev_day')!;

interface CellSpec {
  kind: 'primary' | 'stress' | 'family';
  days: number;
  phi: number;
  missing: Missingness;
  beta: number;
  trend: Trend;
  mis: Misspecification;
}
interface Cell {
  key: string;
  spec: CellSpec;
}

const keyOf = (s: CellSpec) => `${s.kind}|d${s.days}|phi${s.phi}|${s.missing}|b${s.beta}|${s.trend}|${s.mis}`;

export function allCells(): Cell[] {
  const out: Cell[] = [];
  const add = (spec: CellSpec) => out.push({ key: keyOf(spec), spec });
  const base = { trend: 'none' as Trend, mis: 'none' as Misspecification };
  for (const days of [30, 60, 90, 120])
    for (const phi of [0, 0.3, 0.6])
      for (const missing of ['none', 'mcar'] as const)
        for (const beta of [0, 0.3]) add({ kind: 'primary', days, phi, missing, beta, ...base });
  for (const days of [90, 120]) {
    for (const missing of ['none', 'mcar'] as const)
      for (const beta of [0, 0.3]) add({ kind: 'stress', days, phi: 0.8, missing, beta, ...base });
    for (const phi of [0.3, 0.6]) {
      add({ kind: 'stress', days, phi, missing: 'informative', beta: 0, ...base });
      add({ kind: 'stress', days, phi, missing: 'none', beta: 0, trend: 'nonlinear', mis: 'none' });
      for (const mis of ['ar2_noise', 't3_innovations', 'lognormal_exposure'] as const)
        add({ kind: 'stress', days, phi, missing: 'none', beta: 0, trend: 'none', mis });
    }
  }
  for (const phi of [0.3, 0.6])
    for (const missing of ['none', 'mcar'] as const) add({ kind: 'family', days: 120, phi, missing, beta: 0.4, ...base });
  return out;
}

/** Replication ranges per stage (spec §3.6.5). */
function plan(stage: Stage): { cell: Cell; from: number; to: number }[] {
  const cells = allCells();
  const pick = (kind: CellSpec['kind'], from: number, to: number) =>
    cells.filter((c) => c.spec.kind === kind).map((cell) => ({ cell, from, to }));
  if (SMOKE) return [...pick('primary', 0, 3), ...pick('stress', 0, 3), ...(stage === 'confirm' ? pick('family', 0, 3) : [])];
  if (stage === 'screen') return pick('primary', 0, 200);
  if (stage === 'dev') return [...pick('primary', 200, 600), ...pick('stress', 0, 400)];
  return [...pick('primary', 0, 500), ...pick('stress', 0, 500), ...pick('family', 0, 300)];
}
const seedPhase = (stage: Stage) => (SMOKE ? 'smoke21' : stage === 'confirm' ? 'confirm21' : 'dev21');

// ---------------------------------------------------------------------------------------------
// Accumulation

interface Acc {
  reps: number;
  tested: number;
  rej05: number;
  rej10: number;
  covN: number;
  cov90: number;
  cov95: number;
  refusals: Record<string, number>;
}
interface FamilyAcc {
  reps: number;
  fdpSum: number;
  fdpSumSq: number;
  anyFalse: number;
  trueFound: number;
}
const newAcc = (): Acc => ({ reps: 0, tested: 0, rej05: 0, rej10: 0, covN: 0, cov90: 0, cov95: 0, refusals: {} });

type Output =
  | { status: 'ok'; p: number; ci90?: [number, number]; ci95?: [number, number] }
  | { status: 'insufficient_for_inference'; reason: string };

function record(a: Acc, r: Output | string, truth: number | null) {
  a.reps++;
  if (typeof r === 'string' || r.status !== 'ok') {
    const reason = typeof r === 'string' ? r : r.reason;
    a.refusals[reason] = (a.refusals[reason] ?? 0) + 1;
    return;
  }
  a.tested++;
  if (r.p < 0.05) a.rej05++;
  if (r.p < 0.1) a.rej10++;
  if (truth !== null && r.ci90 && r.ci95) {
    a.covN++;
    if (truth >= r.ci90[0] && truth <= r.ci90[1]) a.cov90++;
    if (truth >= r.ci95[0] && truth <= r.ci95[1]) a.cov95++;
  }
}

const LOOSE_V2 = { ...INFERENCE_V2_PARAMETERS, minPairsForInference: MINS[0]! };

function benchmarks(pairs: InferenceInput) {
  return inferAssociation(pairs, { ...INFERENCE_PARAMETERS, minPairsForInference: 14 }, { skipResampling: true });
}

function dataset(cell: Cell, stage: Stage, rep: number, domain: (typeof DOMAIN_IDS)[number] = 'reaction') {
  const s = cell.spec;
  const data = simulateScenario(
    {
      days: s.days,
      phi: s.phi,
      beta: { reaction: s.beta },
      effectWindow: { from: 1, to: 1 },
      domainCorrelation: 0.5,
      missing: s.missing,
      trend: s.trend,
      misspecification: s.mis,
    },
    scenarioSeed(seedPhase(stage), cell.key, rep),
  );
  const pairs = (d: (typeof DOMAIN_IDS)[number]) =>
    buildLaggedPairs(data, TODAY, 'shortVideoMin', PREV_DAY, (day) => day.domainZ[d])!;
  return { pairs: pairs(domain), pairsFor: pairs };
}

function runSingle(cell: Cell, stage: Stage, from: number, to: number): Record<string, Acc> {
  const s = cell.spec;
  const truthC1 = s.trend === 'none' ? trueSpearman(s.beta) : null;
  const truthC2 = s.trend === 'none' ? s.beta / 20 : null;
  const out: Record<string, Acc> = {};
  const m = (k: string) => (out[k] ??= newAcc());
  for (let rep = from; rep < to; rep++) {
    const { pairs } = dataset(cell, stage, rep);
    const n = pairs.x.length;
    const enough = n >= MINS[0]!;
    const bench = n >= 14 ? benchmarks(pairs) : null;
    const gateAt = (min: number) => (n < min ? 'too_few_pairs' : null);
    for (const min of MINS) {
      const g = gateAt(min);
      record(m(`naive|n${min}`), g ?? (bench!.naive as Output), null);
      record(m(`ess|n${min}`), g ?? (bench!.ess as Output), null);
    }
    if (stage === 'confirm') {
      const sel = V2_SELECTED;
      if (sel.fixedB) {
        const g = gateAt(sel.fixedB.minPairs);
        const r = g ? g : fixedBIidBootstrap(pairs, [sel.fixedB.b], LOOSE_V2).get(sel.fixedB.b)!;
        record(m('C1'), r as Output | string, truthC1);
      }
      if (sel.ar1) {
        const g = gateAt(sel.ar1.minPairs);
        record(m('C2'), g ? g : (calendarAr1Test(pairs, LOOSE_V2) as Output), truthC2);
      }
      continue;
    }
    const c1 = enough ? fixedBIidBootstrap(pairs, BS, LOOSE_V2) : null;
    const c2 = enough ? calendarAr1Test(pairs, LOOSE_V2) : null;
    for (const min of MINS) {
      const g = gateAt(min);
      for (const b of BS) record(m(`C1@${b}|n${min}`), g ?? (c1!.get(b) as Output), truthC1);
      record(m(`C2|n${min}`), g ?? (c2 as Output), truthC2);
    }
  }
  return out;
}

function runFamily(cell: Cell, stage: Stage, from: number, to: number): Record<string, FamilyAcc> {
  const out: Record<string, FamilyAcc> = {};
  const acc = (k: string) => (out[k] ??= { reps: 0, fdpSum: 0, fdpSumSq: 0, anyFalse: 0, trueFound: 0 });
  const sel = V2_SELECTED;
  const benchMin = MINS[0]!;
  for (let rep = from; rep < to; rep++) {
    const { pairsFor } = dataset(cell, stage, rep);
    const ps: Record<string, number[]> = {};
    const push = (k: string, p: number) => (ps[k] ??= []).push(p);
    for (const d of DOMAIN_IDS) {
      const pairs = pairsFor(d);
      const n = pairs.x.length;
      const bench = n >= benchMin ? benchmarks(pairs) : null;
      push('naive', bench && bench.naive.status === 'ok' ? bench.naive.p : 1);
      push('ess', bench && bench.ess.status === 'ok' ? bench.ess.p : 1);
      if (sel.fixedB) {
        const r = n >= sel.fixedB.minPairs ? fixedBIidBootstrap(pairs, [sel.fixedB.b], LOOSE_V2).get(sel.fixedB.b)! : null;
        push('C1', r && r.status === 'ok' ? r.p : 1);
      }
      if (sel.ar1) {
        const r = n >= sel.ar1.minPairs ? calendarAr1Test(pairs, LOOSE_V2) : null;
        push('C2', r && r.status === 'ok' ? r.p : 1);
      }
    }
    for (const [k, p] of Object.entries(ps)) {
      const q = benjaminiHochberg(p);
      let discoveries = 0;
      let falseDiscoveries = 0;
      let found = 0;
      DOMAIN_IDS.forEach((d, i) => {
        if ((q[i] as number) >= 0.1) return;
        discoveries++;
        if (d === 'reaction') found++;
        else falseDiscoveries++;
      });
      const fdp = falseDiscoveries / Math.max(1, discoveries);
      const a = acc(k);
      a.reps++;
      a.fdpSum += fdp;
      a.fdpSumSq += fdp * fdp;
      if (falseDiscoveries > 0) a.anyFalse++;
      a.trueFound += found;
    }
  }
  return out;
}

const runIt = STAGE && OUT ? it : it.skip;
runIt(
  'runs one shard of a Phase 2.1 stage',
  () => {
    if (STAGE === 'confirm' && !V2_SELECTED.fixedB && !V2_SELECTED.ar1)
      throw new Error('no candidate selected: confirmation does not run (spec §3.6.5)');
    mkdirSync(OUT, { recursive: true });
    const mine = plan(STAGE!).filter((_, i) => i % SHARDS === SHARD);
    const cells: Record<string, unknown> = {};
    for (const { cell, from, to } of mine)
      cells[cell.key] = cell.spec.kind === 'family' ? runFamily(cell, STAGE!, from, to) : runSingle(cell, STAGE!, from, to);
    writeFileSync(
      join(OUT, `${STAGE}-shard${SHARD}of${SHARDS}.json`),
      JSON.stringify({ stage: STAGE, selected: V2_SELECTED, params: INFERENCE_V2_PARAMETERS, cells }),
    );
  },
  7_200_000,
);

// ---------------------------------------------------------------------------------------------
// Aggregation: Wilson verdicts, screening, selection, qualification

type Verdict = 'pass' | 'fail' | 'inconclusive' | 'n/a' | 'not assessable';

/** Wilson score interval at 95% (Wilson, 1927). */
function wilson(k: number, m: number): [number, number] {
  const z = 1.959964;
  const p = k / m;
  const denom = 1 + (z * z) / m;
  const centre = (p + (z * z) / (2 * m)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / m + (z * z) / (4 * m * m))) / denom;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

function verdict(k: number, m: number, target: number, kind: 'max' | 'min', applicable: boolean): Verdict {
  if (!applicable) return 'n/a';
  if (m < MIN_ASSESSABLE) return 'not assessable';
  const [lo, hi] = wilson(k, m);
  if (kind === 'max') return lo > target ? 'fail' : hi <= target ? 'pass' : 'inconclusive';
  return hi < target ? 'fail' : lo >= target ? 'pass' : 'inconclusive';
}

interface Row {
  key: string;
  spec: CellSpec;
  method: string;
  reps: number;
  tested: number;
  refusal: number;
  rej05: number;
  rej10: number;
  cov90: number;
  cov95: number;
  covN: number;
  refusals: Record<string, number>;
  v: { rej05: Verdict; rej10: Verdict; cov95: Verdict; cov90: Verdict };
}

function toRow(cell: Cell, method: string, a: Acc): Row {
  const isNull = cell.spec.beta === 0;
  return {
    key: cell.key,
    spec: cell.spec,
    method,
    reps: a.reps,
    tested: a.tested,
    refusal: 1 - a.tested / a.reps,
    rej05: a.tested ? a.rej05 / a.tested : NaN,
    rej10: a.tested ? a.rej10 / a.tested : NaN,
    cov90: a.covN ? a.cov90 / a.covN : NaN,
    cov95: a.covN ? a.cov95 / a.covN : NaN,
    covN: a.covN,
    refusals: a.refusals,
    v: {
      rej05: verdict(a.rej05, a.tested, TARGET.rej05, 'max', isNull),
      rej10: verdict(a.rej10, a.tested, TARGET.rej10, 'max', isNull),
      cov95: verdict(a.cov95, a.covN, TARGET.cov95, 'min', a.covN > 0),
      cov90: verdict(a.cov90, a.covN, TARGET.cov90, 'min', a.covN > 0),
    },
  };
}

function sumAcc(a: Acc, b: Acc): Acc {
  const refusals = { ...a.refusals };
  for (const [k, v] of Object.entries(b.refusals)) refusals[k] = (refusals[k] ?? 0) + v;
  return {
    reps: a.reps + b.reps,
    tested: a.tested + b.tested,
    rej05: a.rej05 + b.rej05,
    rej10: a.rej10 + b.rej10,
    covN: a.covN + b.covN,
    cov90: a.cov90 + b.cov90,
    cov95: a.cov95 + b.cov95,
    refusals,
  };
}

function load(stage: Stage): Record<string, Record<string, unknown>> {
  const merged: Record<string, Record<string, unknown>> = {};
  for (const f of readdirSync(OUT).filter((n) => n.startsWith(`${stage}-shard`))) {
    const j = JSON.parse(readFileSync(join(OUT, f), 'utf8')) as { cells: Record<string, Record<string, unknown>> };
    Object.assign(merged, j.cells);
  }
  return merged;
}

function rowsFor(stages: Stage[]): Row[] {
  const loaded = stages.map(load);
  const rows: Row[] = [];
  for (const cell of allCells()) {
    if (cell.spec.kind === 'family') continue;
    const parts = loaded.map((l) => l[cell.key] as Record<string, Acc> | undefined).filter(Boolean) as Record<string, Acc>[];
    if (parts.length === 0) continue;
    const methods = new Set(parts.flatMap((p) => Object.keys(p)));
    for (const method of methods) {
      const accs = parts.map((p) => p[method]).filter(Boolean) as Acc[];
      rows.push(toRow(cell, method, accs.reduce(sumAcc)));
    }
  }
  return rows;
}

const primary60 = (r: Row) => r.spec.kind === 'primary' && r.spec.days >= 60;
const fails = (r: Row, which: (keyof Row['v'])[] = ['rej05', 'rej10', 'cov95', 'cov90']) =>
  which.some((k) => r.v[k] === 'fail');
const assessable = (r: Row) => r.tested >= MIN_ASSESSABLE;

/** Q1–Q4 of spec §3.6.4 for one method key; returns the failing reasons. */
function criteria(rows: Row[], method: string) {
  const sel = rows.filter((r) => r.method === method && primary60(r));
  const reasons: string[] = [];
  const q1 = sel.filter((r) => assessable(r) && fails(r));
  if (q1.length) reasons.push(`Q1: ${q1.length} failing cell(s): ${q1.slice(0, 6).map((r) => label(r.spec)).join('; ')}`);
  const share = sel.length ? sel.filter(assessable).length / sel.length : 0;
  if (share < Q2_SHARE) reasons.push(`Q2: ${(share * 100).toFixed(0)}% assessable`);
  const q3 = sel.filter(
    (r) =>
      (r.spec.missing === 'none' && r.spec.days >= 90 && r.refusal > Q3_NONE_MAX_REFUSAL) ||
      (r.spec.missing === 'mcar' && r.spec.days === 120 && r.refusal > Q3_MCAR120_MAX_REFUSAL),
  );
  if (q3.length) reasons.push(`Q3: refusal too high in ${q3.map((r) => `${label(r.spec)} (${fmt(r.refusal)})`).join('; ')}`);
  const q4 = sel.filter(
    (r) => r.spec.days === 120 && r.spec.missing === 'none' && r.spec.beta === 0.3 && r.spec.phi <= 0.3 && !(r.rej05 >= Q4_MIN_POWER),
  );
  if (q4.length) reasons.push(`Q4: power below ${Q4_MIN_POWER} in ${q4.map((r) => `${label(r.spec)} (${fmt(r.rej05)})`).join('; ')}`);
  return { ok: reasons.length === 0, reasons, assessableShare: share };
}

/** Screening rule of spec §3.6.5: survives if at some minimum no assessable primary cell fails on rej05 or cov95. */
function screenSurvivors(rows: Row[]) {
  const settings = [...BS.map((b) => `C1@${b}`), 'C2'];
  return settings.map((s) => {
    const perMin = MINS.map((min) => {
      const failing = rows.filter((r) => r.method === `${s}|n${min}` && primary60(r) && assessable(r) && fails(r, ['rej05', 'cov95']));
      return { min, failing: failing.map((r) => label(r.spec)) };
    });
    return { setting: s, survives: perMin.some((p) => p.failing.length === 0), perMin };
  });
}

function selectSettings(devRows: Row[], survivors: string[]) {
  const c1: { b: number; minPairs: number } | null = (() => {
    for (const min of MINS)
      for (const b of BS) if (survivors.includes(`C1@${b}`) && criteria(devRows, `C1@${b}|n${min}`).ok) return { b, minPairs: min };
    return null;
  })();
  const c2: { minPairs: number } | null = (() => {
    for (const min of MINS) if (survivors.includes('C2') && criteria(devRows, `C2|n${min}`).ok) return { minPairs: min };
    return null;
  })();
  return { fixedB: c1, ar1: c2 };
}

const fmt = (v: number) => (Number.isFinite(v) ? v.toFixed(3) : '–');
const label = (s: CellSpec) =>
  `${s.days}d · φ ${s.phi} · ${s.missing} · β ${s.beta}${s.trend === 'nonlinear' ? ' · trend' : ''}${s.mis !== 'none' ? ` · ${s.mis}` : ''}`;

function table(rows: Row[], methods: string[]): string {
  const lines = [
    '| Cell | Method | m/reps | refusal | rej .05 [Wilson 95%] | rej .10 | cov 95 | cov 90 | verdicts .05/.10/95/90 |',
    '|---|---|---|---|---|---|---|---|---|',
  ];
  for (const method of methods)
    for (const r of rows.filter((x) => x.method === method)) {
      const w = r.tested ? wilson(Math.round(r.rej05 * r.tested), r.tested) : [NaN, NaN];
      lines.push(
        `| ${r.spec.kind} · ${label(r.spec)} | ${r.method} | ${r.tested}/${r.reps} | ${fmt(r.refusal)} | ${fmt(r.rej05)} [${fmt(w[0]!)}, ${fmt(w[1]!)}] | ${fmt(r.rej10)} | ${fmt(r.cov95)} | ${fmt(r.cov90)} | ${r.v.rej05}/${r.v.rej10}/${r.v.cov95}/${r.v.cov90} |`,
      );
    }
  return lines.join('\n');
}

function criteriaTable(rows: Row[], methods: string[]): string {
  const lines = ['| Setting | Q1–Q4 | assessable share | reasons |', '|---|---|---|---|'];
  for (const method of methods) {
    const c = criteria(rows, method);
    lines.push(`| ${method} | ${c.ok ? 'all met' : 'not met'} | ${fmt(c.assessableShare)} | ${c.reasons.join(' / ') || '–'} |`);
  }
  return lines.join('\n');
}

const aggIt = AGG && OUT ? it : it.skip;
aggIt('aggregates a Phase 2.1 stage', () => {
  const md: string[] = [];
  const settingKeys = MINS.flatMap((min) => [...BS.map((b) => `C1@${b}|n${min}`), `C2|n${min}`]);
  const screenRows = rowsFor(['screen']);
  const survivors = screenSurvivors(screenRows);
  if (AGG === 'screen') {
    md.push('## Stage A: screening (seeds `dev21|…`, replications 0–199)', '');
    md.push('| Setting | survives | failing primary cells (rej .05 or cov 95) per minimum |', '|---|---|---|');
    for (const s of survivors)
      md.push(`| ${s.setting} | ${s.survives ? 'yes' : 'no'} | ${s.perMin.map((p) => `n≥${p.min}: ${p.failing.length ? p.failing.join('; ') : 'none'}`).join(' / ')} |`);
    md.push('', '### All settings, primary cells', '', table(screenRows, [...settingKeys, ...MINS.flatMap((m) => [`naive|n${m}`, `ess|n${m}`])]));
    writeFileSync(join(OUT, 'screen-rows.json'), JSON.stringify(screenRows));
  } else if (AGG === 'dev') {
    const devRows = rowsFor(['screen', 'dev']);
    const live = survivors.filter((s) => s.survives).map((s) => s.setting);
    const selected = selectSettings(devRows, live);
    md.push('## Stage B: development (seeds `dev21|…`; primary 600, stress 400 replications)', '');
    md.push(`Screening survivors: ${live.join(', ') || 'none'}.`, '');
    md.push(
      `**Selected:** C1 ${selected.fixedB ? `b = ${selected.fixedB.b}, minimum ${selected.fixedB.minPairs}` : 'none (candidate stops)'}; C2 ${selected.ar1 ? `minimum ${selected.ar1.minPairs}` : 'none (candidate stops)'}.`,
      '',
    );
    md.push('### Q1–Q4 per setting (development results)', '', criteriaTable(devRows, settingKeys), '');
    md.push('### Primary and stress cells, all settings', '', table(devRows, [...settingKeys, ...MINS.flatMap((m) => [`naive|n${m}`, `ess|n${m}`])]));
    writeFileSync(join(OUT, 'dev-rows.json'), JSON.stringify({ devRows, selected }));
  } else {
    const rows = rowsFor(['confirm']);
    const methods = [V2_SELECTED.fixedB ? 'C1' : null, V2_SELECTED.ar1 ? 'C2' : null].filter(Boolean) as string[];
    md.push('## Stage C: confirmation (seeds `confirm21|…`, run once)', '');
    md.push(`Frozen settings: ${JSON.stringify(V2_SELECTED)}.`, '');
    md.push('### Qualification (Q1–Q4)', '', criteriaTable(rows, methods), '');
    for (const method of methods) {
      const flagged = rows.filter((r) => r.method === method && r.spec.kind === 'stress' && assessable(r) && r.spec.beta === 0 && r.rej05 > ROBUSTNESS_FLAG);
      md.push(`- ${method} robustness flag: ${flagged.length ? flagged.map((r) => `${label(r.spec)} (${fmt(r.rej05)})`).join('; ') : 'none'}`);
    }
    md.push('', '### Family cells (four previous-day tests, BH q < 0.10)', '');
    md.push('| Cell | Method | reps | FDR | empirical SE | FWER | true association found |', '|---|---|---|---|---|---|---|');
    const loaded = load('confirm');
    for (const cell of allCells().filter((c) => c.spec.kind === 'family'))
      for (const [method, f] of Object.entries((loaded[cell.key] ?? {}) as Record<string, FamilyAcc>)) {
        const mean = f.fdpSum / f.reps;
        const variance = f.reps > 1 ? (f.fdpSumSq - f.reps * mean * mean) / (f.reps - 1) : NaN;
        md.push(
          `| ${label(cell.spec)} | ${method} | ${f.reps} | ${fmt(mean)} | ${fmt(Math.sqrt(Math.max(0, variance) / f.reps))} | ${fmt(f.anyFalse / f.reps)} | ${fmt(f.trueFound / f.reps)} |`,
        );
      }
    md.push('', '### All cells', '', table(rows, [...methods, ...MINS.flatMap((m) => [`naive|n${m}`, `ess|n${m}`])]));
    writeFileSync(join(OUT, 'confirm-rows.json'), JSON.stringify({ rows, family: loaded }));
  }
  writeFileSync(join(OUT, `${AGG}-report.md`), md.join('\n') + '\n');
  console.log(`wrote ${join(OUT, `${AGG}-report.md`)}`);
});
