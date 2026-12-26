import { describe, expect, it } from '@jest/globals';

import { VALIDITY_RULES } from '@/core/scoring-engine/session-metrics';
import { en } from '@/i18n/en';
import { tr } from '@/i18n/tr';

describe('reason for a run with too few usable times', () => {
  const percent = Math.round(VALIDITY_RULES.reaction_time.minValidRtRatio * 100);

  it('states the limit of the rule', () => {
    expect(en.result.invalidReason.low_valid_trial_ratio).toContain(`${percent}%`);
    expect(tr.result.invalidReason.low_valid_trial_ratio).toContain(`%${percent}`);
  });

  // The rule counts usable times only. Trials are also lost to the timing of the phone, so the
  // sentence must not name what the person did.
  it('does not say that the person missed or was early', () => {
    expect(en.result.invalidReason.low_valid_trial_ratio).not.toMatch(/miss|early/i);
    expect(tr.result.invalidReason.low_valid_trial_ratio).not.toMatch(/kaçır|erken/i);
  });
});
