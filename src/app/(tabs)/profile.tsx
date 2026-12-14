import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { SCORING_VERSION } from '@/core/scoring-engine';
import {
  ConfirmSheet,
  Row,
  Screen,
  Section,
  Segmented,
  Stepper,
  Text,
  ToggleRow,
  space,
} from '@/design-system';
import { MilestonesSection } from '@/features/dashboard/Milestones';
import { seedDemo } from '@/features/demo/seedDemo';
import { t, type LanguagePreference } from '@/i18n';
import { ensureReminderPermission, formatTime, parseTime, remindersSupported } from '@/services/notifications/reminders';
import { wipeAllUserData } from '@/services/database/db';
import { shareExport } from '@/services/database/exportFile';
import { baselineEventsRepo } from '@/services/database/repositories';
import { newId } from '@/services/device';
import { usePreferences, type ThemePreference } from '@/stores/preferences';

const APP_VERSION = '0.1.0';

export default function Profile() {
  const qc = useQueryClient();
  const prefs = usePreferences();
  const [confirm, setConfirm] = useState<null | 'delete' | 'recalibrate'>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reminderNote, setReminderNote] = useState<string | null>(null);

  const toggleReminder = async (on: boolean) => {
    setReminderNote(null);
    if (!on) return prefs.setReminders({ ...prefs.reminders, enabled: false });
    if (!remindersSupported) return setReminderNote(t('reminders.unsupported'));
    const granted = await ensureReminderPermission();
    if (!granted) return setReminderNote(t('reminders.denied'));
    prefs.setReminders({ ...prefs.reminders, enabled: true });
  };
  const reminderMinutes = (() => {
    const { hour, minute } = parseTime(prefs.reminders.time);
    return hour * 60 + minute;
  })();

  const run = async (fn: () => Promise<void>, done?: string) => {
    setBusy(true);
    setStatus(null);
    try {
      await fn();
      await qc.invalidateQueries();
      if (done) setStatus(done);
    } catch {
      setStatus(t('common.errorBody'));
    } finally {
      setBusy(false);
    }
  };

  const toggleDemo = (on: boolean) =>
    run(async () => {
      // Rebuild on every switch-on so the sample stays anchored to today.
      if (on) await seedDemo();
      prefs.setDemoMode(on);
    });

  return (
    <Screen title={t('profile.title')} bottomInset={false}>
      <Text variant="body" tone="secondary">
        {t('profile.guest')}
      </Text>
      {status ? (
        <Text variant="bodySm" tone="signal" accessibilityLiveRegion="polite" style={{ marginTop: space.sm }}>
          {status}
        </Text>
      ) : null}

      <Section title={t('profile.appearance')}>
        <View style={{ paddingVertical: space.sm }}>
          <Segmented<ThemePreference>
            accessibilityLabel={t('profile.appearance')}
            value={prefs.theme}
            onChange={prefs.setTheme}
            options={[
              { value: 'system', label: t('profile.themeSystem') },
              { value: 'light', label: t('profile.themeLight') },
              { value: 'dark', label: t('profile.themeDark') },
            ]}
          />
        </View>
      </Section>

      <Section title={t('profile.language')}>
        <View style={{ paddingVertical: space.sm }}>
          <Segmented<LanguagePreference>
            accessibilityLabel={t('profile.language')}
            value={prefs.language}
            onChange={prefs.setLanguage}
            options={[
              { value: 'system', label: t('profile.languageSystem') },
              // Language names are always shown in their own language.
              { value: 'en', label: 'English' },
              { value: 'tr', label: 'Türkçe' },
            ]}
          />
        </View>
      </Section>

      <Section title={t('profile.remindersSection')}>
        <ToggleRow
          label={t('profile.reminders')}
          detail={t('profile.remindersBody')}
          value={prefs.reminders.enabled}
          onChange={(v) => void toggleReminder(v)}
        />
        {prefs.reminders.enabled ? (
          <View style={{ paddingVertical: space.sm, gap: space.xs }}>
            <Text variant="label" tone="secondary">
              {t('reminders.time')}
            </Text>
            <Stepper
              label={t('reminders.time')}
              value={reminderMinutes}
              onChange={(v) => prefs.setReminders({ ...prefs.reminders, time: formatTime(v ?? reminderMinutes) })}
              step={30}
              min={6 * 60}
              max={22 * 60}
              initial={9 * 60}
              emptyLabel={prefs.reminders.time}
              format={formatTime}
            />
          </View>
        ) : null}
        {reminderNote ? (
          <Text variant="bodySm" tone="secondary" accessibilityLiveRegion="polite" style={{ paddingBottom: space.sm }}>
            {reminderNote}
          </Text>
        ) : null}
      </Section>

      <MilestonesSection />

      <Section title={t('profile.baseline')}>
        <Row
          label={t('profile.recalibrate')}
          detail={t('profile.recalibrateBody')}
          onPress={busy || prefs.demoMode ? undefined : () => setConfirm('recalibrate')}
        />
      </Section>

      <Section title={t('profile.privacy')}>
        <Row
          label={t('profile.export')}
          detail={t('profile.exportBody')}
          onPress={busy ? undefined : () => void run(shareExport)}
        />
        {/* No analytics SDK ships yet, so an opt-in switch would be a dead control and would
            contradict the store privacy declaration ("Data Not Collected"). Restore it together
            with the SDK (docs/PRIVACY.md §8). */}
        <ToggleRow
          label={t('profile.demo')}
          detail={t('profile.demoBody')}
          value={prefs.demoMode}
          onChange={(v) => void toggleDemo(v)}
        />
        <Row
          label={t('profile.deleteAll')}
          detail={t('profile.deleteAllBody')}
          tone="warning"
          onPress={busy ? undefined : () => setConfirm('delete')}
        />
      </Section>

      <Section title={t('profile.account')}>
        <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.sm }}>
          {t('profile.accountBody')}
        </Text>
      </Section>

      <Section title={t('profile.subscription')}>
        <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.sm }}>
          {t('profile.subscriptionBody')}
        </Text>
      </Section>

      <Section title={t('profile.about')}>
        <Row label={t('profile.science')} onPress={() => router.push('/about')} />
        <Text variant="caption" tone="tertiary" style={{ marginTop: space.sm }}>
          {t('profile.version', { v: APP_VERSION, s: SCORING_VERSION })}
        </Text>
      </Section>

      <ConfirmSheet
        visible={confirm === 'delete'}
        destructive
        title={t('profile.deleteConfirmTitle')}
        body={t('profile.deleteConfirmBody')}
        confirmLabel={t('profile.deleteConfirm')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          void run(async () => {
            await wipeAllUserData();
            prefs.reset();
            router.replace('/onboarding');
          }, t('profile.deleted'));
        }}
      />
      <ConfirmSheet
        visible={confirm === 'recalibrate'}
        title={t('profile.recalibrate')}
        body={t('profile.recalibrateBody')}
        confirmLabel={t('profile.recalibrateConfirm')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          void run(() =>
            baselineEventsRepo.add({ id: newId(), kind: 'recalibration', atUtc: new Date().toISOString(), note: null }),
          );
        }}
      />
    </Screen>
  );
}
