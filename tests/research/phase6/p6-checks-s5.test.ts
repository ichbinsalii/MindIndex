/**
 * Phase 6 session 5 checks: runner (docs/phase6/EXPLORATORY_S5_PLAN.md). Research only; skipped unless P6_S5 is set.
 *
 *   P6_S5=<check5|check6|check7|check8|check9|regression> P6_STAGE=<p6smoke|p6dev> P6_BLOCKS=<n> P6_SHARD=<k>/<n> \
 *   P6_CPU_MIN=<limit of this process> P6_OUT=<dir> P6_COMMIT=<sha> npx jest tests/research/phase6/p6-checks-s5.test.ts --runInBand -t 'phase 6 s5 shard'
 *
 * One JSON line per block (one replicate index across all cells). CPU accounting: process.cpuUsage() of the whole
 * process, so jest start-up and compilation count. No block starts once the process has used P6_CPU_MIN CPU-minutes;
 * a last line records the blocks written and the total CPU time. A file is never resumed or overwritten.
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import {
  CHECK5_CELLS,
  CHECK6_CELLS,
  CHECK7_CELLS,
  CHECK8_CELLS,
  CHECK9_CELLS,
  CHECKS5_VERSION,
  pathRows,
  runA4,
  runPath,
  runR01Chunk,
  runSmallSample,
  s5Seed,
  type Check5Id,
  type NamedCell,
  type S5Stage,
} from '../../helpers/p6/checks5';
import { p3rPath } from '../../helpers/p6/fast';
import { p6CellKey, simulateP6 } from '../../helpers/p6/generatorV3';
import { buildE3Rows } from '../../helpers/p6/rows';
import type { TargetManifest } from '../../helpers/p6/targetRun';

const ROOT = join(__dirname, '../../..');
const manifest = JSON.parse(readFileSync(join(ROOT, 'docs/phase6/target-manifest-v0.2.json'), 'utf8')) as TargetManifest;
const named = (ids: readonly string[]): NamedCell[] =>
  ids.map((id) => {
    const c = manifest.cells.find((x) => x.id === id);
    if (!c) throw new Error(`no manifest cell ${id}`);
    return { id, cell: c.cell };
  });

const JOBS: Record<Check5Id, { cells: NamedCell[]; work: (stage: S5Stage, c: NamedCell, block: number) => number[][] }> = {
  check5: { cells: named(CHECK5_CELLS), work: (s, c, b) => runPath(s, 'check5', c, b) },
  check6: { cells: named(CHECK6_CELLS), work: (s, c, b) => runPath(s, 'check6', c, b) },
  check7: { cells: named(CHECK7_CELLS), work: (s, c, b) => runR01Chunk(s, c, b) },
  check8: { cells: named(CHECK8_CELLS), work: runSmallSample },
  check9: { cells: [...CHECK9_CELLS], work: runA4 },
};

describe('phase 6 s5 check definitions', () => {
  it('seeds are distinct across checks and cells, and use only the development or smoke namespace', () => {
    const all = (Object.keys(JOBS) as Check5Id[]).flatMap((k) => JOBS[k].cells.map((c) => s5Seed('p6dev', k, c, 0)));
    expect(new Set(all).size).toBe(all.length);
    all.forEach((s) => expect(s).toMatch(/^p6dev\|check\d\|s5v1\|/));
    // Never the pattern of the session 4 remedy runs.
    all.forEach((s) => expect(s).not.toMatch(/\|remedy\|/));
  });
});

const CHECK = process.env.P6_S5 ?? '';
const run = CHECK in JOBS || CHECK === 'regression' ? describe : describe.skip;

run('phase 6 s5 run', () => {
  it(
    'phase 6 s5 shard',
    () => {
      const commit = process.env.P6_COMMIT ?? '';
      if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('P6_COMMIT must be the full code commit');
      const outDir = process.env.P6_OUT ?? '';
      if (!outDir) throw new Error('P6_OUT is required');
      mkdirSync(outDir, { recursive: true });
      const cpuMs = () => {
        const u = process.cpuUsage();
        return (u.user + u.system) / 1000;
      };
      if (CHECK === 'regression') {
        writeFileSync(join(outDir, 'regression-check4.json'), `${JSON.stringify({ commit, ...regression(), cpuMs: Math.round(cpuMs()) }, null, 2)}\n`);
        return;
      }
      const stage = process.env.P6_STAGE;
      if (stage !== 'p6dev' && stage !== 'p6smoke') throw new Error('P6_STAGE must be p6dev or p6smoke');
      const blocks = Number(process.env.P6_BLOCKS);
      if (!Number.isInteger(blocks) || blocks < 1 || blocks > 20000) throw new Error('bad P6_BLOCKS');
      const limit = Number(process.env.P6_CPU_MIN);
      if (!(limit > 0 && limit <= 30)) throw new Error('P6_CPU_MIN must be in (0, 30]');
      const [k, n] = (process.env.P6_SHARD ?? '').split('/').map(Number) as [number, number];
      if (!Number.isInteger(k) || !Number.isInteger(n) || n < 1 || k < 0 || k >= n) throw new Error('bad P6_SHARD');
      const file = join(outDir, `${CHECK}-${stage}-shard${k}of${n}.jsonl`);
      if (existsSync(file)) throw new Error(`${file} exists; a run is never resumed or overwritten`);
      const job = JOBS[CHECK as Check5Id];
      const startCpu = cpuMs();
      let done = 0;
      let stopped = false;
      for (let b = k; b < blocks; b += n) {
        if (cpuMs() / 60000 >= limit) {
          stopped = true;
          break;
        }
        const cells = job.cells.map((c) => [c.id, job.work(stage, c, b)]);
        appendFileSync(file, `${JSON.stringify({ block: b, cells })}\n`);
        done++;
      }
      appendFileSync(
        file,
        `${JSON.stringify({ end: true, check: CHECK, stage, version: CHECKS5_VERSION, commit, shard: `${k}/${n}`, plannedBlocks: blocks, blocksDone: done, stoppedByCpuLimit: stopped, cpuLimitMin: limit, startupCpuMs: Math.round(startCpu), cpuMs: Math.round(cpuMs()) })}\n`,
      );
    },
    6 * 3600 * 1000,
  );
});

/** p3rPath against every P3R fit recorded in Check 4 (699 datasets; spent development seeds, code verification only). */
function regression() {
  const dir = join(ROOT, 'validation-runs/phase6/s4');
  const out = { datasets: 0, fits: 0, refusalMismatch: 0, flatMismatch: 0, maxAbsEst: 0, maxRelSe: 0, maxAbsPsi: 0, maxAbsQ: 0, maxAbsGls: 0, notIdentical: 0 };
  for (const f of readdirSync(dir).filter((x) => x.startsWith('remedy4'))) {
    for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      const rec = JSON.parse(line) as { id: string; record: (number | null)[][] };
      const [, id, rep] = rec.id.split('|') as [string, string, string];
      const cell = named([id])[0]!.cell;
      const ds = simulateP6(cell, `p6dev|remedy|${id}|${p6CellKey(cell)}|${rep}`);
      const looks = [60, 120, 240, 360];
      const rows = DOMAIN_IDS.map((d) => buildE3Rows(ds.days, d, { conditioning: 'm1', windowDays: 360 }));
      const fits = p3rPath(pathRows(rows, looks));
      out.datasets++;
      for (const o of rec.record) {
        const g = fits[looks.indexOf(o[0] as number)]![o[1] as number]!;
        if (g.n !== o[2] || g.ok !== o[7]) {
          out.refusalMismatch++;
          continue;
        }
        if (!g.ok) continue;
        out.fits++;
        if (Number(g.flatQ) !== o[12]) out.flatMismatch++;
        const d = [Math.abs(g.est - (o[8] as number)), Math.abs(g.se / (o[9] as number) - 1), Math.abs(g.psi - (o[10] as number)), Math.abs(g.q - (o[11] as number)), Math.abs(g.glsEst - (o[13] as number))];
        out.maxAbsEst = Math.max(out.maxAbsEst, d[0]!);
        out.maxRelSe = Math.max(out.maxRelSe, d[1]!);
        out.maxAbsPsi = Math.max(out.maxAbsPsi, d[2]!);
        out.maxAbsQ = Math.max(out.maxAbsQ, d[3]!);
        out.maxAbsGls = Math.max(out.maxAbsGls, d[4]!);
        if (d.some((v) => v > 0)) out.notIdentical++;
      }
    }
  }
  return out;
}
