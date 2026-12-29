/**
 * Opt-in calibration report for the temporal prototype. Not run in CI:
 *   TEMPORAL_SIM=1 npx jest tests/unit/scoring/temporal-sim-report.test.ts
 * Prints rejection rates of the independence t approximation for one test at alpha 0.05 and
 * 0.10 under null and known effects, with autocorrelation and missing days.
 */
import {
  analyzeTemporalAssociations,
  SHORT_VIDEO_WINDOWS,
  type TemporalTest,
} from '@/core/scoring-engine/temporal-associations';

import { simulateDays } from '../../helpers/temporalSim';

const run = process.env.TEMPORAL_SIM === '1' ? it : it.skip;
const today = '2026-12-18';
const REPS = Number(process.env.TEMPORAL_SIM_REPS ?? 1000);

run('prints calibration of the independence t approximation', () => {
  const rows: Record<string, unknown>[] = [];
  for (const windowId of ['prev_day', 'prior_7_days']) {
    const window = SHORT_VIDEO_WINDOWS.find((w) => w.id === windowId)!;
    const family: TemporalTest[] = [{ exposure: 'shortVideoMin', window, domain: 'reaction' }];
    for (const phi of [0, 0.5, 0.8]) {
      for (const miss of [0, 0.25]) {
        for (const beta of [0, 0.3]) {
          for (const days of [30, 60]) {
            let tested = 0;
            let r05 = 0;
            let r10 = 0;
            for (let rep = 0; rep < REPS; rep++) {
              const data = simulateDays({
                days, seed: 1_000_003 * (rep + 1) + Math.round(phi * 10) * 7 + days, phiX: phi, phiY: phi, beta,
                effectWindow: { from: window.fromDaysBefore, to: window.toDaysBefore }, missX: miss, missY: miss, today,
              });
              const row = analyzeTemporalAssociations(data, today, undefined, family).rows[0]!;
              if (row.status !== 'tested') continue;
              tested++;
              if (row.p < 0.05) r05++;
              if (row.p < 0.1) r10++;
            }
            rows.push({ windowId, phi, miss, beta, days, tested, reject05: +(r05 / Math.max(1, tested)).toFixed(3), reject10: +(r10 / Math.max(1, tested)).toFixed(3) });
          }
        }
      }
    }
  }
  console.log(JSON.stringify(rows));
});
