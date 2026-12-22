import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { compareLifeOutcomes, type Adherence, type ExperimentAnalysis, type LifeMetric } from '@/core/experiments';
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
import { useAnalytics, useExperimentDays, useLifestyleLogs } from '@/features/data/hooks';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { buildExperimentView, zToPoints } from '@/features/experiments/buildExperimentView';
import { SetupChecklist } from '@/features/experiments/SetupChecklist';
import { SETUP_STEP_IDS, isExperimentKind, templateFor } from '@/features/experiments/templates';
import { formatDate, formatNumber, t, tPlural } from '@/i18n';
import { experimentsRepo } from '@/services/database/repositories';
import { usePreferences } from '@/stores/preferences';
import { todayLocal } from '@/utils/time';

/** Days needed in each period before everyday measures are compared (SCORING_SPEC §9.7). */
const LIFE_MIN_DAYS = 5;
const LIFE_METRICS: readonly LifeMetric[] = ['shortVideoMin', 'sleepHours', 'screenTimeMin', 'focus'];

const signed = (n: number) => t('experiments.difference', { sign: n > 0 ? '+' : n < 0 ? '−' : '±', n: Math.abs(n) });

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

function Comparison({ analysis, asIndex }: { analysis: ExperimentAnalysis; asIndex: boolean }) {
  const c = analysis.comparison;
  if (c.status === 'insufficient') {
    return (
      <Text variant="bodySm" tone="secondary">
        {t('experiments.insufficient', { pre: c.nPre, during: c.nDuring, need: c.required })}
      </Text>
    );
  }
  const fmt = (z: number) => (asIndex ? formatNumber(100 + zToPoints(z)) : signed(zToPoints(z)));
  const overlap =
    c.rankBiserial >= 0.5 ? 'overlapHigh' : c.rankBiserial <= -0.5 ? 'overlapLow' : 'overlapMixed';
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="metric">{signed(zToPoints(c.difference))}</Text>
      <PeriodValues
        before={fmt(c.preMedian)}
        during={fmt(c.duringMedian)}
        nPre={c.nPre}
        nDuring={c.nDuring}
      />
      <Text variant="bodySm" tone="secondary">
        {t(`experiments.${overlap}`)}
      </Text>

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
  const { data: a, isError, refetch } = useAnalytics();
  const [confirm, setConfirm] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const e = exp.data ?? null;
  const view = e && a && days.data ? buildExperimentView(e, a, days.data, today) : null;

  // A finished experiment is closed once, when first viewed after its last day.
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

  if (exp.isLoading || days.isLoading || (!a && !isError)) {
    return <Screen title={t('experiments.title')} accessory={header}><LoadingState /></Screen>;
  }
  if (exp.isError || days.isError || isError || !e || !view || !isExperimentKind(e.kind)) {
    return <Screen title={t('experiments.title')} accessory={header}><ErrorState onRetry={() => { refetch(); void exp.refetch(); if (e) void days.refetch(); }} /></Screen>;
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

  // Everyday measures from the daily log, compared the same way (§9.7). Descriptive only.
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
    const outcomes = compareLifeOutcomes(days, e, LIFE_MIN_DAYS);
    // The measure the experiment is about comes first.
    const order = [...LIFE_METRICS].sort((x, y) => Number(y === variable) - Number(x === variable));
    return order.map((m) => ({ metric: m, outcome: outcomes[m] }));
  })();

  const active = p.phase === 'reference' || p.phase === 'running';

  return (
    <Screen title={t(`experiments.kinds.${e.kind}.title`)} kicker={phaseText} accessory={header}>

      <Text variant="caption" tone="tertiary" style={{ marginTop: space.xs }}>
        {`${formatDate(e.startDate)} – ${formatDate(e.endDate)}`}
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
        <Section title={t('experiments.planTitle')}>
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

      {p.phase !== 'reference' && everyday ? (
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
                  <>
                    <PeriodValues
                      before={formatLifestyle(metric, o.preMedian)}
                      during={formatLifestyle(metric, o.duringMedian)}
                      nPre={o.preN}
                      nDuring={o.duringN}
                    />
                    <Text variant="bodySm" tone="secondary">
                      {t(`experiments.${o.wording === 'higher' ? 'overlapHigh' : o.wording === 'lower' ? 'overlapLow' : 'overlapMixed'}`)}
                    </Text>
                  </>
                ) : (
                  <Text variant="bodySm" tone="secondary">
                    {t('experiments.everydayInsufficient', { pre: o.preN, during: o.duringN, need: LIFE_MIN_DAYS })}
                  </Text>
                )}
              </View>
            </View>
          ))}
        </Section>
      ) : null}

      {p.phase !== 'reference' ? (
        <>
          <Section title={p.phase === 'running' ? t('experiments.results') : t('experiments.resultsFinal')}>
            <View style={{ paddingVertical: space.sm, gap: space.xs }}>
              <Text variant="label" tone="secondary">
                {t('experiments.overall')}
              </Text>
              {a?.overallBaselineStatus === 'calibrating' ? (
                <Text variant="bodySm" tone="secondary">
                  {t('today.establishing')}
                </Text>
              ) : null}
              <Comparison analysis={view.overall} asIndex />
              {view.leftOut > 0 ? (
                <Text variant="caption" tone="secondary">
                  {tPlural('experiments.leftOut', view.leftOut)}
                </Text>
              ) : null}
              <Text variant="caption" tone="secondary">
                {t('experiments.shortLimits')}
              </Text>
            </View>
          </Section>
          <Section title={t('experiments.byTask')}>
            {view.domains.map((d, i) => (
              <View key={d.domain}>
                {i > 0 ? <Divider /> : null}
                <View style={{ gap: space.xs, paddingVertical: space.sm }}>
                  <Text variant="body">{t(`domains.${d.domain}`)}</Text>
                  <Comparison analysis={d.analysis} asIndex={false} />
                </View>
              </View>
            ))}
          </Section>
        </>
      ) : null}

      <Section>
        <Disclosure title={t('experiments.limitsTitle')}>
          <Text variant="bodySm" tone="secondary">
            {t('experiments.method')}
          </Text>
          {p.phase !== 'reference' ? (
            <>
              {view.overall.comparison.status === 'ok' ? (
                <Text variant="bodySm" tone="secondary">
                  {t('experiments.details', {
                    label: t('experiments.overall'),
                    r: formatNumber(view.overall.comparison.rankBiserial, 2),
                    nPre: view.overall.comparison.nPre,
                    nDuring: view.overall.comparison.nDuring,
                  })}
                </Text>
              ) : null}
              {view.domains.map(({ domain, analysis }) => {
                const c = analysis.comparison;
                if (c.status !== 'ok') return null;
                return (
                  <Text key={domain} variant="bodySm" tone="secondary">
                    {t('experiments.details', {
                      label: t(`domains.${domain}`),
                      r: formatNumber(c.rankBiserial, 2),
                      nPre: c.nPre,
                      nDuring: c.nDuring,
                    })}
                  </Text>
                );
              })}
            </>
          ) : null}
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
