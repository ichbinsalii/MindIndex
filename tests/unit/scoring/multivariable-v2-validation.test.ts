/**
 * Opt-in protocol v2 validation runner (docs/STATISTICAL_ENGINE_PHASE3_1.md §12). Skipped unless
 * P3V2_STAGE or P3V2_AGGREGATE is set. Launch through scripts/validation/p3v2-run.sh, which pins the
 * code commit, runs four detached shards and resumes them after an interruption.
 *
 *   P3V2_STAGE=smoke|pilot|targets P3V2_SHARD=k/4 P3V2_OUT=<dir> P3V2_COMMIT=<sha> npx jest <this file>
 *   P3V2_AGGREGATE=targets P3V2_OUT=<dir> P3V2_COMMIT=<sha> P3V2_TARGETS=<file> npx jest <this file>
 *   P3V2_AGGREGATE=smoke|pilot P3V2_OUT=<dir> P3V2_COMMIT=<sha> P3V2_TARGETS=<file> npx jest <this file>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';

import { cellKey, CONTAMINATION_SCENARIOS, pilotCellsV2, tierOf, type P3Cell } from '../../helpers/multivariableSim';
import {
  familyStats,
  MIN_CANDIDATES_V2,
  pooledTierP,
  selectionFor,
  unitStats,
  unitTarget,
  type CellData,
  type FamilyStats,
  type TargetFile,
  type UnitStats,
} from '../../helpers/p3v2Aggregate';
import { loadStage, runShard, stageCells, W_UNITS, type DatasetRecord, type Stage, type UnitKey } from '../../helpers/p3v2Runner';
import { summarizeGroups, type GroupTarget } from '../../helpers/p3v2Targets';

const STAGE = process.env.P3V2_STAGE as Stage | undefined;
const AGG = process.env.P3V2_AGGREGATE as Stage | undefined;
const OUT = process.env.P3V2_OUT ?? '';
const COMMIT = process.env.P3V2_COMMIT ?? '';
const TARGETS = process.env.P3V2_TARGETS ?? '';
const SHARD = (process.env.P3V2_SHARD ?? '0/1').split('/').map(Number) as [number, number];

const runStage = STAGE ? it : it.skip;
runStage('protocol v2 simulation shard', () => {
  if (!/^[0-9a-f]{40}$/.test(COMMIT)) throw new Error('P3V2_COMMIT must be the full code commit');
  const [k, of] = SHARD;
  const t0 = performance.now();
  const res = runShard(STAGE!, k, of, OUT, { commit: COMMIT }, {
    onProgress: (done, total) =>
      writeFileSync(join(OUT, `${STAGE}-progress${k}of${of}.txt`), `${done}/${total} ${((performance.now() - t0) / 1000).toFixed(0)}s since start of this process\n`),
  });
  writeFileSync(join(OUT, `${STAGE}-progress${k}of${of}.txt`), `${res.previouslyDone + res.ran}/${res.total} complete (repaired truncated line: ${res.repaired})\n`);
}, 1e9);

// ---------------------------------------------------------------------------------------------

const fmt = (v: number | null | undefined, dp = 3) => (v === null || v === undefined || !Number.isFinite(v) ? '–' : v.toFixed(dp));
const ci = (c: [number, number]) => `[${fmt(c[0])}, ${fmt(c[1])}]`;

function aggregateTargets() {
  const lines = loadStage(OUT, 'targets', { commit: COMMIT });
  const byCell = new Map<string, { observed: GroupTarget[]; clean: GroupTarget[] }>();
  for (const line of lines.values()) {
    const g = line.record as GroupTarget;
    const e = byCell.get(g.cell) ?? byCell.set(g.cell, { observed: [], clean: [] }).get(g.cell)!;
    (g.contamination ? e.observed : e.clean).push(g);
  }
  const file: TargetFile = {};
  for (const [cell, e] of byCell) {
    file[cell] = { observed: summarizeGroups(e.observed) };
    if (e.clean.length) file[cell]!.clean = summarizeGroups(e.clean);
  }
  const round = (_k: string, v: unknown) => (typeof v === 'number' && !Number.isInteger(v) ? Number(v.toPrecision(8)) : v);
  writeFileSync(TARGETS, JSON.stringify({ protocol: 'p3-v2', commit: COMMIT, seeds: 'p3v2target|<cell>|g<group>|s<series>', targets: file }, round, 1) + '\n');
}

function unitsOf(cell: P3Cell): UnitKey[] {
  const tier = tierOf(cell.scenario);
  const w: UnitKey[] = tier === 'R' ? ['W:M1:model_complete'] : W_UNITS.filter((u) => u !== 'W:M1:common_complete' || cell.missing !== 'none');
  return [...w, 'C2:M1:model_complete', 'OLS:M1:model_complete'];
}

function aggregateStage(stage: 'smoke' | 'pilot') {
  const lines = loadStage(OUT, stage, { commit: COMMIT });
  const targets = (JSON.parse(readFileSync(TARGETS, 'utf8')) as { targets: TargetFile }).targets;
  const cells: CellData[] = stageCells(stage).map(({ cell, reps }) => ({
    cell,
    datasets: Array.from({ length: reps }, (_, rep) => lines.get(`${cellKey(cell)}|${rep}`)!.record as DatasetRecord),
  }));
  const allUnits = [...new Set(cells.flatMap((c) => unitsOf(c.cell)))];

  const perMin: Record<number, { units: UnitStats[]; families: FamilyStats[]; pooled: Record<string, ReturnType<typeof pooledTierP>> }> = {};
  for (const min of MIN_CANDIDATES_V2) {
    const units: UnitStats[] = [];
    const families: FamilyStats[] = [];
    for (const { cell, datasets } of cells) {
      for (const unit of unitsOf(cell)) {
        for (const k of DOMAIN_IDS) units.push(unitStats(cell, unit, k, datasets.map((d) => d.tests[unit]![k]), min, unitTarget(targets, cell, unit, k)));
        families.push(familyStats(cell, unit, datasets.map((d) => d.tests[unit]!), min));
      }
    }
    const imprecise = new Set(units.filter((u) => u.targetImprecise).map((u) => `${cellKey(u.cell)}|${u.unit}|${u.domain}`));
    const pooled = Object.fromEntries(allUnits.map((u) => [u, pooledTierP(cells, u, min, targets, imprecise, (c) => unitsOf(c).includes(u))]));
    perMin[min] = { units, families, pooled };
  }

  const md: string[] = [`## Protocol v2 ${stage} results (seeds \`${stage === 'smoke' ? 'p3v2smoke' : 'p3v2dev'}|…\`, code ${COMMIT.slice(0, 7)})`, ''];
  if (stage === 'smoke') md.push('**Smoke run: plumbing, integrity and runtime only. These numbers are not results (§12).**', '');
  md.push(`Integrity: ${lines.size} jobs, every manifest job exactly once, versions and commit verified.`, '');

  // Runtime.
  md.push('### Runtime per dataset (seconds, one core)', '', '| Days | datasets | W median | W p90 | C2 median | total median | total p90 |', '|---|---|---|---|---|---|---|');
  const byDays = new Map<number, DatasetRecord[]>();
  for (const c of cells) (byDays.get(c.cell.days) ?? byDays.set(c.cell.days, []).get(c.cell.days)!).push(...c.datasets);
  const q = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))]! / 1000;
  for (const [d, ds] of [...byDays.entries()].sort((a, b) => a[0] - b[0])) {
    const w = ds.map((x) => x.ms.W);
    const tot = ds.map((x) => x.ms.W + x.ms.C2 + x.ms.OLS);
    md.push(`| ${d} | ${ds.length} | ${fmt(q(w, 0.5), 2)} | ${fmt(q(w, 0.9), 2)} | ${fmt(q(ds.map((x) => x.ms.C2), 0.5), 2)} | ${fmt(q(tot, 0.5), 2)} | ${fmt(q(tot, 0.9), 2)} |`);
  }
  const cpu = cells.reduce((a, c) => a + c.datasets.reduce((b, x) => b + x.ms.W + x.ms.C2 + x.ms.OLS, 0), 0) / 3.6e6;
  md.push('', `Total analysis CPU time: ${fmt(cpu, 2)} h.`, '');

  // Selection per method (W decides; C2 and OLS are benchmarks).
  const selections: Record<string, ReturnType<typeof selectionFor>[]> = {};
  for (const unit of ['W:M1:model_complete', 'C2:M1:model_complete', 'OLS:M1:model_complete'] as UnitKey[]) {
    selections[unit] = MIN_CANDIDATES_V2.map((min) =>
      selectionFor(min, perMin[min]!.units.filter((u) => u.unit === unit), perMin[min]!.families.filter((f) => f.unit === unit), perMin[min]!.pooled[unit]!),
    );
  }
  const list = (x: string[]) => (x.length ? `${x.length}: ${x.join('; ')}` : '0');
  for (const [unit, sel] of Object.entries(selections)) {
    md.push(`### Minimum-observation selection (§11), ${unit}${unit.startsWith('W') ? '' : ' (benchmark, not selectable)'}`, '');
    md.push('| Minimum | S1 calibration fails | S2 bias fails | S3 robustness fails | S4 assessability fails | S4 share m ≥ 100 (≥ 90 d) | S5 FDR fails | meets S1–S5 |', '|---|---|---|---|---|---|---|---|');
    for (const s of sel) md.push(`| ${s.min} | ${list(s.s1)} | ${list(s.s2)} | ${list(s.s3)} | ${list(s.s4)} | ${fmt(s.s4Share)} | ${list(s.s5)} | ${s.meets ? 'yes' : 'no'} |`);
    md.push('');
  }
  const selected = selections['W:M1:model_complete']!.find((s) => s.meets)?.min ?? null;
  md.push(`**Selection (W, primary M1):** ${selected === null ? 'none: no candidate meets S1–S5' : `minimum ${selected}`}.`, '');
  const showMin = selected ?? 30;
  md.push(`Tables below apply minimum ${showMin}${selected === null ? ' (smallest candidate; nothing selected)' : ''}.`, '');
  const st = perMin[showMin]!;

  md.push('### Pooled Tier P calibration (clustered by dataset)', '', '| Unit | cond. rejection α .05 | verdict | uncond. false alarm α .05 | verdict | 95% coverage | verdict |', '|---|---|---|---|---|---|---|');
  for (const [unit, p] of Object.entries(st.pooled)) {
    const f = (x: (typeof p)['condRej05']) => (x ? `${fmt(x.rate)} [${fmt(x.lo)}, ${fmt(x.hi)}] (${x.tests})` : '–');
    md.push(`| ${unit} | ${f(p.condRej05)} | ${p.v.condRej05} | ${f(p.uncondFa05)} | ${p.v.uncondFa05} | ${f(p.cov95)} | ${p.v.cov95} |`);
  }
  md.push('');

  md.push('### Families (four domains, q = 0.10; refused tests count as p = 1)', '', '| Cell | Unit | null domains | BH FDR [95% CI] | verdict | BH FWER [Wilson] | BH non-null found | BY FDR [95% CI] | BY FWER | BY found |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const f of st.families) {
    md.push(`| ${cellKey(f.cell)} | ${f.unit} | ${f.nullDomains}${f.completeNull ? ' (complete null)' : ''} | ${fmt(f.bh.fdr)} ${ci(f.bh.ci)} | ${f.bh.verdict} | ${fmt(f.bh.fwer)} ${ci(f.bh.fwerCi)} | ${fmt(f.bh.found)} | ${fmt(f.by.fdr)} ${ci(f.by.ci)} | ${fmt(f.by.fwer)} | ${fmt(f.by.found)} |`);
  }
  md.push('');

  const header =
    '| Cell | Unit | Domain | τ_S | τ_O / τ_C (SE) | gap | m/R | assessable [Wilson] | cond. rej .05 | uncond. FA .05 | power cond./uncond. | cov 95 | cov 90 | bias (± half-width) | rel. / std. bias | emp. SE | mean SE | RMSE | disagree | verdicts |';
  const sep = '|' + '---|'.repeat(20);
  const line = (s: UnitStats) =>
    `| ${cellKey(s.cell)} | ${s.unit} | ${s.domain} | ${fmt(s.target.structural, 2)} | ${s.target.analyticZero ? '0 (analytic)' : `${fmt(s.target.value)} (${fmt(s.target.se, 4)})`}${s.target.kind === 'clean' ? ' τ_C' : ''} | ${fmt(s.gap)}${s.target.kind === 'clean' ? ` (observed τ_O ${fmt(s.target.observed)})` : ''} | ${s.m}/${s.R} | ${fmt(s.assessable)} ${ci(s.assessableCi)} | ${fmt(s.condRej05)} | ${fmt(s.uncondFa05)} | ${fmt(s.condPower05)}/${fmt(s.uncondPower05)} | ${fmt(s.cov95)} | ${fmt(s.cov90)} | ${fmt(s.bias)} (±${fmt(s.biasHalfWidth)}) | ${fmt(s.relBias ?? s.stdBias)} | ${fmt(s.empSe)} | ${fmt(s.meanSe)} | ${fmt(s.rmse)} | ${fmt(s.disagreement)} | ${Object.entries(s.v).map(([k, v]) => `${k}:${v}`).join(' ') || '–'} |`;
  for (const tier of ['P', 'R', 'E'] as const) {
    md.push(`### Tier ${tier}, every unit`, '', header, sep);
    for (const s of st.units.filter((u) => tierOf(u.cell.scenario) === tier)) md.push(line(s));
    md.push('');
  }
  md.push('### Refusal reasons (minimum applied; reaction domain)', '', '| Cell | Unit | m/R | reasons |', '|---|---|---|---|');
  for (const s of st.units.filter((u) => u.domain === 'reaction' && Object.keys(u.reasons).length)) {
    md.push(`| ${cellKey(s.cell)} | ${s.unit} | ${s.m}/${s.R} | ${Object.entries(s.reasons).map(([k, v]) => `${k} ${v}`).join(', ')} |`);
  }
  md.push('');
  md.push('### Analytic-zero check (numerical target at units fixed to 0 by §6.1)', '', '| Cell | Unit | Domain | numerical target | SE | z |', '|---|---|---|---|---|---|');
  const seen = new Set<string>();
  for (const s of st.units.filter((u) => u.target.analyticZero && u.target.numericCheck !== null)) {
    const key = `${cellKey(s.cell)}|${s.unit}|${s.domain}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const se = CONTAMINATION_SCENARIOS.includes(s.cell.scenario) ? NaN : s.target.observedSe;
    md.push(`| ${cellKey(s.cell)} | ${s.unit} | ${s.domain} | ${fmt(s.target.numericCheck, 4)} | ${fmt(se, 4)} | ${fmt((s.target.numericCheck as number) / se, 2)} |`);
  }
  md.push('');
  writeFileSync(join(OUT, `${stage}-report.md`), md.join('\n') + '\n');
  const round = (_k: string, v: unknown) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e6) / 1e6 : v);
  writeFileSync(join(OUT, `${stage}-rows.json`), JSON.stringify({ commit: COMMIT, selected, selections, perMin }, round));
}

const runAgg = AGG ? it : it.skip;
runAgg('protocol v2 aggregate', () => {
  if (!/^[0-9a-f]{40}$/.test(COMMIT)) throw new Error('P3V2_COMMIT must be the full code commit');
  if (!TARGETS) throw new Error('P3V2_TARGETS is required');
  if (AGG === 'targets') aggregateTargets();
  else aggregateStage(AGG as 'smoke' | 'pilot');
}, 1e9);

// Keeps the grid import used even when both branches are skipped.
it('grid has 51 cells', () => {
  expect(pilotCellsV2()).toHaveLength(51);
  expect(DOMAIN_IDS.length satisfies number).toBe(4);
  const _d: DomainId = 'reaction';
  expect(_d).toBe('reaction');
});
