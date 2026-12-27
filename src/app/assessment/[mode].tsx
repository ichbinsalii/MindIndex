import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloseAction } from '@/components/CloseAction';
import { TASKS, batteryFor } from '@/core/assessment-engine/registry';
import { NBACK_CONFIG } from '@/core/assessment-engine/tasks/workingMemory';
import { symbolMapping } from '@/core/assessment-engine/tasks/symbolMatch';
import type { AssessmentId, AssessmentMode, TrialPlan } from '@/core/assessment-engine/types';
import { nbackTally, type NBackTally } from '@/core/scoring-engine';
import { Button, Divider, Screen, Text, gutter, space, useTheme } from '@/design-system';
import { Walkthrough } from '@/features/assessments/Walkthrough';
import { PreCheck } from '@/features/assessments/PreCheck';
import { TaskIntroVisual, TaskStage } from '@/features/assessments/TaskStage';
import { saveRun, type FinishedRun } from '@/features/assessments/saveSession';
import { useScreenReaderEnabled } from '@/features/assessments/useScreenReaderEnabled';
import { useTaskRunner } from '@/features/assessments/useTaskRunner';
import { useSessions } from '@/features/data/hooks';
import { TIMING_DIAGNOSIS } from '@/features/timing-diagnosis/probe';
import { t, tPlural } from '@/i18n';
import { runChecksRepo, type CheckFocus, type CheckSetting } from '@/services/database/repositories';
import { newId, randomSeed } from '@/services/device';
import { usePreferences } from '@/stores/preferences';
import { todayLocal } from '@/utils/time';

type HostRef = React.ComponentRef<typeof View>;
type BatteryStage = 'check' | 'run' | 'summary' | 'interrupted' | 'saving' | 'error';

const MODES: AssessmentMode[] = ['daily', 'full', 'single'];
const TASK_IDS = Object.keys(TASKS) as AssessmentId[];

export default function AssessmentScreen() {
  const params = useLocalSearchParams<{ mode: string; task?: string }>();
  const demo = usePreferences((s) => s.demoMode);
  const mode = params.mode as AssessmentMode;
  const single = TASK_IDS.includes(params.task as AssessmentId) ? (params.task as AssessmentId) : undefined;
  const valid = MODES.includes(mode) && (mode !== 'single' || !!single);
  // A direct URL must respect the same boundary as the disabled buttons on Today and Assess.
  if (demo || !valid) {
    return (
      <Screen title={t('assess.title')} accessory={<CloseAction />}>
        <Text variant="body" tone="secondary">{t(demo ? 'common.demoNote' : 'common.errorBody')}</Text>
      </Screen>
    );
  }
  return <Battery key={mode === 'single' ? single : mode} mode={mode} single={single} />;
}

function Battery({ mode, single }: { mode: AssessmentMode; single?: AssessmentId }) {
  const order = useMemo(() => batteryFor(mode, single), [mode, single]);
  const [batteryId] = useState(() => (mode === 'single' ? null : newId()));

  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const sessions = useSessions();

  const [taskIdx, setTaskIdx] = useState(0);
  // Batteries start with the optional self-check; single-task practice runs go straight in.
  const [stage, setStage] = useState<BatteryStage>(() => (mode === 'single' ? 'run' : 'check'));
  const [plan, setPlan] = useState<TrialPlan<unknown> | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [tally, setTally] = useState<NBackTally | null>(null);
  const savedIds = useRef<string[]>([]);
  const quitButtonRef = useRef<HostRef>(null);
  const quitTitleRef = useRef<HostRef>(null);
  const quitWasOpen = useRef(false);

  // Quit sheet focus: move to its title on open, back to the quit button on close.
  useEffect(() => {
    const target = !confirmQuit && quitWasOpen.current ? quitButtonRef.current : null;
    quitWasOpen.current = confirmQuit;
    if (!target) return;
    const id = setTimeout(() => AccessibilityInfo.sendAccessibilityEvent(target, 'focus'), 0);
    return () => clearTimeout(id);
  }, [confirmQuit]);

  // Interruption and save-failure screens replace the task without navigation: announce once.
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    if (stage === 'interrupted') AccessibilityInfo.announceForAccessibility(t('tasks.paused'));
    else if (stage === 'error') AccessibilityInfo.announceForAccessibility(t('common.errorTitle'));
  }, [stage]);

  const taskId = order[taskIdx];

  // Derived state: a new plan (fresh seed) whenever the battery moves to another task.
  if (taskId && plan?.assessmentId !== taskId) {
    setPlan(TASKS[taskId].buildPlan(randomSeed(), mode));
  }

  if (!taskId) {
    return null;
  }

  const priorCompleted =
    sessions.data?.filter((s) => s.assessmentId === taskId && s.status === 'completed').length ?? 0;

  const leave = () => {
    void qc.invalidateQueries();
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/today');
  };

  const persist = async (run: FinishedRun) => {
    if (run.trials.length === 0) return null;
    try {
      const s = await saveRun(run);
      savedIds.current.push(s.id);
      return s;
    } catch {
      setStage('error');
      throw new Error('save failed');
    }
  };

  const advance = () => {
    setTally(null);
    if (taskIdx + 1 < order.length) {
      setTaskIdx(taskIdx + 1);
      setStage('run');
    } else {
      void qc.invalidateQueries();
      if (TIMING_DIAGNOSIS && mode === 'single' && taskId === 'reaction_time') router.dismissTo('/dev/reaction-timing');
      else if (batteryId) router.replace({ pathname: '/result/[batteryId]', params: { batteryId } });
      else router.replace({ pathname: '/result/[batteryId]', params: { batteryId: `session:${savedIds.current.at(-1)}` } });
    }
  };

  const onFinished = async (run: FinishedRun) => {
    setStage('saving');
    let saved;
    try {
      saved = await persist(run);
    } catch {
      return;
    }
    // Scored 2-back trials give no feedback (it would change the task); a valid run ends with
    // neutral counts instead (D-042).
    if (run.plan.assessmentId === 'working_memory_nback' && saved?.status === 'completed') {
      setTally(nbackTally(run.trials));
      setStage('summary');
      return;
    }
    advance();
  };

  const onInterrupted = async (run: FinishedRun) => {
    setStage('saving');
    try {
      await persist(run);
      setStage('interrupted');
    } catch {
      /* stage already 'error' */
    }
  };

  const finishCheck = (answers: { focus: CheckFocus | null; setting: CheckSetting | null } | null) => {
    setStage('run');
    if (answers && batteryId) {
      void runChecksRepo
        .save({ batteryId, localDate: todayLocal(), ...answers, createdAtUtc: new Date().toISOString(), isDemo: false })
        .catch(() => undefined); // context only: a failed save must not block the run
    }
  };

  const restartTask = () => {
    setPlan(TASKS[taskId].buildPlan(randomSeed(), mode));
    setStage('run');
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.stimulusBackground, paddingTop: insets.top, paddingBottom: insets.bottom + space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter, minHeight: 52, gap: space.sm, justifyContent: 'flex-end' }}>
        {stage !== 'check' ? (
          <Text variant="label" tone="secondary" style={{ flex: 1 }}>
            {order.length > 1 ? `${t('common.of', { a: taskIdx + 1, b: order.length })} · ` : ''}
            {t(`tasks.${taskId}.name`)}
          </Text>
        ) : null}
        <Pressable
          ref={quitButtonRef}
          accessibilityRole="button"
          accessibilityLabel={t('tasks.quit')}
          onPress={() => setConfirmQuit(true)}
          hitSlop={12}
          style={{ width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' }}
        >
          <X size={22} color={color.textSecondary} />
        </Pressable>
      </View>
      {stage !== 'check' ? (
        <View style={{ flexDirection: 'row', gap: 4, paddingHorizontal: gutter }}>
          {order.map((id, i) => (
            <View
              key={id}
              style={{
                flex: 1,
                height: 2,
                backgroundColor: i < taskIdx
                  ? color.progressComplete
                  : i === taskIdx ? color.progressCurrent : color.progressPending,
              }}
            />
          ))}
        </View>
      ) : null}

      <View style={{ flex: 1, paddingHorizontal: gutter, paddingTop: space.md }}>
        {stage === 'check' ? (
          <PreCheck onDone={finishCheck} />
        ) : stage === 'run' && plan && plan.assessmentId === taskId ? (
          <TaskRun
            key={plan.seed}
            plan={plan}
            mode={mode}
            batteryId={batteryId}
            canSkipPractice={priorCompleted >= 2}
            onFinished={onFinished}
            onInterrupted={onInterrupted}
            onLeave={leave}
            quitRequested={confirmQuit}
          />
        ) : stage === 'summary' && tally ? (
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: space.sm, paddingVertical: space.lg }}
            accessibilityLiveRegion="polite"
          >
            <Text variant="label" tone="secondary">{t(`tasks.${taskId}.name`)}</Text>
            <Text variant="statement" accessibilityRole="header">
              {t('tasks.nbackTally.hits', { hits: tally.hits, targets: tally.targets })}
            </Text>
            <Text variant="body" tone="secondary">
              {tally.falseAlarms === 0
                ? t('tasks.nbackTally.noFalseAlarms')
                : tPlural('tasks.nbackTally.falseAlarms', tally.falseAlarms)}
            </Text>
            <View style={{ height: space.lg }} />
            <Button
              label={taskIdx + 1 < order.length ? t('tasks.nbackTally.next') : t('tasks.nbackTally.results')}
              onPress={advance}
            />
          </ScrollView>
        ) : stage === 'interrupted' ? (
          <View style={{ flex: 1, justifyContent: 'center', gap: space.sm }} accessibilityLiveRegion="polite">
            <Text variant="title" accessibilityRole="header">{t('tasks.paused')}</Text>
            <Text variant="body" tone="secondary">
              {t('tasks.pausedBody')}
            </Text>
            <View style={{ height: space.lg }} />
            <Button label={t('tasks.restartTask')} onPress={restartTask} />
            <Button kind="quiet" label={t('tasks.quit')} onPress={leave} />
          </View>
        ) : stage === 'error' ? (
          <View style={{ flex: 1, justifyContent: 'center', gap: space.sm }} accessibilityLiveRegion="polite">
            <Text variant="title" accessibilityRole="header">{t('common.errorTitle')}</Text>
            <Text variant="body" tone="secondary">
              {t('common.errorBody')}
            </Text>
            <Button label={t('common.close')} onPress={leave} />
          </View>
        ) : null}
      </View>

      {/* A native Modal isolates the sheet from the screen behind it on iOS and Android. */}
      <Modal
        visible={confirmQuit}
        onShow={() => {
          if (quitTitleRef.current) AccessibilityInfo.sendAccessibilityEvent(quitTitleRef.current, 'focus');
        }}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => setConfirmQuit(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: color.overlay,
            justifyContent: 'flex-end',
          }}
        >
          <View
            accessibilityViewIsModal
            style={{
              backgroundColor: color.surface,
              padding: gutter,
              paddingBottom: insets.bottom + gutter,
              gap: space.sm,
              borderTopWidth: 1,
              borderColor: color.hairline,
            }}
          >
            <View ref={quitTitleRef} accessible accessibilityRole="header" accessibilityLabel={t('tasks.quitTitle')}>
              <Text variant="heading">{t('tasks.quitTitle')}</Text>
            </View>
            <Text variant="bodySm" tone="secondary">
              {t('tasks.quitBody')}
            </Text>
            <Divider style={{ marginVertical: space.xs }} />
            <Button label={t('tasks.keepGoing')} onPress={() => setConfirmQuit(false)} />
            <Button kind="quiet" label={t('tasks.quitConfirm')} onPress={leave} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

interface TaskRunProps {
  plan: TrialPlan<unknown>;
  mode: AssessmentMode;
  batteryId: string | null;
  canSkipPractice: boolean;
  onFinished: (run: FinishedRun) => void;
  onInterrupted: (run: FinishedRun) => void;
  /** Leave the assessment from the intro (nothing of this task has been recorded yet). */
  onLeave: () => void;
  /** While the quit sheet is open the run is interrupted (it cannot be timed reliably). */
  quitRequested: boolean;
}

function TaskRun({ plan, mode, batteryId, canSkipPractice, onFinished, onInterrupted, onLeave, quitRequested }: TaskRunProps) {
  const task = TASKS[plan.assessmentId];
  const [example, setExample] = useState(false);
  const screenReader = useScreenReaderEnabled();
  const { runner, snap, timingReport, interruptionCount } = useTaskRunner(task, plan, {
    earlyResponse: plan.assessmentId === 'reaction_time' ? 'false_start' : 'ignore',
    stimulusVisibleMs: plan.assessmentId === 'working_memory_nback' ? NBACK_CONFIG.stimulusVisibleMs : undefined,
    feedbackMs: 700,
  });
  const startedAt = useRef(new Date());
  const reported = useRef(false);
  const mapping = useMemo(
    () => (plan.assessmentId === 'symbol_match' ? symbolMapping(plan.seed) : undefined),
    [plan],
  );

  const build = (outcome: FinishedRun['outcome']): FinishedRun => ({
    plan,
    mode,
    batteryId,
    startedAt: startedAt.current,
    endedAt: new Date(),
    trials: runner.getRecords(),
    timing: timingReport(),
    interruptionCount: Math.max(interruptionCount(), outcome === 'interrupted' ? 1 : 0),
    outcome,
  });

  useEffect(() => {
    if (reported.current) return;
    if (snap.phase === 'done') {
      reported.current = true;
      onFinished(build('completed'));
    } else if (snap.phase === 'interrupted') {
      reported.current = true;
      onInterrupted(build('interrupted'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap.phase]);

  useEffect(() => {
    const phase = runner.getSnapshot().phase;
    if (quitRequested && (phase === 'practice' || phase === 'scored')) runner.interrupt();
  }, [quitRequested, runner]);

  const begin = (practice: boolean) => {
    startedAt.current = new Date();
    if (practice) runner.startPractice();
    else runner.startScored();
  };

  if (snap.phase === 'idle' || snap.phase === 'practice_done') {
    const intro = snap.phase === 'idle';
    if (intro && example) return <Walkthrough id={plan.assessmentId} onClose={() => setExample(false)} />;
    return (
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', gap: space.lg }}>
        <View style={{ gap: space.sm, paddingTop: space.xl }}>
          <Text variant="title" accessibilityRole="header">
            {intro ? t(`tasks.${plan.assessmentId}.name`) : t('tasks.practiceDone')}
          </Text>
          <Text variant="body" tone="secondary">
            {intro ? t(`tasks.${plan.assessmentId}.instructions`) : t('tasks.practiceDoneBody')}
          </Text>
          {intro ? <TaskIntroVisual id={plan.assessmentId} mapping={mapping} /> : null}
        </View>
        <View style={{ gap: space.xs }}>
          {intro && screenReader ? (
            // The tasks are visual and timed; say so before Start, and offer a way out.
            <View style={{ gap: space.xxs, paddingBottom: space.sm }}>
              <Text variant="label" accessibilityRole="header">
                {t('tasks.screenReaderTitle')}
              </Text>
              <Text variant="bodySm" tone="secondary">
                {t('tasks.screenReaderBody')}
              </Text>
            </View>
          ) : null}
          {intro ? (
            <>
              <Text variant="caption" tone="tertiary">
                {t('tasks.practiceBody')}
              </Text>
              <Button kind="quiet" label={t('walkthrough.title')} onPress={() => setExample(true)} />
              <Button label={t('tasks.startPractice')} onPress={() => begin(true)} />
              {canSkipPractice ? <Button kind="quiet" label={t('common.skip')} onPress={() => begin(false)} /> : null}
              {screenReader ? <Button kind="quiet" label={t('tasks.screenReaderLeave')} onPress={onLeave} /> : null}
            </>
          ) : (
            <Button label={t('tasks.startReal')} onPress={() => runner.startScored()} />
          )}
        </View>
      </ScrollView>
    );
  }

  if (snap.phase === 'done' || snap.phase === 'interrupted') return null;

  return (
    <View style={{ flex: 1, gap: space.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="label" tone="tertiary">
          {snap.phase === 'practice' ? t('tasks.practice') : ''}
        </Text>
        <Text variant="metricSm" tone="tertiary">
          {snap.timeLeftMs !== null
            ? t('tasks.timeLeft', { n: Math.ceil(snap.timeLeftMs / 1000) })
            : t('tasks.trialCounter', { a: Math.min(snap.completedInPhase + 1, snap.totalInPhase), b: snap.totalInPhase })}
        </Text>
      </View>
      <TaskStage id={plan.assessmentId} mapping={mapping} snap={snap} respond={(r) => runner.respond(r)} />
    </View>
  );
}
