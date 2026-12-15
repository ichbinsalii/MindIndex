import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Screen, Section, Text, minTarget, space } from '@/design-system';
import { t } from '@/i18n';

const KEYS = ['what', 'baseline', 'index', 'limits', 'never'] as const;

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
      {KEYS.map((k, i) => (
        <Section key={k} title={t(`about.sections.${k}Title`)} divider={i > 0}>
          <Text variant="body" tone="secondary" style={{ paddingBottom: space.xs }}>
            {t(`about.sections.${k}`)}
          </Text>
        </Section>
      ))}
    </Screen>
  );
}
