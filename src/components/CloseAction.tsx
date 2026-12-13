import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Text } from '@/design-system';
import { t } from '@/i18n';

/** Header "Close" for modal screens. */
export function CloseAction() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.close')}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/insights'))}
      hitSlop={12}
      style={{ minHeight: 44, justifyContent: 'center' }}
    >
      <Text variant="label" tone="secondary">
        {t('common.close')}
      </Text>
    </Pressable>
  );
}
