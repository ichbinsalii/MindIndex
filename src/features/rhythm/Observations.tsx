import { View } from 'react-native';

import type { EarlyObservation, WeekComparison } from '@/core/scoring-engine';
import { Disclosure, Divider, Section, Text, space } from '@/design-system';
import { LIFESTYLE_LABEL, formatLifestyle } from '@/features/analytics/format';
import { t } from '@/i18n';

import { DataProgressCard } from './DataProgressCard';
import type { DataProgress } from './checkin';
import { observationSentence, reportableObservations } from './observationCopy';

export function ObservationsSection({
  observations,
  progress = null,
}: {
  observations: readonly EarlyObservation[];
  progress?: DataProgress;
}) {
  const shown = reportableObservations(observations);
  const anyOk = observations.some((o) => o.status === 'ok');
  if (!anyOk && !progress) return null;

  return (
    <Section>
      <Disclosure title={t('rhythm.obs.title')}>
        {shown.length ? (
          <>
            {shown.map((o, i) => (
              <View key={`${o.variable}-${o.outcome}`}>
                {i > 0 ? <Divider /> : null}
                <View style={{ paddingVertical: space.sm, gap: space.xs }}>
                  <Text variant="body">{observationSentence(o)}</Text>
                  <Text variant="caption" tone="secondary">
                    {t('rhythm.obs.sample', { n: o.n })}
                  </Text>
                </View>
              </View>
            ))}
            <Text variant="caption" tone="secondary">{t('rhythm.obs.limit')}</Text>
          </>
        ) : anyOk ? (
          <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.sm }}>
            {t('rhythm.obs.none')}
          </Text>
        ) : (
          <DataProgressCard progress={progress} />
        )}
      </Disclosure>
    </Section>
  );
}



export function WeekOverWeekSection({ weeks }: { weeks: readonly WeekComparison[] }) {
  const ok = weeks.filter((w) => w.status === 'ok' && w.currentMedian !== null && w.previousMedian !== null);
  if (!ok.length) return null;
  return (
    <Section title={t('rhythm.week.title')}>

      {ok.map((w, i) => (
        <View key={w.variable}>
          {i > 0 ? <Divider /> : null}
          <View style={{ paddingVertical: space.sm, gap: space.xxs }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm }}>
              <Text variant="body">{t(LIFESTYLE_LABEL[w.variable])}</Text>
              <Text variant="metric">{formatLifestyle(w.variable, w.currentMedian as number)}</Text>
            </View>
            <Text variant="bodySm">
              {t('rhythm.week.previous', { v: formatLifestyle(w.variable, w.previousMedian as number) })}
            </Text>
          </View>
        </View>
      ))}
      <Text variant="caption" tone="tertiary" style={{ paddingTop: space.xs }}>
        {t('rhythm.week.caveat')}
      </Text>
    </Section>
  );
}
