/**
 * Validation report for the demo dataset. Silent unless asked:
 *   DEMO_REPORT=1 npx jest tests/unit/demo/demo-report.test.ts          default seed, full metrics
 *   DEMO_REPORT_SEEDS=200 npx jest tests/unit/demo/demo-report.test.ts  distribution over seeds 1..N
 * The sweep shows what the simulation assumptions produce in general, so the default seed can be
 * compared against it instead of being chosen for its findings.
 */
import { TASKS } from '@/core/assessment-engine/registry';
import { DEMO_DAYS, generateDemo } from '@/features/demo/generateDemo';
import { addDays } from '@/utils/time';

import { DEMO_TASK_SD, demoMetrics, practiceContribution } from '../../helpers/demoMetrics';

const today = '2026-12-18';
const quantiles = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const q = (p: number) => Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))]! * 100) / 100;
  return { p05: q(0.05), p25: q(0.25), median: q(0.5), p75: q(0.75), p95: q(0.95) };
};

it('computes the demo validation report', () => {
  const data = generateDemo(today);
  const metrics = demoMetrics({ today, days: DEMO_DAYS, ...data });
  expect(metrics.coverage.days).toBe(DEMO_DAYS);
  if (process.env.DEMO_REPORT === '1') {
    // eslint-disable-next-line no-console
    console.log(JSON.stringify({ ...metrics, practiceContributionSd: practiceContribution(data) }, null, 1));
  }
});

const seeds = Number(process.env.DEMO_REPORT_SEEDS ?? 0);
(seeds > 0 ? it : it.skip)('summarises the simulation over many seeds', () => {
  const rows = Array.from({ length: seeds }, (_, i) => {
    const data = generateDemo(today, DEMO_DAYS, { seed: i + 1 });
    const m = demoMetrics({ today, days: DEMO_DAYS, ...data });
    const e = m.experiment!;
    const exp = data.simulation.filter((d) => d.phase === 'experiment');
    const sv = (phase: string) => {
      const xs = data.simulation.filter((d) => d.phase === phase).map((d) => d.shortVideoMin);
      return xs.reduce((a, b) => a + b, 0) / xs.length;
    };
    const practice = practiceContribution(data);
    // Simulated effect of full vs no adherence on task results, from the next morning onwards
    // (same random draws in both runs), in task-SD units: the "truth" the demo can show at best.
    const yes = generateDemo(today, DEMO_DAYS, { seed: i + 1, forceAdherence: 'yes' });
    const no = generateDemo(today, DEMO_DAYS, { seed: i + 1, forceAdherence: 'no' });
    const lo = addDays(data.experiment!.startDate, 1);
    const hi = addDays(data.experiment!.endDate, 1);
    const diffs: number[] = [];
    for (const s of yes.sessions) {
      if (s.localDate < lo || s.localDate > hi) continue;
      const o = no.sessions.find((x) => x.id === s.id)!;
      const key = TASKS[s.assessmentId].primaryMetric;
      const sign = TASKS[s.assessmentId].higherIsBetter ? 1 : -1;
      diffs.push((sign * (s.metrics[key]! - o.metrics[key]!)) / DEMO_TASK_SD[s.assessmentId]);
    }
    return {
      insufficient: 'differenceZ' in e.overall ? 0 : 1,
      simulatedEffectSd: diffs.reduce((a, b) => a + b, 0) / diffs.length,
      overallDiffZ: 'differenceZ' in e.overall ? e.overall.differenceZ! : NaN,
      overallP: 'p' in e.overall ? e.overall.p! : NaN,
      practiceMaxSd: Math.max(...Object.values(practice).map(Math.abs)),
      actualYes: exp.filter((d) => d.actualAdherence === 'yes').length / exp.length,
      actualNo: exp.filter((d) => d.actualAdherence === 'no').length / exp.length,
      svCutMin: sv('reference') - sv('experiment'),
      reportable: m.reportable.length,
      maxAbsLogLog: Math.abs(m.maxAbsLogLog.rho ?? 0),
      assessmentMissing: m.coverage.assessmentMissingRate!,
      logMissing: m.coverage.logMissingRate!,
      logOnly: m.coverage.logOnly,
      assessmentOnly: m.coverage.assessmentOnly,
      sleepRtRho: m.rawLogTask.sleepHours!.reaction_time ?? NaN,
      stressRtRho: m.rawLogTask.stress!.reaction_time ?? NaN,
      learningTrend: m.learningTrendTasks.length,
    };
  });
  const keys = Object.keys(rows[0]!) as (keyof (typeof rows)[number])[];
  const summary = Object.fromEntries(keys.map((k) => [k, quantiles(rows.map((r) => r[k]).filter(Number.isFinite))]));
  const share = (f: (r: (typeof rows)[number]) => boolean) => Math.round((rows.filter(f).length / rows.length) * 1000) / 1000;
  // eslint-disable-next-line no-console
  console.log(JSON.stringify({
    seeds,
    summary,
    shareOverallP05: share((r) => r.overallP < 0.05),
    shareOverallImproved: share((r) => r.overallDiffZ > 0),
    shareAnyReportable: share((r) => r.reportable > 0),
    shareInsufficientComparison: share((r) => r.insufficient === 1),
  }, null, 1));
});
