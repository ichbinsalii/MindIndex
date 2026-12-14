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

it.each(['reaction_time', 'sustained_attention', 'working_memory_nback', 'symbol_match'] as const)(
  'steps through %s without starting a timed run', async (id) => {
    const close = jest.fn();
    await render(<Walkthrough id={id} onClose={close} />);
    expect(screen.getByText(t('walkthrough.about'))).toBeTruthy();
    await fireEvent.press(screen.getByText(t('common.continue')));
    await fireEvent.press(screen.getByText(t('common.back')));
    await fireEvent.press(screen.getByText(t('common.continue')));
    if (id === 'working_memory_nback' || id === 'symbol_match') await fireEvent.press(screen.getByText(t('common.continue')));
    expect(close).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText(t('common.done')));
    expect(close).toHaveBeenCalledTimes(1);
  },
);
