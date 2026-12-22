import * as Haptics from 'expo-haptics';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';

import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { AssessmentId } from '@/core/assessment-engine/types';
import { buildDailySeries, TASK_SCORING, type RunLength } from '@/core/scoring-engine';
import { Segmented, Text, TrendPlot, space, touchTarget, useTheme } from '@/design-system';
import { FocusPressable } from '@/design-system/primitives/Focus';
import { formatDate, t } from '@/i18n';
import type { LifestyleLog } from '@/types/lifestyle';

import type { Analytics } from './buildAnalytics';
import { formatLifestyle, formatTaskValue } from './format';

const habits = ['shortVideoMin', 'sleepHours', 'screenTimeMin', 'stress'] as const;
type Habit = typeof habits[number];
interface Props {
  analytics: Analytics;
  /** Which runs the task plot shows. */
  length: RunLength;
  start: string;
  logs: ReadonlyMap<string, LifestyleLog>;
  markers: string[];
}

/** Minimum gap between drag haptics, so a fast swipe across a long range is not a buzz. */
const HAPTIC_GAP_MS = 120;

export function Comparison(props: Props) {
  const [habit, setHabit] = useState<Habit>('shortVideoMin');
  const [task, setTask] = useState<AssessmentId>('sustained_attention');
  // The inspected calendar day lives here, so changing either measure keeps it.
  // A new range starts again from its own initial day.
  const [picked, setPicked] = useState<{ date: string; start: string }>();
  const { analytics, start } = props;
  return (
    <Pair key={[habit, task, start, analytics.today].join('/')} {...props}
      habit={habit} task={task} setTask={setTask} setHabit={setHabit}
      pickedDate={picked?.start === start ? picked.date : undefined}
      setPickedDate={(date) => setPicked({ date, start })} />
  );
}

type Selection = {
  habit: Habit;
  task: AssessmentId;
  setHabit: (habit: Habit) => void;
  setTask: (task: AssessmentId) => void;
  pickedDate: string | undefined;
  setPickedDate: (date: string) => void;
};

function Pair({ analytics, length, start, logs, markers, habit, task, setHabit, setTask, pickedDate, setPickedDate }: Props & Selection) {
  const [open, setOpen] = useState<'habit' | 'task' | null>(null);
  const { color } = useTheme();
  const { domain, byLength } = analytics.tasks[task];
  const data = byLength[length];
  // One calendar for both plots. Choose a shared day when possible, never shift a missing value.
  const { results, daily, count, initial } = useMemo(() => {
    const results = buildDailySeries(data.points, start, analytics.today);
    const daily = results.map(({ date }) => ({ date, value: logs.get(date)?.[habit] ?? null }));
    let shared = -1;
    let recorded = -1;
    let count = 0;
    results.forEach(({ value }, i) => {
      const logged = daily[i]?.value != null;
      if (logged || value != null) recorded = i;
      if (logged && value != null) {
        shared = i;
        count++;
      }
    });
    return { results, daily, count, initial: shared >= 0 ? shared : recorded >= 0 ? recorded : results.length - 1 };
  }, [data.points, start, analytics.today, logs, habit]);
  // A picked day outside this range (or none yet) falls back to the initial day.
  const pickedIndex = pickedDate === undefined ? -1 : results.findIndex((r) => r.date === pickedDate);
  const index = pickedIndex >= 0 ? pickedIndex : initial;
  // While a drag haptic is cooling down, further drag steps move the cursor silently.
  const hapticResting = useRef(false);
  const select = (i: number, discrete = false) => {
    const date = results[i]?.date;
    if (date === undefined || i === index) return;
    setPickedDate(date);
    if (Platform.OS === 'web' || (!discrete && hapticResting.current)) return;
    hapticResting.current = true;
    setTimeout(() => { hapticResting.current = false; }, HAPTIC_GAP_MS);
    void Haptics.selectionAsync().catch(() => undefined);
  };
  const logTitle = t(`chartText.${habit}`);
  const taskTitle = t(`domains.${domain}`);
  const readout = (i: number) => {
    const logValue = daily[i]?.value;
    const taskValue = results[i]?.value;
    return {
      date: formatDate(results[i]?.date ?? analytics.today, { day: 'numeric', month: 'long', year: 'numeric' }),
      log: logValue == null ? t('chartText.gap') : formatLifestyle(habit, logValue),
      task: taskValue == null ? t('chartText.gap') : formatTaskValue(task, taskValue),
    };
  };
  // Arrow steps are discrete: confirm the new day and both values in one announcement.
  const go = (i: number) => {
    select(i, true);
    const r = readout(i);
    AccessibilityInfo.announceForAccessibility(
      t('trends.dayReadout', { date: r.date, habit: logTitle, log: r.log, task: taskTitle, value: r.task }),
    );
  };
  const arrow = (step: -1 | 1) => {
    const Icon = step < 0 ? ChevronLeft : ChevronRight;
    const disabled = index + step < 0 || index + step >= results.length;
    return (
      <FocusPressable accessibilityRole="button" accessibilityLabel={t(step < 0 ? 'trends.previous' : 'trends.next')}
        accessibilityState={{ disabled }} disabled={disabled} onPress={() => go(index + step)}
        style={({ pressed }) => ({
          minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center',
          backgroundColor: pressed ? color.accentSoft : 'transparent',
        })}>
        <Icon size={20} color={disabled ? color.disabledFg : color.accent} />
      </FocusPressable>
    );
  };
  const current = readout(index);
  const heading = (kind: 'habit' | 'task', title: string, value: string) => {
    const expanded = open === kind;
    const Icon = expanded ? ChevronUp : ChevronDown;
    return (
      <FocusPressable accessibilityRole="button" accessibilityLabel={title}
        accessibilityValue={{ text: value }} accessibilityState={{ expanded }}
        onPress={() => setOpen(expanded ? null : kind)}
        style={({ pressed }) => ({
          minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap',
          justifyContent: 'space-between', gap: space.xs, backgroundColor: pressed ? color.accentSoft : 'transparent',
        })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, maxWidth: '100%' }}>
          <Text variant="subheading" style={{ flexShrink: 1 }}>{title}</Text>
          <Icon size={18} color={color.textSecondary} />
        </View>
        <Text variant="metric" tone="accent">{value}</Text>
      </FocusPressable>
    );
  };
  const common = { height: 112, formatDate, emptyLabel: t('trends.lifestyleEmpty') };
  return (
    <View style={{ marginTop: space.xs, gap: space.xxs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {arrow(-1)}
        <Text variant="metricSm" style={{ flex: 1 }} align="center" accessibilityLiveRegion="polite">{current.date}</Text>
        {arrow(1)}
      </View>
      {heading('habit', logTitle, current.log)}
      {open === 'habit' ? (
        <Segmented accessibilityLabel={t('trends.lifestyleHistory')} value={habit} onChange={(value) => { setHabit(value); setOpen(null); }}
          options={habits.map((value) => ({ value, label: t(`chartText.${value}`) }))} />
      ) : null}
      <TrendPlot {...common} series="lifestyle" points={daily} cursor={{ index, select, showAxis: false }}
        accessibilityLabel={logTitle} formatValue={(v) => formatLifestyle(habit, v)} />
      {heading('task', taskTitle, current.task)}
      {open === 'task' ? (
        <Segmented accessibilityLabel={t('trends.task')} value={task} onChange={(value) => { setTask(value); setOpen(null); }}
          options={BATTERY_ORDER.map((value) => {
            const name = t(`domains.${analytics.tasks[value].domain}`);
            return {
              value, accessibilityLabel: name,
              label: value === 'working_memory_nback' ? t('trends.memory') : value === 'symbol_match' ? t('trends.speed') : name,
            };
          })} />
      ) : null}
      <TrendPlot {...common} series={task} points={results} markers={markers} cursor={{ index, select, showAxis: true }}
        accessibilityLabel={taskTitle} higherIsBetter={TASK_SCORING[task].higherIsBetter}
        formatValue={(v) => formatTaskValue(task, v)} />
      <Text style={{ marginTop: space.sm }} variant="label">{count ? t('trends.shared', { n: count }) : t('trends.noOverlap')}</Text>
      <Text variant="caption" tone="secondary">
        {[t('trends.hint'), !TASK_SCORING[task].higherIsBetter && t('trends.reactionHint'), t('trends.gapNote')].filter(Boolean).join(' ')}
      </Text>
      {data.baseline.status === 'calibrating' ? <Text variant="caption" tone="secondary">{t('quality.calibrating')}</Text> : null}
    </View>
  );
}
