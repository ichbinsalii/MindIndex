import { Tag } from '@/design-system';
import { t } from '@/i18n';
import { usePreferences } from '@/stores/preferences';

/** Shown in the header of every data screen while sample data is displayed. */
export function DemoBadge() {
  const demo = usePreferences((s) => s.demoMode);
  return demo ? <Tag label={t('common.demoBadge')} tone="accent" /> : null;
}
