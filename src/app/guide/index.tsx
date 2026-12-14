import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { CloseAction } from '@/components/CloseAction';
import { guide } from '@/content/guide';
import { Divider, Row, Screen, Section, Text, space } from '@/design-system';
import { RefLine } from '@/features/guide/GuideBits';
import { t } from '@/i18n';

export default function GuideIndex() {
  const g = guide();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Screen title={t('guide.title')} accessory={<CloseAction />}>
      <Text variant="body" tone="secondary">
        {t('guide.intro')}
      </Text>

      <Section title={t('guide.byTask')}>
        {DOMAIN_IDS.map((d) => (
          <Row
            key={d}
            label={t(`domains.${d}`)}
            detail={g.domains[d].measures.split('. ')[0]?.replace(/\.$/, '')}
            onPress={() => router.push({ pathname: '/guide/[domain]', params: { domain: d } })}
          />
        ))}
      </Section>

      <Section title={t('guide.cards')}>
        {g.cards.map((c, i) => {
          const expanded = open === c.id;
          return (
            <View key={c.id}>
              {i > 0 ? <Divider /> : null}
              <View style={{ paddingVertical: space.md, gap: space.xs }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={c.title}
                  accessibilityState={{ expanded }}
                  onPress={() => setOpen(expanded ? null : c.id)}
                  style={{ minHeight: 44, justifyContent: 'center' }}
                >
                  <Text variant="body">{c.title}</Text>
                </Pressable>
                {expanded ? (
                  <>
                    <Text variant="bodySm" tone="secondary">
                      {c.body}
                    </Text>
                    <RefLine ids={c.refs} refs={g.references} />
                  </>
                ) : null}
              </View>
            </View>
          );
        })}
      </Section>

      <Section>
        <Row label={t('guide.sources')} detail={t('guide.sourcesIntro')} onPress={() => router.push('/guide/sources')} />
      </Section>
    </Screen>
  );
}
