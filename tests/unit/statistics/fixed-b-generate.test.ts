/**
 * Opt-in generator for src/core/statistics/fixed-b-table.ts:
 *   FIXED_B_GENERATE=1 npx jest tests/unit/statistics/fixed-b-generate.test.ts
 * Simulates the null distribution of |t| for exactly the statistic the prototype uses
 * (both series detrended on the day number, standardized ranks, Bartlett calendar HAC with
 * L = b · n) on equally spaced independent Gaussian series of length N, and writes quantiles.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { linearResiduals, mulberry32 } from '@/core/statistics';
import { calendarHacSlope, standardizedRanks } from '@/core/statistics/dependent';

const run = process.env.FIXED_B_GENERATE === '1' ? it : it.skip;
const N = 200;
const REPS = 20_000;
const SEED = 20_261_219;
const B = [0.02, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5];
const PROBS = [0.5, 0.6, 0.7, 0.8, 0.85, 0.9, 0.925, 0.95, 0.975, 0.99, 0.995, 0.999];

function gauss(rand: () => number) {
  let u = 0;
  while (u === 0) u = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

run('writes the fixed-b quantile table', () => {
  const t = Array.from({ length: N }, (_, i) => i);
  const rand = mulberry32(SEED);
  const stats: number[][] = B.map(() => []);
  for (let r = 0; r < REPS; r++) {
    const x = t.map(() => gauss(rand));
    const y = t.map(() => gauss(rand));
    const u = standardizedRanks(linearResiduals(x, t)!)!;
    const v = standardizedRanks(linearResiduals(y, t)!)!;
    B.forEach((b, k) => {
      const h = calendarHacSlope(u, v, t, b * N);
      if (h) stats[k]!.push(Math.abs(h.t));
    });
  }
  const q = PROBS.map((p) =>
    B.map((_, k) => {
      const s = [...stats[k]!].sort((a, b) => a - b);
      const pos = p * (s.length - 1);
      const lo = Math.floor(pos);
      return +(s[lo]! + (pos - lo) * ((s[lo + 1] ?? s[lo]!) - s[lo]!)).toFixed(4);
    }),
  );
  const body = `/**
 * Quantiles of |t| under the null for the prototype's HAC statistic (Bartlett kernel, bandwidth
 * L = b · span), simulated by tests/unit/statistics/fixed-b-generate.test.ts.
 * Setting: N = ${N} equally spaced days, ${REPS} replications, seed ${SEED}; both series independent
 * Gaussian, detrended on the day number, then standardized ranks. These approximate the fixed-b
 * limiting distribution (Kiefer & Vogelsang, 2005) for this statistic; the Monte Carlo error of
 * the 0.999 quantile is large (about 20 exceedances). Regenerate rather than edit.
 */
export const FIXED_B_BARTLETT = {
  b: ${JSON.stringify(B)},
  probs: ${JSON.stringify(PROBS)},
  // quantiles[i][k]: the probs[i] quantile of |t| at b[k].
  quantiles: [
${q.map((row) => `    ${JSON.stringify(row)},`).join('\n')}
  ],
} as const;
`;
  writeFileSync(resolve(__dirname, '../../../src/core/statistics/fixed-b-table.ts'), body);
  console.log(body);
});
