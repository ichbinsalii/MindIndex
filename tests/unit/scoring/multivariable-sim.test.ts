import { DOMAIN_IDS } from '@/core/assessment-engine/types';

import { cellKey, pilotCells, simulateP3, truthOf } from '../../helpers/multivariableSim';

describe('Phase 3 validation generator', () => {
  it('is deterministic per seed label and ends on the fixed date', () => {
    const cell = { scenario: 'P-effect' as const, days: 60, phi: 0.3, missing: 'none' as const };
    const a = simulateP3(cell, 'unit|1');
    expect(simulateP3(cell, 'unit|1')).toEqual(a);
    expect(simulateP3(cell, 'unit|2')).not.toEqual(a);
    expect(a.days).toHaveLength(60);
    expect(a.days[59]!.localDate).toBe('2026-12-18');
  });

  it('records values on the log control steps and clamps scores', () => {
    const { days } = simulateP3({ scenario: 'R-t3', days: 365, phi: 0.6, missing: 'none' }, 'unit|3');
    for (const d of days) {
      expect((d.lifestyle.shortVideoMin as number) % 15).toBe(0);
      expect(((d.lifestyle.sleepHours as number) * 2) % 1).toBe(0);
      expect(Number.isInteger(d.lifestyle.stress)).toBe(true);
      for (const k of DOMAIN_IDS) expect(Math.abs(d.domainZ[k] as number)).toBeLessThanOrEqual(4);
    }
  });

  it('applies MCAR at roughly the stated rates', () => {
    const { days } = simulateP3({ scenario: 'P-null', days: 2000, phi: 0.3, missing: 'mcar' }, 'unit|4');
    const noTest = days.filter((d) => d.domainZ.reaction === null).length / days.length;
    const noLog = days.filter((d) => d.lifestyle.shortVideoMin === undefined).length / days.length;
    expect(noTest).toBeGreaterThan(0.21);
    expect(noTest).toBeLessThan(0.29);
    expect(noLog).toBeGreaterThan(0.16);
    expect(noLog).toBeLessThan(0.24);
  });

  it('defines the pre-registered truths', () => {
    expect(truthOf('P-null')).toEqual({ reaction: 0, attention: 0, working_memory: 0, processing_speed: 0 });
    expect(truthOf('P-mediator').reaction).toBeCloseTo(0.16, 12);
    expect(truthOf('P-mediator').attention).toBeCloseTo(-0.14, 12);
    expect(truthOf('E-stress-mediator').working_memory).toBeCloseTo(0.12, 12);
    expect(truthOf('R-influential').reaction).toBe(0);
  });

  it('has the pilot grid of §10.8 with unique cells', () => {
    const cells = pilotCells();
    expect(new Set(cells.map((c) => cellKey(c.cell))).size).toBe(cells.length);
    expect(cells.filter((c) => c.cell.scenario.startsWith('P-'))).toHaveLength(23);
    expect(cells.filter((c) => c.cell.scenario.startsWith('R-'))).toHaveLength(13);
    expect(cells.filter((c) => c.cell.scenario.startsWith('E-'))).toHaveLength(4);
  });
});
