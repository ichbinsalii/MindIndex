/**
 * Phase 6 target run (research only; docs/phase6/TARGET_RUN_SPEC_v0.2.md, manifest docs/phase6/target-manifest-v0.2.json).
 *
 * The guard tests always run. The target run runs only when P6_TARGETS is set:
 *   P6_TARGETS=run P6_STAGE=p6target P6_MANIFEST_SHA256=<sha256 of the manifest file> P6_COMMIT=<sha> \
 *     P6_SHARD=<k>/<n> P6_OUT=<dir> npx jest tests/research/phase6/p6-targets.test.ts --runInBand -t 'phase 6 target shard'
 * Cost timing only (never reported as results): P6_STAGE=p6smoke P6_TIMING_M=<datasets>, seeds p6smoke|target-timing|v0.2|…,
 * stage 1 only.
 * Each cell appends one JSON line to <dir>/targets-<stage>-shard<k>of<n>.jsonl; cells already present are skipped, so
 * a run can be resumed with the same code commit. Cell i belongs to shard i mod n.
 */
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { simulateP6 } from '../../helpers/p6/generatorV3';
import { accumulateTargetBlocks, finalizeTargets, isDesignNull } from '../../helpers/p6/target';
import { runTargetCell, validateManifest, type TargetManifest } from '../../helpers/p6/targetRun';
import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';

const MANIFEST_PATH = join(__dirname, '../../../docs/phase6/target-manifest-v0.2.json');
const manifestBytes = readFileSync(MANIFEST_PATH);
const manifest = JSON.parse(manifestBytes.toString('utf8')) as TargetManifest;

describe('phase 6 target manifest', () => {
  it('is valid: version, seed pattern, batch arithmetic, unique cells, observational only', () => {
    expect(() => validateManifest(manifest)).not.toThrow();
    expect(manifest.specs.map((s) => s.name)).toEqual(['m1', 'v0', 'dyn']);
    expect(manifest.looks).toEqual([30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360]);
  });

  it('rejects a broken manifest', () => {
    expect(() => validateManifest({ ...manifest, seedPattern: 'p6dev|x|' })).toThrow(/seed pattern/);
    expect(() => validateManifest({ ...manifest, cells: [...manifest.cells, manifest.cells[0]!] })).toThrow(/duplicate/);
    expect(() => validateManifest({ ...manifest, stage1Datasets: 990 })).toThrow(/whole batches/);
  });

  it('has its cut-offs filled by target_manifest_v02.py and 47 cells', () => {
    expect(manifest.signC).toBe(3.883);
    expect(manifest.designNullCount).toBe(3432);
    expect(manifest.designNullC).toBeGreaterThan(6);
    expect(manifest.cells).toHaveLength(47);
  });

  it('runs one cell in two stages on smoke seeds: stage 2 extends stage 1 with the same seeds', () => {
    const mini: TargetManifest = {
      ...manifest,
      looks: [120, 360],
      batches: 2,
      blockSize: 5,
      stage1Datasets: 10,
      datasetUnit: 10,
      maxDatasets: 20,
      mcseTarget: 1e-6,
      cells: [manifest.cells[0]!],
    };
    const root = 'p6smoke|target-unit|';
    const rec = runTargetCell(mini, 0, root);
    expect(rec.stage1).toBe(10);
    expect(rec.datasets).toBe(20);
    expect(rec.targets).toHaveLength(3 * 2 * 4);
    const domains = DOMAIN_IDS as readonly DomainId[];
    const cell = mini.cells[0]!.cell;
    const blocks = accumulateTargetBlocks(cell, mini.specs, mini.looks, domains, `${root}${rec.key}|ds`, 0, 20, 5);
    const direct = finalizeTargets(cell, blocks, mini.specs, mini.looks, domains, 2);
    direct.forEach((e, i) => expect(rec.targets[i]![3]).toBeCloseTo(e.theta, 12));
  });

  it('manifest v0.3 (draft): valid, 60 cells, 13 of them new, and the 47 old cells unchanged', () => {
    const v3 = JSON.parse(readFileSync(join(__dirname, '../../../docs/phase6/target-manifest-v0.3.json'), 'utf8')) as TargetManifest;
    expect(() => validateManifest(v3)).not.toThrow();
    expect(() => validateManifest({ ...v3, seedPattern: manifest.seedPattern })).toThrow(/seed pattern/);
    expect(v3.cells).toHaveLength(60);
    expect(v3.cells.filter((c) => c.computedIn === 'v0.2').map(({ id, role, cell }) => ({ id, role, cell }))).toEqual(manifest.cells);
    const fresh = v3.cells.filter((c) => !c.computedIn);
    expect(fresh.map((c) => c.id)).toEqual(['X01', 'U01', 'U02', 'U03', 'U04', 'H01', 'H02', 'H03', 'H04', 'H05', 'H06', 'H07', 'H08']);
    // The cut-off counts the new design-null targets only: cell × domain pairs × 11 looks × 3 specs.
    const pairs = fresh.reduce((s, c) => s + DOMAIN_IDS.filter((d) => isDesignNull(c.cell, ['reaction', 'working_memory'].includes(d) ? c.cell.beta : 0)).length, 0);
    expect(pairs * 11 * 3).toBe(v3.designNullCount);
  });

  it('the generator refuses the sealed confirmation namespace', () => {
    expect(() => simulateP6(manifest.cells[0]!.cell, 'p6confirm|x')).toThrow();
  });
});

const run = process.env.P6_TARGETS === 'run' ? describe : describe.skip;

run('phase 6 target run', () => {
  it(
    'phase 6 target shard',
    () => {
      const stage = process.env.P6_STAGE;
      if (stage !== 'p6target' && stage !== 'p6smoke') throw new Error('P6_STAGE must be p6target or p6smoke');
      const commit = process.env.P6_COMMIT ?? '';
      if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('P6_COMMIT must be the full code commit');
      const sha = createHash('sha256').update(manifestBytes).digest('hex');
      let m: TargetManifest = manifest;
      let seedRoot = manifest.seedPattern;
      if (stage === 'p6target') {
        if (process.env.P6_MANIFEST_SHA256 !== sha) throw new Error('P6_MANIFEST_SHA256 does not match the manifest file');
      } else {
        const tm = Number(process.env.P6_TIMING_M);
        if (!Number.isInteger(tm) || tm < 20 || tm > 2000 || tm % (manifest.batches * manifest.blockSize) !== 0)
          throw new Error('P6_TIMING_M must fill whole batches of blocks and be at most 2000');
        m = { ...manifest, stage1Datasets: tm, maxDatasets: tm, datasetUnit: tm };
        seedRoot = 'p6smoke|target-timing|v0.2|';
      }
      validateManifest({ ...m, seedPattern: manifest.seedPattern });
      const [k, n] = (process.env.P6_SHARD ?? '0/1').split('/').map(Number) as [number, number];
      if (!Number.isInteger(k) || !Number.isInteger(n) || n < 1 || k < 0 || k >= n) throw new Error('bad P6_SHARD');
      const only = process.env.P6_CELLS ? new Set(process.env.P6_CELLS.split(',')) : null;
      const outDir = process.env.P6_OUT ?? '';
      if (!outDir) throw new Error('P6_OUT is required');
      mkdirSync(outDir, { recursive: true });
      const file = join(outDir, `targets-${stage}-shard${k}of${n}.jsonl`);
      const done = new Set<string>();
      if (existsSync(file)) {
        for (const line of readFileSync(file, 'utf8').split('\n')) {
          if (!line.trim()) continue;
          const j = JSON.parse(line) as { id: string; commit: string; manifestSha256: string };
          if (j.commit !== commit || j.manifestSha256 !== sha) throw new Error('existing line from another commit or manifest');
          done.add(j.id);
        }
      }
      m.cells.forEach((c, i) => {
        if (i % n !== k || done.has(c.id) || (only && !only.has(c.id))) return;
        let line: Record<string, unknown>;
        try {
          line = { id: c.id, stage, commit, manifestSha256: sha, status: 'ok', record: runTargetCell(m, i, seedRoot) };
        } catch (err) {
          line = { id: c.id, stage, commit, manifestSha256: sha, status: 'error', error: String(err) };
        }
        appendFileSync(file, `${JSON.stringify(line)}\n`);
      });
    },
    24 * 3600 * 1000,
  );
});
