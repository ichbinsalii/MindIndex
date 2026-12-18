import { ActivityIndicator, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { t } from '@/i18n';

import { useTheme } from '../themes/ThemeProvider';
import { space } from '../tokens/space';
import { Button } from './Button';
import { Text } from './Text';

export function LoadingState({ label = t('common.loading') }: { label?: string }) {
  const { color } = useTheme();
  const reduceMotion = useReducedMotion();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }}
      style={{ paddingVertical: space.xxl, alignItems: 'center', gap: space.sm }}>
      {reduceMotion ? (
        <Text variant="bodySm" tone="secondary">{label}</Text>
      ) : (
        <ActivityIndicator color={color.textSecondary} />
      )}
    </View>
  );
}

export function ErrorState({ onRetry, body = t('common.errorBody') }: { onRetry?: () => void; body?: string }) {
  return (
    <View style={{ paddingVertical: space.xl, gap: space.sm }}>
      <Text variant="heading" tone="warning" accessibilityRole="alert">
        {t('common.errorTitle')}
      </Text>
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

/**
 * A refresh failed but earlier records are still on screen. Neutral, not an alarm:
 * the content stays readable and one action retries.
 */
export function StaleNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <View accessibilityRole="alert" style={{ marginBottom: space.md, gap: space.xxs }}>
      <Text variant="bodySm" tone="secondary">{t('common.staleBody')}</Text>
      <Button kind="quiet" block={false} label={t('common.retry')} onPress={onRetry} />
    </View>
  );
}
