import { View } from 'react-native';

import { shortCitation, type Evidence, type GuideReference } from '@/content/guide';
import { Tag, Text } from '@/design-system';
import { t } from '@/i18n';

const TONE: Record<Evidence, 'accent' | 'neutral'> = {
  strong: 'accent',
  moderate: 'accent',
  limited: 'neutral',
  mixed: 'neutral',
};

export function EvidenceTag({ level }: { level: Evidence }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      <Tag label={t(`guide.evidence.${level}`)} tone={TONE[level]} />
    </View>
  );
}

export function RefLine({ ids, refs }: { ids: string[]; refs: readonly GuideReference[] }) {
  const list = ids
    .map((id) => refs.find((r) => r.id === id))
    .filter((r): r is GuideReference => !!r)
    .map((r) => shortCitation(r, refs))
    .join('; ');
  if (!list) return null;
  return (
    <Text variant="caption" tone="tertiary">
      {t('guide.refs', { list })}
    </Text>
  );
}
