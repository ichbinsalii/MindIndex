import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { EXPERIMENT_DURATIONS, experimentPhase, planExperiment, type ExperimentDuration } from '@/core/experiments';
import { addDays } from '@/core/scoring-engine';
import { CloseAction } from '@/components/CloseAction';
import { Button, Divider, ErrorState, LoadingState, Screen, Section, Segmented, Text, space, touchTarget, useTheme } from '@/design-system';
import { useAnalytics, useExperiments } from '@/features/data/hooks';
import { EXPERIMENT_TEMPLATES, isExperimentKind, type ExperimentKind } from '@/features/experiments/templates';
import { PersonalOnly } from '@/features/demo/PersonalOnly';
import { formatDate, t } from '@/i18n';
import { experimentsRepo } from '@/services/database/repositories';
import { newId } from '@/services/device';
import { todayLocal } from '@/utils/time';

export default function NewExperiment() {
  return <PersonalOnly><NewExperimentContent /></PersonalOnly>;
}

function NewExperimentContent() {
  const { color } = useTheme();
  const qc = useQueryClient();
  const { data: a, isError, refetch } = useAnalytics();
  const existing = useExperiments();
  const today = todayLocal();
  const params = useLocalSearchParams<{ kind?: string }>();
  const [kind, setKind] = useState<ExperimentKind | null>(() => (isExperimentKind(params.kind) ? params.kind : null));
  const [duration, setDuration] = useState<ExperimentDuration>(14);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  const scoredDates = useMemo(
    () => (a ? a.composites.filter((c) => c.composite.status === 'ok').map((c) => c.date) : []),
    [a],
  );
  const plan = useMemo(() => planExperiment(today, duration, scoredDates), [today, duration, scoredDates]);
  const hasActive = (existing.data ?? []).some((e) => {
    const p = experimentPhase(e, today);
    return p === 'reference' || p === 'running';
  });

  const start = async () => {
    if (!kind || hasActive) return;
    setSaving(true);
    setError(false);
    try {
      const id = newId();
      await experimentsRepo.create({
        id,
        kind,
        durationDays: duration,
        referenceStart: plan.referenceStart,
        startDate: plan.startDate,
        endDate: plan.endDate,
        status: 'active',
        createdAtUtc: new Date().toISOString(),
        endedAtUtc: null,
        isDemo: false,
      });
      await qc.invalidateQueries();
      router.replace(`/experiments/${id}`);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  if (isError || existing.isError) {
    return (
      <Screen title={t('experiments.start')} accessory={<CloseAction />}>
        <ErrorState onRetry={() => { refetch(); void existing.refetch(); }} />
      </Screen>
    );
  }
  if (!a || !existing.data) {
    return (
      <Screen title={t('experiments.start')} accessory={<CloseAction />}>
        <LoadingState />
      </Screen>
    );
  }

  const refEnd = addDays(plan.startDate, -1) ?? plan.startDate;
  const planText = plan.startsNow
    ? t('experiments.planStartsNow', {
        refStart: formatDate(plan.referenceStart),
        refEnd: formatDate(refEnd),
        n: plan.referenceDaysAvailable,
        start: formatDate(plan.startDate),
        end: formatDate(plan.endDate),
      })
    : t('experiments.planReferenceFirst', {
        n: plan.referenceDaysAvailable,
        d: duration,
        refEnd: formatDate(refEnd),
        start: formatDate(plan.startDate),
        end: formatDate(plan.endDate),
      });

  return (
    <Screen title={t('experiments.start')} accessory={<CloseAction />}>
      <Section title={t('experiments.chooseKind')} divider={false}>
        <View accessibilityRole="radiogroup" accessibilityLabel={t('experiments.chooseKind')}>
          {EXPERIMENT_TEMPLATES.map((tpl, i) => {
            const on = kind === tpl.kind;
            return (
              <View key={tpl.kind}>
                {i > 0 ? <Divider /> : null}
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t(`experiments.kinds.${tpl.kind}.title`)}
                  accessibilityHint={t(`experiments.kinds.${tpl.kind}.body`)}
                  onPress={() => setKind(tpl.kind)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: touchTarget + 8, paddingVertical: space.sm }}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="body">{t(`experiments.kinds.${tpl.kind}.title`)}</Text>
                    <Text variant="bodySm" tone="secondary">
                      {t(`experiments.kinds.${tpl.kind}.body`)}
                    </Text>
                  </View>
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      borderWidth: 1.5,
                      borderColor: on ? color.accent : color.outline,
                      backgroundColor: on ? color.accent : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {on ? <Check size={14} color={color.onAccent} strokeWidth={3} /> : null}
                  </View>
                </Pressable>
              </View>
            );
          })}
        </View>
      </Section>

      <Section title={t('experiments.duration')}>
        <View style={{ paddingVertical: space.sm }}>
          <Segmented<`${ExperimentDuration}`>
            accessibilityLabel={t('experiments.duration')}
            value={`${duration}`}
            onChange={(v) => setDuration(Number(v) as ExperimentDuration)}
            options={EXPERIMENT_DURATIONS.map((n) => ({ value: `${n}` as `${ExperimentDuration}`, label: t('experiments.durationDays', { n }) }))}
          />
        </View>
      </Section>

      <Section title={t('experiments.planTitle')}>
        <View style={{ gap: space.sm, paddingVertical: space.sm }}>
          <Text variant="body">{planText}</Text>
          {a.overallBaselineStatus === 'calibrating' ? (
            <Text variant="bodySm" tone="secondary">
              {t('experiments.needsBaseline')}
            </Text>
          ) : null}
          <Text variant="caption" tone="tertiary">
            {t('experiments.limits')}
          </Text>
        </View>
      </Section>

      {error ? (
        <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" variant="bodySm" tone="warning" style={{ marginTop: space.sm }}>
          {t('common.errorBody')}
        </Text>
      ) : null}
      {hasActive ? (
        <Text variant="bodySm" tone="secondary" style={{ marginTop: space.sm }}>
          {t('experiments.oneAtATime')}
        </Text>
      ) : null}
      <Button
        label={t('experiments.confirm')}
        onPress={() => void start()}
        disabled={!kind || hasActive}
        loading={saving}
        style={{ marginTop: space.md }}
      />
    </Screen>
  );
}
