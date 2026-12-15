import { router } from 'expo-router';
import { View } from 'react-native';

import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { CloseAction } from '@/components/CloseAction';
import { guide } from '@/content/guide';
import { Disclosure, Divider, Row, Screen, Section, Text } from '@/design-system';
import { RefLine } from '@/features/guide/GuideBits';
import { t } from '@/i18n';

export default function GuideIndex() {
  const g = guide();

  return (
    <Screen title={t('guide.title')} accessory={<CloseAction />}>


      <Section title={t('guide.byTask')}>
        {DOMAIN_IDS.map((d) => (
          <Row
            key={d}
            label={t(`domains.${d}`)}

            onPress={() => router.push({ pathname: '/guide/[domain]', params: { domain: d } })}
          />
        ))}
      </Section>

      <Section title={t('guide.cards')}>
        {g.cards.map((c, i) => (
          <View key={c.id}>
            {i > 0 ? <Divider /> : null}
            <Disclosure title={c.title}>
              <Text variant="bodySm" tone="secondary">
                {c.body}
              </Text>
              <RefLine ids={c.refs} refs={g.references} />
            </Disclosure>
          </View>
        ))}
      </Section>

      <Section>
        <Row label={t('guide.sources')} onPress={() => router.push('/guide/sources')} />
      </Section>
    </Screen>
  );
}
