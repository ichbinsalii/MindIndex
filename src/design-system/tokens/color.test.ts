import { darkColors, lightColors, type ColorTokens } from './color';

type Token = keyof ColorTokens;
type Pair = readonly [Token, Token];

/** WCAG relative luminance of an opaque sRGB colour. */
function luminance(hex: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) {
    throw new Error(`Expected opaque #RRGGBB, received ${hex}`);
  }

  const linear = (offset: number) => {
    const channel = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  };

  return 0.2126 * linear(1) + 0.7152 * linear(3) + 0.0722 * linear(5);
}

function contrast(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const themes = [
  ['light', lightColors],
  ['dark', darkColors],
] as const;

const surfaces = ['bg', 'surface', 'surfaceAlt'] as const;

const foregrounds = [
  'text',
  'textSecondary',
  'textTertiary',
  'info',
  'disabledFg',
  'accent',
  'accentPressed',
  'demo',
  'warning',
  'destructive',
  'controlClear',
] as const satisfies readonly Token[];

const boundaries = [
  'outline',
  'disabledOutline',
  'focusRing',
  'controlTrack',
  'controlFill',
  'controlDot',
  'controlThumb',
  'progressComplete',
  'progressCurrent',
  'progressPending',
] as const satisfies readonly Token[];

const textPairs = [
  ['onAccent', 'accent'],
  ['onAccent', 'accentPressed'],
  ['accent', 'accentSoft'],
  ['text', 'accentSoft'],
  ['textSecondary', 'accentSoft'],
  ['info', 'infoSoft'],
  ['demo', 'demoSoft'],
  ['warning', 'warningSoft'],
  ['destructive', 'destructiveSoft'],
  ['disabledFg', 'disabledBg'],
  ['stimulusGo', 'stimulusBackground'],
  ['stimulusGo', 'stimulusSurface'],
  ['stimulusLit', 'stimulusBackground'],
  ['stimulusLit', 'stimulusSurface'],
  ['onStimulus', 'stimulusLit'],
  ['stimulusInk', 'stimulusBackground'],
  ['stimulusSecondary', 'stimulusBackground'],
  ['stimulusTertiary', 'stimulusBackground'],
  ['stimulusTertiary', 'stimulusSurface'],
] as const satisfies readonly Pair[];

const graphicPairs = [
  ['switchThumbOn', 'controlFill'],
  ['switchThumbOff', 'controlTrack'],
  ['controlDotFilled', 'controlFill'],
  ['controlThumbEdge', 'controlThumb'],
  ['outline', 'accentSoft'],
  ['accent', 'accentSoft'],
  ['focusRing', 'focusGap'],
  ['disabledOutline', 'disabledBg'],
  ['progressCurrent', 'progressEmpty'],
  ['progressPending', 'progressEmpty'],
  ['chartCursor', 'chartCursorFill'],
] as const satisfies readonly Pair[];

const chartSeries = [
  'chartComposite',
  'chartReaction',
  'chartAttention',
  'chartMemory',
  'chartSymbol',
  'chartLifestyle',
  'chartReference',
  'chartCursor',
  'chartEvent',
] as const satisfies readonly Token[];

describe('WCAG contrast calculation', () => {
  it('uses linearised sRGB and is symmetric', () => {
    expect(contrast('#000000', '#FFFFFF')).toBe(21);
    expect(contrast('#FFFFFF', '#000000')).toBe(21);
    expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.478, 3);
    expect(contrast('#12161D', '#12161D')).toBe(1);
  });

  it('rejects alpha rather than silently ignoring the backdrop', () => {
    expect(() => luminance('#FFFFFF80')).toThrow();
    expect(() => luminance('rgba(0, 0, 0, 0.5)')).toThrow();
  });
});

for (const [scheme, color] of themes) {
  describe(`${scheme} semantic colours`, () => {
    const check = (foreground: Token, background: Token, minimum: number) => {
      it(`${foreground} on ${background} reaches ${minimum}:1`, () => {
        expect(contrast(color[foreground], color[background])).toBeGreaterThanOrEqual(minimum);
      });
    };

    for (const surface of surfaces) {
      for (const foreground of foregrounds) check(foreground, surface, 4.5);
      for (const boundary of boundaries) check(boundary, surface, 3);

      it(`keeps hairline decorative on ${surface}`, () => {
        const ratio = contrast(color.hairline, color[surface]);
        expect(ratio).toBeGreaterThan(1);
        expect(ratio).toBeLessThan(3);
      });
    }

    for (const [foreground, background] of textPairs) {
      check(foreground, background, 4.5);
    }

    for (const [foreground, background] of graphicPairs) {
      check(foreground, background, 3);
    }

    for (const background of ['bg', 'surface', 'band'] as const) {
      for (const series of chartSeries) check(series, background, 4.5);
      check('bandEdge', background, 3);
    }

    it('keeps ordinary surfaces and fills opaque', () => {
      for (const [key, value] of Object.entries(color)) {
        if (key === 'overlay' || key === 'stimulusHairline' || key === 'stimulusOutline') {
          continue;
        }
        expect(value).toMatch(/^#[0-9a-f]{6}$/i);
      }
    });

    it('has no global success or signal colour', () => {
      expect(color).not.toHaveProperty('signal');
      expect(color).not.toHaveProperty('signalSoft');
    });
  });
}

describe('print colours', () => {
  it('uses white paper and readable light-palette text', () => {
    expect(lightColors.printPaper).toBe('#FFFFFF');
    for (const token of ['text', 'textSecondary', 'textTertiary'] as const) {
      expect(contrast(lightColors[token], lightColors.printPaper)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('fixed assessment environment', () => {
  it('preserves the original light stimulus values', () => {
    expect(lightColors).toMatchObject({
      stimulusGo: '#2D5BA8',
      stimulusLit: '#1C7362',
      onStimulus: '#FBFAF7',
      stimulusInk: '#12161D',
      stimulusSecondary: '#4A5261',
      stimulusTertiary: '#5C6474',
      stimulusSurface: '#FDFCFA',
      stimulusBackground: '#F6F4EF',
      stimulusHairline: 'rgba(18, 22, 29, 0.10)',
      stimulusOutline: 'rgba(18, 22, 29, 0.22)',
    });
  });

  it('preserves the original dark stimulus values', () => {
    expect(darkColors).toMatchObject({
      stimulusGo: '#8CB7FF',
      stimulusLit: '#80D6C3',
      onStimulus: '#0B1018',
      stimulusInk: '#EEF2F8',
      stimulusSecondary: '#A3AEC2',
      stimulusTertiary: '#8592A8',
      stimulusSurface: '#111B2E',
      stimulusBackground: '#0A1220',
      stimulusHairline: 'rgba(163, 174, 194, 0.14)',
      stimulusOutline: 'rgba(163, 174, 194, 0.28)',
    });
  });
});

describe('categorical chart colours', () => {
  it('keeps working memory olive and distinct from the interactive accent', () => {
    expect(lightColors.chartMemory).toBe('#5E6A1E');
    expect(darkColors.chartMemory).toBe('#C9D489');
    for (const [, color] of themes) {
      expect(color.chartMemory).not.toBe(color.accent);
    }
  });
});
