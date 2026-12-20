import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { FocusPressable as Pressable } from '@/design-system/primitives/Focus';

import { addDays } from '@/core/scoring-engine';
import { Divider, ErrorState, LoadingState, Text, gutter, minTarget, space, touchTarget, useTheme } from '@/design-system';
import { type Analytics, toPoint } from '@/features/analytics/buildAnalytics';
import { LIFESTYLE_LABEL, formatLegacyRating, formatLifestyle, formatTaskValue } from '@/features/analytics/format';
import { useLifestyleLogs, useSessions } from '@/features/data/hooks';
import { formatDate, formatNumber, t, type TKey } from '@/i18n';
import { runChecksRepo, type StoredSession } from '@/services/database/repositories';
import { usePreferences } from '@/stores/preferences';
import { RATING_KEYS, type LifestyleLog } from '@/types/lifestyle';

import { PROVENANCE_LABEL } from './ExcludedHistory';
import { HISTORY_KEYS, RETIRED_HISTORY_KEYS, calendarPage, historyIndex, recordedTime } from './days';

function dateLabel(date: string) {
  return formatDate(date, { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
}

function DatePicker({ date, today, index, select }: {
  date: string;
  today: string;
  index: ReturnType<typeof historyIndex>;
  select: (date: string) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const { color } = useTheme();
  // Use a week of full-width labels when a row of seven tappable dates won't fit.
  const weekly = width - gutter * 2 < 7 * minTarget || fontScale > 1.5;
  const page = calendarPage(date, today, index.earliest, weekly);
  const arrow = (forward: boolean) => {
    const target = forward ? page.next : page.previous;
    const Icon = forward ? ChevronRight : ChevronLeft;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={forward ? t(weekly ? 'history.nextWeek' : 'history.next') : t(weekly ? 'history.previousWeek' : 'history.previous')}
        accessibilityState={{ disabled: !target }}
        disabled={!target}
        onPress={() => target && select(target)}
        style={({ pressed }) => ({
          width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center',
          backgroundColor: pressed && target ? color.surfaceAlt : 'transparent',
        })}
      >
        <Icon size={20} color={target ? color.text : color.disabledFg} />
      </Pressable>
    );
  };

  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {arrow(false)}
        <Text style={{ flex: 1 }} variant="heading" align="center" accessibilityLiveRegion="polite">
          {weekly ? t('week.weekOf', { date: formatDate(page.first, { day: 'numeric', month: 'short', year: 'numeric' }) })
            : formatDate(date, { month: 'long', year: 'numeric' })}
        </Text>
        {arrow(true)}
      </View>
      {!weekly && (
        <View style={{ flexDirection: 'row' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: 7 }, (_, i) => (
            <Text key={i} variant="caption" tone="tertiary" align="center" style={{ flex: 1 }}>
              {formatDate(addDays('2024-01-01', i)!, { weekday: 'short' })}
            </Text>
          ))}
        </View>
      )}
      {Array.from({ length: page.dates.length / 7 }, (_, row) => (
        <View key={row} style={{ flexDirection: weekly ? 'column' : 'row' }}>
          {page.dates.slice(7 * row, 7 * row + 7).map((day, i) => {
            if (!day) return weekly ? null : <View key={i} style={{ flex: 1 }} />;
            const marked = index.dates.has(day);
            const selected = day === date;
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={[dateLabel(day), t(marked ? 'history.recorded' : 'history.empty')].join('. ')}
                onPress={() => select(day)}
                style={({ pressed }) => ({
                  flex: weekly ? undefined : 1, minHeight: minTarget, alignItems: 'center', justifyContent: 'center',
                  paddingVertical: space.xxs,
                  gap: space.hair,
                  borderWidth: 1,
                  borderColor: selected ? color.accent : 'transparent',
                  backgroundColor: pressed ? color.surfaceAlt : selected ? color.accentSoft : 'transparent',
                })}
              >
                <Text variant={selected ? 'metric' : 'bodySm'} tone={selected ? 'accent' : marked ? 'primary' : 'tertiary'} align="center">
                  {weekly ? formatDate(day, { weekday: 'short', month: 'short', day: 'numeric' }) : Number(day.slice(-2))}
                </Text>
                <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: marked ? color.accent : undefined }} />
              </Pressable>
            );
          })}
        </View>
      ))}
      <Text variant="caption" tone="tertiary" style={{ marginVertical: space.sm }}>{t('history.legend')}</Text>
    </>
  );
}

function CheckNote({ batteryId }: { batteryId: string }) {
  const q = useQuery({ queryKey: ['runCheck', batteryId], queryFn: () => runChecksRepo.get(batteryId) });
  if (q.isError) return <ErrorState onRetry={() => void q.refetch()} />;
  if (q.isLoading) return <LoadingState />;
  const c = q.data;
  if (!c || c.isDemo || c.batteryId !== batteryId || (!c.focus && !c.setting)) return null;
  const items = [
    c.focus && t(`check.resultFocus.${c.focus}`),
    c.setting && t(`check.resultSetting.${c.setting}`),
  ].filter(Boolean).join(', ');
  return <Text variant="bodySm" tone="secondary">{t('check.resultNote', { items })}</Text>;
}

function reasons(run: StoredSession) {
  const keys = run.invalidReasons.length ? run.invalidReasons : [run.status];
  return [...new Set(keys.map((key) => {
    const path = `result.invalidReason.${key}` as TKey;
    const message = t(path);
    return message === path ? t('result.invalidReason.default') : message;
  }))].join(' ');
}

function LogRow({ label, value }: { label: string; value: string }) {
  return (
    <View accessible style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.xs }}>
      <Text variant="bodySm">{label}</Text>
      <Text variant="metricSm">{value}</Text>
    </View>
  );
}

function HistoryLog({ log }: { log: LifestyleLog }) {
  const retired = RETIRED_HISTORY_KEYS.filter((key) => Number.isFinite(log[key]));
  return (
    <>
      {HISTORY_KEYS.map((key) => {
        const value = log[key];
        if (value === null || !Number.isFinite(value)) return null;
        return <LogRow key={key} label={t(LIFESTYLE_LABEL[key])} value={formatLifestyle(key, value)} />;
      })}
      {RATING_KEYS.map((key) => {
        const value = log.legacyRatings[key];
        if (value === null || !Number.isFinite(value)) return null;
        return <LogRow key={`legacy-${key}`} label={t(LIFESTYLE_LABEL[key])} value={formatLegacyRating(value)} />;
      })}
      {retired.length > 0 && (
        <>
          <Text variant="label" tone="tertiary" accessibilityRole="header">
            {t('history.retired')}
          </Text>
          {retired.map((key) => {
            const value = log[key];
            if (value === null) return null;
            return <LogRow key={key} label={t(LIFESTYLE_LABEL[key])} value={formatLifestyle(key, value)} />;
          })}
        </>
      )}
    </>
  );
}

function DayDetail({ date, index, analytics, demo }: {
  date: string;
  index: ReturnType<typeof historyIndex>;
  analytics: Analytics;
  demo: boolean;
}) {
  const runs = [...(index.byDay.get(date) ?? [])].sort((a, b) => a.startedAtUtc.localeCompare(b.startedAtUtc));
  const log = index.entries.get(date);
  const composite = analytics.composites.find((entry) => entry.date === date)?.composite;
  const seen = new Set<string>();
  return (
    <View style={{ gap: space.sm }}>
      <Divider />
      <Text variant="heading" accessibilityRole="header" accessibilityLiveRegion="polite">{dateLabel(date)}</Text>
      {!runs.length && !log ? <Text tone="secondary">{t('history.empty')}</Text> : (
        <>
          {runs.length > 0 && composite?.status === 'ok' && (
            <Text variant="metric">{t('today.indexLabel')} · {formatNumber(composite.index)}</Text>
          )}
          {!runs.length && <Text variant="bodySm" tone="secondary">{t('history.noSession')}</Text>}
          {runs.map((s, i) => {
            const first = !s.batteryId || runs[i - 1]?.batteryId !== s.batteryId;
            const repeat = seen.has(s.assessmentId);
            seen.add(s.assessmentId);
            const point = toPoint(s);
            return (
              <View key={s.id} style={{ gap: space.xxs }}>
                {first && (
                  <>
                    <Divider />
                    <Text variant="label" tone="tertiary" style={{ marginTop: space.xs }}>{t(`history.mode.${s.mode}`)}</Text>
                    {!demo && s.batteryId && <CheckNote batteryId={s.batteryId} />}
                  </>
                )}
                <View accessible style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.xs }}>
                  <Text variant="bodySm">
                    {recordedTime(s)} · {t(`tasks.${s.assessmentId}.name`)}{repeat && ' · ' + t('history.repeat')}
                  </Text>
                  <Text variant="metric">{point ? formatTaskValue(s.assessmentId, point.value) : t('result.invalidTask')}</Text>
                </View>
                {!point && <Text variant="bodySm" tone="secondary">{reasons(s)}</Text>}
                {point?.quality === 'limited' && <Text variant="caption" tone="secondary">{t('quality.limited')}</Text>}
                {!s.isDemo && s.consistency !== 'consistent' && (
                  <Text variant="caption" tone="secondary">{`${t(PROVENANCE_LABEL[s.provenance ?? 'unknown'])} · ${t(`history.excluded.${s.consistencyReason ?? 'malformed'}`)}`}</Text>
                )}
                {!s.isDemo && s.consistency === 'consistent' && s.provenance !== 'local' && (
                  <Text variant="caption" tone="tertiary">{t(s.provenance === 'restored' ? 'history.checkedRestored' : 'history.checkedEarlier')}</Text>
                )}
              </View>
            );
          })}
          <Divider />
          <Text variant="label" tone="tertiary">{t('lifestyle.selfReported')}</Text>
          {log ? <HistoryLog log={log} /> : <Text variant="bodySm" tone="secondary">{t('history.noLog')}</Text>}
        </>
      )}
    </View>
  );
}

function Calendar({ analytics, demo }: { analytics: Analytics; demo: boolean }) {
  const sessions = useSessions();
  const logs = useLifestyleLogs();
  const [selection, select] = useState<string>();
  const { today } = analytics;
  const index = useMemo(() => historyIndex(today, demo, sessions.data ?? [], logs.data ?? []), [demo, today, sessions.data, logs.data]);
  if (sessions.isError || logs.isError) return <ErrorState onRetry={() => { void sessions.refetch(); void logs.refetch(); }} />;
  if (!sessions.data || !logs.data) return <LoadingState />;
  const date = selection && selection <= today ? selection : index.latest;
  return (
    <View style={{ paddingBottom: space.lg }}>
      <DatePicker date={date} today={today} index={index} select={select} />
      <DayDetail date={date} index={index} analytics={analytics} demo={demo} />
    </View>
  );
}

export function DayHistory({ analytics }: { analytics: Analytics }) {
  const [open, setOpen] = useState(false);
  const demo = usePreferences((s) => s.demoMode);
  const { color } = useTheme();
  const Icon = open ? ChevronUp : ChevronDown;
  return (
    <View style={{ marginBottom: space.sm }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('history.title')}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{ flexDirection: 'row', minHeight: touchTarget, alignItems: 'center', gap: space.sm }}
      >
        <Text variant="subheading" style={{ flex: 1 }}>{t('history.title')}</Text>
        <Icon size={18} color={color.textSecondary} />
      </Pressable>
      <Divider />
      {open && <Calendar key={String(demo)} analytics={analytics} demo={demo} />}
    </View>
  );
}
