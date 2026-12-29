/**
 * Opt-in validation runner for Phase 2 inference (docs/STATISTICAL_ENGINE_SPEC.md §3.4).
 * Skipped in CI. Run the shards in parallel, then aggregate:
 *   INFERENCE_VALIDATION=dev INFERENCE_SHARD=0/4 INFERENCE_OUT=<dir> npx jest <this file>
 *   INFERENCE_AGGREGATE=dev INFERENCE_OUT=<dir> npx jest <this file>
 * Development seeds ("dev|…") and validation seeds ("val|…") never overlap. The development
 * aggregate applies the pre-registered selection rules mechanically.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { localDateToDayNumber, type AssociationDay } from '@/core/scoring-engine';
import {
  buildLaggedPairs,
  SHORT_VIDEO_WINDOWS,
  type ExposureWindow,
} from '@/core/scoring-engine/temporal-associations';
import {
  DEVELOPMENT_CANDIDATES,
  inferAssociation,
  INFERENCE_PARAMETERS,
  type InferenceResult,
} from '@/core/scoring-engine/temporal-inference';
import { benjaminiHochberg } from '@/core/statistics';

import {
  scenarioSeed,
  simulateScenario,
  TODAY,
  trueSpearman,
  type Missingness,
  type Scenario,
  type Trend,
} from '../../helpers/inferenceSim';

type Phase = 'dev' | 'val';
const PHASE = process.env.INFERENCE_VALIDATION as Phase | undefined;
const AGG = process.env.INFERENCE_AGGREGATE as Phase | undefined;
const OUT = process.env.INFERENCE_OUT ?? '';
const [SHARD, SHARDS] = (process.env.INFERENCE_SHARD ?? '0/1').split('/').map(Number) as [number, number];
/** Smoke runs only: fewer replications. Refused for validation seeds, which are run once. */
const REPS = Number(process.env.INFERENCE_REPS) || 0;
if (REPS && (PHASE === 'val' || AGG === 'val')) throw new Error('INFERENCE_REPS is not allowed with validation seeds');

/** Reviewer's acceptance targets (spec §3.4), fixed before any run. */
const TARGET = { rej05: 0.065, rej10: 0.12, cov95: 0.93, cov90: 0.88 } as const;
const PHASE1_MIN = 14;

interface CellSpec {
  days: number;
  phi: number;
  missing: Missingness;
  beta: number;
  trend: Trend;
  window: string;
}
interface Cell {
  key: string;
  kind: 'single' | 'family';
  spec: CellSpec;
  reps: number;
}

const windowById = (id: string): ExposureWindow => SHORT_VIDEO_WINDOWS.find((w) => w.id === id)!;

function scenarioOf(spec: CellSpec, family: boolean): Scenario {
  const w = family ? null : windowById(spec.window);
  return {
    days: spec.days,
    phi: spec.phi,
    missing: spec.missing,
    trend: spec.trend,
    domainCorrelation: 0.5,
    beta: { reaction: spec.beta },
    effectWindow: w ? { from: w.fromDaysBefore, to: w.toDaysBefore } : { from: 1, to: 1 },
  };
}

const keyOf = (kind: string, s: CellSpec) =>
  `${kind}|${s.window}|d${s.days}|phi${s.phi}|${s.missing}|b${s.beta}|${s.trend}`;

export function cells(phase: Phase): Cell[] {
  const out: Cell[] = [];
  const add = (kind: Cell['kind'], spec: CellSpec, reps: number) =>
    out.push({ key: keyOf(kind, spec), kind, spec, reps: REPS || reps });
  if (phase === 'dev') {
    for (const days of [30, 60, 120])
      for (const phi of [0, 0.3, 0.6, 0.8])
        for (const missing of ['none', 'mcar'] as const)
          for (const beta of [0, 0.3])
            add('single', { days, phi, missing, beta, trend: 'none', window: 'prev_day' }, 300);
    return out;
  }
  for (const w of SHORT_VIDEO_WINDOWS)
    for (const days of [30, 60, 90, 120])
      for (const phi of [0, 0.3, 0.6, 0.8]) {
        for (const missing of ['none', 'mcar', 'informative'] as const)
          for (const beta of [0, 0.3]) add('single', { days, phi, missing, beta, trend: 'none', window: w.id }, 400);
        add('single', { days, phi, missing: 'none', beta: 0, trend: 'nonlinear', window: w.id }, 400);
      }
  for (const days of [60, 120])
    for (const phi of [0.3, 0.6])
      for (const missing of ['none', 'mcar'] as const)
        add('family', { days, phi, missing, beta: 0.4, trend: 'none', window: 'all' }, 300);
  return out;
}

// ---------------------------------------------------------------------------------------------
// Accumulators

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
const newAcc = (): Acc => ({ reps: 0, tested: 0, rej05: 0, rej10: 0, covN: 0, cov90: 0, cov95: 0, refusals: {} });

type MethodOutput =
  | { status: 'ok'; p?: number; ci90?: [number, number]; ci95?: [number, number] }
  | { status: 'insufficient_for_inference'; reason: string };

function record(a: Acc, r: MethodOutput | string, truth: number | null, byInterval = false) {
  a.reps++;
  if (typeof r === 'string' || r.status !== 'ok') {
    const reason = typeof r === 'string' ? r : r.reason;
    a.refusals[reason] = (a.refusals[reason] ?? 0) + 1;
    return;
  }
  a.tested++;
  const excludesZero = (ci?: [number, number]) => !!ci && (ci[0] > 0 || ci[1] < 0);
  if (byInterval ? excludesZero(r.ci95) : (r.p as number) < 0.05) a.rej05++;
  if (byInterval ? excludesZero(r.ci90) : (r.p as number) < 0.1) a.rej10++;
  if (truth !== null && r.ci90 && r.ci95) {
    a.covN++;
    if (truth >= r.ci90[0] && truth <= r.ci90[1]) a.cov90++;
    if (truth >= r.ci95[0] && truth <= r.ci95[1]) a.cov95++;
  }
}

function sameDayPairs(days: readonly AssociationDay[]) {
  const x: number[] = [];
  const y: number[] = [];
  const t: number[] = [];
  for (const d of [...days].sort((a, b) => a.localDate.localeCompare(b.localDate))) {
    const xv = d.lifestyle.shortVideoMin;
    const yv = d.domainZ.reaction;
    if (typeof xv === 'number' && typeof yv === 'number') {
      x.push(xv);
      y.push(yv);
      t.push(localDateToDayNumber(d.localDate)!);
    }
  }
  return { x, y, t };
}

const LOOSE = { ...INFERENCE_PARAMETERS, minPairsForInference: PHASE1_MIN };

function runSingle(cell: Cell, phase: Phase): Record<string, Acc> {
  const s = cell.spec;
  const scenario = scenarioOf(s, false);
  const window = windowById(s.window);
  // θ is defined for stationary scenarios only (spec §3.1); trend cells report no coverage.
  const truth = s.trend === 'none' ? trueSpearman(s.beta) : null;
  const methods: Record<string, Acc> = {};
  const m = (k: string) => (methods[k] ??= newAcc());
  for (let rep = 0; rep < cell.reps; rep++) {
    const data = simulateScenario(scenario, scenarioSeed(phase, cell.key, rep));
    const pairs = buildLaggedPairs(data, TODAY, 'shortVideoMin', window, (d) => d.domainZ.reaction)!;
    const n = pairs.x.length;
    if (phase === 'dev') {
      // Each candidate is computed once per dataset; minimum-n candidates are applied afterwards.
      const hac = new Map<number, InferenceResult>();
      const boot = new Map<number, InferenceResult>();
      if (n >= PHASE1_MIN) {
        for (const b of DEVELOPMENT_CANDIDATES.fixedB)
          hac.set(b, inferAssociation(pairs, { ...LOOSE, fixedB: b }, { skipResampling: true }));
        for (const c of DEVELOPMENT_CANDIDATES.blockConstant)
          boot.set(c, inferAssociation(pairs, { ...LOOSE, blockConstant: c }, { skipShift: true }));
      }
      for (const minN of DEVELOPMENT_CANDIDATES.minPairsForInference) {
        const gate = n < PHASE1_MIN ? 'phase1_insufficient' : n < minN ? 'too_few_pairs' : null;
        const first = hac.get(DEVELOPMENT_CANDIDATES.fixedB[0]!);
        record(m(`n${minN}|naive`), gate ?? first!.naive, truth);
        record(m(`n${minN}|hacConventional`), gate ?? first!.hacConventional, truth);
        for (const b of DEVELOPMENT_CANDIDATES.fixedB)
          record(m(`n${minN}|hacFixedB@${b}`), gate ?? hac.get(b)!.hacFixedB, truth);
        for (const c of DEVELOPMENT_CANDIDATES.blockConstant)
          record(m(`n${minN}|bootstrap@${c}`), gate ?? boot.get(c)!.bootstrap, truth, true);
      }
      continue;
    }
    const r = n >= PHASE1_MIN ? inferAssociation(pairs) : null;
    const g = (k: 'naive' | 'hacConventional' | 'hacFixedB' | 'bootstrap' | 'shift' | 'ess') =>
      r ? (r[k] as MethodOutput) : 'phase1_insufficient';
    record(m('naive'), g('naive'), truth);
    record(m('hacConventional'), g('hacConventional'), truth);
    record(m('hacFixedB'), g('hacFixedB'), truth);
    record(m('bootstrap'), g('bootstrap'), truth, true);
    record(m('shift'), g('shift'), truth);
    record(m('ess'), g('ess'), truth);
    if (s.window === 'prev_day') {
      // Production check: same-day pairs. Same-day θ is 0 only when β = 0 (with β > 0 and φ > 0,
      // x_d tracks x_{d−1}), so coverage is recorded for null cells only.
      const sd = sameDayPairs(data);
      const rs = sd.x.length >= PHASE1_MIN ? inferAssociation(sd, undefined, { skipResampling: true }) : null;
      const sameTruth = s.trend === 'none' && s.beta === 0 ? 0 : null;
      record(m('sameDay|naive'), rs ? rs.naive : 'phase1_insufficient', sameTruth);
      record(m('sameDay|hacFixedB'), rs ? rs.hacFixedB : 'phase1_insufficient', sameTruth);
    }
  }
  return methods;
}

interface FamilyAcc {
  reps: number;
  fdpSum: number;
  trueFoundSum: number;
  anyFalse: number;
}

function runFamily(cell: Cell, phase: Phase): Record<string, FamilyAcc> {
  const keys = ['naive', 'hacConventional', 'hacFixedB', 'ess'] as const;
  const res: Record<string, FamilyAcc> = {};
  for (const k of keys) res[k] = { reps: 0, fdpSum: 0, trueFoundSum: 0, anyFalse: 0 };
  const tests = SHORT_VIDEO_WINDOWS.flatMap((w) => DOMAIN_IDS.map((d) => ({ w, d })));
  for (let rep = 0; rep < cell.reps; rep++) {
    const data = simulateScenario(scenarioOf(cell.spec, true), scenarioSeed(phase, cell.key, rep));
    const results = tests.map(({ w, d }) => {
      const pairs = buildLaggedPairs(data, TODAY, 'shortVideoMin', w, (day) => day.domainZ[d])!;
      return pairs.x.length >= PHASE1_MIN ? inferAssociation(pairs, undefined, { skipResampling: true }) : null;
    });
    for (const k of keys) {
      // Untested members count as p = 1, as in Phase 1.
      const ps = results.map((r) => (r && r[k].status === 'ok' ? (r[k] as { p: number }).p : 1));
      const q = benjaminiHochberg(ps);
      let discoveries = 0;
      let falseDiscoveries = 0;
      let trueFound = 0;
      tests.forEach(({ d }, i) => {
        if ((q[i] as number) >= 0.1) return;
        discoveries++;
        // Reaction is associated with every window that contains d − 1; the other domains are not.
        if (d === 'reaction') trueFound++;
        else falseDiscoveries++;
      });
      const a = res[k]!;
      a.reps++;
      a.fdpSum += falseDiscoveries / Math.max(1, discoveries);
      a.trueFoundSum += trueFound / SHORT_VIDEO_WINDOWS.length;
      if (falseDiscoveries > 0) a.anyFalse++;
    }
  }
  return res;
}

const runIt = PHASE && OUT ? it : it.skip;
runIt(
  'runs one validation shard',
  () => {
    mkdirSync(OUT, { recursive: true });
    const mine = cells(PHASE!).filter((_, i) => i % SHARDS === SHARD);
    const out: Record<string, unknown> = {};
    for (const cell of mine) out[cell.key] = cell.kind === 'single' ? runSingle(cell, PHASE!) : runFamily(cell, PHASE!);
    writeFileSync(
      join(OUT, `${PHASE}-shard${SHARD}of${SHARDS}.json`),
      JSON.stringify({ phase: PHASE, params: INFERENCE_PARAMETERS, cells: out }),
    );
  },
  7_200_000,
);

// ---------------------------------------------------------------------------------------------
// Aggregation

const mcSe = (p: number, n: number) => Math.sqrt((p * (1 - p)) / n);
type Verdict = 'pass' | 'fail' | 'inconclusive' | 'n/a';

/** Spec §3.4: inconclusive when the target lies within 2 Monte Carlo SE of the estimate. */
function judge(rate: number, n: number, target: number, kind: 'max' | 'min'): Verdict {
  if (!(n > 0) || !Number.isFinite(rate)) return 'n/a';
  const se = mcSe(rate, n);
  if (Math.abs(rate - target) <= 2 * se) return 'inconclusive';
  return (kind === 'max' ? rate <= target : rate >= target) ? 'pass' : 'fail';
}

interface Row {
  key: string;
  spec: CellSpec;
  method: string;
  reps: number;
  tested: number;
  rej05: number;
  rej10: number;
  rej05Uncond: number;
  rej10Uncond: number;
  cov90: number;
  cov95: number;
  covN: number;
  refusals: Record<string, number>;
  vRej05: Verdict;
  vRej10: Verdict;
  vCov95: Verdict;
  vCov90: Verdict;
}

function toRow(cell: Cell, method: string, accumulated: Acc): Row {
  // Correction for runs made before the same-day truth fix (validation run of b787132): drop
  // same-day coverage in cells with β > 0, where the recorded truth (0) was not θ.
  const a = method.startsWith('sameDay|') && cell.spec.beta > 0 ? { ...accumulated, covN: 0, cov90: 0, cov95: 0 } : accumulated;
  const rej05 = a.tested ? a.rej05 / a.tested : NaN;
  const rej10 = a.tested ? a.rej10 / a.tested : NaN;
  const cov90 = a.covN ? a.cov90 / a.covN : NaN;
  const cov95 = a.covN ? a.cov95 / a.covN : NaN;
  const isNull = cell.spec.beta === 0;
  return {
    key: cell.key,
    spec: cell.spec,
    method,
    reps: a.reps,
    tested: a.tested,
    rej05,
    rej10,
    rej05Uncond: a.rej05 / a.reps,
    rej10Uncond: a.rej10 / a.reps,
    cov90,
    cov95,
    covN: a.covN,
    refusals: a.refusals,
    vRej05: isNull ? judge(rej05, a.tested, TARGET.rej05, 'max') : 'n/a',
    vRej10: isNull ? judge(rej10, a.tested, TARGET.rej10, 'max') : 'n/a',
    vCov95: judge(cov95, a.covN, TARGET.cov95, 'min'),
    vCov90: judge(cov90, a.covN, TARGET.cov90, 'min'),
  };
}

function loadShards(phase: Phase, dir: string): Record<string, Record<string, unknown>> {
  const merged: Record<string, Record<string, unknown>> = {};
  for (const f of readdirSync(dir).filter((name) => name.startsWith(`${phase}-shard`))) {
    const j = JSON.parse(readFileSync(join(dir, f), 'utf8')) as { cells: Record<string, Record<string, unknown>> };
    Object.assign(merged, j.cells);
  }
  return merged;
}

const fmt = (v: number) => (Number.isFinite(v) ? v.toFixed(3) : '–');
const cellLabel = (s: CellSpec) =>
  `${s.window} · ${s.days}d · φ ${s.phi} · ${s.missing} · β ${s.beta}${s.trend === 'nonlinear' ? ' · trend' : ''}`;

/** Selection rules of spec §3.4, applied to development rows. */
function selectParameters(rows: Row[]) {
  const regime = (r: Row) => r.spec.phi <= 0.6 && r.spec.days >= 60;
  const at = (method: string, minN: number = DEVELOPMENT_CANDIDATES.minPairsForInference[0]!) =>
    rows.filter((r) => r.method === `n${minN}|${method}`);
  const excess = (r: Row) => Math.max(r.rej05 - TARGET.rej05, r.rej10 - TARGET.rej10);
  const shortfall = (r: Row) => Math.max(TARGET.cov95 - r.cov95, TARGET.cov90 - r.cov90);

  // Rule 1: b.
  const bStats = DEVELOPMENT_CANDIDATES.fixedB.map((b) => {
    const sel = at(`hacFixedB@${b}`).filter((r) => regime(r) && r.spec.beta === 0 && r.tested > 0);
    return { b, worst: Math.max(...sel.map(excess)), ok: sel.every((r) => excess(r) <= 0) };
  });
  const bPick = bStats.find((s) => s.ok) ?? [...bStats].sort((p, q) => p.worst - q.worst)[0]!;

  // Rule 2: c.
  const cStats = DEVELOPMENT_CANDIDATES.blockConstant.map((c) => {
    const sel = at(`bootstrap@${c}`).filter((r) => regime(r) && r.covN > 0);
    return { c, worst: Math.max(...sel.map(shortfall)), ok: sel.every((r) => shortfall(r) <= 0) };
  });
  const cPick = cStats.find((s) => s.ok) ?? [...cStats].sort((p, q) => p.worst - q.worst)[0]!;

  // Rule 3: minimum n, with b and c fixed.
  const nStats = DEVELOPMENT_CANDIDATES.minPairsForInference.map((minN) => {
    const subset = (method: string) => at(method, minN).filter((r) => r.spec.phi <= 0.6 && r.tested > 0);
    const failures = [...subset(`hacFixedB@${bPick.b}`), ...subset(`bootstrap@${cPick.c}`)].filter(
      (r) => (r.spec.beta === 0 && excess(r) > 0) || (r.covN > 0 && shortfall(r) > 0),
    );
    return { minN, failures: failures.map((r) => `${r.method} (${cellLabel(r.spec)})`) };
  });
  const nPick = nStats.find((s) => s.failures.length === 0);

  return { b: bPick.b, c: cPick.c, minPairs: nPick ? nPick.minN : 60, bStats, cStats, nStats, bOk: bPick.ok, cOk: cPick.ok, nOk: !!nPick };
}

function table(rows: Row[], methods: string[]): string {
  const lines = [
    '| Cell | Method | tested/reps | rej .05 (±SE) | rej .10 | uncond. .05 | cov 95 | cov 90 | verdicts .05/.10/95/90 | refusals |',
    '|---|---|---|---|---|---|---|---|---|---|',
  ];
  for (const r of rows.filter((x) => methods.includes(x.method))) {
    const se = r.tested ? mcSe(r.rej05, r.tested) : NaN;
    const refusals = Object.entries(r.refusals).map(([k, v]) => `${k} ${v}`).join(', ') || '–';
    lines.push(
      `| ${cellLabel(r.spec)} | ${r.method} | ${r.tested}/${r.reps} | ${fmt(r.rej05)} (±${fmt(se)}) | ${fmt(r.rej10)} | ${fmt(r.rej05Uncond)} | ${fmt(r.cov95)} | ${fmt(r.cov90)} | ${r.vRej05}/${r.vRej10}/${r.vCov95}/${r.vCov90} | ${refusals} |`,
    );
  }
  return lines.join('\n');
}

function summary(rows: Row[], methods: string[], filter: (r: Row) => boolean): string {
  const lines = [
    '| Method | cells tested / cells | cells with a fail | verdicts pass / inconcl. / fail | worst null rej .05 | worst cov 95 | median power .05 (β 0.3) | median refusal |',
    '|---|---|---|---|---|---|---|---|',
  ];
  const median = (v: number[]) => {
    const s = v.filter(Number.isFinite).sort((a, b) => a - b);
    return s.length ? (s[Math.floor((s.length - 1) / 2)]! + s[Math.ceil((s.length - 1) / 2)]!) / 2 : NaN;
  };
  for (const method of methods) {
    const all = rows.filter((r) => r.method === method && filter(r));
    const sel = all.filter((r) => r.tested > 0);
    const verdicts = sel.flatMap((r) => [r.vRej05, r.vRej10, r.vCov95, r.vCov90]).filter((v) => v !== 'n/a');
    const count = (v: Verdict) => verdicts.filter((x) => x === v).length;
    const nulls = sel.filter((r) => r.spec.beta === 0).map((r) => r.rej05);
    const covs = sel.filter((r) => r.covN > 0).map((r) => r.cov95);
    lines.push(
      `| ${method} | ${sel.length}/${all.length} | ${sel.filter((r) => [r.vRej05, r.vRej10, r.vCov95, r.vCov90].includes('fail')).length} | ${count('pass')} / ${count('inconclusive')} / ${count('fail')} | ${fmt(nulls.length ? Math.max(...nulls) : NaN)} | ${fmt(covs.length ? Math.min(...covs) : NaN)} | ${fmt(median(sel.filter((r) => r.spec.beta > 0).map((r) => r.rej05)))} | ${fmt(median(all.map((r) => 1 - r.tested / r.reps)))} |`,
    );
  }
  return lines.join('\n');
}

const aggIt = AGG && OUT ? it : it.skip;
aggIt('aggregates shards', () => {
  const merged = loadShards(AGG!, OUT);
  const all = cells(AGG!);
  const missing = all.filter((c) => !merged[c.key]).map((c) => c.key);
  if (missing.length) throw new Error(`missing cells: ${missing.length}, e.g. ${missing[0]}`);
  const rows: Row[] = [];
  const family: { cell: Cell; method: string; f: FamilyAcc }[] = [];
  for (const cell of all)
    for (const [method, a] of Object.entries(merged[cell.key]!)) {
      if (cell.kind === 'family') family.push({ cell, method, f: a as FamilyAcc });
      else rows.push(toRow(cell, method, a as Acc));
    }
  writeFileSync(join(OUT, `${AGG}-rows.json`), JSON.stringify({ rows, family }));

  const md: string[] = [];
  if (AGG === 'dev') {
    const sel = selectParameters(rows);
    md.push('## Development run (seeds `dev|…`)', '');
    md.push(
      `- Rule 1 (b): ${sel.bStats.map((s) => `b ${s.b}: worst excess ${s.worst.toFixed(3)}${s.ok ? ' (qualifies)' : ''}`).join('; ')}. **Chosen b = ${sel.b}**${sel.bOk ? '' : ' (no candidate qualified; smallest worst-case excess)'}.`,
      `- Rule 2 (c): ${sel.cStats.map((s) => `c ${s.c}: worst shortfall ${s.worst.toFixed(3)}${s.ok ? ' (qualifies)' : ''}`).join('; ')}. **Chosen c = ${sel.c}**${sel.cOk ? '' : ' (no candidate qualified; largest worst-case margin)'}.`,
      `- Rule 3 (minimum n): ${sel.nStats.map((s) => `${s.minN}: ${s.failures.length} failing cells`).join('; ')}. **Chosen ${sel.minPairs}**${sel.nOk ? '' : ' (none qualified; rule default 60)'}.`,
    );
    for (const s of sel.nStats)
      if (s.failures.length)
        md.push(`  - minimum n ${s.minN} fails in: ${s.failures.slice(0, 10).join('; ')}${s.failures.length > 10 ? '; …' : ''}`);
    md.push('');
    const chosen = [
      `n${sel.minPairs}|naive`,
      `n${sel.minPairs}|hacConventional`,
      `n${sel.minPairs}|hacFixedB@${sel.b}`,
      `n${sel.minPairs}|bootstrap@${sel.c}`,
    ];
    md.push('### Chosen settings, all development cells', '', table(rows, chosen), '');
    const first = DEVELOPMENT_CANDIDATES.minPairsForInference[0]!;
    md.push(`### All b and c candidates at minimum n ${first}`, '');
    md.push(
      table(rows, [
        ...DEVELOPMENT_CANDIDATES.fixedB.map((b) => `n${first}|hacFixedB@${b}`),
        ...DEVELOPMENT_CANDIDATES.blockConstant.map((c) => `n${first}|bootstrap@${c}`),
      ]),
    );
  } else {
    const methods = ['naive', 'hacConventional', 'hacFixedB', 'bootstrap', 'shift', 'ess', 'sameDay|naive', 'sameDay|hacFixedB'];
    const primary = (r: Row) => r.spec.phi <= 0.6 && r.spec.trend === 'none' && r.spec.missing !== 'informative';
    md.push('## Final validation run (seeds `val|…`)', '');
    md.push('### Primary regime (φ ≤ 0.6, no trend, missingness none or MCAR)', '', summary(rows, methods, primary), '');
    for (const w of SHORT_VIDEO_WINDOWS)
      md.push(`#### ${w.id}`, '', summary(rows, methods, (r) => primary(r) && r.spec.window === w.id), '');
    md.push('### Stress: φ = 0.8', '', summary(rows, methods, (r) => r.spec.phi === 0.8 && r.spec.trend === 'none'), '');
    md.push(
      '### Stress: informative missingness (φ ≤ 0.6)',
      '',
      summary(rows, methods, (r) => r.spec.phi <= 0.6 && r.spec.missing === 'informative'),
      '',
    );
    md.push('### Stress: nonlinear trend (β = 0)', '', summary(rows, methods, (r) => r.spec.trend === 'nonlinear'), '');
    md.push('### Family cells (12 tests, BH q < 0.10)', '');
    md.push('| Cell | Method | reps | FDR (±SE) | FWER | share of true associations found |', '|---|---|---|---|---|---|');
    for (const { cell, method, f } of family) {
      const fdr = f.fdpSum / f.reps;
      md.push(
        `| ${cell.spec.days}d · φ ${cell.spec.phi} · ${cell.spec.missing} | ${method} | ${f.reps} | ${fmt(fdr)} (±${fmt(mcSe(fdr, f.reps))}) | ${fmt(f.anyFalse / f.reps)} | ${fmt(f.trueFoundSum / f.reps)} |`,
      );
    }
    md.push('', '### All cells', '', table(rows, methods));
  }
  writeFileSync(join(OUT, `${AGG}-report.md`), md.join('\n') + '\n');
  console.log(`wrote ${join(OUT, `${AGG}-report.md`)} (${rows.length} rows)`);
});
