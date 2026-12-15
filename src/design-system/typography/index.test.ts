import { fontScaleCap, textVariants, type TextVariant } from './index';

describe('fontScaleCap', () => {
  const variants = Object.keys(textVariants) as TextVariant[];

  it('caps every Instrument Serif variant and nothing set in Geist', () => {
    for (const v of variants) {
      const isDisplay = textVariants[v].fontFamily.startsWith('InstrumentSerif');
      if (isDisplay) expect(fontScaleCap(v)).toBeGreaterThan(1);
      else expect(fontScaleCap(v)).toBe(0);
    }
  });

  it('keeps figures tighter than titles', () => {
    expect(fontScaleCap('figure')).toBe(1.3);
    expect(fontScaleCap('title')).toBe(1.5);
  });
});
