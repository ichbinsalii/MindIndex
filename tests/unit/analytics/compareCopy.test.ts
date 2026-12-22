import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { LIFESTYLE_PAIRS } from '@/core/scoring-engine';
import { bandLabels, formatDifference, formatPoints } from '@/features/analytics/compareFormat';
import { COMPARISON_VARIABLES } from '@/features/analytics/dayComparisons';
import { setLanguage, t } from '@/i18n';
import { en } from '@/i18n/en';
import { tr } from '@/i18n/tr';

const CAUSAL = /\b(caus|because|led to|result(ed)? in|damag)|neden ol|yüzünden|sebep/i;
const INFERENTIAL = /ρ|\brho\b|\bq\b|p-value|significan|confidence|strong|moderate|weak|anlaml|güven aralığı|güçlü|zayıf|örüntü/i;
const UNRESOLVED = /[{}]|compare\.|lifestyle\.|domains\./;

afterEach(() => setLanguage('en'));

describe.each(['en', 'tr'] as const)('day comparison copy (%s)', (lang) => {
  beforeEach(() => setLanguage(lang));

  it.each(COMPARISON_VARIABLES.flatMap((v) => DOMAIN_IDS.map((d) => [v, d] as const)))(
    'task comparison %s · %s is complete, descriptive and non-causal',
    (variable, domain) => {
      const labels = bandLabels(variable);
      const lines = [
        t('compare.pairTitle', { variable: t(`lifestyle.short.${variable}`), outcome: t(`domains.${domain}`) }),
        t('compare.group', { band: labels.low, n: 7 }),
        t('compare.group', { band: labels.high, n: 9 }),
        t('compare.differenceHow', labels),
        t('compare.difference', { value: formatDifference({ kind: 'task', label: t(`domains.${domain}`) }, -0.3) }),
      ];
      for (const line of lines) {
        expect(line).not.toMatch(UNRESOLVED);
        expect(line).not.toMatch(CAUSAL);
        expect(line).not.toMatch(INFERENTIAL);
      }
      expect(labels.low).not.toBe(labels.high);
    },
  );

  it.each(LIFESTYLE_PAIRS.map((p) => [p.variable, p.outcome] as const))(
    'log comparison %s · %s is complete, in the outcome unit, and non-causal',
    (variable, outcome) => {
      const title = t('compare.pairTitle', { variable: t(`lifestyle.short.${variable}`), outcome: t(`lifestyle.short.${outcome}`) });
      const diff = formatDifference({ kind: 'log', label: t(`lifestyle.short.${outcome}`), variable: outcome }, 1.5);
      for (const line of [title, diff]) {
        expect(line).not.toMatch(UNRESOLVED);
        expect(line).not.toMatch(CAUSAL);
      }
      if (outcome === 'sleepHours') expect(diff).not.toMatch(/0–10/);
      else expect(diff).toMatch(/0–10/);
    },
  );
});

/** Every string of a namespace, flattened. */
function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings);
  return [];
}

it.each([['en', en], ['tr', tr]] as const)('the whole comparison and method copy (%s) carries no test, strength or ranking', (_, dict) => {
  const copy = [...strings(dict.compare), dict.insights.methodBody, dict.insights.methodNot, ...strings(dict.research)];
  for (const line of copy) {
    expect(line).not.toMatch(/ρ|\bq\b|p-value|Weak pattern|Moderate pattern|Clear pattern|Zayıf örüntü|Orta örüntü|Belirgin örüntü/);
  }
  // The only causal word allowed is the fixed disclaimer that denies a cause.
  const causal = copy.filter((line) => CAUSAL.test(line));
  expect(causal).toEqual([dict.compare.fixed].filter((line) => CAUSAL.test(line)));
});

it('keeps the fixed disclaimer word for word in English', () => {
  expect(en.compare.fixed).toBe(
    'This compares your own days. It does not test whether the difference is real, whether it will continue, or what caused it.',
  );
});

describe('rounding of medians and differences (review round 1, correction 2)', () => {
  // Medians of 0.14 and 0.36 SD round to +1 and +4 points, but their difference (0.22 SD) rounds
  // to +2, not +3. The statistic is not changed to make the rounded values agree; the copy says so.
  const task = { kind: 'task', label: 'Attention' } as const;

  it('keeps the difference computed before rounding', () => {
    expect(formatPoints(0.14)).toBe('+1');
    expect(formatPoints(0.36)).toBe('+4');
    expect(formatDifference(task, 0.36 - 0.14)).toBe('+2 points');
  });

  it.each(['en', 'tr'] as const)('states that differences are calculated before rounding (%s)', (lang) => {
    setLanguage(lang);
    const how = t('compare.differenceHow', { high: 'A', low: 'B' });
    expect(how).toMatch(lang === 'en' ? /before rounding/ : /yuvarlamadan önce/);
    expect(t('compare.rounding')).toMatch(lang === 'en' ? /unrounded medians/ : /yuvarlanmamış medyanlardan/);
    expect(t('compare.rounding')).not.toMatch(CAUSAL);
    expect(t('compare.rounding')).not.toMatch(INFERENTIAL);
  });
});
