import type { PropsWithChildren } from 'react';

import { CloseAction } from '@/components/CloseAction';
import { Screen, Text } from '@/design-system';
import { t } from '@/i18n';
import { usePreferences } from '@/stores/preferences';

/** Direct links can bypass disabled navigation. Never mount a personal form or query in demo. */
export function PersonalOnly({ children }: PropsWithChildren) {
  const demo = usePreferences((s) => s.demoMode);
  if (!demo) return children;
  return (
    <Screen title={t('common.demoBadge')} accessory={<CloseAction />}>
      <Text variant="body" tone="secondary">{t('common.demoNote')}</Text>
    </Screen>
  );
}
