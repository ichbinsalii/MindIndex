/**
 * Target run v0.3: guard tests (always) and the opt-in runner (docs/phase6/TARGET_RUN_SPEC_v0.3.2.md). Research only.
 * The stage p6target is refused while V03_EXECUTION_APPROVED is false.
 *
 *   P6_TARGETS03=run P6_STAGE=<p6smoke|p6target> P6_COMMIT=<sha> P6_SHARD=<k>/<n> P6_OUT=<dir> [P6_SMOKE_M=<datasets>] \
 *   npx jest tests/research/phase6/p6-targets-v03.test.ts --runInBand -t 'phase 6 target v0.3 shard'
 *
 * CPU: every shard gets 30/n minutes of whole-process CPU (jest start-up included). It starts a cell only if the largest cell cost
 * so far still fits, and checks the limit again before every dataset: a cell that reaches it is stopped, leaves no record, and the
 * shard ends. A last line records the CPU used; joinTargets refuses a table with a shard or a total above its limit.
 */
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { runTargetCell, type TargetManifest } from '../../helpers/p6/targetRun';
import { approvedCellIndex, cpuGuard, CpuLimitError, joinTargets, loadV03, mayStartCell, V03_CPU_RESERVE_MIN, V03_DESIGN_NULL_C, V03_EXECUTION_APPROVED, V03_MANIFEST_SHA256, V03_NEW_CELLS, V03_TOTAL_CPU_MIN, type TargetEnd, type TargetLine } from '../../helpers/p6/targetRunV03';
import { p6CellKey } from '../../helpers/p6/generatorV3';

const ROOT = join(__dirname, '../../..');
const bytes = readFileSync(join(ROOT, 'docs/phase6/target-manifest-v0.3.json'));
const sha = createHash('sha256').update(bytes).digest('hex');
const raw = JSON.parse(bytes.toString('utf8')) as TargetManifest;
/** Prior cost of one cell (spec v0.3: 18.7 min for 13 cells at the v0.2 rate). */
const PRIOR_CELL_MIN = 1.5;

const oldRun = () => {
  const dir = join(ROOT, 'docs/validation/phase6-targets-v0.2');
  const lines = readdirSync(dir)
    .filter((f) => f.startsWith('targets-p6target-shard'))
    .flatMap((f) => readFileSync(join(dir, f), 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as TargetLine));
  return { sha256: createHash('sha256').update(readFileSync(join(ROOT, 'docs/phase6/target-manifest-v0.2.json'))).digest('hex'), lines };
};

describe('target run v0.3 safeguards', () => {
  const m = loadV03(sha, raw);

  it('execution is not approved', () => {
    expect(V03_EXECUTION_APPROVED).toBe(false);
  });

  it('accepts only the reviewed manifest bytes, and uses the cut-off that is not rounded down', () => {
    expect(sha).toBe(V03_MANIFEST_SHA256);
    expect(() => loadV03('0'.repeat(64), raw)).toThrow(/reviewed manifest/);
    expect(() => loadV03(sha, { ...raw, cells: raw.cells.slice(0, -1) })).toThrow(/approved list/);
    expect(raw.designNullC).toBe(5.84);
    expect(m.designNullC).toBe(V03_DESIGN_NULL_C);
    expect(m.designNullC).toBeGreaterThan(5.84017);
  });

  it('computes the 13 approved cells only and refuses the old 47', () => {
    expect(V03_NEW_CELLS.map((id) => m.cells[approvedCellIndex(m, id)]!.id)).toEqual([...V03_NEW_CELLS]);
    const old = m.cells.filter((c) => c.computedIn);
    expect(old).toHaveLength(47);
    old.forEach((c) => expect(() => approvedCellIndex(m, c.id)).toThrow(/never recomputed/));
    expect(() => approvedCellIndex(m, 'Z99')).toThrow(/unknown cell/);
  });

  it('reserves the cost of a whole cell before it starts one', () => {
    expect(mayStartCell(0, 7.5, 1.5)).toBe(true);
    expect(mayStartCell(6, 7.5, 1.5)).toBe(true);
    expect(mayStartCell(6.1, 7.5, 1.5)).toBe(false);
  });

  it('stops inside a cell when the limit is reached', () => {
    const mini = { ...m, looks: [120], batches: 2, blockSize: 5, stage1Datasets: 10, maxDatasets: 10, datasetUnit: 10 };
    let calls = 0;
    // A fake clock: 1 minute per dataset, limit 4 minutes, so datasets 0 to 3 run and the guard stops before the next one.
    const guard = cpuGuard(() => calls++, 4);
    expect(() => runTargetCell(mini, approvedCellIndex(m, 'U02'), 'p6smoke|target-v0.3|unit|', guard)).toThrow(CpuLimitError);
    expect(calls).toBe(5);
    expect(() => cpuGuard(() => 4 - V03_CPU_RESERVE_MIN - 1e-9, 4)()).not.toThrow();
    expect(() => cpuGuard(() => NaN, 4)()).toThrow(CpuLimitError);
  });

  it('joins both runs into one complete table and refuses every kind of mismatch', () => {
    const old = oldRun();
    const commit = 'a'.repeat(40);
    // Fabricated v0.3 lines (structure only): real target counts, dummy values, no seed used.
    const lines: TargetLine[] = V03_NEW_CELLS.map((id) => {
      const key = p6CellKey(m.cells[approvedCellIndex(m, id)]!.cell);
      const targets = m.specs.flatMap((s) => m.looks.flatMap((L) => [0, 1, 2, 3].map((d) => [s.name, L, d, 0, 1, 1, 0] as [string, number, number, number, number, number, number])));
      return { id, stage: 'p6target', commit, manifestSha256: sha, status: 'ok', record: { id, role: 'x', key, stage1: 4000, datasets: 4000, mcseMaxStage1: 0, mcseMaxFinal: 0, designNullMaxAbsZ: 0, designNullFlag: false, ms: 0, targets, batchThetas: {} } };
    });
    const ends: TargetEnd[] = [0, 1].map((k) => ({ end: true, shard: `${k}/2`, cpuMin: 9, cpuLimitMin: 15, commit }));
    const good = { sha256: sha, lines, ends, commit };
    expect(joinTargets(m, old, good).size).toBe(60);
    const edit = (i: number, change: (l: TargetLine) => TargetLine) => ({ ...good, lines: lines.map((l, j) => (j === i ? change(l) : l)) });
    const bad: [RegExp, typeof good][] = [
      [/duplicate cell/, { ...good, lines: [...lines, lines[0]!] }],
      [/missing cells H08/, { ...good, lines: lines.slice(0, -1) }],
      [/unknown cell/, edit(0, (l) => ({ ...l, id: 'Q01' }))],
      [/wrong run/, { ...good, lines: [...lines, { ...old.lines[0]!, manifestSha256: sha }] }],
      [/key mismatch/, edit(1, (l) => ({ ...l, record: { ...l.record!, key: lines[0]!.record!.key } }))],
      [/another manifest/, edit(1, (l) => ({ ...l, manifestSha256: old.sha256 }))],
      [/stage p6smoke/, edit(1, (l) => ({ ...l, stage: 'p6smoke' }))],
      [/status error/, edit(1, (l) => ({ ...l, status: 'error' }))],
      [/1000 datasets/, edit(1, (l) => ({ ...l, record: { ...l.record!, datasets: 1000 } }))],
      [/missing or doubled/, edit(1, (l) => ({ ...l, record: { ...l.record!, targets: l.record!.targets.slice(1) } }))],
      [/missing or doubled/, edit(1, (l) => ({ ...l, record: { ...l.record!, targets: [...l.record!.targets.slice(1), l.record!.targets[1]!] } }))],
      [/approved commit/, edit(1, (l) => ({ ...l, commit: 'b'.repeat(40) }))],
      [/approved commit/, { ...good, commit: 'b'.repeat(40) }],
      [/exactly the shards/, { ...good, ends: ends.slice(1) }],
      [/exactly the shards/, { ...good, ends: [] }],
      [/exactly the shards/, { ...good, ends: [ends[0]!, ends[0]!] }],
      // The case of review S6 D4: as many distinct labels as shards, one index out of range.
      [/exactly the shards/, { ...good, ends: [ends[0]!, { ...ends[1]!, shard: '2/2' }] }],
      [/exactly the shards/, { ...good, ends: [ends[0]!, { ...ends[1]!, shard: '1/3' }] }],
      [/invalid CPU/, { ...good, ends: [ends[0]!, { ...ends[1]!, cpuMin: -9 }] }],
      [/invalid CPU/, { ...good, ends: [ends[0]!, { ...ends[1]!, cpuMin: NaN }] }],
      [/wrong CPU limit/, { ...good, ends: ends.map((e) => ({ ...e, cpuLimitMin: 30 })) }],
      // Review S7 D3: a missing or NaN limit made every comparison false.
      [/wrong CPU limit/, { ...good, ends: [{ ...ends[0]!, cpuMin: 1 }, { end: true, shard: '1/2', cpuMin: 16, commit } as unknown as TargetEnd] }],
      [/wrong CPU limit/, { ...good, ends: [{ ...ends[0]!, cpuMin: 1 }, { ...ends[1]!, cpuMin: 16, cpuLimitMin: NaN }] }],
      [/above its limit/, { ...good, ends: [{ ...ends[0]!, cpuMin: 1 }, { ...ends[1]!, cpuMin: 16 }] }],
    ];
    bad.forEach(([message, fresh]) => expect(() => joinTargets(m, old, fresh)).toThrow(message));
  });

  it('runs a new cell end to end on smoke seeds', () => {
    const mini = { ...m, looks: [120], batches: 2, blockSize: 5, stage1Datasets: 10, maxDatasets: 10, datasetUnit: 10 };
    const rec = runTargetCell(mini, approvedCellIndex(m, 'U02'), 'p6smoke|target-v0.3|unit|');
    expect(rec.id).toBe('U02');
    expect(rec.datasets).toBe(10);
    expect(rec.targets).toHaveLength(12);
    // State-dependent early saving: no domain is a design null.
    expect(rec.targets.every((x) => x[6] === 0)).toBe(true);
  });
});

const run = process.env.P6_TARGETS03 === 'run' ? describe : describe.skip;

run('phase 6 target run v0.3', () => {
  it(
    'phase 6 target v0.3 shard',
    () => {
      const stage = process.env.P6_STAGE;
      if (stage !== 'p6target' && stage !== 'p6smoke') throw new Error('P6_STAGE must be p6target or p6smoke');
      if (stage === 'p6target' && !V03_EXECUTION_APPROVED) throw new Error('the target run v0.3 is not approved for execution');
      const commit = process.env.P6_COMMIT ?? '';
      if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('P6_COMMIT must be the full code commit');
      const [k, n] = (process.env.P6_SHARD ?? '').split('/').map(Number) as [number, number];
      if (!Number.isInteger(k) || !Number.isInteger(n) || n < 1 || k < 0 || k >= n) throw new Error('bad P6_SHARD');
      const outDir = process.env.P6_OUT ?? '';
      if (!outDir) throw new Error('P6_OUT is required');
      let m = loadV03(sha, raw);
      let root = m.seedPattern;
      if (stage === 'p6smoke') {
        const size = Number(process.env.P6_SMOKE_M);
        if (!Number.isInteger(size) || size < 20 || size > 200 || size % 20 !== 0) throw new Error('P6_SMOKE_M must be a multiple of 20 up to 200');
        m = { ...m, blockSize: 1, stage1Datasets: size, maxDatasets: size, datasetUnit: size };
        root = 'p6smoke|target-v0.3|';
      }
      mkdirSync(outDir, { recursive: true });
      const file = join(outDir, `targets03-${stage}-shard${k}of${n}.jsonl`);
      if (existsSync(file)) throw new Error(`${file} exists; a run is never resumed or overwritten`);
      const cpuMin = () => {
        const u = process.cpuUsage();
        return (u.user + u.system) / 6e7;
      };
      const limit = V03_TOTAL_CPU_MIN / n;
      let largest = stage === 'p6target' ? PRIOR_CELL_MIN : 0;
      const guard = cpuGuard(cpuMin, limit);
      const skipped: string[] = [];
      let stopped = false;
      V03_NEW_CELLS.forEach((id, i) => {
        if (i % n !== k) return;
        if (stopped || !mayStartCell(cpuMin(), limit, largest)) {
          skipped.push(id);
          return;
        }
        const before = cpuMin();
        let line: Record<string, unknown>;
        try {
          line = { id, stage, commit, manifestSha256: sha, status: 'ok', record: runTargetCell(m, approvedCellIndex(m, id), root, guard) };
        } catch (err) {
          stopped = err instanceof CpuLimitError;
          line = { id, stage, commit, manifestSha256: sha, status: 'error', error: String(err) };
        }
        appendFileSync(file, `${JSON.stringify(line)}\n`);
        largest = Math.max(largest, cpuMin() - before);
      });
      appendFileSync(file, `${JSON.stringify({ end: true, shard: `${k}/${n}`, commit, cpuMin: cpuMin(), cpuLimitMin: limit, skipped })}\n`);
    },
    3 * 3600 * 1000,
  );
});
