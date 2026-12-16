import { DURATION_CEILING, durationRange, type DurationValues } from '@/core/lifestyle/durationLimits';

const empty: DurationValues = { sleep: null, screen: null, shortVideo: null, work: null };

describe('durationRange', () => {
  it('keeps the fixed ceilings when nothing else is recorded', () => {
    expect(durationRange('sleep', empty, 30)).toMatchObject({ min: 0, max: DURATION_CEILING.sleep, maxBy: 'ceiling', minBy: 'none' });
    expect(durationRange('screen', empty, 30)).toMatchObject({ min: 0, max: DURATION_CEILING.screen });
    expect(durationRange('shortVideo', empty, 15)).toMatchObject({ min: 0, max: DURATION_CEILING.shortVideo });
    expect(durationRange('work', empty, 30)).toMatchObject({ min: 0, max: DURATION_CEILING.work });
  });

  it('limits waking-hour fields to 24 h minus sleep, rounded down to the step', () => {
    const v = { ...empty, sleep: 10 * 60 };
    expect(durationRange('screen', v, 30)).toMatchObject({ max: 14 * 60, maxBy: 'day' });
    expect(durationRange('work', v, 30).max).toBe(14 * 60);
    expect(durationRange('shortVideo', v, 15).max).toBe(12 * 60);
    expect(durationRange('screen', { ...empty, sleep: 7 * 60 + 15 }, 30).max).toBe(16 * 60 + 30);
  });

  it('lets screen time and study overlap instead of capping their sum', () => {
    const v = { ...empty, sleep: 8 * 60, screen: 12 * 60 };
    expect(durationRange('work', v, 30).max).toBe(16 * 60);
  });

  it('keeps short-form video within screen time in both directions', () => {
    expect(durationRange('shortVideo', { ...empty, screen: 90 }, 15)).toMatchObject({ min: 0, max: 90, maxBy: 'screen' });
    expect(durationRange('shortVideo', { ...empty, sleep: 20 * 60, screen: 10 * 60 }, 15)).toMatchObject({ max: 240, maxBy: 'day' });
    expect(durationRange('screen', { ...empty, shortVideo: 100 }, 30)).toMatchObject({ min: 120, max: DURATION_CEILING.screen, minBy: 'shortVideo' });
    expect(durationRange('shortVideo', { ...empty, screen: 0 }, 15).max).toBe(0);
  });

  it('limits sleep by the longest waking-hour field', () => {
    const v = { ...empty, screen: 13 * 60, work: 4 * 60, shortVideo: 60 };
    expect(durationRange('sleep', v, 30).max).toBe(11 * 60);
    expect(durationRange('sleep', { ...empty, work: 5 * 60 }, 30).max).toBe(DURATION_CEILING.sleep);
  });

  it('zero is a recorded value and still bounds the others', () => {
    expect(durationRange('screen', { ...empty, sleep: 0 }, 30).max).toBe(DURATION_CEILING.screen);
    expect(durationRange('shortVideo', { ...empty, screen: 0 }, 15)).toMatchObject({ min: 0, max: 0 });
  });

  it('never returns a minimum above the maximum for inconsistent stored data', () => {
    const v = { ...empty, sleep: 22 * 60, shortVideo: 5 * 60 };
    const range = durationRange('screen', v, 30);
    expect(range.min).toBeLessThanOrEqual(range.max);
    expect(range.max).toBe(120);
  });
});
