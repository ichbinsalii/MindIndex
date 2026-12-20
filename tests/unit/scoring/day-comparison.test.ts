import {
  ACTIVE_ANALYSIS_KEYS,
} from '@/types/lifestyle';
import {
  COMPARISON_BANDS,
  COMPARISON_MIN_PER_GROUP,
  COMPARISON_WINDOW_DAYS,
  DAY_COMPARISON_VERSION,
  addDays,
  bandOf,
  compareDays,
  type ComparisonBands,
  type ExposureEntry,
} from '@/core/scoring-engine';

const TODAY = '2026-06-30';
const YESTERDAY = '2026-06-29';
const sleep = COMPARISON_BANDS.sleepHours;

/** Build maps from a list of [daysBeforeToday, exposure, outcome]. */
function maps(rows: [number, number | null | undefined, number | undefined][]) {
  const outcome = new Map<string, number>();
  const exposure = new Map<string, ExposureEntry>();
  for (const [ago, x, y] of rows) {
    const date = addDays(TODAY, -ago) as string;
    if (y !== undefined) outcome.set(date, y);
    if (x !== undefined) exposure.set(date, { value: x });
  }
  return { outcome, exposure };
}

describe('fixed bands (SCORING_SPEC §9.10)', () => {
  it('covers every active variable and never overlaps', () => {
    for (const key of ACTIVE_ANALYSIS_KEYS) {
      const b: ComparisonBands = COMPARISON_BANDS[key];
      expect(b.low.value).toBeLessThanOrEqual(b.high.value);
      // Probe thresholds and their neighbours: bandOf throws on overlap.
      for (const v of [b.low.value - 1, b.low.value, b.low.value + 0.5, b.high.value - 0.5, b.high.value, b.high.value + 1]) {
        expect(['low', 'high', 'middle']).toContain(bandOf(v, b));
      }
    }
  });

  it('assigns values equal to a threshold to the group whose rule includes them', () => {
    expect(bandOf(6, sleep)).toBe('middle'); // "under 6 h" excludes 6
    expect(bandOf(5.5, sleep)).toBe('low');
    expect(bandOf(7, sleep)).toBe('high'); // "7 h or more" includes 7
    expect(bandOf(6.5, sleep)).toBe('middle');
    const rating = COMPARISON_BANDS.stress;
    expect(bandOf(3, rating)).toBe('low');
    expect(bandOf(4, rating)).toBe('middle');
    expect(bandOf(6, rating)).toBe('middle');
    expect(bandOf(7, rating)).toBe('high');
    expect(bandOf(0, COMPARISON_BANDS.shortVideoMin)).toBe('low');
    expect(bandOf(30, COMPARISON_BANDS.shortVideoMin)).toBe('middle');
    expect(bandOf(60, COMPARISON_BANDS.shortVideoMin)).toBe('high');
  });

  it('is frozen down to every band edge, so no nested value can be changed at run time', () => {
    for (const bands of Object.values(COMPARISON_BANDS)) {
      expect(Object.isFrozen(bands)).toBe(true);
      expect(Object.isFrozen(bands.low)).toBe(true);
      expect(Object.isFrozen(bands.high)).toBe(true);
      const before = bands.low.value;
      try { (bands.low as { value: number }).value = 99; } catch { /* strict mode throws */ }
      expect(bands.low.value).toBe(before);
    }
    expect(COMPARISON_BANDS.stress.low.value).toBe(3);
  });

  it('is frozen, so a caller cannot tune it at run time', () => {
    expect(Object.isFrozen(COMPARISON_BANDS)).toBe(true);
    expect(DAY_COMPARISON_VERSION).toBe('compare-1.0.0');
    expect(COMPARISON_WINDOW_DAYS).toBe(90);
    expect(COMPARISON_MIN_PER_GROUP).toBe(7);
  });

  it('throws on an overlapping band definition', () => {
    expect(() => bandOf(5, { low: { op: 'le', value: 5 }, high: { op: 'ge', value: 5 } })).toThrow();
  });
});

describe('compareDays', () => {
  it('uses the 90 days ending yesterday and never today', () => {
    const rows: [number, number, number][] = [];
    for (let ago = 0; ago <= 95; ago++) rows.push([ago, ago % 2 ? 5 : 8, ago]);
    const r = compareDays({ ...maps(rows), bands: sleep, today: TODAY })!;
    expect(r.windowEnd).toBe(YESTERDAY);
    expect(r.windowStart).toBe(addDays(YESTERDAY, -89));
    expect(r.windowDays).toBe(90);
    // ago 1..90 inclusive → 90 days with an outcome; today (ago 0) and ago > 90 are outside.
    expect(r.daysWithOutcome).toBe(90);
    expect(r.daysPaired).toBe(90);
    expect(r.low.n + r.high.n).toBe(90);
  });

  it('shows no statistic until both groups reach the minimum', () => {
    const rows: [number, number, number][] = [];
    for (let i = 1; i <= 6; i++) rows.push([i, 5, -1]);
    for (let i = 7; i <= 20; i++) rows.push([i, 8, 1]);
    const r = compareDays({ ...maps(rows), bands: sleep, today: TODAY })!;
    expect(r.status).toBe('insufficient');
    expect(r.low).toEqual({ n: 6, median: null, q1: null, q3: null });
    expect(r.high.n).toBe(14);
    expect(r.high.median).toBeNull();
    expect(r.difference).toBeNull();
  });

  it('reports exact type-7 medians, quartiles and the difference of medians', () => {
    const lowY = [1, 2, 3, 4, 5, 6, 7];
    const highY = [10, 20, 30, 40, 50, 60, 70, 80];
    const rows: [number, number, number][] = [
      ...lowY.map((y, i): [number, number, number] => [i + 1, 5, y]),
      ...highY.map((y, i): [number, number, number] => [i + 20, 7.5, y]),
    ];
    const r = compareDays({ ...maps(rows), bands: sleep, today: TODAY })!;
    expect(r.status).toBe('ok');
    expect(r.low).toEqual({ n: 7, median: 4, q1: 2.5, q3: 5.5 });
    expect(r.high).toEqual({ n: 8, median: 45, q1: 27.5, q3: 62.5 });
    expect(r.difference).toBe(41);
  });

  it('counts missingness without filling anything in', () => {
    const rows: [number, number | null | undefined, number | undefined][] = [
      [1, 5, 0], // low, paired
      [2, 6.5, 0], // middle, paired
      [3, 8, undefined], // exposure only
      [4, undefined, 1], // outcome only
      [5, null, 1], // recorded but outside the allowed range
      [6, null, undefined], // recorded, out of range, no outcome
    ];
    const r = compareDays({ ...maps(rows), bands: sleep, today: TODAY })!;
    expect(r.daysWithOutcome).toBe(4);
    expect(r.daysWithExposure).toBe(3);
    expect(r.daysExcludedByRule).toBe(2);
    expect(r.daysPaired).toBe(2);
    expect(r.daysInMiddle).toBe(1);
    expect(r.low.n).toBe(1);
    expect(r.high.n).toBe(0);
  });

  it('is unaffected by the order of the input maps and by data outside the window', () => {
    const rows: [number, number, number][] = [];
    for (let i = 1; i <= 30; i++) rows.push([i, i % 3 === 0 ? 4 : 9, i * 0.1]);
    const a = compareDays({ ...maps(rows), bands: sleep, today: TODAY });
    const b = compareDays({ ...maps([...rows].reverse()), bands: sleep, today: TODAY });
    const withFuture = maps([...rows, [-3, 4, 99], [0, 9, 99], [200, 4, 99]]);
    const c = compareDays({ ...withFuture, bands: sleep, today: TODAY });
    expect(b).toEqual(a);
    expect(c).toEqual(a);
  });

  it('returns null for an invalid date and accepts custom window and minimum', () => {
    expect(compareDays({ outcome: new Map(), exposure: new Map(), bands: sleep, today: 'nope' })).toBeNull();
    const rows: [number, number, number][] = [[1, 5, 1], [2, 8, 2], [3, 5, 3], [4, 8, 4]];
    const r = compareDays({ ...maps(rows), bands: sleep, today: TODAY, windowDays: 3, minPerGroup: 1 })!;
    expect(r.windowDays).toBe(3);
    expect(r.low.n + r.high.n).toBe(3);
    expect(r.status).toBe('ok');
  });
});
