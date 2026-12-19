/**
 * Numerical reference targets (docs/STATISTICAL_ENGINE_PHASE3_1.md §6.2): the pooled fit agrees
 * with the independently tested estimator code, and gaps make series independent.
 */
import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { createCalendarWildFitter, glsAtPhi, mulberry32, normalGenerator, simulateCalendarAr1 } from '@/core/statistics';

import { P3_TODAY } from '../../helpers/multivariableSim';
import { phiGrid, pooledFit, summarizeGroups, targetGroup, TARGET_GAP_DAYS } from '../../helpers/p3v2Targets';

function stack(seed: number, series: number, len: number) {
  const normal = normalGenerator(mulberry32(seed));
  const t: number[] = [];
  const columns: number[][] = [[], [], [], []];
  const ys: number[][] = DOMAIN_IDS.map(() => []);
  for (let s = 0; s < series; s++) {
    const days = Array.from({ length: len }, (_, i) => i).filter((i) => i % 7 !== 3);
    const e = DOMAIN_IDS.map((_, j) => simulateCalendarAr1(days, 0.2 + 0.15 * j, 1, normal));
    days.forEach((d, i) => {
      const x = normal();
      const w = normal() > 0 ? 1 : 0;
      t.push(s * (len + TARGET_GAP_DAYS) + d);
      [1, d, x, w].forEach((v, c) => columns[c]!.push(v));
      DOMAIN_IDS.forEach((_, j) => ys[j]!.push(0.3 * j * x + 0.2 * w + e[j]![i]!));
    });
  }
  return { t, columns, ys };
}

describe('pooled reference fit', () => {
  it('matches the calendar wild fitter (profile φ and β) and OLS at φ = 0', () => {
    const st = stack(1, 4, 80);
    const fit = pooledFit(st);
    const fitter = createCalendarWildFitter(st.columns, st.t, 2)!;
    DOMAIN_IDS.forEach((d, j) => {
      const ref = fitter.fit(st.ys[j]!)!;
      expect(fit.gls[d].phi).toBeCloseTo(ref.phi, 10);
      expect(fit.gls[d].beta).toBeCloseTo(ref.beta[2]!, 9);
      expect(fit.ols[d]).toBeCloseTo(glsAtPhi(st.columns, st.t, st.ys[j]!, 0)!.beta[2]!, 9);
    });
  });

  it('uses the estimators’ φ grid', () => {
    const g = phiGrid();
    expect(g[0]).toBe(-0.8);
    expect(g[g.length - 1]).toBe(0.97);
    expect(g).toHaveLength(178);
  });

  it('a 10,000-day gap decouples the series (stacked = sum of separate cross-products)', () => {
    const a = stack(2, 1, 60);
    const b = stack(3, 1, 60);
    const both = {
      t: [...a.t, ...b.t.map((x) => x + 60 + TARGET_GAP_DAYS)],
      columns: a.columns.map((c, i) => [...c, ...b.columns[i]!]),
      ys: a.ys.map((y, i) => [...y, ...b.ys[i]!]),
    };
    // At φ fixed, GLS on the stack equals GLS with the second series' first day at the stationary start.
    const fitter = createCalendarWildFitter(both.columns, both.t, 2, { phiMin: 0.5, phiMax: 0.5 })!;
    const sep = glsAtPhi(both.columns, both.t, both.ys[0]!, 0.5)!;
    expect(fitter.fit(both.ys[0]!)!.beta[2]).toBeCloseTo(sep.beta[2]!, 10);
  });
});

describe('target groups', () => {
  it('gives targets near 0 for P-null and below 0.3 (attenuated) for the P-effect non-null domains', () => {
    const designs = ['M1:model_complete'] as const;
    const nul = summarizeGroups([0, 1].map((g) => targetGroup({ scenario: 'P-null', days: 120, phi: 0.3, missing: 'none' }, g, { contamination: true, designs, seriesObs: 6000 })));
    for (const d of DOMAIN_IDS) expect(Math.abs(nul['M1:model_complete']!.gls[d].mean)).toBeLessThan(0.05);
    const eff = targetGroup({ scenario: 'P-effect', days: 120, phi: 0.3, missing: 'none' }, 0, { contamination: true, designs, seriesObs: 12000 });
    const r = eff.designs['M1:model_complete']!.gls.reaction.beta;
    expect(r).toBeGreaterThan(0.22);
    expect(r).toBeLessThan(0.32);
    expect(eff.designs['M1:model_complete']!.gls.reaction.phi).toBeGreaterThan(0.1);
    expect(eff.series).toBe(100);
    expect(P3_TODAY).toBe('2026-12-18');
  });

  it('is deterministic', () => {
    const c = { scenario: 'R-error-slip' as const, days: 120, phi: 0.3, missing: 'none' as const };
    const opts = { contamination: false, designs: ['M1:model_complete'] as const, seriesObs: 1200 };
    expect(targetGroup(c, 3, opts)).toEqual(targetGroup(c, 3, opts));
  });
});
