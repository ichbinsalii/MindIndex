import { hasDailyLog } from '@/features/rhythm/checkin';
import { DAILY_LOG_KEYS, emptyLog } from '@/types/lifestyle';

const blank = () => emptyLog('2026-12-16', '2026-12-16T08:00:00.000Z');

describe('hasDailyLog', () => {
  it('returns false for missing and empty rows', () => {
    expect(hasDailyLog(null)).toBe(false);
    expect(hasDailyLog(undefined)).toBe(false);
    expect(hasDailyLog(blank())).toBe(false);
  });

  it('does not count energy or mood, including a zero check-in', () => {
    expect(hasDailyLog({ ...blank(), energy: 0 })).toBe(false);
    expect(hasDailyLog({ ...blank(), mood: 8 })).toBe(false);
    expect(hasDailyLog({ ...blank(), energy: 7, mood: 0 })).toBe(false);
  });

  it('ignores retired fields and legacy ratings', () => {
    const log = blank();
    log.activityMin = 30;
    log.caffeineCups = 2;
    log.longVideoMin = 0;
    log.legacyRatings.sleepQuality = 5;
    log.legacyRatings.stress = 3;
    expect(hasDailyLog(log)).toBe(false);
  });

  it.each([...DAILY_LOG_KEYS])('counts %s alone, including zero', (key) => {
    const log = blank();
    log[key] = 0;
    expect(hasDailyLog(log)).toBe(true);
    log[key] = 1;
    expect(hasDailyLog(log)).toBe(true);
    log[key] = null;
    expect(hasDailyLog(log)).toBe(false);
  });

  it('returns to missing when the last daily field is cleared', () => {
    const log = { ...blank(), energy: 5, mood: 6 };
    log.sleepQuality = 7;
    log.screenTimeMin = 0;
    log.sleepQuality = null;
    expect(hasDailyLog(log)).toBe(true);
    log.screenTimeMin = null;
    expect(hasDailyLog(log)).toBe(false);
  });
});
