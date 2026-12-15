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
  Text,
  ToggleRow,
  space,
} from '@/design-system';
import { MilestonesSection } from '@/features/dashboard/Milestones';
import { seedDemo } from '@/features/demo/seedDemo';
import { NothingToReportError, shareReport } from '@/features/report/shareReport';
import { RhythmSettings } from '@/features/rhythm/RhythmSettings';
import { t, type LanguagePreference } from '@/i18n';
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
  const run = async (fn: () => Promise<void>, done?: string) => {
    setBusy(true);
    setStatus(null);
    try {
      await fn();
      await qc.invalidateQueries();
      if (done) setStatus(done);
    } catch (e) {
      setStatus(e instanceof NothingToReportError ? t('report.noData') : t('common.errorBody'));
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
              { value: 'en', label: t('profile.languageEnglish') },
              { value: 'tr', label: t('profile.languageTurkish') },
            ]}
          />
        </View>
      </Section>

      <Section title={t('profile.rhythmSection')}>
        <RhythmSettings showWeekly />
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
          label={t('report.exportPdf')}
          detail={t('report.exportPdfHint')}
          onPress={busy ? undefined : () => void run(shareReport)}
        />
        <Row
          label={t('report.exportJson')}
          detail={t('profile.exportBody')}
          onPress={busy ? undefined : () => void run(shareExport)}
        />
        <Row label={t('restore.title')} detail={t('restore.rowHint')} onPress={busy ? undefined : () => router.push('/restore')} />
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
