import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { MARKER_WINDOW_DAYS, MIN_LOGGED_DAYS } from '@/core/experiments';
import { addDays } from '@/core/scoring-engine';
import { Button, Disclosure, Divider, ErrorState, LoadingState, Section, Text, space } from '@/design-system';
import { formatLifestyle } from '@/features/analytics/format';
import { useExperiments, useLifestyleLogs, useLocalToday } from '@/features/data/hooks';
import { formatDate, t } from '@/i18n';
import { usePreferences } from '@/stores/preferences';
import type { LifestyleLog } from '@/types/lifestyle';

import { buildChanges, everydayAround, type Change } from './buildChanges';

const longDate = (d: string) => formatDate(d, { day: 'numeric', month: 'short', year: 'numeric' });

/** The marked changes, with the everyday log before and after each. Test results do not appear here (D-067). */
export function ChangeMarkers() {
  const records = useExperiments();
  const logs = useLifestyleLogs();
  const today = useLocalToday();
  const demo = usePreferences((s) => s.demoMode);
  const changes = useMemo(() => buildChanges(records.data ?? [], today), [records.data, today]);

  const body = () => {
    if (records.isError || logs.isError) {
      return <ErrorState onRetry={() => { void records.refetch(); void logs.refetch(); }} />;
    }
    if (!records.data || !logs.data) return <LoadingState />;
    const marked = changes.find((c) => c.date === today);
    return (
      <>
        <Text variant="bodySm" tone="secondary">{t(changes.length ? 'changes.line' : 'changes.intro')}</Text>
        {changes.map((c, i) => (
          <View key={c.id}>
            {i > 0 ? <Divider /> : null}
            <Disclosure title={`${longDate(c.date)} · ${t(`changes.kinds.${c.kind}`)}`}>
              <BeforeAfter change={c} logs={logs.data} today={today} />
            </Disclosure>
          </View>
        ))}
        {demo ? (
          <Text variant="caption" tone="secondary" style={{ marginTop: space.sm }}>{t('changes.demoNote')}</Text>
        ) : (
          <Button
            kind="secondary"
            block={false}
            label={t(marked ? 'changes.today' : 'changes.add')}
            onPress={() => router.push('/change')}
            style={{ marginTop: space.sm }}
          />
        )}
        {changes.length ? (
          <View style={{ marginTop: space.sm }}>
            <Disclosure title={t('changes.limitsTitle')}>
              <Text variant="bodySm" tone="secondary">{t('changes.method', { days: MARKER_WINDOW_DAYS, need: MIN_LOGGED_DAYS })}</Text>
              <Text variant="bodySm" tone="secondary">{t('changes.limits')}</Text>
            </Disclosure>
          </View>
        ) : null}
      </>
    );
  };

  return <Section title={t('changes.title')}>{body()}</Section>;
}

function BeforeAfter({ change, logs, today }: { change: Change; logs: readonly LifestyleLog[]; today: string }) {
  const range = (d: { from: string; to: string }) => `${formatDate(d.from)} – ${formatDate(d.to)}`;
  const before = t('changes.beforeDays', { dates: range(change.before) });
  if (!change.after) {
    // A plan of an earlier version can have been scheduled for a later day.
    const starts = change.date > today
      ? t('changes.afterStartsOn', { date: formatDate(addDays(change.date, 1) ?? change.date) })
      : t('changes.afterStarts');
    return <Text variant="bodySm" tone="secondary">{`${before} ${starts}`}</Text>;
  }
  const measures = everydayAround(change, logs);
  return (
    <View>
      <Text variant="bodySm" tone="secondary">{`${before} ${t('changes.afterDays', { dates: range(change.after) })}`}</Text>
      {change.others.length ? (
        <Text variant="bodySm" tone="secondary" style={{ marginTop: space.xxs }}>
          {t('changes.others', { dates: change.others.map((d) => formatDate(d)).join(', ') })}
        </Text>
      ) : null}
      {measures.map(({ metric, outcome: o }, i) => (
        <View key={metric}>
          {i > 0 ? <Divider /> : null}
          <View style={{ gap: space.xs, paddingVertical: space.sm }}>
            <Text variant="body">{t(`chartText.${metric}`)}</Text>
            {o.status === 'ok' ? (
              <View style={{ flexDirection: 'row', gap: space.md }}>
                <Side label={t('changes.beforeCount', { n: o.preN })} value={formatLifestyle(metric, o.preMedian)} />
                <Side label={t('changes.afterCount', { n: o.afterN })} value={formatLifestyle(metric, o.afterMedian)} />
              </View>
            ) : (
              <Text variant="bodySm" tone="secondary">{t('changes.insufficient', { pre: o.preN, after: o.afterN })}</Text>
            )}
          </View>
        </View>
      ))}
      <Text variant="caption" tone="secondary">
        {[
          measures.some(({ outcome }) => outcome.status !== 'ok') && t('changes.need', { need: MIN_LOGGED_DAYS }),
          t('changes.note'),
        ].filter(Boolean).join(' ')}
      </Text>
    </View>
  );
}

function Side({ label, value }: { label: string; value: string }) {
  return (
    <View accessible accessibilityLabel={`${label}. ${value}`} style={{ flex: 1, gap: space.xxs }}>
      <Text variant="caption" tone="secondary">{label}</Text>
      <Text variant="body">{value}</Text>
    </View>
  );
}
