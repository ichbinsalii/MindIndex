import { describe, expect, it } from '@jest/globals';
import {
  baselineFingerprint,
  computeBaseline,
  computeTaskBaseline,
  DEFAULT_BASELINE_CONFIG,
  firstSessionPerDay,
  SCORING_VERSION,
  TASK_SCORING,
  type ActiveBaseline,
  type BaselinePoint,
} from '@/core/scoring-engine';
import { median, scaledMad } from '@/core/statistics';
import { dailyPoints, isoAt } from './fixtures';

const VALUES_20 = [
  320, 300, 310, 295, 305, 290, 315, 300, 298, 302, 308, 296, 304, 299, 301, 297, 303, 306, 294, 309,
];

function active(r: ReturnType<typeof computeBaseline>): ActiveBaseline {
  if (r.status === 'calibrating') throw new Error('expected an active baseline');
  return r;
}

describe('computeBaseline — calibration', () => {
  it('empty input is calibrating', () => {
    expect(computeBaseline([])).toEqual({
      status: 'calibrating',
      validSessions: 0,
      required: 8,
      remaining: 8,
      config: { ...DEFAULT_BASELINE_CONFIG },
    });
  });

  it('counts familiarisation sessions towards progress', () => {
    const r = computeBaseline(dailyPoints(VALUES_20.slice(0, 5)));
    expect(r).toMatchObject({ status: 'calibrating', validSessions: 5, required: 8, remaining: 3 });
  });

  it('becomes provisional after familiarisation + minSessions; excludes the first session', () => {
    const pts = dailyPoints(VALUES_20.slice(0, 8));
    const r = active(computeBaseline(pts));
    expect(r.status).toBe('provisional');
    expect(r.reference.n).toBe(7);
    expect(r.reference.sessionIds).not.toContain('s000');
    expect(r.reference.sessionIds[0]).toBe('s001');
    const refValues = VALUES_20.slice(1, 8);
    expect(r.reference.median).toBe(median(refValues));
    expect(r.reference.firstUtc).toBe(pts[1]?.startedAtUtc);
    expect(r.reference.lastUtc).toBe(pts[7]?.startedAtUtc);
  });

  it('is established at referenceSessions and uses scaled MAD when above the floor', () => {
    const r = active(computeTaskBaseline('reaction_time', dailyPoints(VALUES_20.slice(0, 15))));
    expect(r.status).toBe('established');
    expect(r.reference.n).toBe(14);
    const ref = VALUES_20.slice(1, 15);
    const expected = Math.max(scaledMad(ref) as number, TASK_SCORING.reaction_time.minScale(median(ref) as number));
    expect(r.reference.scale).toBeCloseTo(expected, 12);
  });
});

describe('computeBaseline — frozen reference', () => {
  it('later sessions never move an established reference', () => {
    const first = active(computeBaseline(dailyPoints(VALUES_20.slice(0, 15))));
    // 30 more, much slower sessions.
    const more = [...VALUES_20.slice(0, 15), ...Array.from({ length: 30 }, () => 450)];
    const later = active(computeBaseline(dailyPoints(more)));
    expect(later.reference).toEqual(first.reference);
    expect(later.status).toBe('established');
    expect(baselineFingerprint(later)).toBe(baselineFingerprint(first));
    // The rolling window reflects the recent change instead.
    expect(later.rolling).toEqual({ median: 450, n: 7 });
  });
});

describe('computeBaseline — scale floor', () => {
  it('all-equal values → MAD 0 → task minScale used', () => {
    const r = active(computeTaskBaseline('reaction_time', dailyPoints(Array(10).fill(300))));
    expect(r.reference.median).toBe(300);
    expect(r.reference.scale).toBe(10); // max(10, 0.03 * 300 = 9)
    const slow = active(computeTaskBaseline('reaction_time', dailyPoints(Array(10).fill(500))));
    expect(slow.reference.scale).toBeCloseTo(15, 12); // 0.03 * 500
    const dp = active(computeTaskBaseline('sustained_attention', dailyPoints(Array(10).fill(2))));
    expect(dp.reference.scale).toBe(0.15);
    const sm = active(computeTaskBaseline('symbol_match', dailyPoints(Array(10).fill(20))));
    expect(sm.reference.scale).toBe(1);
  });

  it('generic fallback floor keeps scale > 0 without a task floor', () => {
    const r = active(computeBaseline(dailyPoints(Array(10).fill(0))));
    expect(r.reference.scale).toBeGreaterThan(0);
  });

  it('a non-positive custom floor falls back to the generic one', () => {
    const r = active(computeBaseline(dailyPoints(Array(10).fill(100)), DEFAULT_BASELINE_CONFIG, () => -1));
    expect(r.reference.scale).toBeCloseTo(1, 12);
  });
});

describe('computeBaseline — daily rule and filtering', () => {
  it('only the first valid session per local date counts', () => {
    const pts = dailyPoints(VALUES_20.slice(0, 8));
    // Re-test on day 3 later the same day with a much better value.
    const retest: BaselinePoint = {
      ...(pts[2] as BaselinePoint),
      sessionId: 'retest',
      startedAtUtc: isoAt(pts[2]?.localDate as string, 20),
      value: 100,
    };
    const r = active(computeBaseline([...pts, retest]));
    expect(r.reference.sessionIds).not.toContain('retest');
    expect(r.reference.n).toBe(7);
  });

  it('uses start time, not input order, to find the first session', () => {
    const early: BaselinePoint = {
      sessionId: 'early',
      startedAtUtc: '2026-01-01T07:00:00Z',
      localDate: '2026-01-01',
      value: 1,
      installId: 'A',
      quality: 'usable',
    };
    const late: BaselinePoint = { ...early, sessionId: 'late', startedAtUtc: '2026-01-01T19:00:00Z', value: 2 };
    expect(firstSessionPerDay([late, early]).map((p) => p.sessionId)).toEqual(['early']);
  });

  it('an invalid first session does not block a later valid one that day', () => {
    const base = dailyPoints([300])[0] as BaselinePoint;
    const out = firstSessionPerDay([
      { ...base, sessionId: 'bad', quality: 'invalid' },
      { ...base, sessionId: 'good', startedAtUtc: isoAt(base.localDate, 12) },
    ]);
    expect(out.map((p) => p.sessionId)).toEqual(['good']);
  });

  it('ignores non-finite values, bad dates and offset-less timestamps', () => {
    const pts = dailyPoints(VALUES_20.slice(0, 8));
    const junk: BaselinePoint[] = [
      { ...(pts[0] as BaselinePoint), sessionId: 'nan', localDate: '2025-12-01', value: NaN },
      { ...(pts[0] as BaselinePoint), sessionId: 'inf', localDate: '2025-12-02', value: Infinity },
      { ...(pts[0] as BaselinePoint), sessionId: 'baddate', localDate: '2025-02-30' },
      { ...(pts[0] as BaselinePoint), sessionId: 'noz', localDate: '2025-12-03', startedAtUtc: '2025-12-03T09:00:00' },
    ];
    expect(computeBaseline([...junk, ...pts])).toEqual(computeBaseline(pts));
  });

  it('is independent of input order', () => {
    const pts = dailyPoints(VALUES_20);
    expect(computeBaseline([...pts].reverse())).toEqual(computeBaseline(pts));
  });

  it("'limited' sessions are excluded from the reference but included in rolling", () => {
    const usable = dailyPoints(VALUES_20.slice(0, 8));
    const limited = dailyPoints([900, 900, 900], { start: '2026-02-01', quality: 'limited', prefix: 'L' });
    const r = active(computeBaseline([...usable, ...limited]));
    expect(r.reference.sessionIds.some((id) => id.startsWith('L'))).toBe(false);
    expect(r.rolling?.n).toBe(7);
    expect(r.rolling?.median).toBe(median([...VALUES_20.slice(4, 8), 900, 900, 900]));
  });

  it('limited sessions do not advance calibration', () => {
    const r = computeBaseline(dailyPoints(Array(20).fill(300), { quality: 'limited' }));
    expect(r).toMatchObject({ status: 'calibrating', validSessions: 0 });
  });
});

describe('computeBaseline — recalibration', () => {
  it('only sessions strictly after recalibratedAfterUtc are used', () => {
    const pts = dailyPoints(VALUES_20);
    const cfg = { ...DEFAULT_BASELINE_CONFIG, recalibratedAfterUtc: pts[9]?.startedAtUtc as string };
    const r = computeBaseline(pts, cfg);
    // 10 sessions remain (s010..s019) → fam 1 + 9 reference → provisional
    const a = active(r);
    expect(a.status).toBe('provisional');
    expect(a.reference.sessionIds[0]).toBe('s011');
    expect(a.reference.n).toBe(9);
    expect(baselineFingerprint(a)).not.toBe(baselineFingerprint(computeBaseline(pts)));
  });

  it('recalibration restarts calibration', () => {
    const pts = dailyPoints(VALUES_20);
    const r = computeBaseline(pts, { ...DEFAULT_BASELINE_CONFIG, recalibratedAfterUtc: '2026-01-17T00:00:00Z' });
    expect(r).toMatchObject({ status: 'calibrating', validSessions: 4, remaining: 4 });
  });

  it('an unparseable recalibration instant yields no data rather than old data', () => {
    const r = computeBaseline(dailyPoints(VALUES_20), { ...DEFAULT_BASELINE_CONFIG, recalibratedAfterUtc: 'garbage' });
    expect(r).toMatchObject({ status: 'calibrating', validSessions: 0 });
  });
});

describe('computeBaseline — practice slope and device change', () => {
  it('Theil–Sen practice slope over the reference, null below 5', () => {
    const improving = Array.from({ length: 15 }, (_, i) => 400 - 5 * i);
    const r = active(computeBaseline(dailyPoints(improving)));
    expect(r.practiceSlopePerSession).toBe(-5);
    const cfg = { ...DEFAULT_BASELINE_CONFIG, minSessions: 4, referenceSessions: 4 };
    expect(active(computeBaseline(dailyPoints(improving), cfg)).practiceSlopePerSession).toBeNull();
  });

  it('flags a device change when the latest installId is not the reference majority', () => {
    const pts = dailyPoints(VALUES_20.slice(0, 10));
    expect(active(computeBaseline(pts)).deviceChanged).toBe(false);
    const newer = dailyPoints([300], { start: '2026-03-01', installId: 'install-B', prefix: 'n' });
    expect(active(computeBaseline([...pts, ...newer])).deviceChanged).toBe(true);
  });
});

describe('computeBaseline — config sanitisation', () => {
  it('invalid config values fall back to defaults; referenceSessions ≥ minSessions', () => {
    const r = computeBaseline(dailyPoints(VALUES_20), {
      familiarizationSessions: -1,
      minSessions: 10,
      referenceSessions: 3,
      rollingWindow: 0,
    });
    const a = active(r);
    expect(a.config).toEqual({ familiarizationSessions: 1, minSessions: 10, referenceSessions: 10, rollingWindow: 7 });
    expect(a.status).toBe('established');
    expect(a.reference.n).toBe(10);
  });
});

describe('baselineFingerprint', () => {
  it('is deterministic, versioned and sensitive to cfg and sessions', () => {
    const pts = dailyPoints(VALUES_20);
    const a = computeBaseline(pts);
    const fp = baselineFingerprint(a);
    expect(fp).toBe(baselineFingerprint(computeBaseline(pts)));
    expect(fp.startsWith(`${SCORING_VERSION}:`)).toBe(true);
    expect(fp).toMatch(/^score-1\.0\.1:[0-9a-f]{16}$/);
    expect(baselineFingerprint(computeBaseline(pts, { ...DEFAULT_BASELINE_CONFIG, rollingWindow: 5 }))).not.toBe(fp);
    const renamed = pts.map((p, i) => (i === 3 ? { ...p, sessionId: 'other' } : p));
    expect(baselineFingerprint(computeBaseline(renamed))).not.toBe(fp);
  });

  it('works for calibrating results', () => {
    expect(baselineFingerprint(computeBaseline([]))).toMatch(/^score-1\.0\.1:[0-9a-f]{16}$/);
  });
});
