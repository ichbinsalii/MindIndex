import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { LIFESTYLE_PAIRS } from '@/core/scoring-engine/observations';
import { domainFindingSentence, formatQValue, loggedFindingSentence } from '@/features/analytics/format';
import { setLanguage } from '@/i18n';
import { ACTIVE_ANALYSIS_KEYS as ACTIVE_LIFESTYLE_VARIABLES } from '@/types/lifestyle';

const directions = ['positive', 'negative'] as const;
const CAUSAL = /\b(caus|because|led to|result(ed)? in|damag)|neden ol|yüzünden|sebep/i;

afterEach(() => setLanguage('en'));

describe.each(['en', 'tr'] as const)('finding sentences (%s)', (lang) => {
  beforeEach(() => setLanguage(lang));

  it.each(ACTIVE_LIFESTYLE_VARIABLES.flatMap((v) => DOMAIN_IDS.flatMap((d) => directions.map((dir) => [v, d, dir] as const))))(
    'domain finding %s · %s · %s is complete and associative',
    (variable, domain, direction) => {
      const sentence = domainFindingSentence(variable, domain, direction);
      expect(sentence).not.toMatch(/[{}]|insights\.|domains\./);
      expect(sentence).not.toMatch(CAUSAL);
    },
  );

  it.each(LIFESTYLE_PAIRS.flatMap((p) => directions.map((dir) => [p.variable, p.outcome, dir] as const)))(
    'logged finding %s · %s · %s is complete and associative',
    (variable, outcome, direction) => {
      const sentence = loggedFindingSentence(variable, outcome, direction);
      expect(sentence).not.toMatch(/[{}]|insights\.|lifestyle\./);
      expect(sentence).not.toMatch(CAUSAL);
    },
  );

  it('words the two directions of a logged finding in parallel', () => {
    const [positive, negative] = directions.map((d) => loggedFindingSentence('shortVideoMin', 'stress', d));
    expect(positive!.split(' ').length).toBe(negative!.split(' ').length);
  });
});

describe('formatQValue', () => {
  it('never shows a positive q as zero', () => {
    setLanguage('en');
    expect(formatQValue(0.0001)).toBe('< 0.001');
    expect(formatQValue(0.00049)).toBe('< 0.001');
    expect(formatQValue(0.0005)).toBe('0.001');
    expect(formatQValue(0.0234)).toBe('0.023');
    expect(formatQValue(0)).toBe('0');
  });

  it('uses the locale decimal separator', () => {
    setLanguage('tr');
    expect(formatQValue(0.0001)).toBe('< 0,001');
    expect(formatQValue(0.0234)).toBe('0,023');
  });
});
