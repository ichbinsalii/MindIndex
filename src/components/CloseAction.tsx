import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Text } from '@/design-system';
import { t } from '@/i18n';

/** Header "Close" for modal screens. By default it goes back, or to Insights without a history. */
export function CloseAction({ onPress, disabled = false }: { onPress?: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.close')}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/insights')))}
      hitSlop={12}
      style={{ minHeight: 44, justifyContent: 'center' }}
    >
      <Text variant="label" tone="secondary">
        {t('common.close')}
      </Text>
    </Pressable>
  );
}
