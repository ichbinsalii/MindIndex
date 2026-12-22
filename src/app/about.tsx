import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Disclosure, Divider, Screen, Text, minTarget, space } from '@/design-system';
import { Fragment } from 'react';
import { t } from '@/i18n';

const KEYS = ['what', 'results', 'baseline', 'limits', 'never'] as const;

export default function About() {
  return (
    <Screen
      title={t('about.title')}
      accessory={
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={() => router.back()}
          hitSlop={space.sm}
          style={{ minWidth: minTarget, minHeight: minTarget, alignItems: 'flex-end', justifyContent: 'center' }}>
          <Text variant="label" tone="secondary">
            {t('common.close')}
          </Text>
        </Pressable>
      }
    >
      <Text variant="body" tone="secondary" style={{ paddingBottom: space.md }}>
        {t('onboarding.limits')}
      </Text>
      {KEYS.map((k) => (
        <Fragment key={k}>
          <Divider />
          <Disclosure title={t(`about.sections.${k}Title`)}>
            <Text variant="body" tone="secondary">
              {t(`about.sections.${k}`)}
            </Text>
          </Disclosure>
        </Fragment>
      ))}
    </Screen>
  );
}
