import { t } from '@/i18n';

// In the same order as Glyph.tsx. Describe the two visible items, never the correct answer.
const names = ['peak', 'tee', 'target', 'fork', 'wave', 'elbow', 'lines', 'arrow', 'corner'] as const;

export function glyphPair(glyph: number, digit: number) {
  return t('walkthrough.pair', { shape: t(`walkthrough.${names[glyph]!}`), digit });
}
