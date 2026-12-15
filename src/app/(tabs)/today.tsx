import { router } from 'expo-router';
import { View } from 'react-native';

import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { TASK_SCORING, earlyObservations } from '@/core/scoring-engine';
import {
  Button,
  Divider,
  ErrorState,
  LoadingState,
  Row,
  Screen,
  Section,
  Tag,
  Text,
  WeekStrip,
  space,
} from '@/design-system';
import { BrandMark } from '@/components/BrandMark';
import { TaskMark } from '@/features/dashboard/TaskMark';
import { CalibrationTally, IndexScale } from '@/features/dashboard/IndexScale';
import { useMilestones } from '@/features/dashboard/Milestones';
import { guideSuggestion } from '@/features/guide/suggestion';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { ActiveExperimentRow } from '@/features/experiments/ActiveExperimentRow';
import { DailyCheckIn } from '@/features/rhythm/DailyCheckIn';
import { DataProgressCard } from '@/features/rhythm/DataProgressCard';
import { observationSentence, reportableObservations } from '@/features/rhythm/observationCopy';
import { dataProgress, logFor, loggedDays, yesterdayOf } from '@/features/rhythm/checkin';
import {
  useAnalytics,
  useAssociations,
  useLifestyleLogs,
  useSessions,
  useWeekCalibration,
} from '@/features/data/hooks';
import {
  buildWeeklySummary,
  hasWeekActivity,
  lastCompletedWeekStart,
} from '@/features/analytics/weeklySummary';
import { LIFESTYLE_LABEL, LIFESTYLE_NOUN, formatLifestyle, formatTaskValue } from '@/features/analytics/format';
import { formatDate, lower, t } from '@/i18n';
import { usePreferences } from '@/stores/preferences';
import { LIFESTYLE_VARIABLES } from '@/types/lifestyle';
import { addDays, greetingKey, todayLocal } from '@/utils/time';

export default function Today() {
  const { data: a, isLoading, isError, refetch } = useAnalytics();
  const logs = useLifestyleLogs();
  const sessions = useSessions();
  const milestones = useMilestones();
  const assoc = useAssociations();
  const demo = usePreferences((s) => s.demoMode);
  const now = new Date();
  const lastWeekStart = lastCompletedWeekStart(a?.today ?? todayLocal());
  const lastWeekCalibration = useWeekCalibration(addDays(lastWeekStart, 6));

  const kicker = formatDate(a?.today ?? '2000-01-01', { weekday: 'long', month: 'long', day: 'numeric' });

  if (isLoading || !a) {
    return (
      <Screen title={t(`today.${greetingKey(now.getHours())}`)} bottomInset={false}>
        {isError ? <ErrorState onRetry={refetch} /> : <LoadingState />}
      </Screen>
    );
  }

  const composite = a.todayComposite;
  const calibrating = a.overallBaselineStatus === 'calibrating';
  const todayLog = logs.data ? logFor(logs.data, a.today) : null;
  const yesterdayLog = logs.data ? logFor(logs.data, yesterdayOf(a.today)) : null;
  const progress = logs.data ? dataProgress(loggedDays(logs.data, a.today)) : null;
  const loggedVars = todayLog ? LIFESTYLE_VARIABLES.filter((v) => todayLog[v] !== null) : [];
  const week = Array.from({ length: 7 }, (_, i) => addDays(a.today, i - 6)).map((date) => {
    const c = a.composites.find((x) => x.date === date)?.composite;
    return { date, value: c && c.status === 'ok' ? c.index : null };
  });
  const topPattern = assoc?.analysis.tested.filter((x) => x.reportable).sort((x, y) => Math.abs(y.rho) - Math.abs(x.rho))[0];
  const earlyTop = !topPattern && logs.data ? reportableObservations(earlyObservations(logs.data, a.today))[0] : undefined;
  const suggestion = guideSuggestion(a);
  const lastWeek =
    sessions.data && logs.data
      ? buildWeeklySummary(a, sessions.data, logs.data, lastWeekStart)
      : null;

  const lastWeekDetail =
    !lastWeek || !hasWeekActivity(lastWeek)
      ? t('week.empty')
      : lastWeekCalibration?.calibrating
        ? t('week.calibrationProgress', {
            done: lastWeekCalibration.done,
            total: lastWeekCalibration.total,
          })
        : calibrating
          ? t('week.activityDetail', {
              n: lastWeek.checkInDays,
              l: lastWeek.loggedDays,
            })
          : lastWeek.compositeMedian !== null
            ? t('week.todayRowDetail', {
                n: lastWeek.checkInDays,
                m: lastWeek.compositeMedian,
              })
            : t('week.activityDetail', {
                n: lastWeek.checkInDays,
                l: lastWeek.loggedDays,
              });
  const startDaily = () => router.push({ pathname: '/assessment/[mode]', params: { mode: 'daily' } });

  return (
    <Screen
      kicker={kicker}
      title={t(`today.${greetingKey(now.getHours())}`)}
      accessory={demo ? <DemoBadge /> : <BrandMark size={56} />}
      onRefresh={refetch}
      bottomInset={false}
    >
      {demo ? (
        <Text variant="caption" tone="secondary" style={{ marginBottom: space.md }}>
          {t('common.demoNote')}
        </Text>
      ) : null}

      <Divider />
      <View style={{ paddingTop: space.md, paddingBottom: space.lg }}>
        {calibrating ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <Text variant="label" tone="secondary" style={{ letterSpacing: 2 }}>{t('brand.name').toUpperCase()}</Text>
              <Text variant="metricSm" tone="accent" aria-hidden>
                {t('today.calibrationDays', { done: a.calibrationDone, total: a.calibrationRequired })}
              </Text>
            </View>
            <Text variant="statement" style={{ marginTop: space.xs }}>
              {t('today.establishing')}
            </Text>
            <CalibrationTally done={a.calibrationDone} required={a.calibrationRequired} />
            <Text variant="bodySm" tone="secondary">
              {t('today.establishingBody', { n: a.calibrationRemaining })}
            </Text>
          </>
        ) : composite && composite.status === 'ok' ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <Text variant="label" tone="secondary">
                {t('today.indexLabel')}
              </Text>
              {a.overallBaselineStatus === 'provisional' ? <Tag label={t('today.provisional')} /> : null}
            </View>
            <Text
              variant="figure"
              accessibilityLabel={`${t('today.indexLabel')} ${composite.index}`}
              style={{ marginTop: space.xxs }}
            >
              {composite.index}
            </Text>
            <Text variant="subheading">
              {t(`today.bands.${composite.zMean >= 1 ? 'above_usual' : composite.zMean <= -1 ? 'below_usual' : 'within_usual'}`)}
            </Text>
            <IndexScale value={composite.index} />
            <Text variant="caption" tone="tertiary" style={{ marginTop: space.sm }}>
              {t('today.indexCaption')}
            </Text>
            {a.learningTrendTasks.length ? (
              <Text variant="caption" tone="tertiary" style={{ marginTop: space.xs }}>
                {t('today.learning')}
              </Text>
            ) : null}
          </>
        ) : (
          <>
            <Text variant="label" tone="secondary">
              {t('today.indexLabel')}
            </Text>
            <Text variant="figure" tone="tertiary" style={{ marginTop: space.xxs }}>
              —
            </Text>
            <Text variant="bodySm" tone="secondary">
              {composite ? t('today.noIndexReason.too_few_domains') : t('today.notYetToday')}
            </Text>
          </>
        )}
      </View>

      {a.dailyDoneToday ? (
        <View style={{ gap: 2 }}>
          <Text variant="subheading">{t('today.doneToday')}</Text>
          <Text variant="bodySm" tone="secondary">
            {t('today.doneTodayBody')}
          </Text>
          {milestones
            ?.filter((m) => m.date === a.today)
            .map((m) => (
              <Text key={m.id} variant="caption" tone="tertiary">
                {t('milestones.todayNote', { name: t(`milestones.${m.id}`) })}
              </Text>
            ))}
        </View>
      ) : (
        <Button label={t('today.ctaDaily')} meta={t('today.ctaDailyMeta')} onPress={startDaily} disabled={demo} />
      )}

      {!demo && logs.data ? <DailyCheckIn today={a.today} todayLog={todayLog} yesterdayLog={yesterdayLog} /> : null}
      {!demo ? <DataProgressCard progress={progress} /> : null}

      <Section title={t('today.domains')}>
        {suggestion ? (
          <Row
            label={t('guide.suggestionCta', { domain: lower(t(`domains.${suggestion.domain}`)) })}
            detail={t('guide.suggestion', { n: suggestion.belowDays, m: suggestion.scoredDays })}
            onPress={() => router.push({ pathname: '/guide/[domain]', params: { domain: suggestion.domain } })}
          />
        ) : null}
        {BATTERY_ORDER.map((id) => {
          const task = a.tasks[id];
          const s = task.todaySession;
          const todayValue = s && s.status === 'completed' ? s.metrics[TASK_SCORING[id].primaryMetric] : undefined;
          // While a task calibrates, show its own progress and latest usable result instead of a dash.
          const cal = task.baseline.status === 'calibrating' ? task.baseline : null;
          const last = cal && todayValue === undefined ? task.points[task.points.length - 1] : undefined;
          const value = todayValue ?? last?.value;
          const progressText = cal ? t('today.taskCalibrating', { n: Math.min(cal.validSessions, cal.required), m: cal.required }) : null;
          const base =
            task.todayScore && task.todayState !== 'calibrating'
              ? t(`today.bands.${task.todayScore.band}`)
              : progressText
                ? last
                  ? `${progressText} · ${t('today.lastResult', { date: formatDate(last.localDate, { day: 'numeric', month: 'short' }) })}`
                  : progressText
                : s
                  ? t(`quality.${task.todayState}`)
                  : t(`domainUnits.${task.domain}`);
          const tod = task.todayTimeOfDay;
          const detail = tod?.status === 'ok' && tod.unusual ? `${base} · ${t('timeOfDay.unusualShort')}` : base;
          return (
            <View key={id}>
              {id !== BATTERY_ORDER[0] ? <Divider inset={44} /> : null}
              <Row
                leading={<TaskMark id={id} />}
                label={t(`domains.${task.domain}`)}
                detail={detail}
                value={value !== undefined ? formatTaskValue(id, value) : '—'}
                valueLabel={value !== undefined ? formatTaskValue(id, value) : t('spoken.noValue')}
                onPress={() => router.push({ pathname: '/task/[id]', params: { id } })}
              />
            </View>
          );
        })}
      </Section>

      {!calibrating ? (
        <Section title={t('today.week')}>
          <WeekStrip
            days={week}
            band={{ lo: 90, hi: 110 }}
            formatDay={(d) => formatDate(d, { weekday: 'narrow' })}
            accessibilityLabel={week
              .map((d) => `${formatDate(d.date)}: ${d.value ?? t('trends.inspectEmpty')}`)
              .join(', ')}
          />
        </Section>
      ) : null}

      <Section title={t('week.review')}>
        {logs.isError ? (
          <ErrorState onRetry={() => { void logs.refetch(); }} />
        ) : !lastWeek || !lastWeekCalibration ? (
          <LoadingState />
        ) : (
          <Row
            label={t('week.todayRow')}
            detail={lastWeekDetail}
            onPress={() =>
              router.push({
                pathname: '/week',
                params: { start: lastWeekStart },
              })
            }
          />
        )}
      </Section>

      <ActiveExperimentRow />

      <Section
        title={t('today.lifestyle')}
        accessory={
          <Text variant="caption" tone="tertiary">
            {t('lifestyle.selfReported')}
          </Text>
        }
      >
        {loggedVars.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.sm, paddingVertical: space.xs }}>
            {loggedVars.slice(0, 6).map((v) => (
              <View key={v} style={{ minWidth: 120 }}>
                <Text variant="caption" tone="tertiary">
                  {t(LIFESTYLE_LABEL[v])}
                </Text>
                <Text variant="metric">{formatLifestyle(v, todayLog![v] as number)}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.xs }}>
            {t('today.lifestyleEmpty')}
          </Text>
        )}
        <Button
          kind="secondary"
          block={false}
          label={t('today.lifestyleCta')}
          onPress={() => router.push('/lifestyle')}
          disabled={demo}
          style={{ marginTop: space.sm }}
        />
      </Section>

      {topPattern ? (
        <Section title={t('today.insight')}>
          <Text variant="body" style={{ paddingVertical: space.xs }}>
            {t(`insights.pattern.${topPattern.direction}`, {
              variable: topPattern.variable in LIFESTYLE_NOUN ? t(LIFESTYLE_NOUN[topPattern.variable as keyof typeof LIFESTYLE_NOUN]) : topPattern.variable,
              domain: lower(t(`domains.${topPattern.domain}`)),
            })}
          </Text>
          <Text variant="caption" tone="tertiary">
            {t('insights.caveat', { n: topPattern.n })}
          </Text>
        </Section>
      ) : earlyTop ? (
        <Section title={t('rhythm.obs.title')}>
          <Text variant="body" style={{ paddingVertical: space.xs }}>
            {observationSentence(earlyTop)}
          </Text>
          <Text variant="caption" tone="tertiary">
            {t('rhythm.obs.caveat', { n: earlyTop.n })}
          </Text>
        </Section>
      ) : null}
    </Screen>
  );
}
