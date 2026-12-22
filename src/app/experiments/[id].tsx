import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { compareLifeOutcomes, MIN_LOGGED_DAYS, type Adherence, type LifeMetric } from '@/core/experiments';
import { CloseAction } from '@/components/CloseAction';
import {
  Button,
  ConfirmSheet,
  Disclosure,
  Divider,
  ErrorState,
  LoadingState,
  Row,
  Screen,
  Section,
  Segmented,
  Text,
  space,
} from '@/design-system';
import { eligibleValue } from '@/core/lifestyle/eligibility';
import { LIFESTYLE_LABEL, formatLifestyle } from '@/features/analytics/format';
import { useExperimentDays, useLifestyleLogs } from '@/features/data/hooks';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { buildExperimentView } from '@/features/experiments/buildExperimentView';
import { SetupChecklist } from '@/features/experiments/SetupChecklist';
import { SETUP_STEP_IDS, isExperimentKind, templateFor } from '@/features/experiments/templates';
import { formatDate, t } from '@/i18n';
import { experimentsRepo } from '@/services/database/repositories';
import { usePreferences } from '@/stores/preferences';
import { todayLocal } from '@/utils/time';

const LIFE_METRICS: readonly LifeMetric[] = ['shortVideoMin', 'sleepHours', 'screenTimeMin', 'focus'];

function PeriodValues({
  before,
  during,
  nPre,
  nDuring,
}: {
  before: string;
  during: string;
  nPre: number;
  nDuring: number;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      <View style={{ flex: 1, gap: space.xxs }}>
        <Text variant="caption" tone="secondary">
          {t('experiments.beforeCount', { n: nPre })}
        </Text>
        <Text variant="body">{before}</Text>
      </View>
      <View style={{ flex: 1, gap: space.xxs }}>
        <Text variant="caption" tone="secondary">
          {t('experiments.duringCount', { n: nDuring })}
        </Text>
        <Text variant="body">{during}</Text>
      </View>
    </View>
  );
}

export default function ExperimentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const demo = usePreferences((s) => s.demoMode);
  const today = todayLocal();
  const exp = useQuery({ queryKey: ['experiment', demo, id], queryFn: () => experimentsRepo.get(id ?? '', demo) });
  const days = useExperimentDays(exp.data?.id);
  const logs = useLifestyleLogs();
  const [confirm, setConfirm] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const e = exp.data ?? null;
  const view = e && days.data ? buildExperimentView(e, days.data, today) : null;

  // A finished plan is closed once, when first viewed after its last day.
  useEffect(() => {
    if (!failed && !demo && e && view && view.progress.phase === 'finished' && e.status === 'active') {
      void experimentsRepo.setStatus(e.id, 'completed', new Date().toISOString()).then(() => qc.invalidateQueries()).catch(() => setFailed(true));
    }
  }, [demo, e, view, qc, failed]);

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <DemoBadge />
      <CloseAction />
    </View>
  );

  if (exp.isLoading || days.isLoading) {
    return <Screen title={t('experiments.title')} accessory={header}><LoadingState /></Screen>;
  }
  if (exp.isError || days.isError || !e || !view || !isExperimentKind(e.kind)) {
    return <Screen title={t('experiments.title')} accessory={header}><ErrorState onRetry={() => { void exp.refetch(); if (e) void days.refetch(); }} /></Screen>;
  }

  const p = view.progress;
  const phaseText =
    p.phase === 'reference'
      ? t('experiments.phase.reference', { n: p.daysUntilStart ?? 0 })
      : p.phase === 'running'
        ? t('experiments.phase.running', { n: p.day ?? 0, m: p.total })
        : t(`experiments.phase.${p.phase}`);

  const setToday = async (v: Adherence) => {
    if (demo) return;
    setFailed(false);
    setBusy(true);
    try {
      await experimentsRepo.setDay(e.id, today, v, new Date().toISOString());
      await qc.invalidateQueries();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const setSetup = async (next: string[]) => {
    if (demo) return;
    setFailed(false);
    try {
      await experimentsRepo.setPlan(e.id, e.ifThenPlan, next);
      await qc.invalidateQueries();
    } catch {
      setFailed(true);
    }
  };

  // Everyday measures from the daily log (§9.7): day counts and medians, no test.
  const variable = templateFor(e.kind)?.variable ?? null;
  const everyday = (() => {
    if (!logs.data) return null;
    const days = logs.data.map((log) => ({
      localDate: log.localDate,
      sleepHours: log.sleepHours,
      screenTimeMin: log.screenTimeMin,
      shortVideoMin: log.shortVideoMin,
      focus: eligibleValue('focus', log.focus),
    }));
    const outcomes = compareLifeOutcomes(days, { ...e, endDate: view.endDate });
    // The measure the plan is about comes first.
    const order = [...LIFE_METRICS].sort((x, y) => Number(y === variable) - Number(x === variable));
    return order.map((m) => ({ metric: m, outcome: outcomes[m] }));
  })();

  const active = p.phase === 'reference' || p.phase === 'running';

  return (
    <Screen title={t(`experiments.kinds.${e.kind}.title`)} kicker={phaseText} accessory={header}>

      <Text variant="caption" tone="tertiary" style={{ marginTop: space.xs }}>
        {`${formatDate(e.startDate)} – ${formatDate(view.shownEnd)}`}
      </Text>

      {e.ifThenPlan || (active && !demo) ? (
        <Section title={t('experiments.yourPlan')}>
          {e.ifThenPlan ? (
            <Text variant="body" style={{ paddingVertical: space.sm }}>
              {e.ifThenPlan}
            </Text>
          ) : null}
          {active && !demo ? (
            <SetupChecklist kind={e.kind} done={e.setupDone} onChange={(next) => void setSetup(next)} />
          ) : (
            <Text variant="caption" tone="tertiary" style={{ paddingBottom: space.sm }}>
              {t('experiments.setupDone', { n: e.setupDone.length, m: SETUP_STEP_IDS.length })}
            </Text>
          )}
        </Section>
      ) : null}

      {p.phase === 'reference' ? (
        <Section title={t('experiments.before')}>
          <Text variant="body" tone="secondary" style={{ paddingVertical: space.sm }}>
            {t('experiments.referenceNote')}
          </Text>
        </Section>
      ) : null}

      {p.phase === 'running' ? (
        <Section title={t('experiments.todayQuestion')}>
          <View style={{ gap: space.sm, paddingVertical: space.sm }}>
            <Text variant="body">{t(`experiments.kinds.${e.kind}.question`)}</Text>
            <Segmented<Adherence>
              accessibilityLabel={t(`experiments.kinds.${e.kind}.question`)}
              value={view.todayAdherence}
              onChange={(v) => (busy ? undefined : void setToday(v))}
              options={(['yes', 'partly', 'no'] as const).map((v) => ({ value: v, label: t(`experiments.adherence.${v}`) }))}
            />
            <Text variant="caption" tone="tertiary">
              {t('experiments.adherenceSummary', { ...view.adherence })}
            </Text>
          </View>
        </Section>
      ) : p.phase !== 'reference' && view.adherence.logged > 0 ? (
        <Text variant="caption" tone="tertiary" style={{ marginTop: space.sm }}>
          {t('experiments.adherenceSummary', { ...view.adherence })}
        </Text>
      ) : null}

      {view.begun && !everyday ? (
        logs.isError ? <ErrorState onRetry={() => void logs.refetch()} /> : <LoadingState />
      ) : null}
      {view.begun && everyday ? (
        <Section title={t('experiments.everydayTitle')}>
          <Text variant="caption" tone="tertiary" style={{ paddingTop: space.sm }}>
            {t('experiments.everydayNote')}
          </Text>
          {everyday.map(({ metric, outcome: o }, i) => (
            <View key={metric}>
              {i > 0 ? <Divider /> : null}
              <View style={{ gap: space.xs, paddingVertical: space.sm }}>
                <Text variant="body">{t(LIFESTYLE_LABEL[metric])}</Text>
                {o.status === 'ok' ? (
                  <PeriodValues
                    before={formatLifestyle(metric, o.preMedian)}
                    during={formatLifestyle(metric, o.duringMedian)}
                    nPre={o.preN}
                    nDuring={o.duringN}
                  />
                ) : (
                  <Text variant="bodySm" tone="secondary">
                    {t('experiments.everydayInsufficient', { pre: o.preN, during: o.duringN })}
                  </Text>
                )}
              </View>
            </View>
          ))}
          {everyday.some(({ outcome }) => outcome.status !== 'ok') ? (
            <Text variant="caption" tone="secondary">{t('experiments.everydayNeed', { need: MIN_LOGGED_DAYS })}</Text>
          ) : null}
        </Section>
      ) : null}

      <Section>
        <Disclosure title={t('experiments.limitsTitle')}>
          <Text variant="bodySm" tone="secondary">
            {t('experiments.method', { need: MIN_LOGGED_DAYS })}
          </Text>
          <Text variant="bodySm" tone="secondary">
            {t('experiments.limits')}
          </Text>
        </Disclosure>
      </Section>

      {p.phase === 'finished' && !demo ? (
        <Section title={t('experiments.nextStep')}>
          <Row
            label={t('experiments.keepHabit')}
            detail={t('experiments.keepHabitHint')}
            onPress={() => router.push({ pathname: '/lifestyle', params: variable ? { field: variable } : {} })}
          />
          <Divider />
          <Row
            label={t('experiments.repeatPlan')}
            detail={t('experiments.repeatHint')}
            onPress={() => router.push({
              pathname: '/experiments/new',
              params: { kind: e.kind, duration: String(e.durationDays) },
            })}
          />
          <Divider />
          <Row
            label={t('experiments.finishHere')}
            detail={t('experiments.finishHint')}
            onPress={() => router.canGoBack() ? router.back() : router.replace('/experiments')}
          />
        </Section>
      ) : null}

      {active && !demo ? (
        <Button kind="quiet" label={t('experiments.cancel')} onPress={() => setConfirm(true)} style={{ marginTop: space.md }} />
      ) : null}

      {failed ? <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" tone="warning">{t('common.errorBody')}</Text> : null}
      <ConfirmSheet
        visible={confirm}
        title={t('experiments.cancelTitle')}
        body={t('experiments.cancelBody')}
        confirmLabel={t('experiments.cancel')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          void experimentsRepo
            .setStatus(e.id, 'cancelled', new Date().toISOString())
            .then(() => qc.invalidateQueries())
            .then(() => router.back())
            .catch(() => setFailed(true));
        }}
      />
    </Screen>
  );
}
