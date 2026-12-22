import { addDays } from '@/core/scoring-engine';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { generateDemo } from '@/features/demo/generateDemo';
import { buildExperimentView, zToPoints } from '@/features/experiments/buildExperimentView';

const today = '2026-12-14';

describe('buildExperimentView', () => {
  const { sessions } = generateDemo(today);
  const analytics = buildAnalytics(sessions, today, []);
  const exp = {
    id: 'x',
    kind: 'less_short_video',
    durationDays: 14,
    referenceStart: addDays(today, -34)!,
    startDate: addDays(today, -20)!,
    endDate: addDays(today, -7)!,
    status: 'completed' as const,
    createdAtUtc: '2026-11-10T09:00:00.000Z',
    endedAtUtc: null,
    ifThenPlan: null,
    setupDone: [],
    isDemo: true,
  };

  it('compares composite days inside each window only', () => {
    const v = buildExperimentView(exp, analytics, [], today);
    expect(v.progress.phase).toBe('finished');
    for (const d of v.overall.preDates) expect(d >= exp.referenceStart && d < exp.startDate).toBe(true);
    for (const d of v.overall.duringDates) expect(d >= exp.startDate && d <= exp.endDate).toBe(true);
    expect(v.domains).toHaveLength(4);
  });

  it('compares only days scored against an established baseline', () => {
    const first = analytics.composites.find((c) => c.established)!.date;
    const early = { ...exp, referenceStart: addDays(first, -7)!, startDate: addDays(first, 7)!, endDate: addDays(first, 20)! };
    const v = buildExperimentView(early, analytics, [], today);
    const expected = (from: string, to: string, established: boolean) => analytics.composites
      .filter((c) => c.composite.status === 'ok' && c.established === established && c.date >= from && c.date <= to)
      .map((c) => c.date);
    expect(v.overall.preDates[0]).toBe(first);
    expect(v.overall.preDates).toEqual(expected(first, addDays(early.startDate, -1)!, true));
    expect(v.leftOut).toBe(expected(early.referenceStart, early.endDate, false).length);
    expect(v.leftOut).toBeGreaterThan(0);
    for (const { analysis, domain } of v.domains) {
      const task = Object.values(analytics.tasks).find((x) => x.domain === domain)!;
      const frozen = new Set(task.dailyScores.filter((d) => d.established).map((d) => d.date));
      for (const d of [...analysis.preDates, ...analysis.duringDates]) expect(frozen.has(d)).toBe(true);
    }
  });

  it('leaves nothing out of the demo experiment', () => {
    const demo = generateDemo(today);
    const v = buildExperimentView(demo.experiment!, analytics, [], today);
    expect(v.leftOut).toBe(0);
    expect(v.overall.comparison.status).toBe('ok');
  });

  it('is deterministic', () => {
    const a = buildExperimentView(exp, analytics, [], today);
    const b = buildExperimentView(exp, buildAnalytics(sessions, today, []), [], today);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('converts z to MindIndex points', () => {
    expect(zToPoints(0.46)).toBe(5);
    expect(zToPoints(-1.04)).toBe(-10);
  });
});
