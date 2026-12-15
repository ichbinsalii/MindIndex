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
