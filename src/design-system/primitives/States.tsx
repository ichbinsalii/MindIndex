import { ActivityIndicator, View } from 'react-native';

import { t } from '@/i18n';

import { useTheme } from '../themes/ThemeProvider';
import { space } from '../tokens/space';
import { Button } from './Button';
import { Text } from './Text';

export function LoadingState({ label = t('common.loading') }: { label?: string }) {
  const { color } = useTheme();
  return (
    <View accessibilityLabel={label} style={{ paddingVertical: space.xxl, alignItems: 'center', gap: space.sm }}>
      <ActivityIndicator color={color.textSecondary} />
    </View>
  );
}

export function ErrorState({ onRetry, body = t('common.errorBody') }: { onRetry?: () => void; body?: string }) {
  return (
    <View style={{ paddingVertical: space.xl, gap: space.sm }}>
      <Text variant="heading">{t('common.errorTitle')}</Text>
      <Text variant="bodySm" tone="secondary">
        {body}
      </Text>
      {onRetry ? <Button kind="secondary" block={false} label={t('common.retry')} onPress={onRetry} /> : null}
    </View>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={{ paddingVertical: space.lg, gap: space.xs }}>
      <Text variant="heading">{title}</Text>
      {body ? (
        <Text variant="bodySm" tone="secondary">
          {body}
        </Text>
      ) : null}
      {action ? (
        <Button kind="secondary" block={false} label={action.label} onPress={action.onPress} style={{ marginTop: space.xs }} />
      ) : null}
    </View>
  );
}
