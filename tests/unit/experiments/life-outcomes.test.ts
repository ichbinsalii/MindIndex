import {
  compareLifeOutcomes,
  type LifeDay,
  type LifeMetric,
} from '@/core/experiments';
import { addDays } from '@/core/scoring-engine';

const plan = {
  referenceStart: '2026-01-01',
  startDate: '2026-01-08',
  endDate: '2026-01-14',
};

const metrics: LifeMetric[] = [
  'sleepHours',
  'focus',
  'screenTimeMin',
  'shortVideoMin',
];

const date = (offset: number): string =>
  addDays(plan.referenceStart, offset)!;

function day(offset: number, over: Partial<LifeDay> = {}): LifeDay {
  return {
    localDate: date(offset),
    sleepHours: 7,
    focus: 3,
    screenTimeMin: 180,
    shortVideoMin: 30,
    ...over,
  };
}

function period(
  start: number,
  count: number,
  over: Partial<LifeDay> = {},
): LifeDay[] {
  return Array.from({ length: count }, (_, i) => day(start + i, over));
}

function values(
  metric: LifeMetric,
  pre: readonly number[],
  during: readonly number[],
): LifeDay[] {
  return [
    ...pre.map((value, i) => day(i, { [metric]: value })),
    ...during.map((value, i) => day(7 + i, { [metric]: value })),
  ];
}

function insufficient(preN: number, duringN: number) {
  return {
    status: 'insufficient',
    preN,
    duringN,
    preMedian: null,
    duringMedian: null,
    wording: null,
  };
}

describe('compareLifeOutcomes', () => {
  it('reports all four outcomes in their original units', () => {
    const rows = [
      ...period(0, 7),
      ...period(7, 7, {
        sleepHours: 8,
        focus: 4,
        screenTimeMin: 120,
        shortVideoMin: 10,
      }),
    ];

    expect(compareLifeOutcomes(rows, plan)).toEqual({
      sleepHours: {
        status: 'ok',
        preN: 7,
        duringN: 7,
        preMedian: 7,
        duringMedian: 8,
        wording: 'higher',
      },
      focus: {
        status: 'ok',
        preN: 7,
        duringN: 7,
        preMedian: 3,
        duringMedian: 4,
        wording: 'higher',
      },
      screenTimeMin: {
        status: 'ok',
        preN: 7,
        duringN: 7,
        preMedian: 180,
        duringMedian: 120,
        wording: 'lower',
      },
      shortVideoMin: {
        status: 'ok',
        preN: 7,
        duringN: 7,
        preMedian: 30,
        duringMedian: 10,
        wording: 'lower',
      },
    });
  });

  describe.each(metrics)('%s', (metric) => {
    it('accepts exactly five recorded days in each period', () => {
      const rows = [...period(0, 5), ...period(7, 5)];
      const result = compareLifeOutcomes(rows, plan)[metric];

      expect(result).toMatchObject({
        status: 'ok',
        preN: 5,
        duringN: 5,
        wording: 'overlap',
      });
      expect(result.preMedian).toBe(day(0)[metric]);
      expect(result.duringMedian).toBe(day(7)[metric]);
    });

    it('reports insufficient reference observations', () => {
      const rows = [...period(0, 4), ...period(7, 7)];

      expect(compareLifeOutcomes(rows, plan)[metric]).toEqual(
        insufficient(4, 7),
      );
    });

    it('reports insufficient experiment observations', () => {
      const rows = [...period(0, 7), ...period(7, 4)];

      expect(compareLifeOutcomes(rows, plan)[metric]).toEqual(
        insufficient(7, 4),
      );
    });

    it('reports insufficient observations in both periods', () => {
      const rows = [...period(0, 2), ...period(7, 3)];

      expect(compareLifeOutcomes(rows, plan)[metric]).toEqual(
        insufficient(2, 3),
      );
    });

    it('reports missing observations without substituting zero', () => {
      const rows = [
        ...period(0, 7, { [metric]: null }),
        ...period(7, 7, { [metric]: null }),
      ];

      const result = compareLifeOutcomes(rows, plan);

      expect(result[metric]).toEqual(insufficient(0, 0));

      for (const other of metrics) {
        if (other !== metric) {
          expect(result[other].status).toBe('ok');
        }
      }
    });

    it('counts partial observations separately for each metric', () => {
      const rows = [
        ...period(0, 5),
        ...period(5, 2, { [metric]: null }),
        ...period(7, 6),
        day(13, { [metric]: null }),
      ];

      const result = compareLifeOutcomes(rows, plan);

      expect(result[metric]).toMatchObject({
        status: 'ok',
        preN: 5,
        duringN: 6,
      });

      for (const other of metrics) {
        if (other !== metric) {
          expect(result[other]).toMatchObject({
            status: 'ok',
            preN: 7,
            duringN: 7,
          });
        }
      }
    });

    it('ignores NaN and infinities', () => {
      const rows = [
        ...period(0, 4),
        day(4, { [metric]: Number.NaN }),
        day(5, { [metric]: Number.POSITIVE_INFINITY }),
        day(6, { [metric]: Number.NEGATIVE_INFINITY }),
        ...period(7, 5),
      ];

      expect(compareLifeOutcomes(rows, plan)[metric]).toEqual(
        insufficient(4, 5),
      );
    });
  });

  it('returns all four insufficient outcomes for empty input', () => {
    expect(compareLifeOutcomes([], plan)).toEqual({
      sleepHours: insufficient(0, 0),
      focus: insufficient(0, 0),
      screenTimeMin: insufficient(0, 0),
      shortVideoMin: insufficient(0, 0),
    });
  });

  it('keeps recorded zero durations and zero focus ratings', () => {
    const zero = {
      sleepHours: 0,
      focus: 0,
      screenTimeMin: 0,
      shortVideoMin: 0,
    };

    const rows = [...period(0, 5, zero), ...period(7, 5, zero)];
    const result = compareLifeOutcomes(rows, plan);

    for (const metric of metrics) {


      expect(result[metric]).toEqual({
        status: 'ok',
        preN: 5,
        duringN: 5,
        preMedian: 0,
        duringMedian: 0,
        wording: 'overlap',
      });
    }


  });

  it('ignores observations outside the supported metric ranges', () => {
    const low = {
      sleepHours: -1,
      focus: -1,
      screenTimeMin: -1,
      shortVideoMin: -1,
    };
    const high = {
      sleepHours: 25,
      focus: 11,
      screenTimeMin: 1441,
      shortVideoMin: 1441,
    };
    const rows = [
      ...period(0, 4),
      day(4, low),
      day(5, high),
      ...period(7, 5),
    ];

    const result = compareLifeOutcomes(rows, plan);

    for (const metric of metrics) {
      expect(result[metric]).toEqual(insufficient(4, 5));
    }
  });

  it('includes valid upper bounds', () => {
    const upper = {
      sleepHours: 24,
      focus: 10,
      screenTimeMin: 1440,
      shortVideoMin: 1440,
    };
    const rows = [...period(0, 5, upper), ...period(7, 5, upper)];
    const result = compareLifeOutcomes(rows, plan);

    for (const metric of metrics) {
      expect(result[metric].status).toBe('ok');
      expect(result[metric].preMedian).toBe(upper[metric]);
      expect(result[metric].duringMedian).toBe(upper[metric]);
    }
  });

  it('uses both inclusive boundaries and splits at startDate', () => {
    const rows = [
      day(-1, { focus: 5 }),
      day(0, { focus: 1 }),
      day(1, { focus: 1 }),
      day(2, { focus: 2 }),
      day(3, { focus: 3 }),
      day(6, { focus: 3 }),
      day(7, { focus: 4 }),
      day(8, { focus: 4 }),
      day(9, { focus: 5 }),
      day(10, { focus: 5 }),
      day(13, { focus: 5 }),
      day(14, { focus: 1 }),
    ];

    expect(compareLifeOutcomes(rows, plan).focus).toEqual({
      status: 'ok',
      preN: 5,
      duringN: 5,
      preMedian: 2,
      duringMedian: 5,
      wording: 'higher',
    });
  });

  it('does not fill missing calendar days', () => {
    const rows = [0, 2, 4, 6, 7, 9, 11, 13].map((i) => day(i));

    expect(compareLifeOutcomes(rows, plan).sleepHours).toEqual(
      insufficient(4, 4),
    );
  });

  it('counts repeated rows for a date only once', () => {
    const rows = [
      ...period(0, 4),
      day(3),
      day(3),
      ...period(7, 5),
    ];

    expect(compareLifeOutcomes(rows, plan).focus).toEqual(
      insufficient(4, 5),
    );
  });

  it('uses the last complete row for a date, including nulls', () => {
    const rows = [
      ...period(0, 5),
      ...period(7, 5),
      day(0, { focus: null, sleepHours: 8 }),
      day(1, { focus: 5, sleepHours: 8 }),
      day(2, { focus: 5, sleepHours: 8 }),
    ];

    const result = compareLifeOutcomes(rows, plan);

    expect(result.focus).toEqual(insufficient(4, 5));
    expect(result.sleepHours).toMatchObject({
      status: 'ok',
      preN: 5,
      duringN: 5,
      preMedian: 8,
      duringMedian: 7,
    });
  });

  it('allows a later valid row to replace a missing observation', () => {
    const rows = [
      day(0, { focus: null }),
      ...period(1, 4),
      ...period(7, 5),
      day(0, { focus: 4 }),
    ];

    expect(compareLifeOutcomes(rows, plan).focus).toMatchObject({
      status: 'ok',
      preN: 5,
      duringN: 5,
    });
  });

  it('rounds sleep medians to five minutes and retains hours as units', () => {
    const rows = [
      ...period(0, 5, { sleepHours: 6.67 }),
      ...period(7, 5, { sleepHours: 7.24 }),
    ];

    const result = compareLifeOutcomes(rows, plan).sleepHours;

    expect(result.status).toBe('ok');
    expect(result.preMedian).toBeCloseTo(6 + 40 / 60, 10);
    expect(result.duringMedian).toBeCloseTo(7.25, 10);
  });

  it('rejects fractional input ratings while preserving other metrics on those dates', () => {
    const rows = values(
      'focus',
      [1, 2, 2.26, 3, 4],
      [2, 3, 3.84, 4, 5],
    );
    const result = compareLifeOutcomes(rows, plan);
    expect(result.focus).toEqual(insufficient(4, 4));
    expect(result.sleepHours).toMatchObject({ status: 'ok', preN: 5, duringN: 5 });
  });

  it('preserves half-point focus medians from integer ratings', () => {
    const rows = values(
      'focus',
      [1, 2, 2, 3, 4, 5],
      [2, 3, 3, 4, 4, 5],
    );

    expect(compareLifeOutcomes(rows, plan).focus).toMatchObject({
      status: 'ok',
      preMedian: 2.5,
      duringMedian: 3.5,
    });
  });

  it.each(['screenTimeMin', 'shortVideoMin'] as const)(
    'rounds %s medians to whole minutes',
    (metric) => {
      const rows = values(
        metric,
        [10, 11, 12, 13, 14, 15],
        [20, 21, 22, 23, 24, 25],
      );

      expect(compareLifeOutcomes(rows, plan)[metric]).toMatchObject({
        status: 'ok',
        preMedian: 13,
        duringMedian: 23,
      });
    },
  );

  it('uses unrounded observations for Mann–Whitney wording', () => {
    const rows = [
      ...period(0, 5, { sleepHours: 7.01 }),
      ...period(7, 5, { sleepHours: 7.02 }),
    ];

    expect(compareLifeOutcomes(rows, plan).sleepHours).toEqual({
      status: 'ok',
      preN: 5,
      duringN: 5,
      preMedian: 7,
      duringMedian: 7,
      wording: 'higher',
    });
  });

  it('uses higher at exactly +0.5 rank-biserial', () => {
    // Three of four experiment values exceed every reference value.
    // U = 12, r = 2 × 12 / 16 − 1 = +0.5.
    const rows = values('focus', [3, 3, 3, 3], [2, 4, 4, 4]);

    expect(compareLifeOutcomes(rows, plan, 4).focus.wording).toBe(
      'higher',
    );
  });

  it('uses lower at exactly -0.5 rank-biserial', () => {
    // One of four experiment values exceeds every reference value.
    // U = 4, r = 2 × 4 / 16 − 1 = −0.5.
    const rows = values('focus', [3, 3, 3, 3], [2, 2, 2, 4]);

    expect(compareLifeOutcomes(rows, plan, 4).focus.wording).toBe(
      'lower',
    );
  });

  it('uses overlap inside both wording thresholds', () => {
    const pre = [3, 3, 3, 3, 3];
    const positive = values('focus', pre, [2, 2, 4, 4, 4]);
    const negative = values('focus', pre, [2, 2, 2, 4, 4]);

    expect(compareLifeOutcomes(positive, plan).focus.wording).toBe(
      'overlap',
    );
    expect(compareLifeOutcomes(negative, plan).focus.wording).toBe(
      'overlap',
    );
  });

  it('uses overlap for all ties', () => {
    const rows = [...period(0, 7), ...period(7, 7)];
    const result = compareLifeOutcomes(rows, plan);

    for (const metric of metrics) {
      expect(result[metric].wording).toBe('overlap');
    }
  });

  it('uses raw direction for screen time and short video', () => {
    const rows = [
      ...period(0, 5, { screenTimeMin: 60, shortVideoMin: 10 }),
      ...period(7, 5, { screenTimeMin: 90, shortVideoMin: 20 }),
    ];

    const result = compareLifeOutcomes(rows, plan);

    expect(result.screenTimeMin.wording).toBe('higher');
    expect(result.shortVideoMin.wording).toBe('higher');
  });

  it('accepts a custom minimum and enforces the statistical floor', () => {
    const three = [...period(0, 3), ...period(7, 3)];
    const two = [...period(0, 2), ...period(7, 2)];

    expect(compareLifeOutcomes(three, plan, 3).focus.status).toBe('ok');
    expect(compareLifeOutcomes(three, plan, 0).focus.status).toBe('ok');
    expect(compareLifeOutcomes(two, plan, 1).focus).toEqual(
      insufficient(2, 2),
    );
    expect(compareLifeOutcomes(three, plan, 3.1).focus).toEqual(
      insufficient(3, 3),
    );
  });

  it('falls back to five for a non-finite minimum', () => {
    const rows = [...period(0, 4), ...period(7, 4)];

    for (const minimum of [Number.NaN, Infinity, -Infinity]) {
      expect(compareLifeOutcomes(rows, plan, minimum).focus).toEqual(
        insufficient(4, 4),
      );
    }
  });

  it('is deterministic and does not mutate input', () => {
    const rows = Object.freeze([
      ...period(0, 7).map((row) => Object.freeze(row)),
      ...period(7, 7, { focus: 4 }).map((row) => Object.freeze(row)),
    ]);
    const frozenPlan = Object.freeze({ ...plan });
    const before = JSON.stringify(rows);

    const first = compareLifeOutcomes(rows, frozenPlan);
    const second = compareLifeOutcomes(rows, frozenPlan);

    expect(second).toEqual(first);
    expect(JSON.stringify(rows)).toBe(before);
    expect(frozenPlan).toEqual(plan);
  });

  it('is independent of row order when dates are unique', () => {
    const rows = [
      ...period(0, 6),
      ...period(7, 7, { shortVideoMin: 15 }),
    ];

    expect(compareLifeOutcomes([...rows].reverse(), plan)).toEqual(
      compareLifeOutcomes(rows, plan),
    );
  });

  it('never returns NaN or Infinity for invalid numeric input', () => {
    const rows = [
      ...period(0, 5),
      ...period(7, 5),
      day(5, {
        sleepHours: Number.NaN,
        focus: Infinity,
        screenTimeMin: -Infinity,
        shortVideoMin: Number.MAX_VALUE,
      }),
      day(12, {
        sleepHours: Number.MAX_VALUE,
        focus: Number.NaN,
        screenTimeMin: Infinity,
        shortVideoMin: -Infinity,
      }),
    ];

    const result = compareLifeOutcomes(rows, plan);

    for (const metric of metrics) {
      const outcome = result[metric];

      expect(outcome.status).toBe('ok');
      expect(outcome.preN).toBe(5);
      expect(outcome.duringN).toBe(5);

      for (const value of Object.values(outcome)) {
        if (typeof value === 'number') {
          expect(Number.isFinite(value)).toBe(true);
        }
      }
    }
  });
});

it('keeps current focus separate from legacy ratings in both experiment periods', () => {
  const rows = [...period(0, 7), ...period(7, 7)].map((row, i) => ({
    ...row,
    focus: i < 3 || i === 7 ? null : i < 7 ? 0 : 10,
    legacyRatings: { focus: 5 },
  }));
  const result = compareLifeOutcomes(rows, plan);
  expect(result.focus).toEqual(insufficient(4, 6));
  expect(result.sleepHours).toMatchObject({ status: 'ok', preN: 7, duringN: 7 });

  const sufficient = compareLifeOutcomes(rows, plan, 4);
  expect(sufficient.focus).toMatchObject({
    status: 'ok', preN: 4, duringN: 6, preMedian: 0, duringMedian: 10, wording: 'higher',
  });
});
