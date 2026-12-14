import { useMemo } from 'react';
import { View } from 'react-native';

import { Divider, Section, Text, space } from '@/design-system';
import { personalMilestones } from '@/features/analytics/milestones';
import { useAnalytics, useSessions } from '@/features/data/hooks';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { formatDate, t } from '@/i18n';

export function useMilestones() {
  const { data: a } = useAnalytics();
  const sessions = useSessions();
  return useMemo(() => (a && sessions.data ? personalMilestones(a, sessions.data) : null), [a, sessions.data]);
}

/** Dated list of milestones: informational, no badges or celebration. */
export function MilestonesSection() {
  const m = useMilestones();
  if (!m) return null;
  return (
    <Section title={t('milestones.title')} accessory={<DemoBadge />}>
      {m.length === 0 ? (
        <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.sm }}>
          {t('milestones.empty')}
        </Text>
      ) : (
        m.map((x, i) => (
          <View key={x.id}>
            {i > 0 ? <Divider /> : null}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm, paddingVertical: space.md }}>
              <Text variant="body" style={{ flex: 1 }}>
                {t(`milestones.${x.id}`)}
              </Text>
              <Text variant="metricSm" tone="tertiary">
                {formatDate(x.date)}
              </Text>
            </View>
          </View>
        ))
      )}
      <Text variant="caption" tone="tertiary" style={{ marginTop: space.xs }}>
        {t('milestones.note')}
      </Text>
    </Section>
  );
}
