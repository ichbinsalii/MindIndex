import { fireEvent, render, screen } from '@testing-library/react-native';

import { GLYPH_COUNT } from '@/features/assessments/Glyph';
import { Walkthrough } from '@/features/assessments/Walkthrough';
import { glyphPair } from '@/features/assessments/glyphPair';
import { setLanguage, t } from '@/i18n';

jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('@/stores/preferences', () => ({ usePreferences: () => 'light' }));

it.each(['en', 'tr'] as const)('gives each symbol a distinct localized label without a match hint in %s', (lang) => {
  setLanguage(lang);
  const pairs = Array.from({ length: GLYPH_COUNT }, (_, glyph) => glyphPair(glyph, 7));
  expect(new Set(pairs).size).toBe(GLYPH_COUNT);
  for (const pair of pairs) {
    expect(pair).toContain('7');
    expect(pair).not.toMatch(/walkthrough\.|undefined/);
    expect(pair).not.toContain(t('tasks.symbol_match.yes'));
  }
});

it.each(['reaction_time', 'sustained_attention', 'symbol_match'] as const)(
  'steps through %s without starting a timed run', async (id) => {
    const close = jest.fn();
    await render(<Walkthrough id={id} onClose={close} />);
    expect(screen.getByText(t('walkthrough.about'))).toBeTruthy();
    await fireEvent.press(screen.getByText(t('common.continue')));
    await fireEvent.press(screen.getByText(t('common.back')));
    await fireEvent.press(screen.getByText(t('common.continue')));
    if (id === 'symbol_match') await fireEvent.press(screen.getByText(t('common.continue')));
    expect(close).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText(t('common.done')));
    expect(close).toHaveBeenCalledTimes(1);
  },
);

describe('the untimed 2-back example', () => {
  const press = (key: Parameters<typeof t>[0]) => fireEvent.press(screen.getByText(t(key)));
  const match = 'tasks.working_memory_nback.match' as const;
  const wait = 'nbackExample.wait' as const;
  /** The answer and the reason for each letter, written out by hand rather than computed from the rule. */
  const letters = [
    [wait, () => t('nbackExample.whyEarly'), null],
    [wait, () => t('nbackExample.whyEarly'), ['M', 'R']],
    [match, () => t('nbackExample.whyMatch', { a: 'M' }), ['R', 'M']],
    [match, () => t('nbackExample.whyMatch', { a: 'R' }), ['M', 'R']],
    [wait, () => t('nbackExample.whyWait', { a: 'M', b: 'K' }), ['R', 'K']],
    [match, () => t('nbackExample.whyMatch', { a: 'R' }), ['K', 'R']],
    [wait, () => t('nbackExample.whyWait', { a: 'K', b: 'T' }), ['R', 'T']],
    [wait, () => t('nbackExample.whyOneBack', { a: 'R', b: 'T' }), null],
  ] as const;
  const feedback = (i: number, correct: boolean) => {
    const [, why, keep] = letters[i]!;
    return `${t(correct ? 'tasks.correct' : 'tasks.incorrect')}. ${why()}${keep ? ` ${t('nbackExample.keep', { a: keep[0], b: keep[1] })}` : ''}`;
  };

  afterEach(() => setLanguage('en'));

  it.each([['en', true], ['tr', true], ['en', false], ['tr', false]] as const)(
    'explains every letter in %s when the answers are right: %s', async (lang, right) => {
      setLanguage(lang);
      const close = jest.fn();
      await render(<Walkthrough id="working_memory_nback" onClose={close} />);
      for (const [i, [answer]] of letters.entries()) {
        expect(screen.getByText(t('nbackExample.question'))).toBeTruthy();
        await press((answer === match) === right ? match : wait);
        expect(screen.getByText(feedback(i, right))).toBeTruthy();
        expect(screen.queryByText(t(match))).toBeNull();
        expect(close).not.toHaveBeenCalled();
        await press(i === letters.length - 1 ? 'common.done' : 'common.continue');
      }
      expect(close).toHaveBeenCalledTimes(1);
    },
  );

  it('names the three letters for a screen reader and goes back without keeping an answer', async () => {
    const close = jest.fn();
    await render(<Walkthrough id="working_memory_nback" onClose={close} />);
    expect(screen.getByLabelText('1 of 8. Two back: no letter yet. One back: no letter yet. Now: M')).toBeTruthy();
    await press(wait);
    await press('common.continue');
    expect(screen.getByLabelText('2 of 8. Two back: no letter yet. One back: M. Now: R')).toBeTruthy();
    await press(match);
    await press('common.back');
    expect(screen.getByLabelText('1 of 8. Two back: no letter yet. One back: no letter yet. Now: M')).toBeTruthy();
    expect(screen.getByText(t('nbackExample.question'))).toBeTruthy();
    await press('common.back');
    expect(close).toHaveBeenCalledTimes(1);
  });
});
