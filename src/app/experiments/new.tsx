import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { FocusPressable as Pressable, useFocusRing } from '@/design-system/primitives/Focus';

import { EXPERIMENT_DURATIONS, experimentPhase, planExperiment, type ExperimentDuration } from '@/core/experiments';
import { DEFAULT_BASELINE_CONFIG, addDays } from '@/core/scoring-engine';
import { CloseAction } from '@/components/CloseAction';
import { Button, Disclosure, Divider, ErrorState, LoadingState, Row, Screen, Section, Segmented, Text, radius, space, textVariants, touchTarget, useTheme } from '@/design-system';
import { useAnalytics, useExperiments } from '@/features/data/hooks';
import { SetupChecklist } from '@/features/experiments/SetupChecklist';
import { EXPERIMENT_TEMPLATES, MAX_PLAN_LENGTH, isExperimentKind, type ExperimentKind } from '@/features/experiments/templates';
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
  const params = useLocalSearchParams<{ kind?: string; duration?: string }>();
  const [kind, setKind] = useState<ExperimentKind | null>(() => (isExperimentKind(params.kind) ? params.kind : null));
  const [duration, setDuration] = useState<ExperimentDuration>(() =>
    EXPERIMENT_DURATIONS.find((days) => String(days) === params.duration) ?? 14,
  );
  const [ifThen, setIfThen] = useState('');
  const planFocus = useFocusRing();
  const [setupDone, setSetupDone] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  const scoredDates = useMemo(
    () => (a ? a.composites.filter((c) => c.composite.status === 'ok' && c.established).map((c) => c.date) : []),
    [a],
  );
  const plan = useMemo(() => planExperiment(today, duration, scoredDates), [today, duration, scoredDates]);
  const hasActive = (existing.data ?? []).some((e) => {
    const p = experimentPhase(e, today);
    return p === 'reference' || p === 'running';
  });

  // Until the baseline is frozen it moves with every session, which can look like an effect.
  const ready = a?.overallBaselineStatus === 'established';

  const start = async () => {
    if (!kind || hasActive || !ready) return;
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
        ifThenPlan: ifThen.trim() || null,
        setupDone,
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


  return (
    <Screen title={t('experiments.start')} accessory={<CloseAction />}>
      <Section title={t('experiments.chooseKind')}>
        <View accessibilityRole="radiogroup" accessibilityLabel={t('experiments.chooseKind')}>
          {EXPERIMENT_TEMPLATES.map((tpl, i) => {
            const on = kind === tpl.kind;
            return (
              <View key={tpl.kind}>
                {i > 0 ? <Divider /> : null}
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on, checked: on }}
                  accessibilityLabel={t(`experiments.kinds.${tpl.kind}.title`)}
                  accessibilityHint={on ? t(`experiments.kinds.${tpl.kind}.body`) : undefined}
                  onPress={() => {
                    if (kind !== tpl.kind) {
                      // The plan and set-up steps belong to one template.
                      setIfThen('');
                      setSetupDone([]);
                    }
                    setKind(tpl.kind);
                  }}
                  style={({ pressed }) => ({
                    flexDirection: 'row', alignItems: 'center', gap: space.sm,
                    minHeight: touchTarget + 8, paddingVertical: space.sm,
                    backgroundColor: pressed ? color.surfaceAlt : 'transparent',
                  })}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="body">{t(`experiments.kinds.${tpl.kind}.title`)}</Text>
                    {on ? (
                      <Text variant="bodySm" tone="secondary">
                        {t(`experiments.kinds.${tpl.kind}.body`)}
                      </Text>
                    ) : null}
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

      {kind ? (
        <>
          <Disclosure key={`plan-${kind}`} title={t('experiments.planStep')}>
            <View style={{ gap: space.sm, paddingVertical: space.sm }}>
              <Text variant="bodySm" tone="secondary">
                {t('experiments.planStepHint')}
              </Text>
              <TextInput
                accessibilityLabel={t('experiments.planStep')}
                accessibilityHint={t('experiments.planStepHint')}
                value={ifThen}
                onChangeText={setIfThen}
                placeholder={t(`experiments.kinds.${kind}.ifThen`)}
                placeholderTextColor={color.textTertiary}
                selectionColor={color.accent}
                onFocus={planFocus.onFocus}
                onBlur={planFocus.onBlur}
                multiline
                maxLength={MAX_PLAN_LENGTH}
                style={[
                  textVariants.body,
                  {
                    color: color.text,
                    minHeight: touchTarget,
                    borderWidth: 1,
                    borderColor: planFocus.focusStyle ? color.focusRing : color.outline,
                    backgroundColor: color.surface,
                    borderRadius: radius.md,
                    paddingHorizontal: space.md,
                    paddingVertical: space.sm,
                    textAlignVertical: 'top',
                  },
                  planFocus.focusStyle,
                ]}
              />
              <View style={{ flexDirection: 'row', gap: space.md }}>
                {ifThen.trim() === '' ? (
                  <Button kind="quiet" label={t('experiments.useExample')} onPress={() => setIfThen(t(`experiments.kinds.${kind}.ifThen`))} />
                ) : (
                  <Button kind="quiet" label={t('experiments.clearPlan')} onPress={() => setIfThen('')} />
                )}
              </View>
            </View>
          </Disclosure>
          <Divider />
          <Disclosure key={`setup-${kind}`} title={t('experiments.setupStep')}>
            <Text variant="bodySm" tone="secondary" style={{ paddingTop: space.sm }}>
              {t('experiments.setupStepHint')}
            </Text>
            <SetupChecklist kind={kind} done={setupDone} onChange={setSetupDone} />
          </Disclosure>
        </>
      ) : null}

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

      {!ready ? (
        <Section title={t('experiments.notYet')}>
          <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.sm }}>
            {t('experiments.needsBaseline', {
              min: DEFAULT_BASELINE_CONFIG.familiarizationSessions + DEFAULT_BASELINE_CONFIG.referenceSessions,
              max: DEFAULT_BASELINE_CONFIG.maxFamiliarizationSessions + DEFAULT_BASELINE_CONFIG.referenceSessions,
              done: a.progress[a.mainLength].baselineDays,
            })}
          </Text>
        </Section>
      ) : (
        <Section title={t('experiments.planTitle')}>
          <View style={{ gap: space.sm, paddingVertical: space.sm }}>
            <Row
              label={t('experiments.before')}
              detail={`${formatDate(plan.referenceStart)} – ${formatDate(refEnd)}`}
            />
            <Divider />
            <Row
              label={t('experiments.during')}
              detail={`${formatDate(plan.startDate)} – ${formatDate(plan.endDate)}`}
            />
            {!plan.startsNow ? (
              <Text variant="bodySm" tone="secondary">
                {t('experiments.referenceNote')}
              </Text>
            ) : null}
          </View>
        </Section>
      )}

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
        disabled={!kind || hasActive || !ready}
        loading={saving}
        style={{ marginTop: space.md }}
      />
    </Screen>
  );
}
