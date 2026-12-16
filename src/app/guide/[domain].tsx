import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import { CloseAction } from '@/components/CloseAction';
import { guide } from '@/content/guide';
import { Button, Disclosure, Divider, EmptyState, Row, Screen, Section, Text, space } from '@/design-system';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { EvidenceTag, RefLine } from '@/features/guide/GuideBits';
import { t } from '@/i18n';
import { usePreferences } from '@/stores/preferences';

const isDomain = (d: string | undefined): d is DomainId => DOMAIN_IDS.includes(d as DomainId);

export default function GuideDomain() {
  const { domain } = useLocalSearchParams<{ domain: string }>();

  const demo = usePreferences((s) => s.demoMode);
  if (!isDomain(domain)) {
    return (
      <Screen title={t('guide.title')} accessory={<CloseAction />}>
        <EmptyState title={t('common.errorTitle')} />
      </Screen>
    );
  }
  const g = guide();
  const d = g.domains[domain];


  return (
    <Screen kicker={t('guide.title')} title={t(`domains.${domain}`)} accessory={<CloseAction />}>
      <DemoBadge />
      <Text variant="body" tone="secondary" style={{ paddingVertical: space.xs }}>
        {d.intro}
      </Text>
      <Disclosure key={domain} title={t('guide.measures')}>
        <Text variant="bodySm" tone="secondary">
          {d.measures}
        </Text>
        <Text variant="label">{t('guide.doesNotMeasure')}</Text>
        <Text variant="bodySm" tone="secondary">
          {d.doesNotMeasure}
        </Text>
      </Disclosure>

      <Section title={t('guide.factors')}>
        {d.factors.map((f, i) => (
          <View key={`${domain}-${f.id}`}>
            {i > 0 ? <Divider /> : null}
            <View style={{ paddingVertical: space.xs }}>
              <EvidenceTag level={f.evidence} />
              <Disclosure title={f.title}>
                <Text variant="bodySm" tone="secondary">
                  {f.body}
                </Text>
                <RefLine ids={f.refs} refs={g.references} />
              </Disclosure>
            </View>
          </View>
        ))}
      </Section>

      <Section title={t('guide.actions')}>
        {d.actions.map((a, i) => (
          <View key={`${domain}-${a.id}`}>
            {i > 0 ? <Divider /> : null}
            <View style={{ paddingVertical: space.xs }}>
              <EvidenceTag level={a.evidence} />
              <Disclosure title={a.title}>
                <Text variant="bodySm" tone="secondary">
                  {a.body}
                </Text>
                <RefLine ids={a.refs} refs={g.references} />
                {a.experimentKind && !demo ? (
                  <Button
                    kind="secondary"
                    block={false}
                    label={t('guide.tryIt')}
                    onPress={() => router.push({ pathname: '/experiments/new', params: { kind: a.experimentKind! } })}
                    style={{ marginTop: space.xs }}
                  />
                ) : null}
              </Disclosure>
            </View>
          </View>
        ))}
      </Section>

      <Section>
        <Disclosure key={`weak-${domain}`} title={t('guide.weakEvidence')}>
          <Text variant="bodySm" tone="secondary">
            {d.weakEvidence}
          </Text>
        </Disclosure>
        <Divider />
        <Row label={t('tabs.insights')} onPress={() => router.push('/(tabs)/insights')} />
        <Divider />
        <Row label={t('guide.sources')} onPress={() => router.push('/guide/sources')} />
      </Section>
    </Screen>
  );
}
