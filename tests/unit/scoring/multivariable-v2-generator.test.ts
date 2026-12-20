/**
 * Generator version 2 (docs/STATISTICAL_ENGINE_PHASE3_1.md §7): recording, new scenarios,
 * contamination switch and the pilot grid.
 */
import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { analyzeMultivariableV2, consolidateDays, exposureValidity, MULTIVARIABLE_V2_PARAMETERS } from '@/core/scoring-engine';
import { localDateToDayNumber } from '@/core/scoring-engine/dates';

import {
  analyticZeroDomains,
  cellKey,
  CONTAMINATION_SCENARIOS,
  P3_SCENARIOS,
  P3_TODAY,
  pilotCells,
  pilotCellsV2,
  simulateP3,
  structuralTruth,
  tierOf,
  type P3Cell,
  type P3Scenario,
} from '../../helpers/multivariableSim';

const cell = (scenario: P3Scenario, days = 120, missing: P3Cell['missing'] = 'none'): P3Cell => ({ scenario, days, phi: 0.3, missing });
const v2 = { generator: 2 as const };
const todayNum = localDateToDayNumber(P3_TODAY)!;

function invalidDays(days: ReturnType<typeof simulateP3>['days']) {
  const { byDay } = consolidateDays(days, todayNum);
  return [...byDay.entries()].filter(([, d]) => exposureValidity(d) !== null).map(([n]) => n);
}

describe('generator version 2', () => {
  it('changes only screen time for every v1 scenario (no new random draws)', () => {
    for (const { cell: c } of pilotCells()) {
      const a = simulateP3(c, `g2|${cellKey(c)}`).days;
      const b = simulateP3(c, `g2|${cellKey(c)}`, v2).days;
      expect(b.length).toBe(a.length);
      b.forEach((day, i) => {
        const { screenTimeMin: _s1, ...restB } = day.lifestyle;
        const { screenTimeMin: _s2, ...restA } = a[i]!.lifestyle;
        expect(restB).toEqual(restA);
        expect(day.domainZ).toEqual(a[i]!.domainZ);
      });
    }
  });

  it('never violates D-041 in clean or legitimately unusual data', () => {
    for (const { cell: c } of pilotCellsV2()) {
      if (c.scenario === 'R-influential-inconsistent') continue;
      for (let rep = 0; rep < 3; rep++) expect(invalidDays(simulateP3(c, `g2v|${cellKey(c)}|${rep}`, v2).days)).toEqual([]);
    }
  });

  it('v1 rounding could put screen time below video; version 2 cannot', () => {
    let v1Violations = 0;
    for (let rep = 0; rep < 40; rep++) v1Violations += invalidDays(simulateP3(cell('P-null', 365), `g2r|${rep}`).days).length;
    expect(v1Violations).toBeGreaterThan(0);
  });

  it('R-influential-inconsistent violates the screen-time rule on the erroneous day and is refused', () => {
    let refused = 0;
    for (let rep = 0; rep < 5; rep++) {
      const { days } = simulateP3(cell('R-influential-inconsistent'), `g2i|${rep}`, v2);
      const bad = invalidDays(days);
      expect(bad.length).toBeLessThanOrEqual(1);
      const res = analyzeMultivariableV2(days, P3_TODAY, { ...MULTIVARIABLE_V2_PARAMETERS, minObservations: 30, replicates: 19 }, {
        domains: ['reaction'],
        comparison: false,
      })!.results[0]!;
      if (bad.length === 1) {
        expect(res.reasons).toEqual(['invalid_exposure_entry']);
        refused++;
      }
    }
    expect(refused).toBeGreaterThanOrEqual(4);
  });

  it('the contamination switch keeps every random draw and removes only the errors', () => {
    for (const s of CONTAMINATION_SCENARIOS) {
      const dirty = simulateP3(cell(s), `g2c|${s}`, v2).days;
      const clean = simulateP3(cell(s), `g2c|${s}`, { generator: 2, contamination: false }).days;
      const videoDiff = dirty.filter((d, i) => d.lifestyle.shortVideoMin !== clean[i]!.lifestyle.shortVideoMin).length;
      const yDiff = dirty.filter((d, i) => JSON.stringify(d.domainZ) !== JSON.stringify(clean[i]!.domainZ)).length;
      if (s === 'R-influential' || s === 'R-influential-inconsistent') {
        expect(videoDiff).toBe(1);
        expect(yDiff).toBe(1);
      } else {
        // A slip on a day recorded as 0 minutes changes nothing.
        expect(videoDiff).toBeLessThanOrEqual(s === 'R-error-slip' ? 1 : 3);
        expect(yDiff).toBe(0);
        let slipped = 0;
        for (let rep = 0; rep < 6; rep++) {
          const a = simulateP3(cell(s), `g2c|${s}|${rep}`, v2).days;
          const b = simulateP3(cell(s), `g2c|${s}|${rep}`, { generator: 2, contamination: false }).days;
          slipped += a.filter((d, i) => d.lifestyle.shortVideoMin !== b[i]!.lifestyle.shortVideoMin).length;
        }
        expect(slipped).toBeGreaterThanOrEqual(s === 'R-error-slip' ? 4 : 12);
        dirty.forEach((d, i) => {
          if (d.lifestyle.shortVideoMin !== clean[i]!.lifestyle.shortVideoMin) {
            expect(d.lifestyle.shortVideoMin).toBe(Math.min(720, 10 * clean[i]!.lifestyle.shortVideoMin!));
          }
        });
      }
      expect(invalidDays(clean)).toEqual([]);
    }
  });

  it('R-highexp adds about 3% legitimate high days with consistent screen time', () => {
    let high = 0;
    let total = 0;
    for (let rep = 0; rep < 10; rep++) {
      const a = simulateP3(cell('R-highexp', 365), `g2h|${rep}`, v2).days;
      const b = simulateP3(cell('P-effect', 365), `g2h|${rep}`, v2).days;
      total += a.length;
      // Same base path until the first extra draw; count days far above the typical range.
      high += a.filter((d) => (d.lifestyle.shortVideoMin ?? 0) >= 165).length - b.filter((d) => (d.lifestyle.shortVideoMin ?? 0) >= 165).length;
    }
    expect(high / total).toBeGreaterThan(0.015);
    expect(high / total).toBeLessThan(0.05);
  });

  it('P-null-c6 has cross-domain noise correlation near 0.6 and R-hetero2 keeps mean variance near 1', () => {
    const corr = (a: number[], b: number[]) => {
      const n = a.length;
      const ma = a.reduce((x, y) => x + y, 0) / n;
      const mb = b.reduce((x, y) => x + y, 0) / n;
      let sab = 0;
      let saa = 0;
      let sbb = 0;
      for (let i = 0; i < n; i++) {
        sab += (a[i]! - ma) * (b[i]! - mb);
        saa += (a[i]! - ma) ** 2;
        sbb += (b[i]! - mb) ** 2;
      }
      return sab / Math.sqrt(saa * sbb);
    };
    const ys = simulateP3(cell('P-null-c6', 4000), 'g2corr', v2).days.filter((d) => d.domainZ.reaction !== null);
    const r = corr(ys.map((d) => d.domainZ.reaction!), ys.map((d) => d.domainZ.attention!));
    expect(r).toBeGreaterThan(0.5);
    expect(r).toBeLessThan(0.7);
    const h = simulateP3(cell('R-hetero2', 4000), 'g2var', v2).days.filter((d) => d.domainZ.attention !== null);
    const att = h.map((d) => d.domainZ.attention!);
    const m = att.reduce((x, y) => x + y, 0) / att.length;
    const v = att.reduce((x, y) => x + (y - m) ** 2, 0) / att.length;
    // Var(attention) = Var(trend) + 1 for unit-variance noise; the trend 0.3·d/D adds 0.0075.
    expect(v).toBeGreaterThan(0.85);
    expect(v).toBeLessThan(1.2);
  });

  it('defines the pre-registered grid, truths and analytic zeros', () => {
    const grid = pilotCellsV2();
    const count = (t: 'P' | 'R' | 'E') => grid.filter((g) => tierOf(g.cell.scenario) === t);
    expect(count('P')).toHaveLength(24);
    expect(count('R')).toHaveLength(23);
    expect(count('E')).toHaveLength(4);
    expect(count('P').every((g) => g.reps === 200)).toBe(true);
    expect(count('R').every((g) => g.reps === 150)).toBe(true);
    expect(count('E').every((g) => g.reps === 100)).toBe(true);
    expect(new Set(grid.map((g) => cellKey(g.cell))).size).toBe(grid.length);
    expect(structuralTruth('R-error-slip')).toEqual({ reaction: 0.3, attention: 0, working_memory: 0.3, processing_speed: 0 });
    expect(structuralTruth('R-influential-inconsistent')).toEqual({ reaction: 0, attention: 0, working_memory: 0, processing_speed: 0 });
    expect(analyticZeroDomains('P-confound')).toEqual([]);
    expect(analyticZeroDomains('P-null-c6')).toEqual(DOMAIN_IDS);
    expect(() => simulateP3(cell('R-hetero2'), 'x')).toThrow();
    expect(P3_SCENARIOS).toHaveLength(17);
  });
});
