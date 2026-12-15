import { useQueryClient } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';

import { CloseAction } from '@/components/CloseAction';
import { Button, Screen, Text, space } from '@/design-system';
import { t } from '@/i18n';
import { usePreferences } from '@/stores/preferences';

/**
 * Direct links can bypass disabled navigation. Never mount a personal form or query in demo.
 * A reminder can open a personal screen while demo data is on, so offer the way back to
 * the person's own data instead of a dead end.
 */
export function PersonalOnly({ children }: PropsWithChildren) {
  const demo = usePreferences((s) => s.demoMode);
  const setDemoMode = usePreferences((s) => s.setDemoMode);
  const qc = useQueryClient();
  if (!demo) return children;
  return (
    <Screen title={t('common.demoBadge')} accessory={<CloseAction />}>
      <Text variant="body" tone="secondary">{t('common.demoNote')}</Text>
      <Button
        kind="secondary"
        label={t('common.useMyData')}
        onPress={() => {
          setDemoMode(false);
          void qc.invalidateQueries();
        }}
        style={{ marginTop: space.lg }}
      />
    </Screen>
  );
}
