import { emptyLog, type LifestyleLog } from '@/types/lifestyle';

import { compareWithYesterday, dataProgress, loggedDays } from './checkin';

const log = (date: string, patch: Partial<LifestyleLog>): LifestyleLog => ({ ...emptyLog(date, `${date}T20:00:00.000Z`), ...patch });

describe('daily check-in helpers', () => {
  it('compares absolute ratings with yesterday', () => {
    expect(compareWithYesterday(4, 3)).toBe('higher');
    expect(compareWithYesterday(2, 3)).toBe('lower');
    expect(compareWithYesterday(3, 3)).toBe('same');
    expect(compareWithYesterday(3, null)).toBeNull();
    expect(compareWithYesterday(null, 3)).toBeNull();
    expect(compareWithYesterday(0, 10)).toBe('lower');
    expect(compareWithYesterday(10, 0)).toBe('higher');
    expect(compareWithYesterday(0, 0)).toBe('same');
    for (const invalid of [-1, 11, 2.5, NaN, Infinity]) {
      expect(compareWithYesterday(invalid, 5)).toBeNull();
      expect(compareWithYesterday(5, invalid)).toBeNull();
    }
  });

  it('counts only days with a value, inside the window, without filling gaps', () => {
    const logs = [
      log('2026-12-15', { mood: 3 }),
      log('2026-12-14', {}),
      log('2026-12-12', { sleepHours: 7 }),
      log('2026-11-10', { stress: 2 }),
      log('2026-12-16', { stress: 2 }),
    ];
    expect(loggedDays(logs, '2026-12-15')).toBe(2);
  });

  it('moves from the one-week stage to the two-week stage and then disappears', () => {
    expect(dataProgress(0)).toEqual({ stage: 'early', done: 0, target: 7 });
    expect(dataProgress(6)).toEqual({ stage: 'early', done: 6, target: 7 });
    expect(dataProgress(7)).toEqual({ stage: 'pattern', done: 7, target: 14 });
    expect(dataProgress(14)).toBeNull();
  });
});

it('counts analytical dates independently of archived activity and preserves zero', () => {
  const old = log('2026-12-10', {});
  old.legacyRatings.energy = 4;
  old.legacyRatings.mood = 2;
  const current = log('2026-12-11', { energy: 0 });
  current.legacyRatings.energy = 5;

  expect(compareWithYesterday(current.energy, old.energy)).toBeNull();
  expect(loggedDays([
    old,
    current,
    current,
    log('2026-12-12', { activityMin: 30, caffeineCups: 2, longVideoMin: 45 }),
    log('2026-12-13', { mood: 4.5, stress: 11 }),
    log('2026-12-14', { sleepHours: 0 }),
    log('2026-12-15', { workHours: 0 }),
  ], '2026-12-15')).toBe(3);
});
