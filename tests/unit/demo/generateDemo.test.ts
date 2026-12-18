import fc from 'fast-check';

import { BATTERY_ORDER, TASKS } from '@/core/assessment-engine/registry';
import { planExperiment } from '@/core/experiments';
import { isCurrentRating } from '@/core/lifestyle/eligibility';
import { spearman } from '@/core/statistics';
import {
  DEMO_DAYS,
  DEMO_EXPERIMENT,
  DEMO_SEED,
  demoPracticeGain,
  generateDemo,
  type DemoDataset,
} from '@/features/demo/generateDemo';
import { ACTIVE_ANALYSIS_KEYS, RATING_KEYS, emptyLegacyRatings } from '@/types/lifestyle';
import { addDays } from '@/utils/time';

import { practiceContribution } from '../../helpers/demoMetrics';

const today = '2026-12-18';
const base = generateDemo(today);

const dateArb = fc
  .integer({ min: Date.UTC(2020, 0, 1), max: Date.UTC(2035, 11, 31) })
  .map((ms) => new Date(ms).toISOString().slice(0, 10));
const seedArb = fc.integer({ min: 1, max: 2 ** 31 - 1 });
/** Real-world offsets, minutes east of UTC. */
const offsetArb = fc.constantFrom(-600, -480, -300, -180, 0, 60, 180, 330, 345, 540, 600, 780, 840);
const runs = { numRuns: 40 };

/** Local wall-clock parts of an instant at a fixed offset. */
function local(iso: string, offsetMin: number) {
  const d = new Date(Date.parse(iso) + offsetMin * 60_000);
  return { date: d.toISOString().slice(0, 10), hour: d.getUTCHours() };
}

function endOfDay(date: string, offsetMin: number) {
  return new Date(Date.parse(`${addDays(date, 1)}T00:00:00.000Z`) - offsetMin * 60_000 - 1).toISOString();
}

function allTimestamps(d: DemoDataset): string[] {
  return [
    ...d.sessions.flatMap((s) => [s.startedAtUtc, s.endedAtUtc!]),
    ...d.logs.map((l) => l.updatedAtUtc),
    ...d.experimentDays.map((x) => x.updatedAtUtc),
    ...(d.experiment ? [d.experiment.createdAtUtc, d.experiment.endedAtUtc!] : []),
  ];
}

describe('determinism', () => {
  it('returns identical data for identical arguments', () => {
    fc.assert(
      fc.property(dateArb, seedArb, offsetArb, (date, seed, offset) => {
        expect(generateDemo(date, DEMO_DAYS, { seed, utcOffsetMin: offset })).toEqual(
          generateDemo(date, DEMO_DAYS, { seed, utcOffsetMin: offset }),
        );
      }),
      { numRuns: 15 },
    );
  });

  it('uses the fixed demo seed by default and different seeds give different data', () => {
    expect(generateDemo(today, DEMO_DAYS, { seed: DEMO_SEED })).toEqual(base);
    expect(generateDemo(today, DEMO_DAYS, { seed: DEMO_SEED + 1 }).simulation.map((d) => d.cognitiveState)).not.toEqual(
      base.simulation.map((d) => d.cognitiveState),
    );
  });

  it('only shifts dates when the anchor day changes', () => {
    fc.assert(
      fc.property(dateArb, dateArb, seedArb, (a, b, seed) => {
        const strip = (d: DemoDataset) => d.simulation.map(({ localDate: _, ...rest }) => rest);
        expect(strip(generateDemo(a, DEMO_DAYS, { seed }))).toEqual(strip(generateDemo(b, DEMO_DAYS, { seed })));
      }),
      { numRuns: 10 },
    );
  });

  it('pins the default dataset (regression guard: update deliberately with D-044 notes)', () => {
    expect(base.sessions).toHaveLength(base.simulation.filter((d) => d.assessed).length * BATTERY_ORDER.length);
    expect({
      sessions: base.sessions.length,
      logs: base.logs.length,
      experimentDays: base.experimentDays.length,
      first: base.sessions[0]!.metrics,
      firstStart: base.sessions[0]!.startedAtUtc,
      experiment: [base.experiment!.referenceStart, base.experiment!.startDate, base.experiment!.endDate],
      actual: base.simulation.filter((s) => s.actualAdherence).map((s) => s.actualAdherence![0]).join(''),
      reported: base.experimentDays.map((d) => d.adherence[0]).join(''),
    }).toEqual({
      sessions: 184,
      logs: 49,
      experimentDays: 10,
      first: { rt_median_ms: 336.36 },
      firstStart: '2026-10-20T09:03:55.760Z',
      experiment: ['2026-11-14', '2026-11-28', '2026-12-11'],
      actual: 'yyppnnpppnnnpp',
      reported: 'yypnppnnpp',
    });
  });
});

describe('bounds and units', () => {
  it('keeps every logged value on the log controls’ scale and within one day', () => {
    fc.assert(
      fc.property(dateArb, seedArb, (date, seed) => {
        const d = generateDemo(date, DEMO_DAYS, { seed });
        for (const l of d.logs) {
          for (const k of RATING_KEYS) expect(l[k] === null || isCurrentRating(l[k])).toBe(true);
          if (l.sleepHours !== null) {
            expect(l.sleepHours).toBeGreaterThanOrEqual(4.5);
            expect(l.sleepHours).toBeLessThanOrEqual(10);
            expect(Number.isInteger(l.sleepHours * 2)).toBe(true);
          }
          if (l.workHours !== null) {
            expect(l.workHours).toBeGreaterThanOrEqual(0);
            expect(l.workHours).toBeLessThanOrEqual(12);
            expect(Number.isInteger(l.workHours * 2)).toBe(true);
          }
          if (l.shortVideoMin !== null) expect(l.shortVideoMin % 15).toBe(0);
          if (l.screenTimeMin !== null) {
            expect(l.screenTimeMin % 30).toBe(0);
            expect(l.screenTimeMin).toBeLessThanOrEqual(24 * 60 - (l.sleepHours ?? 0) * 60);
          }
          if (l.shortVideoMin !== null && l.screenTimeMin !== null) {
            expect(l.shortVideoMin).toBeLessThanOrEqual(l.screenTimeMin);
          }
        }
        // Also on days that were never logged.
        for (const s of d.simulation) expect(s.shortVideoMin).toBeLessThanOrEqual(s.screenTimeMin);
      }),
      runs,
    );
  });

  it('keeps task results finite and plausible, one primary metric per session', () => {
    const limits = {
      reaction_time: [180, 700],
      sustained_attention: [0, 4],
      working_memory_nback: [0, 4],
      symbol_match: [5, 90],
    } as const;
    fc.assert(
      fc.property(seedArb, (seed) => {
        for (const s of generateDemo(today, DEMO_DAYS, { seed }).sessions) {
          const keys = Object.keys(s.metrics);
          expect(keys).toEqual([TASKS[s.assessmentId].primaryMetric]);
          const v = s.metrics[TASKS[s.assessmentId].primaryMetric]!;
          expect(Number.isFinite(v)).toBe(true);
          expect(v).toBeGreaterThanOrEqual(limits[s.assessmentId][0]);
          expect(v).toBeLessThanOrEqual(limits[s.assessmentId][1]);
        }
      }),
      runs,
    );
  });

  it('keeps retired fields and historical ratings empty (backward-compatible shape)', () => {
    for (const l of base.logs) {
      expect(l.longVideoMin).toBeNull();
      expect(l.activityMin).toBeNull();
      expect(l.caffeineCups).toBeNull();
      expect(l.legacyRatings).toEqual(emptyLegacyRatings());
    }
  });
});

describe('temporal consistency', () => {
  it('stamps sessions with real, sequential durations in the given offset', () => {
    fc.assert(
      fc.property(dateArb, seedArb, offsetArb, (date, seed, offset) => {
        const d = generateDemo(date, DEMO_DAYS, { seed, utcOffsetMin: offset });
        const byBattery = new Map<string, typeof d.sessions>();
        for (const s of d.sessions) byBattery.set(s.batteryId!, [...(byBattery.get(s.batteryId!) ?? []), s]);
        for (const battery of byBattery.values()) {
          expect(battery.map((s) => s.assessmentId)).toEqual([...BATTERY_ORDER]);
          battery.forEach((s, k) => {
            const start = Date.parse(s.startedAtUtc);
            const end = Date.parse(s.endedAtUtc!);
            expect(end - start).toBeGreaterThanOrEqual(40_000);
            expect(end - start).toBeLessThanOrEqual(4 * 60_000);
            if (k > 0) expect(start).toBeGreaterThan(Date.parse(battery[k - 1]!.endedAtUtc!));
            expect(s.utcOffsetMin).toBe(offset);
            expect(local(s.startedAtUtc, offset)).toEqual({ date: s.localDate, hour: s.localHour });
          });
          const symbol = battery.find((s) => s.assessmentId === 'symbol_match')!;
          expect(symbol.timeLimitMs).toBe(TASKS.symbol_match.buildPlan(0, 'daily').timeLimitMs);
        }
        for (const l of d.logs) expect(local(l.updatedAtUtc, offset).date).toBe(l.localDate);
        for (const x of d.experimentDays) expect(local(x.updatedAtUtc, offset).date).toBe(x.date);
      }),
      runs,
    );
  });

  it('never writes a record later than now or after today', () => {
    fc.assert(
      fc.property(dateArb, seedArb, offsetArb, fc.double({ min: 0, max: 1, noNaN: true }), (date, seed, offset, f) => {
        const startOfDay = Date.parse(`${date}T00:00:00.000Z`) - offset * 60_000;
        const nowUtc = new Date(startOfDay + Math.floor(f * 86_399_999)).toISOString();
        const d = generateDemo(date, DEMO_DAYS, { seed, utcOffsetMin: offset, nowUtc });
        for (const t of allTimestamps(d)) expect(Date.parse(t)).toBeLessThanOrEqual(Date.parse(nowUtc));
        for (const s of d.sessions) expect(s.localDate <= date).toBe(true);
        for (const l of d.logs) expect(l.localDate <= date).toBe(true);
        // A later "now" only adds today's records; earlier days are unchanged.
        const full = generateDemo(date, DEMO_DAYS, { seed, utcOffsetMin: offset });
        expect(d.sessions.filter((s) => s.localDate < date)).toEqual(full.sessions.filter((s) => s.localDate < date));
        expect(d.logs.filter((l) => l.localDate < date)).toEqual(full.logs.filter((l) => l.localDate < date));
      }),
      runs,
    );
  });

  it('shows nothing for today just after local midnight and keeps whole batteries only', () => {
    const offset = 180;
    const nowUtc = new Date(Date.parse(`${today}T00:05:00.000Z`) - offset * 60_000).toISOString();
    const d = generateDemo(today, DEMO_DAYS, { utcOffsetMin: offset, nowUtc });
    expect(d.sessions.some((s) => s.localDate === today)).toBe(false);
    expect(d.logs.some((l) => l.localDate === today)).toBe(false);
    for (const offsetMin of [-480, 0, 330]) {
      const all = generateDemo(today, DEMO_DAYS, { utcOffsetMin: offsetMin, nowUtc: endOfDay(today, offsetMin) });
      const perDay = new Map<string, number>();
      for (const s of all.sessions) perDay.set(s.localDate, (perDay.get(s.localDate) ?? 0) + 1);
      for (const n of perDay.values()) expect(n).toBe(BATTERY_ORDER.length);
    }
  });
});

describe('experiment coherence', () => {
  it('places a finished 14-day experiment with its reference window as planExperiment would', () => {
    fc.assert(
      fc.property(dateArb, seedArb, (date, seed) => {
        const d = generateDemo(date, DEMO_DAYS, { seed });
        const e = d.experiment!;
        expect(e).toMatchObject({ kind: DEMO_EXPERIMENT.kind, durationDays: 14, status: 'completed', isDemo: true });
        expect(e.endDate).toBe(addDays(date, -DEMO_EXPERIMENT.endOffsetDays));
        expect(addDays(e.startDate, 13)).toBe(e.endDate);
        expect(addDays(e.referenceStart, 14)).toBe(e.startDate);
        const scored = [...new Set(d.sessions.map((s) => s.localDate))];
        const plan = planExperiment(e.startDate, 14, scored);
        expect(plan).toMatchObject({ startsNow: true, referenceStart: e.referenceStart, endDate: e.endDate });
        // Created on its first day, before that day's battery; ended after its last day.
        expect(local(e.createdAtUtc, 0).date).toBe(e.startDate);
        const firstRun = d.sessions.find((s) => s.localDate === e.startDate);
        if (firstRun) expect(e.createdAtUtc < firstRun.startedAtUtc).toBe(true);
        expect(local(e.endedAtUtc!, 0).date > e.endDate).toBe(true);
        for (const x of d.experimentDays) {
          expect(x.date >= e.startDate && x.date <= e.endDate).toBe(true);
        }
      }),
      runs,
    );
  });

  it('reports exactly what the simulated person did, and adherence drives short-form video', () => {
    fc.assert(
      fc.property(seedArb, (seed) => {
        const d = generateDemo(today, DEMO_DAYS, { seed });
        const sim = new Map(d.simulation.map((s) => [s.localDate, s]));
        for (const x of d.experimentDays) expect(x.adherence).toBe(sim.get(x.date)!.actualAdherence);
        for (const s of d.simulation) {
          const kept = s.shortVideoMin / s.habitualShortVideoMin;
          const slack = 7.5 / s.habitualShortVideoMin; // rounding to the 15-minute step
          if (s.phase === 'before' || s.phase === 'reference') {
            expect(s.actualAdherence).toBeNull();
            expect(Math.abs(kept - 1)).toBeLessThanOrEqual(slack + 1e-9);
          }
          if (s.actualAdherence === 'yes') expect(kept).toBeLessThanOrEqual(0.4 + slack + 1e-9);
          if (s.actualAdherence === 'partly') {
            expect(kept).toBeGreaterThanOrEqual(0.45 - slack - 1e-9);
            expect(kept).toBeLessThanOrEqual(0.75 + slack + 1e-9);
          }
          if (s.actualAdherence === 'no') expect(kept).toBeGreaterThanOrEqual(0.85 - slack - 1e-9);
          if (s.phase === 'experiment') expect(s.actualAdherence).not.toBeNull();
        }
      }),
      runs,
    );
  });

  it('includes partial adherence or non-adherence in most simulated experiments', () => {
    const seeds = Array.from({ length: 100 }, (_, i) => i + 1);
    const mixed = seeds.filter((seed) =>
      generateDemo(today, DEMO_DAYS, { seed }).simulation.some((s) => s.actualAdherence === 'partly' || s.actualAdherence === 'no'),
    );
    expect(mixed.length).toBeGreaterThanOrEqual(95);
    expect(base.simulation.some((s) => s.actualAdherence === 'no')).toBe(true);
    expect(base.simulation.some((s) => s.actualAdherence === 'partly')).toBe(true);
  });

  it('copies simulated behaviour into the log unchanged (no post-generation edits)', () => {
    const sim = new Map(base.simulation.map((s) => [s.localDate, s]));
    for (const l of base.logs) {
      const s = sim.get(l.localDate)!;
      if (l.shortVideoMin !== null) expect(l.shortVideoMin).toBe(s.shortVideoMin);
      if (l.screenTimeMin !== null) expect(l.screenTimeMin).toBe(s.screenTimeMin);
      if (l.sleepHours !== null) expect(l.sleepHours).toBe(s.sleepHours);
    }
  });

  it('leaves practice almost no room to separate the reference and experiment windows', () => {
    fc.assert(
      fc.property(seedArb, (seed) => {
        for (const v of Object.values(practiceContribution(generateDemo(today, DEMO_DAYS, { seed })))) {
          expect(Math.abs(v)).toBeLessThan(0.1);
        }
      }),
      runs,
    );
  });
});

describe('practice curve', () => {
  it('saturates: non-decreasing, bounded, with shrinking gains', () => {
    for (const id of BATTERY_ORDER) {
      const g = Array.from({ length: 80 }, (_, n) => demoPracticeGain(id, n));
      expect(g[0]).toBe(0);
      for (let n = 1; n < g.length; n++) {
        expect(g[n]!).toBeGreaterThanOrEqual(g[n - 1]!);
        if (n > 1) expect(g[n]! - g[n - 1]!).toBeLessThan(g[n - 1]! - g[n - 2]!);
      }
      // ≥ 99% of the total gain after 30 batteries; the last 50 add less than 1%.
      expect(g[30]! / g[79]!).toBeGreaterThan(0.99);
    }
  });
});

describe('missingness', () => {
  const coverage = (d: DemoDataset) => {
    const s = new Set(d.sessions.map((x) => x.localDate));
    const l = new Set(d.logs.map((x) => x.localDate));
    const days = d.simulation.map((x) => x.localDate);
    return {
      assessmentOnly: days.filter((x) => s.has(x) && !l.has(x)).length,
      logOnly: days.filter((x) => !s.has(x) && l.has(x)).length,
      sessionRate: s.size / days.length,
      logRate: l.size / days.length,
    };
  };

  it('has log-only and assessment-only days and empty fields in the default dataset', () => {
    const c = coverage(base);
    expect(c.assessmentOnly).toBeGreaterThan(0);
    expect(c.logOnly).toBeGreaterThan(0);
    expect(base.logs.some((l) => ACTIVE_ANALYSIS_KEYS.some((k) => l[k] === null))).toBe(true);
  });

  it('keeps missingness rates plausible across seeds and the two streams independent', () => {
    const rows = Array.from({ length: 100 }, (_, i) => coverage(generateDemo(today, DEMO_DAYS, { seed: i + 1 })));
    const mean = (k: keyof (typeof rows)[number]) => rows.reduce((a, r) => a + r[k], 0) / rows.length;
    expect(mean('sessionRate')).toBeGreaterThan(0.75);
    expect(mean('sessionRate')).toBeLessThan(0.92);
    expect(mean('logRate')).toBeGreaterThan(0.75);
    expect(mean('logRate')).toBeLessThan(0.92);
    expect(rows.filter((r) => r.logOnly > 0).length).toBeGreaterThanOrEqual(95);
    expect(rows.filter((r) => r.assessmentOnly > 0).length).toBeGreaterThanOrEqual(95);
  });

  it('does not move other values when a day is missing', () => {
    // Same seed, different "now": today's battery disappears, earlier values stay.
    const early = generateDemo(today, DEMO_DAYS, { nowUtc: `${today}T00:00:00.000Z` });
    expect(early.simulation.slice(0, -1).map((s) => s.cognitiveState)).toEqual(
      base.simulation.slice(0, -1).map((s) => s.cognitiveState),
    );
  });
});

describe('relationships', () => {
  const pairs = (d: DemoDataset) => {
    const out: number[] = [];
    ACTIVE_ANALYSIS_KEYS.forEach((a, i) =>
      ACTIVE_ANALYSIS_KEYS.slice(i + 1).forEach((b) => {
        const rows = d.logs.filter((l) => l[a] !== null && l[b] !== null);
        const rho = spearman(rows.map((l) => l[a]!), rows.map((l) => l[b]!));
        if (rho !== null) out.push(Math.abs(rho));
      }),
    );
    return out;
  };

  it('has no perfect or near-perfect correlation between log fields', () => {
    for (let seed = 1; seed <= 30; seed++) {
      expect(Math.max(...pairs(generateDemo(today, DEMO_DAYS, { seed })))).toBeLessThan(0.9);
    }
    expect(Math.max(...pairs(base))).toBeLessThan(0.9);
  });

  it('keeps energy and sleep hours distinct series', () => {
    const rows = base.logs.filter((l) => l.energy !== null && l.sleepHours !== null);
    expect(Math.abs(spearman(rows.map((l) => l.energy!), rows.map((l) => l.sleepHours!))!)).toBeLessThan(0.8);
  });
});

describe('demo isolation', () => {
  it('flags and names every record as demo', () => {
    fc.assert(
      fc.property(seedArb, (seed) => {
        const d = generateDemo(today, DEMO_DAYS, { seed });
        for (const s of d.sessions) {
          expect(s.isDemo).toBe(true);
          expect(s.id.startsWith('demo-')).toBe(true);
          expect(s.batteryId!.startsWith('demo-')).toBe(true);
          expect(s.device.installId).toBe('demo');
          expect(s.trials).toEqual([]);
        }
        for (const l of d.logs) expect(l.isDemo).toBe(true);
        expect(d.experiment!.isDemo).toBe(true);
        expect(d.experiment!.id.startsWith('demo-')).toBe(true);
      }),
      { numRuns: 10 },
    );
  });
});

describe('short ranges', () => {
  it('omits the experiment when the range cannot hold it, and handles empty ranges', () => {
    const short = generateDemo(today, 14);
    expect(short.experiment).toBeNull();
    expect(short.experimentDays).toEqual([]);
    expect(short.simulation).toHaveLength(14);
    expect(short.simulation.every((s) => s.actualAdherence === null)).toBe(true);
    expect(generateDemo(today, 0)).toEqual({ sessions: [], logs: [], experiment: null, experimentDays: [], simulation: [] });
  });
});
