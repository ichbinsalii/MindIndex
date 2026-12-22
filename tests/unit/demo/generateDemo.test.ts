import fc from 'fast-check';

import { BATTERY_ORDER, TASKS } from '@/core/assessment-engine/registry';
import { planExperiment } from '@/core/experiments';
import { isCurrentRating } from '@/core/lifestyle/eligibility';
import { resultCounts } from '@/core/scoring-engine';
import { dPrime, spearman } from '@/core/statistics';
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

import { MIN_PRACTICE_WINDOW_DAYS, practiceContribution, practiceWindowCheck } from '../../helpers/demoMetrics';

const today = '2026-12-18';
const base = generateDemo(today);

const dateArb = fc
  .integer({ min: Date.UTC(2020, 0, 1), max: Date.UTC(2035, 11, 31) })
  .map((ms) => new Date(ms).toISOString().slice(0, 10));
const seedArb = fc.integer({ min: 1, max: 2 ** 31 - 1 });
/** Real-world offsets, minutes east of UTC. */
const offsetArb = fc.constantFrom(-600, -480, -300, -180, 0, 60, 180, 330, 345, 540, 600, 780, 840);
const runs = { numRuns: 40 };
/**
 * Every property in this file draws the same cases on every run, so CI is reproducible. A failure
 * prints the failing case; to explore other cases locally, change this seed for one run.
 */
const FAST_CHECK_SEED = 20261219;
fc.configureGlobal({ seed: FAST_CHECK_SEED });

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

  it('pins the default dataset (regression guard: update deliberately with D-044/D-045 notes)', () => {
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
      first: { rt_median_ms: 340.41 },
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
        expect(d.logs.length).toBeGreaterThan(30);
        expect(d.logs.filter((l) => l.shortVideoMin !== null && l.screenTimeMin !== null).length).toBeGreaterThan(20);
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

  it('keeps task results finite and plausible: the primary metric, and counts only where the screens need them', () => {
    const limits = {
      reaction_time: [180, 700],
      sustained_attention: [0, 4],
      working_memory_nback: [0, 4],
      symbol_match: [5, 90],
    } as const;
    const countKeys = {
      reaction_time: [],
      sustained_attention: ['scored_trial_count', 'omission_rate', 'commission_rate'],
      working_memory_nback: ['scored_trial_count', 'nback_hit_rate', 'nback_false_alarm_rate'],
      symbol_match: [],
    } as const;
    fc.assert(
      fc.property(seedArb, (seed) => {
        const sessions = generateDemo(today, DEMO_DAYS, { seed }).sessions;
        expect(sessions.length).toBeGreaterThanOrEqual(100);
        for (const s of sessions) {
          expect(Object.keys(s.metrics)).toEqual([TASKS[s.assessmentId].primaryMetric, ...countKeys[s.assessmentId]]);
          const v = s.metrics[TASKS[s.assessmentId].primaryMetric]!;
          expect(Number.isFinite(v)).toBe(true);
          expect(v).toBeGreaterThanOrEqual(limits[s.assessmentId][0]);
          expect(v).toBeLessThanOrEqual(limits[s.assessmentId][1]);
        }
      }),
      runs,
    );
  });

  it('gives every simulated go/no-go and two-back result whole counts that agree with its d′', () => {
    for (const s of base.sessions) {
      const counts = resultCounts(s);
      if (s.assessmentId === 'reaction_time' || s.assessmentId === 'symbol_match') {
        expect(counts).toBeNull();
        continue;
      }
      const { targets, missed, others, tapped } = counts!;
      const own = s.metrics[TASKS[s.assessmentId].primaryMetric]!;
      const step = (m: number, t: number) => dPrime(targets - m, m, t, others - t)!;
      const closest = Math.abs(step(missed, tapped) - own);
      // One mistake more or fewer never lies closer to the simulated value.
      const fewer = missed + tapped === 0 ? [] : [missed === tapped ? step(missed - 1, tapped) : step(missed, tapped - 1)];
      const more = missed === tapped ? step(missed, tapped + 1) : step(missed + 1, tapped);
      for (const other of [...fewer, more]) expect(closest).toBeLessThanOrEqual(Math.abs(other - own) + 0.01);
    }
  });

  it('keeps retired fields and historical ratings empty (backward-compatible shape)', () => {
    expect(base.logs.length).toBeGreaterThan(30);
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
        expect(byBattery.size).toBeGreaterThan(30);
        expect(d.logs.length).toBeGreaterThan(30);
        expect(d.experimentDays.length).toBeGreaterThan(0);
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
        expect(d.sessions.length).toBeGreaterThan(0);
        expect(d.logs.length).toBeGreaterThan(0);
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
      expect(perDay.size).toBeGreaterThan(30);
      for (const n of perDay.values()) expect(n).toBe(BATTERY_ORDER.length);
    }
  });
});

describe('temporal ordering of causes (counterfactual adherence)', () => {
  const runs2 = { numRuns: 15 };
  it('keeps every morning battery independent of that same day’s behaviour', () => {
    fc.assert(
      fc.property(seedArb, (seed) => {
        const yes = generateDemo(today, DEMO_DAYS, { seed, forceAdherence: 'yes' });
        const no = generateDemo(today, DEMO_DAYS, { seed, forceAdherence: 'no' });
        const e = yes.experiment!;
        const at = (d: DemoDataset, date: string) => d.simulation.find((s) => s.localDate === date)!;
        const batteryOn = (d: DemoDataset, date: string) => d.sessions.filter((s) => s.localDate === date).map((s) => s.metrics);
        // Before the experiment nothing differs.
        expect(yes.simulation.filter((s) => s.localDate < e.startDate)).toEqual(no.simulation.filter((s) => s.localDate < e.startDate));
        // First experiment day: its behaviour differs, its night, morning state and battery do not.
        const [y0, n0] = [at(yes, e.startDate), at(no, e.startDate)];
        expect(y0.shortVideoMin).toBeLessThan(n0.shortVideoMin + 1e-9);
        expect([y0.sleepHours, y0.fatigueLatent, y0.cognitiveState, y0.stressBeforeAssessment, y0.shortVideoBeforeAssessmentMin])
          .toEqual([n0.sleepHours, n0.fatigueLatent, n0.cognitiveState, n0.stressBeforeAssessment, n0.shortVideoBeforeAssessmentMin]);
        expect(batteryOn(yes, e.startDate)).toEqual(batteryOn(no, e.startDate));
        // Every day: the morning inputs are yesterday's values, never today's.
        for (const d of [yes, no]) {
          d.simulation.forEach((s, i) => {
            if (i === 0) return;
            const prev = d.simulation[i - 1]!;
            expect(s.shortVideoBeforeAssessmentMin).toBeCloseTo(prev.shortVideoMin, 9);
            expect(s.stressBeforeAssessment).toBe(prev.stressLatent);
          });
        }
      }),
      runs2,
    );
  });

  it('lets a change in short-form video reach the tasks only from the next morning', () => {
    const yes = generateDemo(today, DEMO_DAYS, { forceAdherence: 'yes' });
    const no = generateDemo(today, DEMO_DAYS, { forceAdherence: 'no' });
    const e = yes.experiment!;
    const days = yes.simulation.filter((s) => s.localDate > e.startDate && s.localDate <= addDays(e.endDate, 1));
    expect(days).toHaveLength(14);
    // Differing video the evening before changes the next morning's state.
    const differing = days.filter((s) => {
      const other = no.simulation.find((x) => x.localDate === s.localDate)!;
      return s.shortVideoBeforeAssessmentMin !== other.shortVideoBeforeAssessmentMin;
    });
    expect(differing.length).toBeGreaterThan(10);
    for (const s of differing) {
      const other = no.simulation.find((x) => x.localDate === s.localDate)!;
      expect(s.cognitiveState).not.toBe(other.cognitiveState);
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
        // Both windows must hold enough observations for the comparison to exist at all.
        expect(scored.filter((x) => x >= e.referenceStart && x < e.startDate).length).toBeGreaterThanOrEqual(5);
        expect(scored.filter((x) => x >= e.startDate && x <= e.endDate).length).toBeGreaterThanOrEqual(5);
        expect(d.experimentDays.length).toBeGreaterThan(0);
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
        expect(d.simulation.filter((s) => s.phase === 'experiment')).toHaveLength(14);
        expect(d.experimentDays.length).toBeGreaterThan(0);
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
    let compared = 0;
    for (const l of base.logs) {
      const s = sim.get(l.localDate)!;
      if (l.shortVideoMin !== null) { expect(l.shortVideoMin).toBe(s.shortVideoMin); compared++; }
      if (l.screenTimeMin !== null) { expect(l.screenTimeMin).toBe(s.screenTimeMin); compared++; }
      if (l.sleepHours !== null) { expect(l.sleepHours).toBe(s.sleepHours); compared++; }
    }
    expect(compared).toBeGreaterThan(100);
  });

  // Why there is no "below 0.1 SD for every seed" assertion: the practice gap between the windows
  // is bounded by (gain − practice at the first assessed reference day) / sd, which shrinks as
  // e^(−n/τ) in the batteries n done before the reference window. Missingness is independent of
  // the experiment, so a long early gap can leave n small (seed 3991176: 10 batteries, n-back
  // gap 0.132 SD). The bound is the property that holds for every seed; the 0.1 SD figure holds
  // for the shipped seed and for the large majority of seeds, checked below on a fixed seed list.
  it('keeps the practice gap between the windows inside the bound the practice curve allows', () => {
    let comparable = 0;
    fc.assert(
      fc.property(seedArb, (seed) => {
        const data = generateDemo(today, DEMO_DAYS, { seed });
        const check = practiceWindowCheck(data);
        if (check.status === 'insufficient') {
          // Too few observations is not a pass or a failure of the bound: the gap is undefined.
          expect(Math.min(check.nReference, check.nExperiment)).toBeLessThan(MIN_PRACTICE_WINDOW_DAYS);
          for (const v of Object.values(practiceContribution(data))) expect(v).toBeNaN();
          return;
        }
        comparable++;
        for (const id of BATTERY_ORDER) {
          const v = check.contribution[id];
          expect(Number.isFinite(v)).toBe(true);
          // ± 0.0005: the contribution is rounded to three decimals.
          expect(v).toBeGreaterThanOrEqual(-0.0005);
          expect(v).toBeLessThanOrEqual(check.bound[id] + 0.0005);
        }
      }),
      runs,
    );
    // Not vacuous: nearly every drawn seed has two comparable windows.
    expect(comparable).toBeGreaterThanOrEqual(Math.ceil(0.9 * runs.numRuns));
  });

  it('keeps the practice gap below 0.1 SD for the shipped seed', () => {
    const check = practiceWindowCheck(base);
    expect(check.status).toBe('ok');
    if (check.status !== 'ok') return;
    for (const id of BATTERY_ORDER) expect(Math.abs(check.contribution[id])).toBeLessThan(0.1);
  });

  it('keeps the practice gap below 0.1 SD on nearly all of a fixed list of 200 seeds', () => {
    // Measured on seeds 1..200 when this test was written: 200 comparable, 200 below 0.1 SD.
    // A 2000-seed sweep found 4 insufficient seeds and 1 above 0.1 SD (about 0.25 %), so the
    // floors below (98 %) leave room for that rate and still catch a model that drifts.
    const seeds = Array.from({ length: 200 }, (_, i) => i + 1);
    let comparable = 0;
    let below = 0;
    for (const seed of seeds) {
      const check = practiceWindowCheck(generateDemo(today, DEMO_DAYS, { seed }));
      if (check.status === 'insufficient') continue;
      comparable++;
      for (const id of BATTERY_ORDER) expect(check.contribution[id]).toBeLessThanOrEqual(check.bound[id] + 0.0005);
      if (BATTERY_ORDER.every((id) => Math.abs(check.contribution[id]) < 0.1)) below++;
    }
    expect(comparable).toBeGreaterThanOrEqual(196);
    expect(below).toBeGreaterThanOrEqual(Math.ceil(0.98 * comparable));
  });

  it('reports a seed with too few reference days as insufficient, not as a failure', () => {
    // Seed 3745687 has only 4 assessed reference days (found by the 2000-seed sweep).
    const data = generateDemo(today, DEMO_DAYS, { seed: 3_745_687 });
    const check = practiceWindowCheck(data);
    expect(check).toMatchObject({ status: 'insufficient', nReference: 4 });
    for (const v of Object.values(practiceContribution(data))) expect(v).toBeNaN();
  });

  it('explains the seed above 0.1 SD: few batteries before the reference window, gap inside the bound', () => {
    const check = practiceWindowCheck(generateDemo(today, DEMO_DAYS, { seed: 3_991_176 }));
    expect(check.status).toBe('ok');
    if (check.status !== 'ok') return;
    expect(check.batteriesAtReferenceStart).toBeLessThanOrEqual(10);
    expect(check.contribution.working_memory_nback).toBeGreaterThan(0.1);
    for (const id of BATTERY_ORDER) expect(check.contribution[id]).toBeLessThanOrEqual(check.bound[id] + 0.0005);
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
        expect(rows.length).toBeGreaterThanOrEqual(20);
        const rho = spearman(rows.map((l) => l[a]!), rows.map((l) => l[b]!));
        expect(rho).not.toBeNull();
        out.push(Math.abs(rho!));
      }),
    );
    return out;
  };

  it('has no perfect or near-perfect correlation between log fields', () => {
    const allPairs = (ACTIVE_ANALYSIS_KEYS.length * (ACTIVE_ANALYSIS_KEYS.length - 1)) / 2;
    for (let seed = 1; seed <= 30; seed++) {
      const rhos = pairs(generateDemo(today, DEMO_DAYS, { seed }));
      expect(rhos).toHaveLength(allPairs);
      expect(Math.max(...rhos)).toBeLessThan(0.9);
    }
    expect(pairs(base)).toHaveLength(allPairs);
    expect(Math.max(...pairs(base))).toBeLessThan(0.9);
  });

  it('keeps energy and sleep hours distinct series', () => {
    const rows = base.logs.filter((l) => l.energy !== null && l.sleepHours !== null);
    expect(rows.length).toBeGreaterThanOrEqual(20);
    const rho = spearman(rows.map((l) => l.energy!), rows.map((l) => l.sleepHours!));
    expect(rho).not.toBeNull();
    expect(Math.abs(rho!)).toBeLessThan(0.8);
  });
});

describe('demo isolation', () => {
  it('flags and names every record as demo', () => {
    fc.assert(
      fc.property(seedArb, (seed) => {
        const d = generateDemo(today, DEMO_DAYS, { seed });
        expect(d.sessions.length).toBeGreaterThan(0);
        expect(d.logs.length).toBeGreaterThan(0);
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
