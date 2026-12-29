import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { personalMilestones } from '@/features/analytics/milestones';
import { generateDemo } from '@/features/demo/generateDemo';

describe('personalMilestones', () => {
  const today = '2026-12-14';
  const { sessions } = generateDemo(today);
  const a = buildAnalytics(sessions, today, []);

  it('derives dated, ordered milestones from the data', () => {
    const m = personalMilestones(a, sessions);
    const ids = m.map((x) => x.id);
    expect(ids).toContain('first_session');
    // Set on the first day on which every task had a finished baseline behind it.
    const scoredFrom = Object.values(a.tasks).map((task) => task.dailyScores.find((d) => d.score !== null)!.date);
    expect(m.find((x) => x.id === 'baseline_set')!.date).toBe([...scoredFrom].sort().at(-1));
    expect(personalMilestones(buildAnalytics(sessions.filter((s) => s.assessmentId !== 'symbol_match'), today, []), sessions).map((x) => x.id))
      .not.toContain('baseline_set');
    expect(ids).toContain('days_7');
    expect([...m].map((x) => x.date)).toEqual([...m].map((x) => x.date).sort());
    const first = m.find((x) => x.id === 'first_session')!.date;
    expect(m.find((x) => x.id === 'days_7')!.date >= first).toBe(true);
  });

  it('counts cumulative check-in days, so a gap delays but never resets a milestone', () => {
    const days = [...new Set(sessions.map((s) => s.localDate))].sort();
    const dropped = days[2]!;
    const m = personalMilestones(a, sessions.filter((s) => s.localDate !== dropped));
    // With one day removed the 7th check-in day is the 8th calendar entry, not a reset.
    expect(m.find((x) => x.id === 'days_7')!.date).toBe(days[7]);
  });

  it('is empty without sessions', () => {
    expect(personalMilestones(buildAnalytics([], today, []), [])).toEqual([]);
  });
});

describe('buildAnalytics — learning-trend tasks', () => {
  const today = '2026-12-14';
  const { sessions } = generateDemo(today);
  const a = buildAnalytics(sessions, today, []);

  it('lists exactly the tasks whose baseline reports a learning trend', () => {
    for (const [id, task] of Object.entries(a.tasks)) {
      const b = task.baselines[a.mainLength];
      const flagged = b.status !== 'calibrating' && b.learningTrend !== 'none';
      expect(a.learningTrendTasks.includes(id as never)).toBe(flagged);
    }
  });

  it('is empty while calibrating', () => {
    expect(buildAnalytics([], today, []).learningTrendTasks).toEqual([]);
  });
});
