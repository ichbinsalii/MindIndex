import { router } from 'expo-router';
import { View } from 'react-native';

import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { guide } from '@/content/guide';
import { Disclosure, Divider, Row, Section, Text } from '@/design-system';
import { t } from '@/i18n';

import { RefLine } from './GuideBits';

/** The Guide's index: one page per task, short cards and sources. Used by the Insights tab and /guide. */
export function GuideContent({ firstSectionStyle }: { firstSectionStyle?: { marginTop: number } }) {
  const g = guide();
  return (
    <>
      <Section title={t('guide.byTask')} style={firstSectionStyle}>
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
    </>
  );
}
