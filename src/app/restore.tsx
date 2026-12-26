import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CloseAction } from '@/components/CloseAction';
import { Button, ConfirmSheet, Screen, Section, Text, space } from '@/design-system';
import { parseExport, type ParseError, type RestoreData, type RestoreSummary } from '@/features/backup/parseExport';
import { FileTooLargeError, pickExportFile } from '@/features/backup/pickExportFile';
import { computePendingNotices } from '@/features/data/integrityNotices';
import { formatDate, t } from '@/i18n';
import { reviewActivityChanged } from '@/services/notifications/reviewActivity';
import { shareExport } from '@/services/database/exportFile';
import { RestoreConflictError, RestoreRejectedError, currentDataSummary, restoreFromExport, type CurrentDataSummary } from '@/services/database/restore';
import { usePreferences } from '@/stores/preferences';
import { localDateOf } from '@/utils/time';

type State =
  | { step: 'idle' }
  | { step: 'reading' }
  | { step: 'invalid'; error: ParseError | 'unreadable'; detail?: string }
  | { step: 'preview'; name: string; data: RestoreData; summary: RestoreSummary; current: CurrentDataSummary }
  | { step: 'restoring' }
  | { step: 'done'; summary: RestoreSummary }
  | { step: 'failed'; reason: 'conflict' | 'rejected' | 'failed' };

const ERROR_KEY = {
  too_large: 'restore.errors.tooLarge',
  not_json: 'restore.errors.notJson',
  wrong_format: 'restore.errors.wrongFormat',
  newer_version: 'restore.errors.newerVersion',
  demo_records: 'restore.errors.demoRecords',
  invalid_records: 'restore.errors.invalidRecords',
  unsupported_records: 'restore.errors.unsupportedRecords',
  inconsistent_records: 'restore.errors.inconsistentRecords',
  empty: 'restore.errors.empty',
  unreadable: 'restore.errors.unreadable',
} as const;

const day = (d: string | null) => (d ? formatDate(d, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

export default function Restore() {
  const qc = useQueryClient();
  const setDemoMode = usePreferences((s) => s.setDemoMode);
  const [state, setState] = useState<State>({ step: 'idle' });
  const [confirming, setConfirming] = useState(false);
  const [exporting, setExporting] = useState(false);

  const pick = async () => {
    setState({ step: 'reading' });
    try {
      const file = await pickExportFile();
      if (!file) return setState({ step: 'idle' });
      const parsed = parseExport(file.text);
      if (!parsed.ok) return setState({ step: 'invalid', error: parsed.error, detail: parsed.detail });
      setState({ step: 'preview', name: file.name, data: parsed.data, summary: parsed.summary, current: await currentDataSummary() });
    } catch (e) {
      setState({ step: 'invalid', error: e instanceof FileTooLargeError ? 'too_large' : 'unreadable' });
    }
  };

  const restore = async (data: RestoreData, summary: RestoreSummary) => {
    setState({ step: 'restoring' });
    try {
      await restoreFromExport(data);
      reviewActivityChanged();
      // Restored data is personal; leave the sample so the person sees it.
      setDemoMode(false);
      // Summarise the restore notice now, while the dataset is still the restored one (D-060 M1).
      // Best effort: the restore has succeeded either way, and the notice is retried when read.
      await computePendingNotices().catch(() => undefined);
      await qc.invalidateQueries();
      setState({ step: 'done', summary });
    } catch (e) {
      setState({ step: 'failed', reason: e instanceof RestoreConflictError ? 'conflict' : e instanceof RestoreRejectedError ? 'rejected' : 'failed' });
    }
  };

  const hasCurrent = state.step === 'preview' && state.current.sessions + state.current.logDays + state.current.experiments > 0;

  return (
    <Screen title={t('restore.title')} accessory={<CloseAction />}>
      {state.step === 'idle' || state.step === 'reading' ? (
        <Text variant="body" tone="secondary">
          {t('restore.intro')}
        </Text>
      ) : null}

      {state.step === 'idle' || state.step === 'reading' || state.step === 'invalid' ? (
        <View style={{ marginTop: space.lg, gap: space.md }}>
          {state.step === 'invalid' ? (
            <View accessibilityLiveRegion="polite">
              <Text variant="body">{t(ERROR_KEY[state.error])}</Text>
              {state.detail ? (
                <Text variant="caption" tone="tertiary" style={{ marginTop: space.xs }}>
                  {t('restore.errorWhere', { where: state.detail })}
                </Text>
              ) : null}
            </View>
          ) : null}
          <Button
            label={t(state.step === 'invalid' ? 'restore.pickAnother' : 'restore.pick')}
            loading={state.step === 'reading'}
            onPress={() => void pick()}
          />
        </View>
      ) : null}

      {state.step === 'preview' ? (
        <>
          <Section title={t('restore.inFile')}>
            <Text variant="caption" tone="tertiary" style={{ paddingTop: space.xs }}>
              {state.name}
            </Text>
            <Line label={t('restore.exportedOn')} value={day(state.summary.exportedAtUtc && localDateOf(state.summary.exportedAtUtc))} />
            <Line label={t('restore.period')} value={`${day(state.summary.firstDate)} – ${day(state.summary.lastDate)}`} />
            <Line label={t('restore.sessions')} value={t('restore.sessionsValue', { n: state.summary.sessions, d: state.summary.testDays })} />
            <Line label={t('restore.logDays')} value={String(state.summary.logDays)} />
            <Line label={t('restore.experiments')} value={String(state.summary.experiments)} />
            {state.summary.notVerifiable > 0 ? (
              <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.xs }}>
                {t('restore.notVerifiable', { n: state.summary.notVerifiable })}
              </Text>
            ) : null}
          </Section>
          <Section title={t('restore.onDevice')}>
            {hasCurrent ? (
              <>
                <Line label={t('restore.sessions')} value={String(state.current.sessions)} />
                <Line label={t('restore.logDays')} value={String(state.current.logDays)} />
                <Line label={t('restore.experiments')} value={String(state.current.experiments)} />
              </>
            ) : (
              <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.sm }}>
                {t('restore.nothingOnDevice')}
              </Text>
            )}
          </Section>
          <Section title={t('restore.whatHappens')}>
            {(['replace', 'kept', 'consent', 'demo'] as const).map((k) => (
              <Text key={k} variant="bodySm" tone="secondary" style={{ paddingVertical: space.xs }}>
                {t(`restore.notes.${k}`)}
              </Text>
            ))}
          </Section>
          <View style={{ marginTop: space.lg, gap: space.sm }}>
            {hasCurrent ? (
              <Button
                kind="secondary"
                label={t('restore.exportFirst')}
                loading={exporting}
                onPress={() => {
                  setExporting(true);
                  void shareExport().finally(() => setExporting(false));
                }}
              />
            ) : null}
            <Button label={t('restore.restore')} onPress={() => (hasCurrent ? setConfirming(true) : void restore(state.data, state.summary))} />
            <Button kind="quiet" label={t('restore.pickAnother')} onPress={() => void pick()} />
          </View>
          <ConfirmSheet
            visible={confirming}
            destructive
            title={t('restore.confirmTitle')}
            body={t('restore.confirmBody')}
            confirmLabel={t('restore.confirm')}
            cancelLabel={t('common.cancel')}
            onCancel={() => setConfirming(false)}
            onConfirm={() => {
              setConfirming(false);
              void restore(state.data, state.summary);
            }}
          />
        </>
      ) : null}

      {state.step === 'restoring' ? (
        <View style={{ marginTop: space.lg }}>
          <Button label={t('restore.restoring')} loading onPress={() => undefined} disabled />
        </View>
      ) : null}

      {state.step === 'done' ? (
        <View style={{ marginTop: space.lg, gap: space.md }} accessibilityLiveRegion="polite">
          <Text variant="body">{t('restore.done', { n: state.summary.sessions, d: state.summary.logDays })}</Text>
          <Button label={t('common.close')} onPress={() => router.back()} />
        </View>
      ) : null}

      {state.step === 'failed' ? (
        <View style={{ marginTop: space.lg, gap: space.md }} accessibilityLiveRegion="polite">
          <Text variant="body">{t(state.reason === 'conflict' ? 'restore.errors.conflict' : state.reason === 'rejected' ? 'restore.errors.inconsistentRecords' : 'restore.errors.failed')}</Text>
          <Button kind="secondary" label={t('restore.pickAnother')} onPress={() => void pick()} />
        </View>
      ) : null}
    </Screen>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md, paddingVertical: space.xs }}>
      <Text variant="bodySm" tone="secondary" style={{ flexShrink: 1 }}>
        {label}
      </Text>
      <Text variant="bodySm" style={{ fontVariant: ['tabular-nums'], textAlign: 'right', flexShrink: 1 }}>
        {value}
      </Text>
    </View>
  );
}
