import { addDays } from '@/core/scoring-engine';
import { buildExperimentView } from '@/features/experiments/buildExperimentView';

const today = '2026-12-14';

describe('buildExperimentView', () => {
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

  const days = [
    { experimentId: 'x', date: addDays(today, -20)!, adherence: 'yes' as const },
    { experimentId: 'x', date: addDays(today, -19)!, adherence: 'partly' as const },
    { experimentId: 'x', date: addDays(today, -7)!, adherence: 'no' as const },
  ];

  it('shows the state of the plan and the days it was kept, and no result of a task (D-067)', () => {
    expect(buildExperimentView(exp, days, today)).toEqual({
      progress: { phase: 'finished', day: null, total: 14, daysUntilStart: null },
      endDate: exp.endDate,
      shownEnd: exp.endDate,
      begun: true,
      adherence: { yes: 1, partly: 1, no: 1, elapsed: 14, logged: 3 },
      todayAdherence: null,
    });
  });

  it('ends a stopped plan on the day it was stopped', () => {
    const at = (offset: number) => new Date(`${addDays(today, offset)}T12:00:00`).toISOString();
    const stopped = { ...exp, status: 'cancelled' as const, endedAtUtc: at(-18) };
    expect(buildExperimentView(stopped, days, today)).toMatchObject({
      endDate: addDays(today, -18), shownEnd: addDays(today, -18), begun: true, adherence: { yes: 1, partly: 1, no: 0, elapsed: 3, logged: 2 },
    });
    expect(buildExperimentView({ ...stopped, endedAtUtc: at(-25) }, [], today)).toMatchObject({ begun: false, shownEnd: exp.endDate, adherence: { elapsed: 0 } });
    // An older record without a readable time keeps its planned end.
    for (const endedAtUtc of [null, 'x']) expect(buildExperimentView({ ...stopped, endedAtUtc }, days, today).endDate).toBe(exp.endDate);
  });

  it('finds the note of today', () => {
    expect(buildExperimentView(exp, days, addDays(today, -19)!).todayAdherence).toBe('partly');
  });
});
