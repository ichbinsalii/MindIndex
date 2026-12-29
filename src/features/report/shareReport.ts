import * as Print from 'expo-print';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { restoreDatesOf } from '@/features/data/restoreDates';
import {
  baselineEventsRepo,
  consistencyCheckDates,
  integrityNoticesRepo,
  lifestyleRepo,
  migrationEventsRepo,
  sessionsRepo,
} from '@/services/database/repositories';
import { reportFileName } from '@/services/files/tempFiles';
import { todayLocal } from '@/utils/time';

import { buildReportHtml, reportReactionRuns } from './buildReport';

/** A4 at 72 dpi. Native page margins come from `margins`; the CSS @page margin applies on web. */
const A4 = { width: 595, height: 842 };

export class NothingToReportError extends Error {}

/** Personal data only: the report never includes demo sessions or logs. */
async function personalReportHtml(): Promise<string> {
  const [sessions, events, logs, migrations, notices] = await Promise.all([
    sessionsRepo.list({ isDemo: false }),
    baselineEventsRepo.list(),
    lifestyleRepo.list({ isDemo: false }),
    migrationEventsRepo.list(),
    integrityNoticesRepo.list(),
  ]);
  if (sessions.length === 0 && logs.length === 0) throw new NothingToReportError();
  const today = todayLocal();
  const analytics = buildAnalytics(
    sessions,
    today,
    events.map((e) => e.atUtc),
    consistencyCheckDates(migrations),
    restoreDatesOf(notices),
  );
  const reactionTrials = new Map(await Promise.all(
    reportReactionRuns(analytics, today).map(async (id) => [id, await sessionsRepo.trials(id)] as const),
  ));
  return buildReportHtml({ analytics, sessions, logs, today, reactionTrials, generatedAtUtc: new Date().toISOString() });
}

/**
 * Renders the report to a PDF and opens the share sheet (save to Files, print, send).
 * The PDF is deleted afterwards so no unencrypted copy stays in the cache.
 * Web (dev preview): prints a hidden frame, where the browser offers "Save as PDF".
 */
export async function shareReport(): Promise<void> {
  const html = await personalReportHtml();
  const name = reportFileName(todayLocal());
  if (Platform.OS === 'web') {
    printOnWeb(html);
    return;
  }
  const { uri } = await Print.printToFileAsync({ html, ...A4, margins: { left: 44, right: 44, top: 48, bottom: 48 } });
  const printed = new File(uri);
  const named = new File(Paths.cache, name);
  try {
    if (named.exists) named.delete();
    printed.move(named);
    await Sharing.shareAsync(named.uri, { mimeType: 'application/pdf', dialogTitle: name, UTI: 'com.adobe.pdf' });
  } finally {
    if (printed.exists) printed.delete();
    if (named.exists) named.delete();
  }
}

function printOnWeb(html: string) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.position = 'fixed';
  frame.style.width = '0';
  frame.style.height = '0';
  frame.style.border = '0';
  document.body.appendChild(frame);
  const remove = () => setTimeout(() => frame.remove(), 1000);
  frame.onload = () => {
    const win = frame.contentWindow;
    if (!win) return remove();
    win.addEventListener('afterprint', remove, { once: true });
    win.focus();
    win.print();
  };
  frame.srcdoc = html;
}
