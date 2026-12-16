import { render, screen } from '@testing-library/react-native';

import { darkColors, lightColors, type ColorTokens } from '@/design-system/tokens/color';
import { IndexScale } from '@/features/dashboard/IndexScale';

let mockColor: ColorTokens = darkColors;

jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('@/design-system/themes/ThemeProvider', () => ({
  useTheme: () => ({ color: mockColor, scheme: 'dark' }),
}));

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
] as const)('%s index marker', (_, palette) => {
  it.each([60, 89, 90, 100, 110, 111, 140])('uses composite ink at %i', async (value) => {
    mockColor = palette;
    await render(<IndexScale value={value} />);
    for (const id of ['index-marker-dot', 'index-marker-line']) {
      const marker = screen.getByTestId(id, { includeHiddenElements: true });
      expect(marker).toHaveStyle({ backgroundColor: palette.chartComposite });
      expect(marker).not.toHaveStyle({ backgroundColor: palette.accent });
    }
  });

  it('reads chartComposite independently of the primary text token', async () => {
    mockColor = { ...palette, chartComposite: palette.chartReaction };
    await render(<IndexScale value={100} />);
    for (const id of ['index-marker-dot', 'index-marker-line']) {
      expect(screen.getByTestId(id, { includeHiddenElements: true }))
        .toHaveStyle({ backgroundColor: palette.chartReaction });
    }
  });
});
