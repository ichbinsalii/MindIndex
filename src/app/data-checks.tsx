import { View } from 'react-native';

import { CloseAction } from '@/components/CloseAction';
import { Button, EmptyState, ErrorState, LoadingState, Screen, Section, Text, space } from '@/design-system';
import { useAcknowledgeNotice, useIntegrityNotices } from '@/features/data/hooks';
import { noticeLines, noticeTitle } from '@/features/data/IntegrityNotice';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { t } from '@/i18n';
import { usePreferences } from '@/stores/preferences';

/** Explanation of each data check (migration or restore) on the personal data (D-060 R1.4). */
export default function DataChecks() {
  const notices = useIntegrityNotices();
  const acknowledge = useAcknowledgeNotice();
  const demo = usePreferences((s) => s.demoMode);

  return (
    <Screen title={t('integrity.title')} accessory={demo ? <DemoBadge /> : <CloseAction />}>
      <Text variant="body" tone="secondary">{t('integrity.intro')}</Text>
      {notices.isError ? (
        <ErrorState onRetry={() => void notices.refetch()} />
      ) : notices.isLoading || !notices.data ? (
        <LoadingState />
      ) : notices.data.length === 0 ? (
        <EmptyState title={t('integrity.empty')} />
      ) : (
        notices.data.map((notice) => (
          <Section key={notice.id} title={noticeTitle(notice)}>
            <View accessible style={{ gap: space.xs }}>
              {noticeLines(notice).map((line) => (
                <Text key={line} variant="bodySm" tone="secondary">{line}</Text>
              ))}
            </View>
            {notice.acknowledgedAtUtc === null && notice.summary ? (
              <Button
                kind="quiet"
                block={false}
                label={t('integrity.dismiss')}
                onPress={() => void acknowledge(notice.id)}
                style={{ marginTop: space.sm }}
              />
            ) : null}
          </Section>
        ))
      )}
    </Screen>
  );
}
