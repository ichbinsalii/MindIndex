/**
 * Phase 6 session 6: unit tests of the primary randomized analysis and the opt-in runner of Check 11
 * (docs/phase6/EXPLORATORY_S6_PLAN.md). Research only.
 *
 *   P6_S6=check11 P6_STAGE=<p6smoke|p6dev> P6_BLOCKS=<n> P6_SHARD=<k>/<n> P6_CPU_MIN=<limit of this process> P6_OUT=<dir> \
 *   P6_COMMIT=<sha> npx jest tests/research/phase6/p6-checks-s6.test.ts --runInBand -t 'phase 6 s6 shard'
 *
 * Same file format and CPU accounting as the session 5 runner: one JSON line per block, whole-process CPU, never resumed.
 */
import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { mulberry32 } from '@/core/statistics';
import { A4_HORIZONS, runA4 } from '../../helpers/p6/checks5';
import { CHECK11_CELLS, CHECKS6_VERSION, reductionOf, runA4Primary } from '../../helpers/p6/checks6';
import { olsFit } from '../../helpers/p6/estimators';
import { simulateP6, type P6Cell } from '../../helpers/p6/generatorV3';
import { drawAssignment } from '../../helpers/p6/randomized';
import { assignmentEffect, forwardFilter } from '../../helpers/p6/randomizedPrimary';

const t = [1, 2, 4, 5, 6, 9, 10, 11, 12, 15, 16, 18, 19, 20, 21, 23, 24, 25, 27, 28, 30, 31, 33, 34, 35];
const Z = [t.map(() => 1), t.map((d) => Math.log(1 + d)), t.map((d) => d / 100)];
const rand = mulberry32(11);
const y = t.map(() => rand() * 2 - 1);
const a = new Uint8Array(t.map(() => (rand() < 0.5 ? 1 : 0)));
const draws = (B: number, seed: number) => {
  const g = mulberry32(seed);
  return Array.from({ length: B }, () => {
    const x = new Uint8Array(t.length);
    drawAssignment({ p: 0.5 }, t.length, g, x);
    return x;
  });
};

describe('forward filter', () => {
  it('whitens the working covariance: F Ω F′ is diagonal, F is lower triangular with unit diagonal', () => {
    const psi = 0.7;
    const q = 0.6;
    const f = forwardFilter(t, psi, q);
    const n = t.length;
    const F = Array.from({ length: n }, (_, j) => f(t.map((_v, i) => (i === j ? 1 : 0)))); // F[j] = column j
    for (let i = 0; i < n; i++) {
      expect(F[i]![i]).toBeCloseTo(1, 12);
      for (let j = i + 1; j < n; j++) expect(F[j]![i]).toBe(0);
    }
    const O = (i: number, j: number) => (i === j ? 1 : q * psi ** Math.abs((t[i] as number) - (t[j] as number)));
    for (let i = 0; i < n; i += 3)
      for (let j = 0; j < i; j += 2) {
        let s = 0;
        for (let p = 0; p < n; p++) for (let r = 0; r < n; r++) s += (F[p]![i] as number) * O(p, r) * (F[r]![j] as number);
        expect(s).toBeCloseTo(0, 10);
      }
  });

  it('is the identity without a working correlation', () => {
    expect([...forwardFilter(t, 0.5, 0)(y)]).toEqual(y);
  });
});

describe('assignment effect: estimate, test and interval', () => {
  const none = forwardFilter(t, 0, 0);
  const fwd = forwardFilter(t, 0.8, 0.7);
  const reds = draws(199, 3);

  it('with F = I the estimate is the regression coefficient (assigned minus not assigned) and the SE is HC2', () => {
    const f = olsFit([...Z, [...a]], y, 3)!;
    const r = assignmentEffect(y, a, Z, none, reds);
    expect(r.est).toBeCloseTo(f.beta[3] as number, 10);
    // Adding an effect of −0.5 on assigned days moves the estimate by −0.5.
    expect(assignmentEffect(y.map((v, i) => v - 0.5 * (a[i] as number)), a, Z, none, reds).est).toBeCloseTo(r.est - 0.5, 10);
  });

  it('both estimators are equivariant: a constant effect δ moves the estimate and both limits by δ', () => {
    for (const filter of [none, fwd]) {
      const r = assignmentEffect(y, a, Z, filter, reds);
      const s = assignmentEffect(y.map((v, i) => v + 0.8 * (a[i] as number)), a, Z, filter, reds);
      expect(s.est - r.est).toBeCloseTo(0.8, 9);
      expect(s.lo - r.lo).toBeCloseTo(0.8, 9);
      expect(s.hi - r.hi).toBeCloseTo(0.8, 9);
      expect(s.se).toBeCloseTo(r.se, 9);
    }
  });

  it('the interval is the set of effects the test does not reject, and it agrees with the test at zero', () => {
    for (const filter of [none, fwd])
      for (const delta of [0, 0.3, -0.6, 1.2]) {
        const v = y.map((x, i) => x + delta * (a[i] as number));
        const r = assignmentEffect(v, a, Z, filter, reds);
        expect(r.lo).toBeLessThan(r.est);
        expect(r.hi).toBeGreaterThan(r.est);
        expect(r.p <= 0.05).toBe(r.lo > 0 || r.hi < 0);
        for (const [tau, inside] of [[r.lo + 1e-6, true], [r.lo - 1e-6, false], [r.hi - 1e-6, true], [r.hi + 1e-6, false]] as const) {
          const p = assignmentEffect(v.map((x, i) => x - tau * (a[i] as number)), a, Z, filter, reds).p;
          expect(p > 0.05).toBe(inside);
        }
      }
  });

  it('carryover from an older assignment does not move the forward estimate on average', () => {
    // Noise-free outcome: effect 1 of yesterday's and 0.5 of the assignment before that.
    const n = 80;
    const days = Array.from({ length: n }, (_, i) => i + 2);
    const Zd = [days.map(() => 1), days.map((d) => Math.log(1 + d)), days.map((d) => d / 100)];
    const f = forwardFilter(days, 0.8, 0.8);
    const g = mulberry32(7);
    let s = 0;
    const R = 400;
    for (let r = 0; r < R; r++) {
      const full = new Uint8Array(n + 2);
      drawAssignment({ p: 0.5 }, n + 2, g, full);
      const lag1 = new Uint8Array(days.map((d) => full[d - 1] as number));
      s += assignmentEffect(days.map((d) => (full[d - 1] as number) + 0.5 * (full[d - 2] as number)), lag1, Zd, f, []).est;
    }
    expect(s / R).toBeGreaterThan(0.97);
    expect(s / R).toBeLessThan(1.03);
  });
});

describe('Check 11 job', () => {
  const zero = CHECK11_CELLS.find((c) => c.id === 'E0.4-dailyzero')!;

  it('regenerates the Check 9 datasets: same rows, OLS estimate and OLS p-value', () => {
    for (const c of CHECK11_CELLS.filter((_, i) => i % 3 === 0)) {
      const old = runA4('p6smoke', c, 1);
      const now = runA4Primary('p6smoke', c, 1);
      A4_HORIZONS.forEach((_, h) => {
        expect(now[h]![0]).toBe(old[h]![0]);
        for (let d = 0; d < 4; d++) {
          expect(now[h]![2 + 12 * d]).toBeCloseTo(old[h]![4 + 4 * d] as number, 5);
          expect(now[h]![3 + 12 * d]).toBe(old[h]![5 + 4 * d]);
        }
      });
    }
  });

  it('the reduction of a day equals the difference between the exposure paths with and without the assignment', () => {
    for (const id of ['E0.4-dailyzero', 'E0.4-daily30']) {
      const c = CHECK11_CELLS.find((x) => x.id === id)!;
      const cell: P6Cell = c.cell;
      const on = simulateP6(cell, 'p6smoke|check11|x', { latent: true });
      const off = simulateP6({ ...cell, assignment: { p: 0.5, shiftMin: 0 } }, 'p6smoke|check11|x', { latent: true });
      expect(off.assignment).toEqual(on.assignment);
      on.assignment!.forEach((v, d) => {
        const free = off.latent!.xTrue[d] as number;
        expect(on.latent!.xTrue[d]).toBeCloseTo(v ? free - reductionOf(free, cell.assignment!) : free, 9);
      });
    }
    expect(reductionOf(20, { p: 0.5, shiftMin: 30 })).toBe(20);
    expect(reductionOf(50, { p: 0.5, shiftMin: 30 })).toBe(30);
    expect(reductionOf(50, { ...zero.cell.assignment!, adherence: 0.7 })).toBeCloseTo(35, 12);
  });
});

const run = process.env.P6_S6 === 'check11' ? describe : describe.skip;

run('phase 6 s6 run', () => {
  it(
    'phase 6 s6 shard',
    () => {
      const commit = process.env.P6_COMMIT ?? '';
      if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('P6_COMMIT must be the full code commit');
      const outDir = process.env.P6_OUT ?? '';
      if (!outDir) throw new Error('P6_OUT is required');
      const stage = process.env.P6_STAGE;
      if (stage !== 'p6dev' && stage !== 'p6smoke') throw new Error('P6_STAGE must be p6dev or p6smoke');
      const blocks = Number(process.env.P6_BLOCKS);
      if (!Number.isInteger(blocks) || blocks < 1 || blocks > 600) throw new Error('P6_BLOCKS must be 1 to 600 (the Check 9 datasets)');
      const limit = Number(process.env.P6_CPU_MIN);
      if (!(limit > 0 && limit <= 30)) throw new Error('P6_CPU_MIN must be in (0, 30]');
      const [k, n] = (process.env.P6_SHARD ?? '').split('/').map(Number) as [number, number];
      if (!Number.isInteger(k) || !Number.isInteger(n) || n < 1 || k < 0 || k >= n) throw new Error('bad P6_SHARD');
      mkdirSync(outDir, { recursive: true });
      const file = join(outDir, `check11-${stage}-shard${k}of${n}.jsonl`);
      if (existsSync(file)) throw new Error(`${file} exists; a run is never resumed or overwritten`);
      const cpuMs = () => {
        const u = process.cpuUsage();
        return (u.user + u.system) / 1000;
      };
      const startCpu = cpuMs();
      let done = 0;
      let stopped = false;
      for (let b = k; b < blocks; b += n) {
        if (cpuMs() / 60000 >= limit) {
          stopped = true;
          break;
        }
        appendFileSync(file, `${JSON.stringify({ block: b, cells: CHECK11_CELLS.map((c) => [c.id, runA4Primary(stage, c, b)]) })}\n`);
        done++;
      }
      appendFileSync(
        file,
        `${JSON.stringify({ end: true, check: 'check11', stage, version: CHECKS6_VERSION, commit, shard: `${k}/${n}`, plannedBlocks: blocks, blocksDone: done, stoppedByCpuLimit: stopped, cpuLimitMin: limit, startupCpuMs: Math.round(startCpu), cpuMs: Math.round(cpuMs()) })}\n`,
      );
    },
    3 * 3600 * 1000,
  );
});
