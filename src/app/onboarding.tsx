import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/BrandMark';
import { Button, ChoiceChips, Divider, Stepper, Text, gutter, radius, space, useTheme } from '@/design-system';
import { PersonalOnly } from '@/features/demo/PersonalOnly';
import { t } from '@/i18n';
import { profileRepo } from '@/services/database/repositories';
import { usePreferences } from '@/stores/preferences';
import type { UserProfile } from '@/types/lifestyle';

// Only goals the tasks actually speak to (no verbal fluency: nothing here measures it).
const GOALS = ['focus', 'digital', 'performance', 'routine'] as const;
const ROUTINES = ['study', 'office', 'mixed', 'shift', 'other'] as const;
const STEPS = 7;

export default function Onboarding() {
  return <PersonalOnly><OnboardingContent /></PersonalOnly>;
}

function OnboardingContent() {
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const setDone = usePreferences((s) => s.setOnboardingCompleted);
  const [step, setStep] = useState(0);
  const [goals, setGoals] = useState<string[]>([]);
  const [habits, setHabits] = useState<UserProfile['habits']>({
    sleepHours: null,
    shortVideoMin: null,
    screenTimeMin: null,
    routine: null,
  });

  const finish = async (startAssessment: boolean) => {
    try {
      await profileRepo.save({ goals, habits, createdAtUtc: new Date().toISOString() });
    } catch {
      // Profile is optional context; onboarding must not block on it.
    }
    setDone(true);
    router.replace('/(tabs)/today');
    if (startAssessment) router.push({ pathname: '/assessment/[mode]', params: { mode: 'daily' } });
  };

  const next = () => setStep((s) => Math.min(STEPS - 1, s + 1));
  const entering = reduceMotion ? undefined : FadeIn.duration(320);
  const exiting = reduceMotion ? undefined : FadeOut.duration(120);

  let body: React.ReactNode;
  switch (step) {
    case 0:
      body = (
        <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: space.xxl }}>
          <BrandMark size={34} color={color.text} nodeColor={color.signal} />
          <Text variant="statement" style={{ marginTop: space.xl }} accessibilityRole="header">
            {t('onboarding.s1Title')}
          </Text>
          <Text variant="statement" tone="accent" style={{ fontFamily: 'InstrumentSerif_400Regular_Italic' }}>
            {t('onboarding.s1Accent')}
          </Text>
        </View>
      );
      break;
    case 1:
      body = (
        <Statement title={t('onboarding.s2Title')} body={t('onboarding.s2Body')}>
          <TaskStrip />
          <Text variant="label" tone="secondary" style={{ marginTop: space.md }}>
            {t('onboarding.s2Points')}
          </Text>
        </Statement>
      );
      break;
    case 2:
      body = (
        <Statement title={t('onboarding.s3Title')} body={t('onboarding.s3Body')}>
          <PairedTraces />
        </Statement>
      );
      break;
    case 3:
      body = (
        <Statement title={t('onboarding.goalsTitle')} body={t('onboarding.goalsBody')}>
          <View style={{ marginTop: space.md }}>
            {GOALS.map((g, i) => {
              const on = goals.includes(g);
              return (
                <View key={g}>
                  {i > 0 ? <Divider /> : null}
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityLabel={t(`onboarding.goals.${g}`)}
                    accessibilityState={{ checked: on }}
                    onPress={() => setGoals((cur) => (on ? cur.filter((x) => x !== g) : [...cur, g]))}
                    style={{ flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: space.sm }}
                  >
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: radius.sm,
                        borderWidth: on ? 0 : 1.5,
                        borderColor: color.outline,
                        backgroundColor: on ? color.accent : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {on ? <Check size={15} color={color.onAccent} strokeWidth={3} /> : null}
                    </View>
                    <Text variant="body">{t(`onboarding.goals.${g}`)}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </Statement>
      );
      break;
    case 4:
      body = (
        <Statement title={t('onboarding.habitsTitle')} body={t('onboarding.habitsBody')}>
          <View style={{ marginTop: space.md, gap: space.lg }}>
            <HabitRow label={t('onboarding.habits.sleep')}>
              <Stepper
                label={t('onboarding.habits.sleep')}
                value={habits.sleepHours ?? null}
                onChange={(v) => setHabits((h) => ({ ...h, sleepHours: v }))}
                step={0.5}
                min={3}
                max={12}
                initial={7}
                format={(v) => `${v} ${t('lifestyle.hoursUnit')}`}
                emptyLabel="—"
              />
            </HabitRow>
            <HabitRow label={t('onboarding.habits.shortVideo')}>
              <Stepper
                label={t('onboarding.habits.shortVideo')}
                value={habits.shortVideoMin ?? null}
                onChange={(v) => setHabits((h) => ({ ...h, shortVideoMin: v }))}
                step={15}
                min={0}
                max={600}
                initial={60}
                format={(v) => `${v} ${t('lifestyle.minutesUnit')}`}
                emptyLabel="—"
              />
            </HabitRow>
            <HabitRow label={t('onboarding.habits.screen')}>
              <Stepper
                label={t('onboarding.habits.screen')}
                value={habits.screenTimeMin === null || habits.screenTimeMin === undefined ? null : habits.screenTimeMin / 60}
                onChange={(v) => setHabits((h) => ({ ...h, screenTimeMin: v === null ? null : Math.round(v * 60) }))}
                step={0.5}
                min={0}
                max={16}
                initial={4}
                format={(v) => `${v} ${t('lifestyle.hoursUnit')}`}
                emptyLabel="—"
              />
            </HabitRow>
            <View style={{ gap: space.xs }}>
              <Text variant="label" tone="secondary">
                {t('onboarding.habits.routine')}
              </Text>
              <ChoiceChips
                accessibilityLabel={t('onboarding.habits.routine')}
                value={(habits.routine as (typeof ROUTINES)[number]) ?? null}
                onChange={(v) => setHabits((h) => ({ ...h, routine: v }))}
                options={ROUTINES.map((r) => ({ value: r, label: t(`onboarding.routine.${r}`) }))}
              />
            </View>
          </View>
        </Statement>
      );
      break;
    case 5:
      body = (
        <Statement title={t('onboarding.baselineTitle')} body={t('onboarding.baselineBody')}>
          <CalibrationTally />
          <Divider style={{ marginTop: space.xl }} />
          <Text variant="subheading" style={{ marginTop: space.md }}>
            {t('onboarding.limitsTitle')}
          </Text>
          <Text variant="bodySm" tone="secondary" style={{ marginTop: space.xxs }}>
            {t('onboarding.limits')}
          </Text>
        </Statement>
      );
      break;
    default:
      body = (
        <Statement title={t('onboarding.startTitle')} body={t('onboarding.startBody')}>
          <Text variant="caption" tone="tertiary" style={{ marginTop: space.lg }}>
            {t('onboarding.privacyLine')}
          </Text>
        </Statement>
      );
  }

  const last = step === STEPS - 1;
  const optional = step === 3 || step === 4;

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: insets.top, paddingBottom: insets.bottom + space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter, minHeight: 52, gap: space.md }}>
        <View
          style={{ flex: 1, flexDirection: 'row', gap: 4 }}
          accessibilityLabel={t('common.of', { a: step + 1, b: STEPS })}
          accessibilityRole="progressbar"
        >
          {Array.from({ length: STEPS }, (_, i) => (
            <View
              key={i}
              style={{ flex: 1, height: 2, borderRadius: 1, backgroundColor: i <= step ? color.text : color.hairline }}
            />
          ))}
        </View>
        {step > 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => setStep((s) => s - 1)} hitSlop={12}>
            <Text variant="label" tone="secondary">
              {t('common.back')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: gutter }}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View key={step} entering={entering} exiting={exiting} style={{ flex: 1 }}>
          {body}
        </Animated.View>
      </ScrollView>
      <View style={{ paddingHorizontal: gutter, gap: space.xs, paddingTop: space.sm }}>
        {last ? (
          <>
            <Button label={t('onboarding.startCta')} meta={t('today.ctaDailyMeta')} onPress={() => void finish(true)} />
            <Button kind="quiet" label={t('onboarding.later')} onPress={() => void finish(false)} />
          </>
        ) : (
          <>
            <Button label={t('common.continue')} onPress={next} />
            {optional ? <Button kind="quiet" label={t('common.skip')} onPress={next} /> : null}
          </>
        )}
      </View>
    </View>
  );
}

function Statement({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: space.xl }}>
      <Text variant="statement" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="body" tone="secondary" style={{ marginTop: space.sm }}>
        {body}
      </Text>
      {children}
    </View>
  );
}

function HabitRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
      <Text variant="body" style={{ flex: 1 }}>
        {label}
      </Text>
      {children}
    </View>
  );
}

/** Four task names as a typographic list — no icons-in-circles. */
function TaskStrip() {
  const { color } = useTheme();
  const items = [
    ['01', t('domains.reaction')],
    ['02', t('domains.attention')],
    ['03', t('domains.working_memory')],
    ['04', t('domains.processing_speed')],
  ] as const;
  return (
    <View style={{ marginTop: space.xl, borderTopWidth: 1, borderColor: color.hairline }}>
      {items.map(([n, name]) => (
        <View
          key={n}
          style={{ flexDirection: 'row', alignItems: 'baseline', paddingVertical: space.sm, borderBottomWidth: 1, borderColor: color.hairline, gap: space.md }}
        >
          <Text variant="metricSm" tone="tertiary">
            {n}
          </Text>
          <Text variant="body">{name}</Text>
        </View>
      ))}
    </View>
  );
}

/** Illustration: two hand-drawn-looking daily series side by side (habit vs. performance). */
function PairedTraces() {
  const { color } = useTheme();
  const habit = [3, 5, 2, 6, 4, 2, 5, 3, 6, 2];
  const perf = [5, 3, 6, 2, 4, 6, 3, 5, 2, 6];
  const bar = (v: number, c: string, i: number) => (
    <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
      <View style={{ width: 6, height: v * 7, borderRadius: 3, backgroundColor: c }} />
    </View>
  );
  return (
    <View style={{ marginTop: space.xl, gap: space.sm }} aria-hidden>
      <View style={{ flexDirection: 'row', height: 46 }}>{habit.map((v, i) => bar(v, color.textTertiary, i))}</View>
      <View style={{ flexDirection: 'row', height: 46 }}>{perf.map((v, i) => bar(v, color.signal, i))}</View>
    </View>
  );
}

/** Seven tally marks, the first filled — calibration as counting, not as a loading bar. */
function CalibrationTally() {
  const { color } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginTop: space.xl }} aria-hidden>
      {Array.from({ length: 7 }, (_, i) => (
        <View
          key={i}
          style={{
            width: 4,
            height: 28,
            borderRadius: 2,
            backgroundColor: i === 0 ? color.accent : color.hairline,
            transform: [{ rotate: i === 6 ? '0deg' : '0deg' }],
          }}
        />
      ))}
    </View>
  );
}
