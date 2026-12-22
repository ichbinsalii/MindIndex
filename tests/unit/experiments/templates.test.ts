import { planExperiment } from '@/core/experiments';
import { addDays } from '@/core/scoring-engine';
import { loggedDatesFor } from '@/features/experiments/templates';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';

const today = '2026-12-14';
const log = (offset: number, values: Partial<LifestyleLog>): LifestyleLog => {
  const date = addDays(today, offset)!;
  return { ...emptyLog(date, `${date}T20:00:00.000Z`), ...values };
};

describe('days that describe the time before a plan', () => {
  const logs = [
    ...[-6, -5, -4, -3].map((d) => log(d, { shortVideoMin: 0 })),
    log(-2, { sleepHours: 7 }),
    log(-1, {}),
  ];

  it('counts the habit’s own measure, a real zero included', () => {
    expect(loggedDatesFor('less_short_video', logs)).toHaveLength(4);
    expect(loggedDatesFor('consistent_sleep', logs)).toEqual([addDays(today, -2)]);
  });

  it('counts any logged day for a habit without a measure, but not an empty record', () => {
    expect(loggedDatesFor('more_reading', logs)).toHaveLength(5);
    expect(loggedDatesFor(null, logs)).toHaveLength(5);
  });

  it('starts today only with five such days', () => {
    expect(planExperiment(today, 14, loggedDatesFor('less_short_video', logs)).startsNow).toBe(false);
    expect(planExperiment(today, 14, loggedDatesFor('more_reading', logs)).startsNow).toBe(true);
  });
});
