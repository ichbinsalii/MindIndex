import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Section, Text, space } from '@/design-system';
import { isMateriallyRelevant, type ImpactSummary } from '@/features/analytics/consistencyImpact';
import { useAcknowledgeNotice, useIntegrityNotices } from '@/features/data/hooks';
import type { DisplayNotice } from '@/features/data/integrityNotices';
import { formatDate, formatNumber, t } from '@/i18n';
import { toLocalDate } from '@/utils/time';

type Determined = Extract<ImpactSummary, { status: 'determined' }>;

/** Whether the value a person can see differs anywhere (displayed values, availability, comparisons). */
function visiblyDifferent(s: Determined): boolean {
  return (
    s.task.displayedChanged + s.task.lost + s.task.gained +
    s.composite.displayedChanged + s.composite.lost + s.composite.gained +
    s.comparisons.lost + s.comparisons.gained > 0
  );
}

/** Banner copy for a notice (D-060 R1.4). Pure, so it can be tested without rendering. */
export function bannerLines(notice: Pick<DisplayNotice, 'kind' | 'summary'>): string[] {
  const s = notice.summary;
  if (!s) return [];
  if (s.status === 'undetermined') {
    return [t(notice.kind === 'restore' ? 'integrity.banner.undeterminedRestore' : 'integrity.banner.undeterminedMigration')];
  }
  const head = t(notice.kind === 'restore' ? 'integrity.banner.restore' : 'integrity.banner.migration');
  return [head, t(visiblyDifferent(s) ? 'integrity.banner.scoresMayDiffer' : 'integrity.banner.noVisibleChange')];
}

/** The newest unacknowledged notice worth showing, or undefined. Pending summaries never show. */
export function bannerNotice(notices: readonly DisplayNotice[]): DisplayNotice | undefined {
  const newest = notices.find((n) => n.acknowledgedAtUtc === null);
  return newest && isMateriallyRelevant(newest.summary) ? newest : undefined;
}

/** Today banner: quiet text and two buttons. Hidden in demo mode (the hook returns no notices). */
export function IntegrityBanner() {
  const notices = useIntegrityNotices();
  const acknowledge = useAcknowledgeNotice();
  const notice = notices.data ? bannerNotice(notices.data) : undefined;
  if (!notice) return null;
  const lines = bannerLines(notice);
  return (
    <Section title={t('integrity.label')} style={{ marginBottom: space.md }}>
      <View accessible accessibilityRole="summary" style={{ gap: space.xs }}>
        {lines.map((line) => (
          <Text key={line} variant="bodySm" tone="secondary">{line}</Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md }}>
        <Button kind="secondary" block={false} label={t('integrity.see')} onPress={() => router.push('/data-checks')} />
        <Button kind="quiet" block={false} label={t('integrity.dismiss')} onPress={() => void acknowledge(notice.id)} />
      </View>
    </Section>
  );
}

function eventDateOf(notice: DisplayNotice): string {
  const date = new Date(notice.occurredAtUtc);
  return Number.isFinite(date.getTime()) ? toLocalDate(date) : notice.occurredAtUtc;
}

/** Lines of the explanation screen for one notice (D-060 R1.4). Pure. */
export function noticeLines(notice: DisplayNotice): string[] {
  const s = notice.summary;
  const restore = notice.kind === 'restore';
  const lines: string[] = [];
  if (!s) return [t('integrity.pending')];
  const n = (v: number) => formatNumber(v);
  if (s.status === 'undetermined') {
    lines.push(t(`integrity.undetermined.${s.reason}`));
    if (s.event) lines.push(t('integrity.atTheTime', { total: n(s.event.total), excluded: n(s.event.excluded) }));
    if (restore) lines.push(t('integrity.replaced'));
    else lines.push(t('integrity.kept', { n: n(s.event?.total ?? 0) }));
    return lines;
  }
  const e = s.event;
  lines.push(restore ? t('integrity.restored', { n: n(e.total) }) : t('integrity.kept', { n: n(e.total) }));
  if (restore) lines.push(t('integrity.replaced'));
  lines.push(t('integrity.counted', { n: n(e.qualified) }));
  lines.push(t('integrity.notCounted', { n: n(e.excluded) }));
  if (e.version) lines.push(t('integrity.reason.version', { n: n(e.version) }));
  if (e.malformed) lines.push(t('integrity.reason.malformed', { n: n(e.malformed) }));
  if (e.mismatch) lines.push(t('integrity.reason.mismatch', { n: n(e.mismatch) }));
  if (e.otherwiseEligible !== null && e.excluded > 0) {
    lines.push(t('integrity.otherwiseEligible', { n: n(e.otherwiseEligible) }));
  }
  if (s.basis === 'no_excluded_at_event') {
    lines.push(t('integrity.noneExcluded'));
    return lines;
  }
  lines.push(
    s.referenceChanged.length
      ? t('integrity.referenceChanged', {
          tasks: s.referenceChanged.map((id) => t(`tasks.${id}.name`)).join(', '),
        })
      : t('integrity.referenceUnchanged'),
  );
  lines.push(t('integrity.taskShown', { n: n(s.task.displayedChanged) }));
  lines.push(t('integrity.compositeShown', { n: n(s.composite.displayedChanged) }));
  if (s.task.lost) lines.push(t('integrity.taskLost', { n: n(s.task.lost) }));
  if (s.composite.lost) lines.push(t('integrity.compositeLost', { n: n(s.composite.lost) }));
  const gained = s.task.gained + s.composite.gained;
  if (gained) lines.push(t('integrity.gained', { n: n(gained) }));
  if (s.comparisons.lost) lines.push(t('integrity.comparisonsLost', { n: n(s.comparisons.lost) }));
  if (s.comparisons.gained) lines.push(t('integrity.comparisonsGained', { n: n(s.comparisons.gained) }));
  lines.push(t('integrity.engine', { task: n(s.task.engineChanged), composite: n(s.composite.engineChanged) }));
  lines.push(t('integrity.mechanical'));
  if (e.version) lines.push(t('integrity.versionNote', { n: n(e.version) }));
  return lines;
}

export function noticeTitle(notice: DisplayNotice): string {
  return t(notice.kind === 'restore' ? 'integrity.event.restore' : 'integrity.event.migration', {
    date: formatDate(eventDateOf(notice)),
  });
}
