/// <reference types="node" />
/**
 * Static security invariants over src/ and the app config (docs/SECURITY_AUDIT.md).
 * These fail if a change adds network egress, logging, dynamic code, a cleartext URL or an
 * unexpected native permission without a review. Update the allowlists deliberately.
 * `it.failing` marks a confirmed gap (F-03, F-04) and must be removed once fixed.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import * as Notifications from 'expo-notifications';

import { guide } from '@/content/guide';
import { escapeHtml } from '@/features/report/buildReport';
import { setLanguage } from '@/i18n';
import { routeFromResponse } from '@/services/notifications/reminders';

jest.mock('expo-notifications', () => ({ DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT' }));

const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(ROOT, 'src');

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(p);
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : [];
  });
}
const files = sourceFiles(SRC).map((p) => ({ rel: path.relative(ROOT, p), text: fs.readFileSync(p, 'utf8') }));
const hits = (re: RegExp, allow: RegExp[] = []) =>
  files.filter((f) => re.test(f.text) && !allow.some((a) => a.test(f.rel))).map((f) => f.rel);

describe('source invariants (production code under src/)', () => {
  it('scans a realistic number of files (guards against an empty glob)', () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it('has no network client: fetch, XMLHttpRequest, WebSocket, EventSource, axios', () => {
    expect(hits(/\bfetch\s*\(|XMLHttpRequest|new WebSocket|EventSource|from ['"]axios['"]/)).toEqual([]);
  });

  it('has no console logging that could leak personal records', () => {
    expect(hits(/\bconsole\.(log|info|warn|error|debug|trace)\s*\(/)).toEqual([]);
  });

  it('has no dynamic code execution or raw HTML injection', () => {
    expect(hits(/\beval\s*\(|new Function\s*\(|dangerouslySetInnerHTML|\.innerHTML\s*=|document\.write\s*\(/)).toEqual([]);
  });

  it('does not use AsyncStorage or localStorage for data', () => {
    expect(hits(/AsyncStorage|localStorage|sessionStorage/)).toEqual([]);
  });

  it('uses SecureStore only in the two reviewed places', () => {
    expect(hits(/expo-secure-store/).sort()).toEqual(['src/services/database/db.ts', 'src/services/device/index.ts']);
  });

  it('builds SQL from template literals only in reviewed files', () => {
    // Template SQL with ${...} is allowed where identifiers come from constants (see audit §5.3).
    const sqlTemplate = /`[^`]*\b(SELECT|INSERT|UPDATE|DELETE|PRAGMA)\b[^`]*\$\{[^`]*`/;
    expect(hits(sqlTemplate).sort()).toEqual([
      'src/services/database/db.ts',
      'src/services/database/migrations.ts',
      'src/services/database/repositories.ts',
      'src/services/database/restore.ts',
    ]);
  });

  it('contains no cleartext http:// URL', () => {
    expect(hits(/['"`]http:\/\/(?!localhost|127\.0\.0\.1)/)).toEqual([]);
  });

  it('opens external links only from static guide content', () => {
    expect(hits(/Linking\.openURL/)).toEqual(['src/app/guide/sources.tsx']);
  });
});

describe('guide links are static https URLs in every language', () => {
  it.each(['en', 'tr'] as const)('%s references use https and a known host', (lang) => {
    setLanguage(lang);
    const refs = guide().references;
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) {
      const u = new URL(r.url);
      expect(u.protocol).toBe('https:');
      expect(u.username + u.password).toBe('');
    }
    setLanguage('en');
  });
});

describe('notification deep links are allowlisted', () => {
  const response = (data: unknown, action = Notifications.DEFAULT_ACTION_IDENTIFIER) =>
    ({ actionIdentifier: action, notification: { request: { content: { data } } } }) as unknown as Notifications.NotificationResponse;

  it.each([
    '/restore',
    '/dev/timing',
    '/assessment/full',
    'javascript:alert(1)',
    'mindindex://restore',
    '//evil.example/today',
    '/(tabs)/today/../../restore',
    ' /lifestyle',
  ])('ignores route %p', (route) => {
    expect(routeFromResponse(response({ route }), '2026-12-14')).toBeNull();
  });

  it.each([{ route: ['/lifestyle'] }, { route: { toString: (): string => '/lifestyle' } }, null, 'string-payload'])(
    'ignores non-string payload %p',
    (data) => {
      expect(routeFromResponse(response(data), '2026-12-14')).toBeNull();
    },
  );

  it('ignores a week start that is not a Monday or is in the future', () => {
    expect(routeFromResponse(response({ route: '/week', start: '2026-12-08' }), '2026-12-14')).toBeNull();
    expect(routeFromResponse(response({ route: '/week', start: '2026-12-14' }), '2026-12-14')).toBeNull();
    expect(routeFromResponse(response({ route: '/week', start: "2026-12-07' OR 1=1" }), '2026-12-14')).toBeNull();
  });
});

describe('PDF report HTML escaping', () => {
  it.each([
    ['<script>alert(1)</script>', '&lt;script&gt;alert(1)&lt;/script&gt;'],
    ['"><img src=x onerror=alert(1)>', '&quot;&gt;&lt;img src=x onerror=alert(1)&gt;'],
    ["' onmouseover='x", '&#39; onmouseover=&#39;x'],
    ['&lt;already&gt;', '&amp;lt;already&amp;gt;'],
  ])('escapes %p', (input, expected) => {
    expect(escapeHtml(input)).toBe(expected);
  });
});

describe('native app configuration (app.json)', () => {
  const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8')).expo;
  const plugins: unknown[] = app.plugins;
  const plugin = (name: string) => plugins.find((p) => p === name || (Array.isArray(p) && p[0] === name));

  it('enables SQLCipher for expo-sqlite', () => {
    expect(plugin('expo-sqlite')).toEqual(['expo-sqlite', { useSQLCipher: true }]);
  });

  it('does not disable the SecureStore Android backup exclusion', () => {
    const p = plugin('expo-secure-store');
    expect(p).toBeDefined();
    expect(Array.isArray(p) ? (p[1] as Record<string, unknown>).configureAndroidBackup : undefined).not.toBe(false);
  });

  it('does not allow cleartext traffic or arbitrary loads', () => {
    const text = JSON.stringify(app);
    expect(text).not.toMatch(/NSAllowsArbitraryLoads"\s*:\s*true/);
    expect(text).not.toMatch(/usesCleartextTraffic"\s*:\s*true/);
  });

  it('contains no secret-looking values', () => {
    expect(JSON.stringify(app)).not.toMatch(/(secret|password|token|apikey|api_key|service_role)/i);
  });

  it('keeps the iOS bundle and Android package ids aligned', () => {
    expect(app.ios.bundleIdentifier).toBe(app.android.package);
  });

  // Expo adds its template permissions (SYSTEM_ALERT_WINDOW, READ/WRITE_EXTERNAL_STORAGE, …) unless
  // they are blocked. The app uses none of them (expo config --type introspect, audit F-03).
  it.failing('F-03: blocks Android permissions the app does not use', () => {
    const blocked: string[] = app.android.blockedPermissions ?? [];
    for (const p of [
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ]) {
      expect(blocked).toContain(p);
    }
  });

  // expo-secure-store adds NSFaceIDUsageDescription by default; the app never uses biometrics.
  it.failing('F-04: does not declare a Face ID usage string the app never uses', () => {
    const p = plugin('expo-secure-store');
    expect(Array.isArray(p) ? (p[1] as Record<string, unknown>).faceIDPermission : undefined).toBe(false);
  });
});

// REPO-1: the repository is public. Personal exports, release builds and signing material must be
// ignored by git, and the gitleaks ignore file may hold exact fingerprints only (CI-1).
describe('repository hygiene (public repository)', () => {
  const ignored = (rel: string) => {
    try {
      execFileSync('git', ['check-ignore', '-q', '--no-index', rel], { cwd: ROOT });
      return true;
    } catch {
      return false;
    }
  };

  it.each([
    'mindindex-export-2026-12-21.json',
    'docs/mindindex-export-2026-12-21.json',
    'build/app-release.apk',
    'build/app-release.aab',
    'build/app.ipa',
    'release.keystore',
    'upload.jks',
    'credentials.json',
    '.env',
  ])('git ignores %s', (rel) => {
    expect(ignored(rel)).toBe(true);
  });

  it('keeps source files tracked (the patterns are not too broad)', () => {
    for (const rel of ['src/services/database/exportFile.ts', 'package.json', 'app.json', 'docs/release/s4-kit/disclosure-small.json']) {
      expect(ignored(rel)).toBe(false);
    }
  });

  it('.gitleaksignore holds exact fingerprints only, no path or rule allowlist', () => {
    const lines = fs
      .readFileSync(path.join(ROOT, '.gitleaksignore'), 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) expect(l).toMatch(/^[0-9a-f]{40}:[^:\s]+:[a-z0-9-]+:\d+$/);
  });
});

// F-08 (Phase 5, P0-3 (a)): delete-all keeps the database key (tests/security/storage-key.test.ts).
// The privacy texts must describe that, and must not promise that the key is removed.
describe('privacy statements match delete-all', () => {
  const docs = ['docs/PRIVACY.md', 'docs/release/privacy-policy.en.md', 'docs/release/privacy-policy.tr.md']
    .map((rel) => ({ rel, text: fs.readFileSync(path.join(ROOT, rel), 'utf8') }));
  it.each(docs.map((d) => [d.rel, d.text] as const))('%s does not claim that deletion removes the key', (_, text) => {
    expect(text).not.toMatch(/(also )?removes the (local )?key|deletes the (local |database )?key|anahtar(ı)? (da )?sil(er|inir)\b/i);
  });
  it.each(docs.map((d) => [d.rel, d.text] as const))('%s says that the key is kept', (_, text) => {
    expect(text).toMatch(/key is not removed|keeps the encrypted database file and the database key|anahtar silinmez/i);
  });
  it.each(docs.map((d) => [d.rel, d.text] as const))('%s makes no unqualified irrecoverability claim', (_, text) => {
    // Review round 1, correction 3: deleting the active records is not irreversible erasure.
    expect(text).not.toMatch(/cannot be recovered|can(no|')t be restored|geri getirilemez|kurtarılamaz/i);
    expect(text).not.toMatch(/uninstall\w* (the app )?removes (all|every|everything)|kaldırmak (tüm|her) /i);
  });
  it.each(docs.map((d) => [d.rel, d.text] as const))('%s names the copies that deletion does not reach', (_, text) => {
    expect(text).toMatch(/not a guarantee|garantisi değildir/i);
    expect(text).toMatch(/export|dışa aktar/i);
    expect(text).toMatch(/backup|yedek/i);
    expect(text).toMatch(/no server copy|sunucuda bir kopyasını tutmuyoruz/i);
  });
});

describe('planned AI processing (PRIVACY.md section 7)', () => {
  const text = fs.readFileSync(path.join(ROOT, 'docs/PRIVACY.md'), 'utf8');
  const section = text.slice(text.indexOf('## 7. AI processing'), text.indexOf('## 8.'));
  it('is stated as not authorised and not implemented', () => {
    expect(section.length).toBeGreaterThan(0);
    expect(section).toMatch(/not authorised and not implemented/);
    expect(text).toMatch(/\| AI insight input \|[^\n]*\| not authorised \|/);
  });
  it('carries no inferential statistics from the removed association engine', () => {
    expect(text).not.toMatch(/\brho\b|FDR|q-value|adjusted q/i);
  });
});
