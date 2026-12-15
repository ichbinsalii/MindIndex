import { Linking, Pressable, View } from 'react-native';

import { CloseAction } from '@/components/CloseAction';
import { guide, shortCitation } from '@/content/guide';
import { Divider, Screen, Text, space } from '@/design-system';
import { t } from '@/i18n';

export default function GuideSources() {
  const refs = [...guide().references].sort((a, b) => a.citation.localeCompare(b.citation));
  return (
    <Screen title={t('guide.sources')} accessory={<CloseAction />}>
      <Text variant="body" tone="secondary" style={{ marginBottom: space.md }}>
        {t('guide.sourcesIntro')}
      </Text>
      {refs.map((r, i) => (
        <View key={r.id}>
          {i > 0 ? <Divider /> : null}
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t('guide.openSource', { name: shortCitation(r, refs) })}
            onPress={() => void Linking.openURL(r.url)}
            style={{ paddingVertical: space.md, gap: 2 }}
          >
            <Text variant="bodySm">{r.citation}</Text>
            <Text variant="caption" tone="accent">
              {r.url.replace(/^https?:\/\//, '')}
            </Text>
          </Pressable>
        </View>
      ))}
    </Screen>
  );
}
