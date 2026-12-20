/**
 * Guard for protocol v2 §7: the v1 generator stays byte-for-byte identical for every v1 scenario.
 * The hash was computed from the v1 generator before any version-2 change and committed first.
 */
import { createHash } from 'node:crypto';

import { cellKey, pilotCells, simulateP3 } from '../../helpers/multivariableSim';

function v1OutputHash(): string {
  const h = createHash('sha256');
  for (const { cell } of pilotCells()) {
    for (const rep of [0, 1]) h.update(JSON.stringify(simulateP3(cell, `pin|${cellKey(cell)}|${rep}`)));
  }
  return h.digest('hex');
}

const PINNED_V1_HASH = '6fd4e36878fcae13d6b62b4e5244bfb021a7fbce1917afd37f765dfac0631990';

describe('generator version 1 is unchanged', () => {
  it('reproduces the pinned output for every v1 pilot cell', () => {
    expect(v1OutputHash()).toBe(PINNED_V1_HASH);
  });
});
