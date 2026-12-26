/**
 * The Maestro flows select elements by on-screen text and only run by hand on a simulator, so a
 * renamed string would break them unnoticed. Every selector must match a string in both languages.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from '@jest/globals';

import { en } from '@/i18n/en';
import { tr } from '@/i18n/tr';

const FLOW = join(__dirname, '../../../.maestro/subflows/onboarding-and-tabs.yaml');

function strings(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  return node && typeof node === 'object' ? Object.values(node).flatMap(strings) : [];
}

const selectors = [...readFileSync(FLOW, 'utf8').matchAll(/(?:tapOn|assertVisible|visible): (".*")$/gm)].map(
  (m) => JSON.parse(m[1] as string) as string,
);

describe('Maestro flow selectors', () => {
  it('finds the selectors in the flow', () => {
    expect(selectors.length).toBeGreaterThanOrEqual(20);
  });

  it.each(selectors)('%s matches an English and a Turkish string', (selector) => {
    const whole = new RegExp(`^(?:${selector})$`);
    expect(strings(en).some((s) => whole.test(s))).toBe(true);
    expect(strings(tr).some((s) => whole.test(s))).toBe(true);
  });
});
