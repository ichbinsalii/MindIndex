import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TASKS, batteryFor } from '@/core/assessment-engine/registry';
import { NBACK_CONFIG } from '@/core/assessment-engine/tasks/workingMemory';
import { symbolMapping } from '@/core/assessment-engine/tasks/symbolMatch';
import type { AssessmentId, AssessmentMode, TrialPlan } from '@/core/assessment-engine/types';
import { Button, Divider, Text, gutter, space, useTheme } from '@/design-system';
import { TaskStage } from '@/features/assessments/TaskStage';
import { saveRun, type FinishedRun } from '@/features/assessments/saveSession';
import { useTaskRunner } from '@/features/assessments/useTaskRunner';
import { useSessions } from '@/features/data/hooks';
import { t } from '@/i18n';
import { newId, randomSeed } from '@/services/device';

type BatteryStage = 'run' | 'interrupted' | 'saving' | 'error';

const MODES: AssessmentMode[] = ['daily', 'full', 'single'];
const TASK_IDS = Object.keys(TASKS) as AssessmentId[];

export default function AssessmentScreen() {
  const params = useLocalSearchParams<{ mode: string; task?: string }>();
  const mode: AssessmentMode = MODES.includes(params.mode as AssessmentMode) ? (params.mode as AssessmentMode) : 'daily';
  const single = TASK_IDS.includes(params.task as AssessmentId) ? (params.task as AssessmentId) : undefined;
  const order = useMemo(() => batteryFor(mode, single), [mode, single]);
  const batteryId = useRef(mode === 'single' ? null : newId()).current;

  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const sessions = useSessions();

  const [taskIdx, setTaskIdx] = useState(0);
  const [stage, setStage] = useState<BatteryStage>('run');
  const [plan, setPlan] = useState<TrialPlan<unknown> | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const savedIds = useRef<string[]>([]);

  const taskId = order[taskIdx];

  useEffect(() => {
    if (taskId) setPlan(TASKS[taskId].buildPlan(randomSeed(), mode));
  }, [taskId, mode]);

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
    if (run.trials.length === 0) return;
    try {
      const s = await saveRun(run);
      savedIds.current.push(s.id);
    } catch {
      setStage('error');
      throw new Error('save failed');
    }
  };

  const onFinished = async (run: FinishedRun) => {
    setStage('saving');
    try {
      await persist(run);
    } catch {
      return;
    }
    if (taskIdx + 1 < order.length) {
      setTaskIdx(taskIdx + 1);
      setStage('run');
    } else {
      void qc.invalidateQueries();
      if (batteryId) router.replace({ pathname: '/result/[batteryId]', params: { batteryId } });
      else router.replace({ pathname: '/result/[batteryId]', params: { batteryId: `session:${savedIds.current.at(-1)}` } });
    }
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

  const restartTask = () => {
    setPlan(TASKS[taskId].buildPlan(randomSeed(), mode));
    setStage('run');
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: insets.top, paddingBottom: insets.bottom + space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter, height: 52, gap: space.sm }}>
        <Text variant="label" tone="secondary" style={{ flex: 1 }}>
          {order.length > 1 ? `${t('common.of', { a: taskIdx + 1, b: order.length })} · ` : ''}
          {t(`tasks.${taskId}.name`)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('tasks.quit')}
          onPress={() => setConfirmQuit(true)}
          hitSlop={12}
          style={{ width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' }}
        >
          <X size={22} color={color.textSecondary} />
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 4, paddingHorizontal: gutter }}>
        {order.map((id, i) => (
          <View key={id} style={{ flex: 1, height: 2, backgroundColor: i <= taskIdx ? color.text : color.hairline }} />
        ))}
      </View>

      <View style={{ flex: 1, paddingHorizontal: gutter, paddingTop: space.md }}>
        {stage === 'run' && plan && plan.assessmentId === taskId ? (
          <TaskRun
            key={plan.seed}
            plan={plan}
            mode={mode}
            batteryId={batteryId}
            canSkipPractice={priorCompleted >= 2}
            onFinished={onFinished}
            onInterrupted={onInterrupted}
            quitRequested={confirmQuit}
          />
        ) : stage === 'interrupted' ? (
          <View style={{ flex: 1, justifyContent: 'center', gap: space.sm }}>
            <Text variant="title">{t('tasks.paused')}</Text>
            <Text variant="body" tone="secondary">
              {t('tasks.pausedBody')}
            </Text>
            <View style={{ height: space.lg }} />
            <Button label={t('tasks.restartTask')} onPress={restartTask} />
            <Button kind="quiet" label={t('tasks.quit')} onPress={leave} />
          </View>
        ) : stage === 'error' ? (
          <View style={{ flex: 1, justifyContent: 'center', gap: space.sm }}>
            <Text variant="title">{t('common.errorTitle')}</Text>
            <Text variant="body" tone="secondary">
              {t('common.errorBody')}
            </Text>
            <Button label={t('common.close')} onPress={leave} />
          </View>
        ) : null}
      </View>

      {confirmQuit ? (
        <View
          style={{
            position: 'absolute',
            inset: 0,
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
            <Text variant="heading">{t('tasks.quitTitle')}</Text>
            <Text variant="bodySm" tone="secondary">
              {t('tasks.quitBody')}
            </Text>
            <Divider style={{ marginVertical: space.xs }} />
            <Button label={t('tasks.keepGoing')} onPress={() => setConfirmQuit(false)} />
            <Button kind="quiet" label={t('tasks.quitConfirm')} onPress={leave} />
          </View>
        </View>
      ) : null}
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
  /** While the quit sheet is open the run is interrupted (it cannot be timed reliably). */
  quitRequested: boolean;
}

function TaskRun({ plan, mode, batteryId, canSkipPractice, onFinished, onInterrupted, quitRequested }: TaskRunProps) {
  const task = TASKS[plan.assessmentId];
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
    return (
      <View style={{ flex: 1, justifyContent: 'space-between' }}>
        <View style={{ gap: space.sm, paddingTop: space.xl }}>
          <Text variant="title" accessibilityRole="header">
            {intro ? t(`tasks.${plan.assessmentId}.name`) : t('tasks.practiceDone')}
          </Text>
          <Text variant="body" tone="secondary">
            {intro ? t(`tasks.${plan.assessmentId}.instructions`) : t('tasks.practiceDoneBody')}
          </Text>
          {intro && plan.assessmentId === 'working_memory_nback' ? (
            <Text variant="metricSm" tone="tertiary" style={{ marginTop: space.xs }}>
              {t('tasks.working_memory_nback.example')}
            </Text>
          ) : null}
          {intro && plan.assessmentId === 'sustained_attention' ? <AttentionLegend /> : null}
          {mapping && intro ? (
            <View style={{ marginTop: space.lg }}>
              <TaskStage id="symbol_match" mapping={mapping} snap={{ ...snap, stimulusVisible: false }} respond={() => {}} />
            </View>
          ) : null}
        </View>
        <View style={{ gap: space.xs }}>
          {intro ? (
            <>
              <Text variant="caption" tone="tertiary">
                {t('tasks.practiceBody')}
              </Text>
              <Button label={t('tasks.startPractice')} onPress={() => begin(true)} />
              {canSkipPractice ? <Button kind="quiet" label={t('common.skip')} onPress={() => begin(false)} /> : null}
            </>
          ) : (
            <Button label={t('tasks.startReal')} onPress={() => runner.startScored()} />
          )}
        </View>
      </View>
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

function AttentionLegend() {
  const { color } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: space.xl, marginTop: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: color.accent }} />
        <Text variant="bodySm">{t('tasks.sustained_attention.goLabel')}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ width: 20, height: 20, borderWidth: 3, borderColor: color.text, transform: [{ rotate: '45deg' }], margin: 4 }} />
        <Text variant="bodySm">{t('tasks.sustained_attention.nogoLabel')}</Text>
      </View>
    </View>
  );
}
