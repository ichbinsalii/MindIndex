import { currentLanguage } from '@/i18n';

import { guideEn } from './en';
import { guideTr } from './tr';
import type { GuideContent } from './types';

export * from './types';
export { shortCitation } from './cite';

const BY_LANGUAGE = { en: guideEn, tr: guideTr } as const;

/** Guide content for the active UI language (static, reviewed text; never generated). */
export function guide(): GuideContent {
  return BY_LANGUAGE[currentLanguage()] ?? guideEn;
}
