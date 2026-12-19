/**
 * Resumable runner and refusal-aware measures (docs/STATISTICAL_ENGINE_PHASE3_1.md §9–§12).
 */
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';

import { cellKey, type P3Cell } from '../../helpers/multivariableSim';
import { familyStats, lowerVerdict, unitStats, upperVerdict, wilson, type UnitTarget } from '../../helpers/p3v2Aggregate';
import {
  checkpointFile,
  decodeLine,
  encodeLine,
  ensureManifest,
  loadStage,
  manifestJobs,
  readCheckpoint,
  runShard,
  GENERATOR_VERSION,
  RUNNER_VERSION,
  type CheckpointLine,
  type Rec,
} from '../../helpers/p3v2Runner';

const COMMIT = 'a'.repeat(40);
const E = { commit: COMMIT };
const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'p3v2-'));
  dirs.push(d);
  return d;
};
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

const line = (id: string, seed: string, commit = COMMIT): CheckpointLine => ({
  id,
  seed,
  protocol: 'p3-v2',
  method: 'multivariable-0.2.0',
  generator: GENERATOR_VERSION,
  runner: RUNNER_VERSION,
  commit,
  record: { ms: { W: 1, C2: 1, OLS: 1 }, tests: {} },
});

describe('checkpoint lines', () => {
  it('round-trip NaN in records and keep other nulls', () => {
    const rec: Rec = [0, 90, 0.1, 0.05, NaN, NaN, -0.1, 0.3, 0.2, 'interval_bootstrap_failure', -1, 0.1, NaN, 0.3];
    const l = { ...line('x', 's'), record: { ms: { W: 1, C2: 2, OLS: 3 }, tests: { 'W:M1:model_complete': { reaction: rec } } } } as unknown as CheckpointLine;
    const back = decodeLine(encodeLine(l)) as unknown as { record: { tests: Record<string, Record<string, Rec>> } };
    expect(back.record.tests['W:M1:model_complete']!.reaction).toEqual(rec);
    expect((decodeLine(JSON.stringify({ ...line('y', 's'), record: { ols: null } })).record as unknown as { ols: null }).ols).toBeNull();
  });

  it('cuts a truncated last line, refuses corrupt middle lines and other commits', () => {
    const dir = tmp();
    const f = join(dir, 'c.jsonl');
    writeFileSync(f, encodeLine(line('a', 's1')) + '\n' + encodeLine(line('b', 's2')) + '\n');
    appendFileSync(f, encodeLine(line('c', 's3')).slice(0, 40));
    const r = readCheckpoint(f, E);
    expect(r.repaired).toBe(true);
    expect(r.lines.map((x) => x.id)).toEqual(['a', 'b']);
    expect(readFileSync(f, 'utf8').endsWith('}\n')).toBe(true);
    expect(readCheckpoint(f, E).repaired).toBe(false);
    writeFileSync(f, encodeLine(line('a', 's1')) + '\n{"broken\n' + encodeLine(line('b', 's2')) + '\n');
    expect(() => readCheckpoint(f, E)).toThrow(/corrupt line 2/);
    writeFileSync(f, encodeLine(line('a', 's1', 'b'.repeat(40))) + '\n');
    expect(() => readCheckpoint(f, E)).toThrow(/another version or commit/);
  });
});

describe('integrity of a stage', () => {
  it('requires every manifest job exactly once with its seed', () => {
    const dir = tmp();
    const jobs = ensureManifest(dir, 'smoke', E);
    expect(jobs).toHaveLength(102);
    expect(new Set(jobs.map((j) => j.seed)).size).toBe(102);
    expect(jobs.every((j) => j.seed.startsWith('p3v2smoke|'))).toBe(true);
    const write = (list: CheckpointLine[]) => writeFileSync(checkpointFile(dir, 'smoke', 0, 1), list.map(encodeLine).join('\n') + '\n');
    const all = jobs.map((j) => line(j.id, j.seed));
    write(all);
    expect(loadStage(dir, 'smoke', E).size).toBe(102);
    write(all.slice(1));
    expect(() => loadStage(dir, 'smoke', E)).toThrow(/1 of 102 jobs missing/);
    write([...all, all[5]!]);
    expect(() => loadStage(dir, 'smoke', E)).toThrow(/more than once/);
    write(all.map((l, i) => (i === 3 ? { ...l, seed: 'p3v2dev|x' } : l)));
    expect(() => loadStage(dir, 'smoke', E)).toThrow(/has seed/);
    expect(() => loadStage(dir, 'smoke', { commit: 'c'.repeat(40) })).toThrow(/manifest version or commit/);
    expect(() => ensureManifest(dir, 'smoke', { commit: 'c'.repeat(40) })).toThrow(/differs/);
  });

  it('uses separate seed streams per stage and keeps confirmation seeds unused', () => {
    const seeds = ['smoke', 'pilot'].flatMap((s) => manifestJobs(s as 'smoke').map((j) => j.seed));
    expect(seeds.some((s) => s.includes('confirm'))).toBe(false);
    expect(manifestJobs('pilot')).toHaveLength(24 * 200 + 23 * 150 + 4 * 100);
    expect(manifestJobs('pilot').every((j) => j.seed.startsWith('p3v2dev|'))).toBe(true);
    // Targets: 51 cells × 10 groups, plus 10 clean groups for each of the 6 contamination cells.
    expect(manifestJobs('targets')).toHaveLength(51 * 10 + 6 * 10);
  });

  it('resumes a shard without repeating completed jobs', () => {
    const dir = tmp();
    const a = runShard('smoke', 0, 400, dir, E, { maxJobs: 1 });
    expect(a).toMatchObject({ total: 1, previouslyDone: 0, ran: 1, repaired: false });
    const before = readFileSync(checkpointFile(dir, 'smoke', 0, 400), 'utf8');
    const b = runShard('smoke', 0, 400, dir, E);
    expect(b).toMatchObject({ total: 1, previouslyDone: 1, ran: 0 });
    expect(readFileSync(checkpointFile(dir, 'smoke', 0, 400), 'utf8')).toBe(before);
    const rec = decodeLine(before.trim());
    expect(rec.id).toBe(manifestJobs('smoke')[0]!.id);
    const tests = (rec.record as { tests: Record<string, Record<DomainId, Rec>> }).tests;
    expect(Object.keys(tests).sort()).toEqual(['C2:M1:model_complete', 'OLS:M1:model_complete', 'W:M0:common_complete', 'W:M1:common_complete', 'W:M1:model_complete', 'W:M2:common_complete']);
  }, 120000);
});

// ---------------------------------------------------------------------------------------------

const cellP: P3Cell = { scenario: 'P-null', days: 120, phi: 0.3, missing: 'none' };
const zeroTarget: UnitTarget = { value: 0, se: 0, kind: 'observational', analyticZero: true, structural: 0, observed: 0, observedSe: 0.001, numericCheck: 0.001 };
const ok = (p: number, est = 0.1, ci95: [number, number] = [-0.2, 0.4]): Rec => [0, 119, est, 0.1, -0.1, 0.3, ci95[0], ci95[1], p, '', 1, 0.05, 0.2, 0.3];
const refused = (): Rec => [1, 119, NaN, NaN, NaN, NaN, NaN, NaN, NaN, 'exposure_leverage_concentrated', -1, 0.6, NaN, NaN];

describe('refusal-aware measures', () => {
  it('Wilson intervals never have zero width', () => {
    const [lo, hi] = wilson(0, 200);
    expect(lo).toBeCloseTo(0, 10);
    expect(hi).toBeCloseTo(0.01884, 4);
    expect(wilson(10, 200)[0]).toBeCloseTo(0.02743, 4);
    expect(upperVerdict(wilson(0, 200), 0.065, 200)).toBe('pass');
    expect(upperVerdict(wilson(0, 50), 0.065, 50)).toBe('insufficient data');
    expect(lowerVerdict(wilson(190, 200), 0.93, 200)).toBe('inconclusive');
  });

  it('a method that refuses most datasets cannot pass by refusing', () => {
    const recs = [...Array.from({ length: 20 }, () => ok(0.5)), ...Array.from({ length: 180 }, refused)];
    const s = unitStats(cellP, 'W:M1:model_complete', 'reaction', recs, 30, zeroTarget);
    expect(s.m).toBe(20);
    expect(s.v.condRej05).toBe('insufficient data');
    expect(s.v.cov95).toBe('insufficient data');
    expect(s.v.uncondFa05).toBe('pass');
    expect(s.v.assess_a).toBe('fail');
    expect(s.reasons).toEqual({ exposure_leverage_concentrated: 180 });
  });

  it('counts refusals as no rejection unconditionally and as absent conditionally', () => {
    const recs = [...Array.from({ length: 30 }, () => ok(0.01)), ...Array.from({ length: 120 }, () => ok(0.5)), ...Array.from({ length: 50 }, refused)];
    const s = unitStats(cellP, 'W:M1:model_complete', 'reaction', recs, 30, zeroTarget);
    expect(s.condRej05).toBeCloseTo(30 / 150, 12);
    expect(s.uncondFa05).toBeCloseTo(30 / 200, 12);
    expect(s.v.condRej05).toBe('fail');
  });

  it('applies a larger minimum afterwards as an insufficient-sample refusal', () => {
    const recs = Array.from({ length: 200 }, (_, i) => (i < 100 ? ok(0.5) : ([...ok(0.5)] as Rec).map((v, j) => (j === 1 ? 50 : v)) as Rec));
    const s = unitStats(cellP, 'W:M1:model_complete', 'reaction', recs, 60, zeroTarget);
    expect(s.m).toBe(100);
    expect(s.reasons).toEqual({ insufficient_aligned_observations: 100 });
  });

  it('counts an interval failure as non-coverage', () => {
    const noInterval = (): Rec => [0, 119, 0.1, 0.1, NaN, NaN, NaN, NaN, 0.5, 'interval_bootstrap_failure', -1, 0.05, 0.2, 0.3];
    const s = unitStats(cellP, 'W:M1:model_complete', 'reaction', [...Array.from({ length: 150 }, () => ok(0.5)), ...Array.from({ length: 50 }, noInterval)], 30, zeroTarget);
    expect(s.cov95).toBeCloseTo(0.75, 12);
    expect(s.intervalFailures).toBe(50);
    expect(s.disagreement).toBe(0);
  });

  it('marks coverage and bias as target imprecise when the target SE exceeds 0.1 × empirical SE', () => {
    const recs = Array.from({ length: 200 }, (_, i) => ok(0.5, 0.25 + 0.01 * ((i % 11) - 5)));
    const t: UnitTarget = { ...zeroTarget, value: 0.25, se: 0.01, analyticZero: false, numericCheck: null };
    const s = unitStats({ ...cellP, scenario: 'P-effect' }, 'W:M1:model_complete', 'reaction', recs, 30, t);
    expect(s.targetImprecise).toBe(true);
    expect(s.v.cov95).toBe('target imprecise');
    expect(s.v.bias).toBe('target imprecise');
  });
});

describe('family measures', () => {
  it('complete-null FDR equals FWER with a Wilson interval; BY is never more liberal than BH', () => {
    const reps = Array.from({ length: 200 }, (_, i) => Object.fromEntries(DOMAIN_IDS.map((k, j) => [k, ok(i < 10 && j === 0 ? 0.001 : 0.5)])) as Record<DomainId, Rec>);
    const f = familyStats(cellP, 'W:M1:model_complete', reps, 30);
    expect(f.completeNull).toBe(true);
    expect(f.bh.fdr).toBeCloseTo(0.05, 12);
    expect(f.bh.ci).toEqual(wilson(10, 200));
    expect(f.by.fdr).toBeLessThanOrEqual(f.bh.fdr);
    expect(f.bh.verdict).toBe('pass');
  });

  it('partial null with no false discovery uses [0, Wilson upper]', () => {
    const cell: P3Cell = { scenario: 'P-effect', days: 120, phi: 0.3, missing: 'none' };
    const reps = Array.from({ length: 200 }, () => ({ reaction: ok(0.001), attention: ok(0.6), working_memory: ok(0.002), processing_speed: ok(0.7) }));
    const f = familyStats(cell, 'W:M1:model_complete', reps, 30);
    expect(f.completeNull).toBe(false);
    expect(f.bh.ci).toEqual([0, wilson(0, 200)[1]]);
    expect(f.bh.verdict).toBe('pass');
    expect(f.bh.found).toBe(1);
    expect(cellKey(f.cell)).toBe('P-effect|d120|phi0.3|none');
  });

  it('needs at least 100 replications for an FDR verdict', () => {
    const reps = Array.from({ length: 99 }, () => Object.fromEntries(DOMAIN_IDS.map((k) => [k, ok(0.001)])) as Record<DomainId, Rec>);
    expect(familyStats(cellP, 'W:M1:model_complete', reps, 30).bh.verdict).toBe('insufficient data');
  });
});
