import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { dailyCompletionTime } from '@/features/dashboard/dailyCompletion';
import { generateDemo } from '@/features/demo/generateDemo';
import type { StoredSession } from '@/services/database/repositories';

const today = '2026-12-16';
const source = generateDemo(today).sessions;

function battery(
  batteryId: string,
  hour: number,
  mode: 'daily' | 'full' | 'single' = 'daily',
): StoredSession[] {
  return BATTERY_ORDER.map((id, i) => {
    const template = source.find((s) => s.assessmentId === id);
    if (!template) throw new Error(`Missing fixture for ${id}`);
    const start = Date.UTC(2026, 11, 16, hour, i * 2);
    return {
      ...template,
      id: `${batteryId}-${id}`,
      batteryId,
      mode,
      isDemo: false,
      localDate: today,
      startedAtUtc: new Date(start).toISOString(),
      endedAtUtc: new Date(start + 60000).toISOString(),
      utcOffsetMin: 180,
    };
  });
}

describe('dailyCompletionTime', () => {
  it.each(['daily', 'full'] as const)('uses the final end time of a %s battery', (mode) => {
    expect(dailyCompletionTime(battery('a', 6, mode), today, false)).toBe('09:07');
  });

  it('uses the first complete battery regardless of input order or later repeats', () => {
    const rows = [
      ...battery('repeat', 10, 'full'),
      ...battery('practice', 11, 'single'),
      ...battery('first', 6).reverse(),
      ...battery('partial', 12).slice(0, 2),
    ];
    expect(dailyCompletionTime(rows, today, false)).toBe('09:07');
  });

  it('does not combine partial batteries or use practice', () => {
    const rows = [
      ...battery('a', 6).slice(0, 2),
      ...battery('b', 7).slice(2),
      ...battery('practice', 8, 'single'),
    ];
    expect(dailyCompletionTime(rows, today, false)).toBeNull();
  });

  it('keeps dates and demo data isolated', () => {
    const demo = battery('sample', 6).map((s) => ({ ...s, isDemo: true }));
    const personal = battery('personal', 7);
    const rows = [...demo, ...personal];
    expect(dailyCompletionTime(rows, today, true)).toBe('09:07');
    expect(dailyCompletionTime(rows, today, false)).toBe('10:07');
    expect(dailyCompletionTime(rows, '2026-12-17', false)).toBeNull();
  });

  it('does not invent a time when a task lacks a valid end or battery ID', () => {
    const rows = battery('a', 6);
    expect(dailyCompletionTime(
      rows.map((s, i) => i === 0 ? { ...s, endedAtUtc: null } : s),
      today,
      false,
    )).toBeNull();
    expect(dailyCompletionTime(
      rows.map((s, i) => i === 0 ? { ...s, endedAtUtc: 'invalid' } : s),
      today,
      false,
    )).toBeNull();
    expect(dailyCompletionTime(
      rows.map((s) => ({ ...s, batteryId: null })),
      today,
      false,
    )).toBeNull();
  });

  it('preserves the recorded local offset, including quarter hours', () => {
    const rows = battery('a', 6).map((s) => ({ ...s, utcOffsetMin: 345 }));
    expect(dailyCompletionTime(rows, today, false)).toBe('11:52');
  });
});
