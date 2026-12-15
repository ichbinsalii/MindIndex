import { View } from 'react-native';

import type { EarlyObservation, WeekComparison } from '@/core/scoring-engine';
import { Disclosure, Divider, Row, Section, Text, space } from '@/design-system';
import { LIFESTYLE_LABEL, formatLifestyle } from '@/features/analytics/format';
import { formatNumber, t } from '@/i18n';
import type { LifestyleVariable } from '@/types/lifestyle';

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

const RATINGS = new Set<LifestyleVariable>(['stress', 'focus', 'mood', 'energy', 'fatigue', 'sleepQuality']);

function formatWeekly(variable: LifestyleVariable, v: number): string {
  return RATINGS.has(variable) ? t('rhythm.week.rating', { n: formatNumber(v, 1) }) : formatLifestyle(variable, v);
}

export function WeekOverWeekSection({ weeks }: { weeks: readonly WeekComparison[] }) {
  const ok = weeks.filter((w) => w.status === 'ok' && w.currentMedian !== null && w.previousMedian !== null);
  if (!ok.length) return null;
  return (
    <Section title={t('rhythm.week.title')}>

      {ok.map((w, i) => (
        <View key={w.variable}>
          {i > 0 ? <Divider /> : null}
          <Row
            label={t(LIFESTYLE_LABEL[w.variable])}
            detail={t('rhythm.week.previous', { v: formatWeekly(w.variable, w.previousMedian as number) })}
            value={formatWeekly(w.variable, w.currentMedian as number)}
          />
        </View>
      ))}
      <Text variant="caption" tone="tertiary" style={{ paddingTop: space.xs }}>
        {t('rhythm.week.caveat')}
      </Text>
    </Section>
  );
}
