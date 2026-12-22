/**
 * Phase 6 exploratory checks (research only; docs/phase6/05_SIMULATION_PROTOCOL_v0.md §9).
 *
 * The guard tests always run. The simulation runs only when P6_EXPLORE is set:
 *   P6_EXPLORE=<h1|h2|h2b|s5|bench|tbench|wvp|remedy4a|remedy4b|oracle4c> P6_STAGE=<p6smoke|p6dev> P6_REPS=<n> P6_SHARD=<k>/<n> P6_OUT=<dir> P6_COMMIT=<sha> \
 *     npx jest tests/research/phase6/p6-explore.test.ts --runInBand -t 'phase 6 exploratory shard'
 * Each job appends one JSON line to <dir>/<check>-<stage>-shard<k>of<n>.jsonl. Jobs already present are skipped,
 * so a run can be resumed with the same code commit.
 * remedy4a / remedy4b / oracle4c (session 4, EXPLORATORY_S4_PLAN.md) take their cells and datasets from REMEDY_PLAN and the manifest;
 * P6_REPS must then be 1. Optional P6_WALL_MIN: a shard starts no new job after that many wall-clock minutes.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  BENCH_CELLS,
  ORACLE_SE_CELLS,
  ORACLE_SE_REPS,
  REMEDY_PLAN,
  runBench,
  runOracleSe,
  runRemedy,
  runTargetBench,
  runWaldProfile,
  WVP_CELLS,
} from '../../helpers/p6/bench';
import type { TargetManifest } from '../../helpers/p6/targetRun';
import { H1_CONDITIONS, h1Key, P6_EXPLORE_VERSION, p6Seed, runH1, runH2, runH2b, runS5, simulateH1 } from '../../helpers/p6Explore';

describe('phase 6 seed guard', () => {
  it('accepts only the development and smoke namespaces', () => {
    expect(() => p6Seed('p6dev|h1|x|0')).not.toThrow();
    expect(() => p6Seed('p6smoke|h1|x|0')).not.toThrow();
    for (const bad of ['p6confirm|h1|x|0', 'p6target|x', 'p3v2confirm|x', 'confirm|x', 'p3v2dev|x', 'dev|x']) {
      expect(() => p6Seed(bad)).toThrow(/not allowed/);
    }
  });

  it('simulates reproducibly from the seed label', () => {
    const c = H1_CONDITIONS[0]!;
    const a = simulateH1({ ...c, T: 40 }, 'p6smoke|h1|repro|0');
    const b = simulateH1({ ...c, T: 40 }, 'p6smoke|h1|repro|0');
    const d = simulateH1({ ...c, T: 40 }, 'p6smoke|h1|repro|1');
    expect(a).toEqual(b);
    expect(a.y).not.toEqual(d.y);
  });

  it('defines six H-1 conditions with distinct keys', () => {
    expect(H1_CONDITIONS).toHaveLength(6);
    expect(new Set(H1_CONDITIONS.map(h1Key)).size).toBe(6);
  });
});

const CHECK = process.env.P6_EXPLORE;
const run = ['h1', 'h2', 'h2b', 's5', 'bench', 'tbench', 'wvp', 'remedy4a', 'remedy4b', 'oracle4c'].includes(CHECK ?? '') ? describe : describe.skip;

function remedyJobs(check: 'remedy4a' | 'remedy4b' | 'oracle4c', stage: 'p6dev' | 'p6smoke'): { id: string; work: () => unknown }[] {
  const manifest = JSON.parse(readFileSync(join(__dirname, '../../../docs/phase6/target-manifest-v0.2.json'), 'utf8')) as TargetManifest;
  if (check === 'oracle4c')
    return ORACLE_SE_CELLS.flatMap((id) => {
      const cell = manifest.cells.find((c) => c.id === id)!.cell;
      return Array.from({ length: ORACLE_SE_REPS }, (_, r) => ({ id: `oracle4c|${id}|${r}`, work: () => runOracleSe(cell, id, r, stage) }));
    });
  const plan = REMEDY_PLAN[check];
  const maxReps = Math.max(...plan.map((p) => p.reps));
  const jobs: { id: string; work: () => unknown }[] = [];
  // Interleaved by dataset index, so a wall-clock stop leaves the cells balanced.
  for (let r = 0; r < maxReps; r++)
    for (const p of plan) {
      if (r >= p.reps) continue;
      const cell = manifest.cells.find((c) => c.id === p.id)?.cell;
      if (!cell) throw new Error(`no manifest cell ${p.id}`);
      jobs.push({ id: `${check}|${p.id}|${r}`, work: () => runRemedy(cell, p.id, r, stage, r < p.profileReps) });
    }
  return jobs;
}

run('phase 6 exploratory run', () => {
  it(
    'phase 6 exploratory shard',
    () => {
      const stage = process.env.P6_STAGE;
      if (stage !== 'p6dev' && stage !== 'p6smoke') throw new Error('P6_STAGE must be p6dev or p6smoke');
      const commit = process.env.P6_COMMIT ?? '';
      if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('P6_COMMIT must be the full code commit');
      const reps = Number(process.env.P6_REPS);
      const maxReps = CHECK === 'h2b' ? 20000 : CHECK === 'remedy4a' || CHECK === 'remedy4b' || CHECK === 'oracle4c' ? 1 : 2000;
      if (!Number.isInteger(reps) || reps < 1 || reps > maxReps) throw new Error(`P6_REPS must be an integer in 1..${maxReps}`);
      const [k, n] = (process.env.P6_SHARD ?? '0/1').split('/').map(Number) as [number, number];
      const outDir = process.env.P6_OUT ?? '';
      if (!outDir) throw new Error('P6_OUT is required');
      mkdirSync(outDir, { recursive: true });
      const file = join(outDir, `${CHECK}-${stage}-shard${k}of${n}.jsonl`);
      const done = new Set<string>();
      if (existsSync(file)) {
        for (const line of readFileSync(file, 'utf8').split('\n')) {
          if (!line.trim()) continue;
          const j = JSON.parse(line) as { id: string; commit: string };
          if (j.commit !== commit) throw new Error(`existing line from another commit: ${j.commit}`);
          done.add(j.id);
        }
      }
      const jobs: { id: string; work: () => unknown }[] =
        CHECK === 'remedy4a' || CHECK === 'remedy4b' || CHECK === 'oracle4c'
          ? remedyJobs(CHECK, stage)
          : CHECK === 'h1'
          ? H1_CONDITIONS.flatMap((c) => Array.from({ length: reps }, (_, r) => ({ id: `${h1Key(c)}|${r}`, work: () => runH1(c, r, stage) })))
          : CHECK === 'h2'
            ? Array.from({ length: reps }, (_, r) => ({ id: `h2|${r}`, work: () => runH2(r, stage) }))
            : CHECK === 'h2b'
              ? Array.from({ length: reps }, (_, r) => ({ id: `h2b|${r}`, work: () => runH2b(r, stage) }))
              : CHECK === 'bench'
                ? BENCH_CELLS.flatMap((c, ci) => Array.from({ length: reps }, (_, r) => ({ id: `bench|${c.name}|${r}`, work: () => runBench(ci, r, stage) })))
                : CHECK === 'tbench'
                  ? BENCH_CELLS.map((c, ci) => ({ id: `tbench|${c.name}|${reps}`, work: () => runTargetBench(ci, reps, stage) }))
                  : CHECK === 'wvp'
                    ? WVP_CELLS.flatMap((c, ci) => Array.from({ length: reps }, (_, r) => ({ id: `wvp|${c.name}|${r}`, work: () => runWaldProfile(ci, r, stage) })))
                  : Array.from({ length: reps }, (_, r) => ({ id: `s5|${r}`, work: () => runS5(r, stage) }));
      const wallMin = process.env.P6_WALL_MIN ? Number(process.env.P6_WALL_MIN) : Infinity;
      const start = performance.now();
      jobs.forEach((job, i) => {
        if (i % n !== k || done.has(job.id)) return;
        if ((performance.now() - start) / 60000 >= wallMin) return;
        const t0 = performance.now();
        const record = job.work();
        const ms = Math.round(performance.now() - t0);
        appendFileSync(file, `${JSON.stringify({ id: job.id, stage, version: P6_EXPLORE_VERSION, commit, ms, record })}\n`);
      });
    },
    6 * 3600 * 1000,
  );
});
