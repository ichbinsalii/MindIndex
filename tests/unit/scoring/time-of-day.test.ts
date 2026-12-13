import { hourDistance, timeOfDayContext, typicalHour } from '@/core/scoring-engine';

describe('time of day', () => {
  it('measures circular hour distance', () => {
    expect(hourDistance(23, 1)).toBe(2);
    expect(hourDistance(9, 21)).toBe(12);
    expect(hourDistance(5, 5)).toBe(0);
  });

  it('finds a typical hour across midnight', () => {
    expect(typicalHour([23, 0, 1, 0, 23])).toBe(0);
    expect(typicalHour([8, 9, 9, 10, 20])).toBe(9);
    expect(typicalHour([])).toBeNull();
  });

  it('needs enough history, then flags sessions ≥ 4 h from the usual hour', () => {
    expect(timeOfDayContext([9, 9, 10], 21)).toEqual({ status: 'insufficient', n: 3, required: 5 });
    const usual = [8, 9, 9, 10, 9];
    expect(timeOfDayContext(usual, 11)).toMatchObject({ status: 'ok', typicalHour: 9, unusual: false });
    expect(timeOfDayContext(usual, 13)).toMatchObject({ status: 'ok', distanceHours: 4, unusual: true });
  });

  it('ignores invalid hours', () => {
    expect(timeOfDayContext([9, 9, 9, 9, 24, -1, 9.5], 9)).toEqual({ status: 'insufficient', n: 4, required: 5 });
  });
});
