import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { Button, Disclosure, Divider, Stepper, Text, ToggleRow, space } from '@/design-system';
import { t } from '@/i18n';
import { ensureReminderPermission, remindersSupported } from '@/services/notifications/reminders';
import {
  DEFAULT_WAKE,
  REMINDER_MAX,
  REMINDER_MIN,
  fromMinutes,
  suggestTestTime,
  toMinutes,
} from '@/services/notifications/schedule';
import { usePreferences, type ReminderPrefs } from '@/stores/preferences';

/**
 * Wake-up time, the suggested test time and the opt-in reminders (CHANGE_LOOP_PLAN §9.1–9.3).
 * Used in onboarding and in Profile, so both stay in step.
 */
export function RhythmSettings({ showWeekly = false }: { showWeekly?: boolean }) {
  const prefs = usePreferences();
  const [note, setNote] = useState<string | null>(null);
  const wake = prefs.wakeTime;
  const suggested = suggestTestTime(wake ?? DEFAULT_WAKE);
  const explanation = (
    <Text variant="bodySm" tone="secondary" style={{ paddingBottom: space.sm }}>
      {wake === null ? t('rhythm.sameTime') : t('rhythm.suggest', { time: suggested })}
    </Text>
  );

  const enable = async (apply: () => void) => {
    setNote(null);
    if (!remindersSupported) return setNote(t('reminders.unsupported'));
    if (!(await ensureReminderPermission())) return setNote(t('reminders.denied'));
    apply();
  };

  const setWake = (v: number | null) => {
    const next = fromMinutes(v ?? toMinutes(DEFAULT_WAKE));
    prefs.setWakeTime(next);
    // Until the person picks their own test time, follow the suggestion.
    if (!prefs.reminders.enabled) prefs.setReminders({ ...prefs.reminders, time: suggestTestTime(next) });
  };

  return (
    <View>
      <TimeRow
        label={t('rhythm.wakeTime')}
        value={wake === null ? null : toMinutes(wake)}
        onChange={setWake}
        initial={toMinutes(DEFAULT_WAKE)}
        min={4 * 60}
        max={12 * 60}
        emptyLabel={t('rhythm.wakeUnset')}
      />
      {showWeekly ? (
        <Disclosure title={t('common.howItWorks')}>{explanation}</Disclosure>
      ) : explanation}
      {wake !== null && prefs.reminders.enabled && prefs.reminders.time !== suggested ? (
        <View style={{ alignItems: 'flex-start', paddingBottom: space.sm }}>
          <Button
            kind="quiet"
            label={t('rhythm.useSuggested', { time: suggested })}
            onPress={() => prefs.setReminders({ ...prefs.reminders, time: suggested })}
          />
        </View>
      ) : null}
      <Divider />
      <ReminderBlock
        label={t('rhythm.testReminder')}

        value={prefs.reminders}
        onChange={prefs.setReminders}
        enable={enable}
      />
      <Divider />
      <ReminderBlock
        label={t('rhythm.eveningReminder')}

        value={prefs.eveningReminder}
        onChange={prefs.setEveningReminder}
        enable={enable}
      />
      {showWeekly ? (
        <>
          <Divider />
          <ToggleRow
            label={t('rhythm.weeklyReminder')}
            detail={t('rhythm.weeklyReminderBody')}
            value={prefs.weeklyReminder}
            onChange={(on) => (on ? void enable(() => prefs.setWeeklyReminder(true)) : prefs.setWeeklyReminder(false))}
          />
        </>
      ) : null}
      {note ? (
        <Text variant="bodySm" tone="secondary" accessibilityLiveRegion="polite" style={{ paddingBottom: space.sm }}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

function ReminderBlock({
  label,
  value,
  onChange,
  enable,
}: {
  label: string;
  value: ReminderPrefs;
  onChange: (r: ReminderPrefs) => void;
  enable: (apply: () => void) => Promise<void>;
}) {
  return (
    <View>
      <ToggleRow
        label={label}
        value={value.enabled}
        onChange={(on) => (on ? void enable(() => onChange({ ...value, enabled: true })) : onChange({ ...value, enabled: false }))}
      />
      {value.enabled ? (
        <TimeRow
          label={t('reminders.time')}
          value={toMinutes(value.time)}
          onChange={(v) => onChange({ ...value, time: fromMinutes(v ?? toMinutes(value.time)) })}
          initial={toMinutes(value.time)}
          min={REMINDER_MIN}
          max={REMINDER_MAX}
          emptyLabel={value.time}
        />
      ) : null}
    </View>
  );
}

function TimeRow(props: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  initial: number;
  min: number;
  max: number;
  emptyLabel: string;
}) {
  const stacked = useWindowDimensions().fontScale >= 1.6;
  return (
    // At accessibility text sizes the stepper goes below the label instead of squeezing it
    // to a few letters per line.
    <View style={{ flexDirection: stacked ? 'column' : 'row', alignItems: stacked ? 'flex-start' : 'center', justifyContent: 'space-between', gap: space.sm, paddingVertical: space.sm }}>
      <Text variant="body" style={stacked ? undefined : { flex: 1 }}>
        {props.label}
      </Text>
      <Stepper
        label={props.label}
        value={props.value}
        onChange={props.onChange}
        step={30}
        min={props.min}
        max={props.max}
        initial={props.initial}
        emptyLabel={props.emptyLabel}
        format={fromMinutes}
      />
    </View>
  );
}
