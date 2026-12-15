import { fromMinutes, suggestTestTime, testWindow, toMinutes } from './schedule';

describe('daily rhythm schedule', () => {
  it('suggests a test two hours after waking, on the half hour', () => {
    expect(suggestTestTime('07:00')).toBe('09:00');
    expect(suggestTestTime('06:40')).toBe('08:30');
    expect(suggestTestTime('06:50')).toBe('09:00');
  });

  it('keeps the suggestion inside the offered reminder hours', () => {
    expect(suggestTestTime('02:00')).toBe('06:00');
    expect(suggestTestTime('21:30')).toBe('22:00');
  });

  it('describes the 1 to 3 hour window, wrapping past midnight', () => {
    expect(testWindow('07:30')).toEqual({ from: '08:30', to: '10:30' });
    expect(testWindow('22:30')).toEqual({ from: '23:30', to: '01:30' });
  });

  it('parses and formats times defensively', () => {
    expect(toMinutes('7:05')).toBe(425);
    expect(toMinutes('nonsense')).toBe(540);
    expect(fromMinutes(-30)).toBe('23:30');
    expect(fromMinutes(1500)).toBe('01:00');
  });
});
