/**
 * Phase 6 generator v3 continuity tests (docs/phase6/05_SIMULATION_PROTOCOL_v0.1.md §3). Always on and cheap.
 *
 * With every new source off, v3 must reproduce the protocol v2 generator bit for bit on the paths it was copied
 * from; each new source must change only the fields it is meant to change.
 */
import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { simulateP3, type P3Scenario } from '../../helpers/multivariableSim';
import { simulateP6, structuralBeta, type P6Cell, type P6Stress } from '../../helpers/p6/generatorV3';

const base = (over: Partial<P6Cell>): P6Cell => ({
  days: 120,
  psi: 0.3,
  reliability: 1,
  rhoX: 0.3,
  beta: 0,
  missing: 'none',
  reportRatio: 0,
  stress: 'none',
  ...over,
});

const SEEDS = ['p6smoke|gen|a', 'p6smoke|gen|b', 'p6smoke|gen|c'];

describe('generator v3 equals generator v2 with the new sources off', () => {
  const mappings: { scenario: P3Scenario; beta: number; stress: P6Stress }[] = [
    { scenario: 'P-null', beta: 0, stress: 'none' },
    { scenario: 'P-effect', beta: 0.3, stress: 'none' },
    { scenario: 'E-unmeasured', beta: 0.3, stress: 'confound-strong' },
    { scenario: 'R-feedback', beta: 0.3, stress: 'feedback' },
    { scenario: 'R-error-slip', beta: 0.3, stress: 'slip' },
  ];
  for (const { scenario, beta, stress } of mappings) {
    for (const days of [60, 365]) {
      for (const phi of [0.3, 0.6]) {
        for (const missing of ['none', 'mcar', 'informative'] as const) {
          it(`${scenario} d${days} phi${phi} ${missing}`, () => {
            for (const seed of SEEDS) {
              const label = `${seed}|${scenario}|${days}|${phi}|${missing}`;
              const v2 = simulateP3({ scenario, days, phi, missing }, label, { generator: 2 });
              const v3 = simulateP6(base({ days, psi: phi, beta, missing, stress }), label);
              expect(v3.days).toEqual(v2.days);
              expect(v3.beta).toEqual(v2.truth);
            }
          });
        }
      }
    }
  }
});

describe('generator v3 new sources change only their own fields', () => {
  const cell = base({ days: 180, psi: 0.6, beta: 0.3, missing: 'mcar' });
  const label = 'p6smoke|gen|fields';
  const ref = simulateP6(cell, label).days;

  it('session error (reliability < 1) changes domain scores only, and changes them', () => {
    const v = simulateP6({ ...cell, reliability: 0.5 }, label).days;
    expect(v.map((d) => d.lifestyle)).toEqual(ref.map((d) => d.lifestyle));
    expect(v.map((d) => d.localDate)).toEqual(ref.map((d) => d.localDate));
    // Same missingness pattern.
    expect(v.map((d) => d.domainZ.reaction === null)).toEqual(ref.map((d) => d.domainZ.reaction === null));
    const changed = v.filter((d, i) => d.domainZ.reaction !== null && d.domainZ.reaction !== ref[i]!.domainZ.reaction).length;
    expect(changed).toBeGreaterThan(100);
  });

  it('session error has the stated variance', () => {
    // Long series, no missingness: Var(y_obs − y_ref) ≈ σ_m² = (1 − r)/r = 1 for r = 0.5 (rounding adds ~1e-3).
    const c = base({ days: 2000, psi: 0.3, reliability: 0.5 });
    const a = simulateP6({ ...c, reliability: 1 }, 'p6smoke|gen|var').days;
    const b = simulateP6(c, 'p6smoke|gen|var').days;
    const diff: number[] = [];
    a.forEach((d, i) => {
      for (const k of DOMAIN_IDS) {
        const x = d.domainZ[k];
        const y = b[i]!.domainZ[k];
        // Ignore clamped values.
        if (x != null && y != null && Math.abs(x) < 3.9 && Math.abs(y) < 3.9) diff.push(y - x);
      }
    });
    const mean = diff.reduce((s, v) => s + v, 0) / diff.length;
    const variance = diff.reduce((s, v) => s + (v - mean) ** 2, 0) / (diff.length - 1);
    expect(variance).toBeGreaterThan(0.9);
    expect(variance).toBeLessThan(1.1);
  });

  it('reporting error changes the recorded exposure fields only, and changes them', () => {
    const v = simulateP6({ ...cell, reportRatio: 0.3 }, label).days;
    expect(v.map((d) => d.domainZ)).toEqual(ref.map((d) => d.domainZ));
    v.forEach((d, i) => {
      const r = ref[i]!.lifestyle;
      expect(d.lifestyle.sleepHours).toEqual(r.sleepHours);
      expect(d.lifestyle.stress).toEqual(r.stress);
      expect(d.lifestyle.workHours).toEqual(r.workHours);
      expect(Object.keys(d.lifestyle)).toEqual(Object.keys(r));
    });
    const changed = v.filter((d, i) => d.lifestyle.shortVideoMin !== undefined && d.lifestyle.shortVideoMin !== ref[i]!.lifestyle.shortVideoMin).length;
    expect(changed).toBeGreaterThan(50);
  });

  it('level shift adds 0.5 to domain scores from one second-half day on, and nothing else', () => {
    const c = base({ days: 200, psi: 0.3 });
    const a = simulateP6(c, 'p6smoke|gen|shift').days;
    const b = simulateP6({ ...c, stress: 'level-shift' }, 'p6smoke|gen|shift').days;
    expect(b.map((d) => d.lifestyle)).toEqual(a.map((d) => d.lifestyle));
    const deltas = a.map((d, i) => Math.round(((b[i]!.domainZ.reaction as number) - (d.domainZ.reaction as number)) * 100) / 100);
    const first = deltas.findIndex((x) => x !== 0);
    expect(first).toBeGreaterThanOrEqual(100);
    expect(first).toBeLessThan(199);
    // Before the shift identical; after it +0.5 except where clamping at ±4 bites.
    expect(deltas.slice(0, first).every((x) => x === 0)).toBe(true);
    const after = deltas.slice(first);
    expect(after.filter((x) => x === 0.5).length / after.length).toBeGreaterThan(0.95);
  });

  it('weak confounding is half the strong one and both leave β unchanged', () => {
    expect(structuralBeta(base({ beta: 0.2, stress: 'confound-weak' }))).toEqual(structuralBeta(base({ beta: 0.2 })));
    expect(structuralBeta(base({ beta: 0.2 }))).toEqual({ reaction: 0.2, attention: 0, working_memory: 0.2, processing_speed: 0 });
  });

  it('rejects a reliability outside (0, 1]', () => {
    expect(() => simulateP6(base({ reliability: 0 }), 'p6smoke|x')).toThrow(/reliability/);
    expect(() => simulateP6(base({ reliability: 1.2 }), 'p6smoke|x')).toThrow(/reliability/);
  });

  it('accepts only the Phase 6 development, smoke and target namespaces (p6confirm| sealed)', () => {
    for (const ok of ['p6dev|a', 'p6smoke|a', 'p6target|a']) expect(() => simulateP6(base({ days: 30 }), ok)).not.toThrow();
    for (const bad of ['p6confirm|a', 'p3v2dev|a', 'p3v2confirm|a', 'dev|a', 'x']) expect(() => simulateP6(base({ days: 30 }), bad)).toThrow(/not allowed/);
  });

  it('randomized assignment changes the exposure, and the outcome only through β', () => {
    const c0 = base({ days: 200, beta: 0 });
    const a0 = simulateP6(c0, 'p6smoke|gen|assign');
    const r0 = simulateP6({ ...c0, assignment: { p: 0.5, shiftMin: 30 } }, 'p6smoke|gen|assign');
    expect(a0.assignment).toBeUndefined();
    expect(r0.assignment).toHaveLength(200);
    const share = r0.assignment!.reduce((s, v) => s + v, 0) / 200;
    expect(share).toBeGreaterThan(0.35);
    expect(share).toBeLessThan(0.65);
    // β = 0: scores identical, recorded video lower on assigned days.
    expect(r0.days.map((d) => d.domainZ)).toEqual(a0.days.map((d) => d.domainZ));
    const lower = r0.days.filter((d, i) => r0.assignment![i] === 1 && (d.lifestyle.shortVideoMin as number) < (a0.days[i]!.lifestyle.shortVideoMin as number)).length;
    expect(lower).toBeGreaterThan(50);
    // β ≠ 0: scores move in the effect domains only.
    const c1 = base({ days: 200, beta: 0.3 });
    const r1 = simulateP6({ ...c1, assignment: { p: 0.5, shiftMin: 30 } }, 'p6smoke|gen|assign');
    const a1 = simulateP6(c1, 'p6smoke|gen|assign');
    expect(r1.days.map((d) => d.domainZ.reaction)).not.toEqual(a1.days.map((d) => d.domainZ.reaction));
    expect(r1.days.map((d) => d.domainZ.attention)).toEqual(a1.days.map((d) => d.domainZ.attention));
  });

  it('t(5) innovations keep unit variance of the persistent state (rough check)', () => {
    const a = simulateP6(base({ days: 3000, psi: 0.3, stress: 't5' }), 'p6smoke|gen|t5').days;
    const ys = a.map((d) => d.domainZ.attention as number);
    // attention has no effect; trend 0.3·d/D adds variance 0.0075. Var(ε) = 1.
    const m = ys.reduce((s, v) => s + v, 0) / ys.length;
    const v = ys.reduce((s, x) => s + (x - m) ** 2, 0) / (ys.length - 1);
    expect(v).toBeGreaterThan(0.85);
    expect(v).toBeLessThan(1.15);
  });
});
