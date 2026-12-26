# MINDINDEX — Security Audit

| | |
|---|---|
| Date | 2026-12-16 |
| Commit audited | `864c550` (main), branch `security/audit` adds tests, CI and docs only |
| Auditor | Claude Code (automated, AI-assisted review). **Not** an independent human audit or penetration test |
| Method | Source review, configuration introspection (`expo config --type introspect`), dependency audit, secret scanning, negative tests with synthetic data |
| Standards | OWASP MASVS v2 (control groups), OWASP MASTG (techniques, by category), OWASP API Security Top 10 (2023) where applicable |
| Production code changed | **No.** `src/**` is untouched. Fixes wait for the owner's approval (section 9) |

> Passing scans and tests does **not** make this app secure. They show that the specific checks
> listed here found nothing more. Native builds on real devices, a release binary and the
> developer tooling against the real CLI were not tested (section 8).

---

## 1. Executive summary

The phone app has a small attack surface: it is offline, has no accounts, no server and no
third-party SDKs that send data. Local records are in an SQLCipher database whose random
256-bit key sits in the Keychain/Keystore as this-device-only data. SQL is parameterised, the
import validator is strict, notification routes are allowlisted and no personal values are
logged. No secrets were found in the working tree or in any of the 115 commits.

The most serious findings are in the **developer tooling**, not the app: the Codex → Claude
bridge passes model-controlled values to the `claude` CLI without validation (F-01), which may
allow a prompt-injected agent to switch off the CLI's permission checks (S-01, suspected, not
tested against the real CLI), and the Codex answer applier can write files anywhere the owner
can (F-07). Both run on the owner's machine, which holds the GitHub credential helper and the
CLI's Keychain login. **Update:** with the owner's approval, F-01, F-02 and F-07 are fixed in
this branch (section 9); S-02 remains open.

App-side findings are Low: unused Android permissions and Face ID string, import fields that
are not shape-checked, a delete-all behaviour that does not match PRIVACY.md, and no
app-switcher privacy overlay.

| Severity | Confirmed | Suspected |
|---|---|---|
| Critical | 0 | 0 |
| High | 0 | 1 (S-01, mitigated by the F-01 fix) |
| Medium | 3 (F-01, F-02, F-07 — all fixed in this branch) | 1 (S-02) |
| Low | 10 (F-03 … F-13; F-10 fixed in this branch) | 2 (S-03, S-04) |
| Info | 1 (F-14) | 0 |

## 2. Scope: what exists and what does not

| Area asked for | In the code? | Evidence |
|---|---|---|
| Authentication | **No** | no auth library, no login screen, no tokens |
| Authorization / RLS | **No** | no server; `supabase/` folder does not exist (a comment in `migrations.ts:6` refers to it) |
| API endpoints / OWASP API Top 10 | **No** | no `fetch`/XHR/WebSocket in `src/` (static test) |
| Network security / TLS / pinning | **No traffic** | as above; iOS ATS `NSAllowsArbitraryLoads: false` |
| Encryption at rest | **Yes** | SQLCipher (`app.json` plugin, `db.ts:14-28`) |
| Keychain / SecureStore | **Yes** | DB key and install id (`db.ts:11`, `device/index.ts:26-29`) |
| Local storage (SQLite etc.) | **Yes** | encrypted main DB + unencrypted kv-store for preferences (`stores/preferences.ts`) |
| HealthKit / Health Connect | **No** | no package, no entitlement in introspected config |
| StoreKit / in-app purchases | **No** | no package (RevenueCat keys exist only as empty `.env.example` placeholders) |
| Analytics / crash reporting | **No** | no SDK; opt-in flag exists but nothing reads it for sending |
| AI / LLM in the app | **No** | none in `src/`; LLMs are used only as developer tools (D1, D2) |
| Notifications | **Local only** | `expo-notifications`, no push token is requested or sent |
| Privacy (export, delete) | **Yes** | `exportFile.ts`, `wipeAllUserData`, restore |
| Dependencies | **Yes** | 1,486 locked packages |

## 3. Method and evidence

All commands were run on 2026-12-16 in the worktree `../MINDEX-security`.

| Check | Command | Result |
|---|---|---|
| Typecheck, lint, all Jest suites, bridge tests, security tests | `npm run check` | exit 0. Jest: 63 suites, **1,040 tests passed**. Bridge: 14/14. Security (node): 19 passed, 7 TODO (open findings). After the tooling fixes: security (node) **48/48 passed, 0 TODO** |
| New Jest security suites | `npx jest tests/security` | 85 tests passed (10 of them are `it.failing` markers for confirmed gaps) |
| Secret scan, tracked files | `node scripts/security/scan-secrets.mjs` | "no findings in 285 tracked files" |
| Secret scan, full history | `node scripts/security/scan-secrets.mjs --history` | "no findings in git history (all refs)" (115 commits) |
| Dependency audit, all | `npm audit` | 26 moderate, 0 high, 0 critical |
| Dependency audit, gate | `npm run audit:prod` (`--omit=dev --audit-level=high`) | exit 0 (24 moderate in non-dev tree) |
| Native config | `npx expo config --type introspect --json` | permissions, plist and manifest listed in F-03, F-04, F-14 |
| Lockfile integrity | `tests/security/secrets.test.mjs` | all 1,486 entries from `registry.npmjs.org` with integrity hashes |
| Lint security rules | probe file with `console.log` + `eval` | both reported as errors; probe deleted |

Local tools not available: gitleaks, trufflehog, semgrep, osv-scanner, MobSF. They were not
downloaded, because downloads need the owner's explicit consent. gitleaks runs in CI instead.

**Test markers.** `it.failing` (Jest) and `{ todo }` (node:test) mark a test that describes the
secure behaviour for an open finding. It passes (or is reported as TODO) while the gap exists.
After a fix, remove the marker: the test then guards against regression.

---

## 4. Findings

Severity reflects impact × likelihood for this app today (offline, single user, one developer).

### Confirmed

#### F-01 · Medium · Bridge passes unvalidated agent input to the CLI's argv — **fixed in this branch**
- **Status (2026-12-16, owner approved):** fixed. `validateInput` rejects unknown keys, a `session_id` that is not a UUID, a `model` outside `/^[a-z][a-z0-9.-]{1,63}(\[1m\])?$/`, a non-boolean `allow_edits` and prompts over 200,000 characters, before the CLI starts. The prompt is written to stdin, never to argv (the real CLI confirms stdin input: `claude -p < /dev/null` → "Input must be provided either through stdin or as a prompt argument"). `--allowedTools` comes last. Regression tests: 11 in `tests/security/bridge.test.mjs`.
- **Where:** `scripts/agents/claude-bridge-mcp.mjs:76-81` (`runClaude`), `:151` (only `prompt` is checked).
- **Evidence:** `tests/security/bridge.test.mjs` captures the argv of a fake CLI:
  `session_id` reaches argv as `["--resume","--permission-mode=bypassPermissions","--model","-x"]`.
  `prompt` is a positional argument after `-p`. `claude --help` lists `-r, --resume [value]`
  (optional value) and `-p, --print` (boolean). No shell is used, so shell injection is not
  possible (test passes).
- **Impact:** a caller can place strings that look like flags in the CLI's argument list. See S-01 for the suspected consequence.
- **Remediation:** accept `session_id` only if it matches a UUID (`/^[0-9a-f-]{36}$/i`); accept
  `model` only from an allowlist (`sonnet`, `opus`, `haiku`, full `claude-…` ids matching
  `/^[a-z0-9.-]+$/`); pass the prompt on stdin (or after `--`); reject unknown input keys.
- **Verification:** `npm run test:security` (bridge regression tests).

#### F-02 · Medium · `allow_edits` combines file writes with commands that run repo code — **fixed in this branch**
- **Status (2026-12-16, owner approved):** fixed. An allow_edits session gets only read and git-inspect tools plus `acceptEdits`, no npm scripts; its system note tells Claude not to claim checks, and the caller runs `npm run check`. In read-only mode the check commands are now exact rules (`Bash(npm run check)`, `Bash(npm run typecheck)`, `Bash(npm test)`), so extra arguments such as `npm run typecheck -- --noEmit false --outDir …` (a file write) are not allowed. Read-only mode still runs repository code through `npm run check`; that is accepted, because the same session cannot write. Exact-rule matching was taken from Claude Code's permission documentation, not tested against the real CLI.
- **Where:** `claude-bridge-mcp.mjs:28-39` (`READ_ONLY_TOOLS` includes `npm run check`, `npm test`), `:79` (`acceptEdits`).
- **Evidence:** argv with `allow_edits: true` ends with `Bash(npm run check:*)`, `Bash(npm test:*)`, `--permission-mode acceptEdits` (test diagnostic).
- **Impact:** write a test file + run `npm test` = arbitrary code execution as the owner. It is
  intended for handed-over tasks, but the "read-only by default" description hides that even
  the default mode executes repository code (`npm run check`), so anything an earlier
  allow_edits session wrote is executed later.
- **Remediation:** run allow_edits sessions in a separate git worktree (`git worktree add`), or
  drop `npm test`/`npm run check` from the allow_edits tool set and run checks yourself; document
  in AGENTS.md that the bridge is a code-execution capability (since D-076 this stands in
  `docs/agents/TWO_AGENTS.md`, which AGENTS.md names).
- **Verification:** `npm run test:security` (F-02 test and the exact-rule test).

#### F-07 · Medium · Codex answer applier writes outside the repository — **fixed in this branch**
- **Status (2026-12-16, owner approved):** fixed. Every path is checked before any edit is applied: absolute and `~` paths, `..`, backslashes, `.git` (case-insensitive, for macOS) and anything whose `realpath` leaves the current directory (symlinks included) are refused, and nothing is written, in `dry` and `apply` mode. `.github/`, `.claude/`, `.codex/`, `.husky/`, `scripts/`, `package.json`, `package-lock.json` and `.npmrc` need `--allow-protected`. Regression tests: 20 in `tests/security/apply-codex-answer.test.mjs`.
- **Where:** `scripts/agents/apply-codex-answer.py:38` (any path in the heading), `:95`, `:115-118` (`os.makedirs`, `open(p, 'w')`).
- **Evidence:** `tests/security/apply-codex-answer.test.mjs` — `## New file \`../escaped-evidence.txt\`` with `apply` → `exit=0 wrote outside repo=true`. Absolute paths and `sub/../../` behave the same (3 TODO tests).
- **Impact:** an LLM-written answer (possibly prompt-injected) can create or overwrite any file the owner can write, e.g. shell start-up files → code execution on the developer machine. `dry` mode prints file names, so a careful owner could notice.
- **Remediation:** resolve every path with `os.path.realpath` against the repo root and refuse anything outside it, absolute paths, `.git/`, and symlinks pointing out; refuse writes to `.github/workflows`, `scripts/agents` and `package.json` unless a flag is given.
- **Verification:** `npm run test:security` (applier regression tests).

#### F-03 · Low · Unused Android permissions in the build
- **Where:** `app.json:18-27` (no `android.permissions` / `blockedPermissions`).
- **Evidence:** introspected manifest: `INTERNET`, `SYSTEM_ALERT_WINDOW`, `VIBRATE`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`. The app uses the share sheet and document picker, which need none of the storage permissions, and never draws over other apps. (MASVS-PLATFORM-1, MASVS-PRIVACY-1)
- **Impact:** wider permission surface, a Play Store data-safety question, and user distrust. No exploit.
- **Remediation:** `"blockedPermissions": ["android.permission.SYSTEM_ALERT_WINDOW", "android.permission.READ_EXTERNAL_STORAGE", "android.permission.WRITE_EXTERNAL_STORAGE"]`; decide on `INTERNET` (the release app makes no requests; Expo dev tools need it in debug builds). Re-run introspect.
- **Verification:** remove `.failing` from the F-03 test in `tests/security/static-invariants.test.ts`.

#### F-04 · Low · Face ID usage string declared but never used
- **Where:** `app.json:49` (`"expo-secure-store"` without options). Introspected Info.plist contains `NSFaceIDUsageDescription`.
- **Impact:** App Review may ask why; misleading privacy disclosure (MASVS-PRIVACY).
- **Remediation:** `["expo-secure-store", { "faceIDPermission": false }]` (check the plugin removes the key with introspect).
- **Verification:** remove `.failing` from the F-04 test.

#### F-05 · Low · Import accepts a free-text "personal question" of any size
- **Where:** `src/features/backup/parseExport.ts:349`; written by `restore.ts:81`.
- **Evidence:** two `it.failing` tests in `tests/security/import-validation.test.ts` (free text accepted; a 5 MB string is stored).
- **Impact:** PRIVACY.md says the field is "one optional preset id, no free text". A crafted file can store arbitrary text (up to the 25 MB file limit) that is never shown (unknown ids are ignored by `questions.ts:17`) but is re-exported. Data-minimisation and storage-bloat issue, no code execution.
- **Remediation:** accept only ids from `src/features/research/questions.ts`; otherwise store null.
- **Verification:** remove `.failing` from the F-05 tests.
- **Status (Phase 5 finalization, SEC-1): resolved.** Import accepts only the ids a build has ever stored (`STORED_QUESTION_IDS`: the current presets plus the retired `activity`), or null/empty. Any other value rejects the whole file as `unsupported_records` before any write; nothing is silently replaced by null. The `.failing` markers are removed; a test checks that every historical id is still accepted. `restoreFromExport` re-checks it for direct callers.

#### F-06 · Low · Import does not shape-check several nested fields; imported metrics drive scores
- **Where:** `parseExport.ts:152-153` (trial `outcome` cast, `flags` elements unchecked), `:176` (timestamps not ISO-checked), `:180` (`localHour` unbounded), `:181`, `:185` (`device`, `timing` any object), `:303` (`habits`).
- **Evidence:** five `it.failing` tests. A robustness test shows a crafted, schema-valid file does **not** crash `buildAnalytics`.
- **Impact:** a crafted backup can plant arbitrary session metrics and odd values in the user's own history; scores are computed from stored `metrics`, not recomputed from trials. Integrity of the user's own view only (no other user exists).
- **Remediation:** validate `outcome` and `flags` against the type unions, timestamps with an ISO-8601 check, `localHour` 0–23, `utcOffsetMin` −840…840, `device`/`timing` field by field; optionally recompute metrics from trials on restore and reject mismatches.
- **Verification:** remove `.failing` from the F-06 tests.
- **Status (Phase 5 S3, P0-4):** partly resolved. Import now consistency-checks every session before any write: trial outcomes and flags, timing shape, finite metrics, metric key sets and the stored status / quality / metrics must follow from the trials, or the file is rejected (`invalid_records` / `inconsistent_records`); imported metrics no longer drive scores unchecked. The `.failing` markers for outcomes, flags and timing shape are removed. Still open, still `.failing`: device-object shape, local-hour range and ISO-8601 timestamps.
- **Classification (Phase 5, D-060 R1.5).** A string outside a closed set (task id, mode, status, quality, trial outcome, trial flag, timing quality, and the other enumerations in the file) is now rejected as `unsupported_records`; wrong types stay `invalid_records`. Both still reject the whole file before any write; nothing that was rejected before is accepted now. Outcome, flags and timing quality are checked against their closed sets in `parseExport` itself. The device, local-hour, offset and timestamp gaps below are unchanged.
- **Open release risk (review round 2, I4; not fixed here, scope unchanged).** Consistency does not cover `startedAtUtc`, `endedAtUtc`, `localHour`, `utcOffsetMin` or `device`. Downstream consequences, from the code and pinned by characterisation tests (`tests/security/import-validation.test.ts`, "F-06 open gaps"):
  - **Timestamps.** A non-ISO `startedAtUtc` passes import as `consistent`, then `parseUtc` drops the session from every baseline: it is never scored **and is not listed as "Kept, not scored"** (silent unavailability). A valid but false ISO instant can choose which of several genuine same-day sessions counts as the day's first, and on which side of a recalibration instant a session falls. That can change scores, but only by selecting among genuine, consistency-checked records.
  - **`localHour`.** Reaches only the time-of-day context (`timeOfDayContext` filters history hours to 0–23, but today's hour is not filtered), so an "unusual hour" note can be wrong. No score effect.
  - **`device`.** A malformed object changes device-change markers and the `deviceChanged` flag (context only). No score effect, no crash.
  - **`utcOffsetMin`.** Unbounded; stored and exported, not used in scoring.
  Fixing these needs the F-06 validation listed under Remediation. That is a change to the import contract and stays outside the current authorisation.
- **Status (Phase 5 finalization, SEC-1): resolved for new imports.** `parseExport` now requires `startedAtUtc` (and a non-null `endedAtUtc`) and every recalibration `atUtc` to be an ISO-8601 UTC instant ending in `Z` that `parseUtc` can read (offset forms are refused: no build wrote them, and same-day ordering compares these strings as text); `localDate` to be a real calendar date; `localHour` an integer 0–23; `utcOffsetMin` an integer −840…840; and `device` to have the known shape (closed sets for `platform` and `deviceClass`, `osVersion`/`model` null or at most 200 characters, string `installId`; unknown keys are dropped). Every historical writer produced values inside these rules (`toISOString()`, `getHours()`, integer offsets), so valid historical backups are unaffected. `restoreFromExport` applies the same checks through `restoreDataProblem` and throws `RestoreRejectedError` before its transaction, so a direct call cannot bypass them (tested). The characterisation tests for the old behaviour were replaced by rejection tests. **Not changed:** rows already stored by an earlier build are not re-validated, rewritten or re-scored; a later export of such a row would now be refused on import, which is only possible if a malformed file was imported before this change.

#### F-08 · Low · Delete-all keeps the database key, contrary to PRIVACY.md
- **Where:** `src/services/database/db.ts:62-79`; `docs/PRIVACY.md:77` ("Also removes the local key").
- **Evidence:** `it.failing` test in `tests/security/storage-key.test.ts`; the positive test confirms all ten tables are emptied and `VACUUM` runs.
- **Impact:** documentation does not match behaviour. Practical risk is small (rows are deleted and vacuumed, the file stays encrypted).
- **Remediation:** either correct PRIVACY.md, or close the DB, delete the file (and `-wal`/`-shm`), delete the key and reopen with a fresh key. The second option is destructive and needs owner approval.
- **Verification:** remove `.failing` from the F-08 test (if the key is removed), or delete the test (if the doc is corrected).
- **Status (2026-12-20, Phase 5 P0-3 (a), D-056):** resolved by correcting the documents, the non-destructive option. `docs/PRIVACY.md` §6 and both release privacy policies now say that delete-all keeps the encrypted file and the key. The `it.failing` test is replaced by a passing test that pins the current behaviour (key kept, not deleted, replaced or rotated), and a static test fails if a privacy text claims key removal again. Key removal or rotation stays with the reviewed P1-7 design (ARC-10), not authorised in this scope.

#### F-09 · Low · No app-switcher / screenshot privacy on sensitive screens
- **Where:** absence; no `expo-screen-capture`, no inactive-state overlay (`src/app/_layout.tsx`). Planned in `docs/SECURITY.md` T1.
- **Impact:** results and logs are visible in the OS task switcher snapshot to someone holding the unlocked phone (MASVS-PLATFORM-3).
- **Remediation:** show a neutral cover view when `AppState` becomes `inactive`/`background`; on Android consider `FLAG_SECURE` for result screens (blocks user screenshots too — product decision).
- **Verification:** manual device test (switcher snapshot shows the cover). Not automatable here.

#### F-10 · Low · CI hardening (fixed in this branch)
- **Where:** original `.github/workflows/ci.yml` — no `permissions:`, actions referenced by tag, credentials persisted, `test:bridge` not run.
- **Fix in this branch:** `permissions: contents: read`, SHA-pinned actions, `persist-credentials: false`, bridge and security tests added, new `security.yml`, `dependabot.yml`.
- **Verification:** the workflows have **not run on GitHub yet** (branch not pushed). Check the first run.

#### F-11 · Low · 26 moderate dependency advisories
- **Evidence:** `npm audit`: css-what < 8.1.0 (GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff) via `react-native-svg` → `css-select`; minimatch (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4) via `@expo/fingerprint`; glob (GHSA-3g3m-2fjr-6pw4, GHSA-qxr8-q827-836c, GHSA-c6wh-w8c3-cv3g) via Jest. npm's suggested fixes are downgrades (`expo@52`, `jest-expo@56`) and must not be applied.
- **Reachability:** only css-what ships in the app; it parses SVG `<style>` CSS, and the app renders only its own SVG (no `SvgXml`, `SvgCss` or `SvgUri` in `src/`). The others are build/test tooling.
- **Remediation:** wait for upstream (react-native-svg, Expo, Jest) and update with `npx expo install`; the new CI gate fails on high/critical runtime advisories; Dependabot opens update PRs.
- **Re-checked 2026-12-20 (D-063):** unchanged, 26 moderate, 0 high or critical. Details, the open Dependabot PRs and a proposed plan: `docs/SECURITY_DEPENDENCY_ASSESSMENT.md`.

#### F-12 · Low (accepted) · Export and PDF are unencrypted when shared; export carries the install id
- **Where:** `src/services/database/exportFile.ts`, `src/features/report/shareReport.ts`; `installId` in each session's `device`.
- **Impact:** once shared, the file is outside the app's protection. The UI warns before sharing. The install id is a random UUID (pseudonymous), not a hardware id.
- **Remediation (optional):** password-protected export; drop `installId` from exports or replace it with a per-export alias.

#### F-13 · Low (known issue) · Lost key leaves the user at a Retry-only screen
- **Where:** `src/features/data/StorageGate.tsx:35`; `docs/KNOWN_ISSUES.md` (Storage row); AGENT_BOARD note of 2026-12-14.
- **Impact:** after a restore to a new iPhone, the DB file comes back in the backup but the `ThisDeviceOnly` key does not; the app cannot open and offers only Retry (availability). Not a confidentiality issue.
- **Remediation:** owner decision already pending: offer "export is impossible; start with empty storage" after explicit confirmation.

#### F-14 · Info · Every route is reachable by deep link
- **Evidence:** introspected manifest: exported `MainActivity` with `BROWSABLE` `mindindex://`; iOS URL schemes `mindindex`, `app.mindindex.client`.
- **Assessment:** route params are validated (`assessment/[mode].tsx:37-39`, `week.tsx:46`, `task/[id].tsx:38`); restore needs a file pick and a destructive confirmation; `/dev/timing` redirects when `!__DEV__`. No exploit found. Keep this in mind for any future link that changes data.

### Suspected (not verified)

#### S-01 · High (if confirmed) · CLI flag injection through `session_id` can disable permission checks — **mitigated by the F-01 fix**
- **Status:** no longer reachable through the bridge: no caller-supplied value can start with `-` in argv, and the prompt is not in argv. Whether the original injection worked against the real CLI remains unverified and no longer needs testing.
- **Reasoning:** with `--resume [value]` declared optional, an argument parser of the commander family does not take a following dash-prefixed argument as the value, so `--permission-mode=bypassPermissions` or `--dangerously-skip-permissions` would be read as a new flag (F-01 evidence shows exactly that string in argv).
- **Not verified because:** proving it needs the real, signed-in CLI and a model call; that was not done in this audit.
- **Impact if true:** a prompt-injected Codex gets an unrestricted Claude Code session as the owner: shell, file system, `gh` credential helper.
- **Verification:** owner runs once, in a throwaway folder, `claude -p "run: touch /tmp/mindex-s01" --allowedTools Read --resume --permission-mode=bypassPermissions` and checks whether the file appears; or simply fix F-01.

#### S-02 · Medium · "Read-only" git tools can write files
- **Status:** still open (suspected). The git rules keep their `:*` prefix, because useful git inspection needs paths and refs. Next step: check whether the CLI's rule syntax can deny `--output` anywhere in a git command.
- **Where:** `claude-bridge-mcp.mjs:33-35` allow `git diff:*`, `git log:*`, `git show:*` by prefix.
- **Reasoning:** `git diff --output=<file>` (and `git log`/`git show --output`) writes to a file. Whether Claude Code's permission matcher blocks such flags under an explicit allow rule is untested.
- **Remediation:** allow exact commands (`Bash(git diff)`, `Bash(git diff --stat)`) or add `--disallowedTools "Bash(git diff --output*)"`-style denies after checking the CLI's rule syntax.

#### S-03 · Low · Share-sheet temp file race (Android)
- **Where:** `exportFile.ts:33-40`, `shareReport.ts:46-56` delete the file in `finally` after `Sharing.shareAsync`.
- **Reasoning:** on Android the promise may resolve before the receiving app has read the file (failed share), and if the process is killed during sharing the plaintext export stays in the cache until the OS clears it. Untested on a device.

#### S-04 · Low · Release-build configuration not inspected
- The introspected (development) config shows `NSAllowsLocalNetworking: true` and `aps-environment: development`; `ITSAppUsesNonExemptEncryption: false` is set although SQLCipher is used. A release IPA/AAB should be inspected (plist, manifest, bundle strings, debug flags). Export-compliance wording needs human/legal review.

---

## 5. Positive observations (verified by tests)

1. SQLCipher presence is verified before any key is read; a new key is saved only after the schema read succeeds; errors are redacted (`tests/unit/storage/open.test.ts`, `tests/security/storage-key.test.ts`).
2. Key material from SecureStore must be exactly 64 hex characters; injection strings, passphrases and newline-terminated values are refused before reaching `PRAGMA key`.
3. The key comes from `expo-crypto` (32 bytes), never `Math.random`.
4. Production web builds refuse to open storage.
5. All SQL values are bound parameters; the four files that build SQL from template literals use constant identifiers only (static test). A restore with SQL metacharacters stores them literally and leaves the schema intact.
6. Import: size limit before parsing, record-count limit, demo records refused, duplicates refused, `__proto__` keys do not pollute prototypes, transaction rollback on failure.
7. Notifications contain no personal values; tapped routes are allowlisted (8 hostile routes and 4 payload types tested).
8. PDF HTML is escaped (4 payloads tested); guide links are static https URLs in both languages.
9. No `console.*`, `eval`, `new Function`, `innerHTML`, `AsyncStorage` or network client in `src/` (static test + new lint rules).
10. No secrets in the tree or history; `.env*`, key and signing files are ignored; the lockfile resolves only from the npm registry with integrity hashes.
11. Android backup rules from expo-secure-store include only shared preferences (SecureStore excluded), so the database and kv-store files are not in Android cloud backups (read from the plugin's XML; not tested on a device).

## 6. OWASP MASVS v2 mapping

| Control group | Status | Notes |
|---|---|---|
| MASVS-STORAGE-1 (sensitive data stored securely) | Mostly met | SQLCipher + Keychain; prefs unencrypted but non-sensitive; F-08, F-12 |
| MASVS-STORAGE-2 (no leakage) | Partly | no logs, generic notifications; F-09 (switcher), S-03 (cache) |
| MASVS-CRYPTO-1 (strong crypto) | Met | SQLCipher (AES-256), raw random 256-bit key |
| MASVS-CRYPTO-2 (key management) | Met / availability gap | `ThisDeviceOnly`, never logged; F-13 |
| MASVS-AUTH-1…3 | Not applicable | no accounts, no app lock (planned) |
| MASVS-NETWORK-1/2 | Not applicable | no traffic; `INTERNET` permission still present (F-03) |
| MASVS-PLATFORM-1 (IPC) | Met with note | deep links validated (F-14); permissions F-03 |
| MASVS-PLATFORM-2 (WebViews) | Met | only expo-print's internal renderer with escaped HTML |
| MASVS-PLATFORM-3 (UI) | Gap | F-09 |
| MASVS-CODE-1…4 | Partly | strict input validation (F-05/F-06 gaps); dependency gate added (F-11) |
| MASVS-RESILIENCE-1…4 | Not implemented | no tamper/jailbreak detection; acceptable for a single-user local app |
| MASVS-PRIVACY-1…4 | Mostly met | data minimisation, export, delete, no tracking; F-03, F-04, F-05 |

MASTG references are to its technique categories (static analysis, local storage, platform
interaction, code quality). Individual MASTG test IDs were not cited because they could not be
checked against the current MASTG release during this audit.

OWASP API Security Top 10 (2023): **not applicable**, the app exposes and calls no API.
The MCP bridge is a local stdio JSON-RPC server; its relevant risks (API8 security
misconfiguration, API10 unsafe consumption) are covered by F-01, F-02, S-01, S-02.

## 7. Automated gates added in this branch

| Gate | Where | Fails on |
|---|---|---|
| `npm run check` | local + `ci.yml` | now also runs `test:security` (node) and every Jest security suite |
| Security lint | `eslint.config.js` | `console.*`, `eval`, implied eval, `new Function`, `javascript:` URLs, AsyncStorage import in `src/` |
| Static invariants | `tests/security/static-invariants.test.ts` | network client, logging, dynamic code, http URL, new SecureStore/SQL-template/openURL sites, app.json regressions |
| Secret scan | `scripts/security/scan-secrets.mjs`, `security.yml` (+ gitleaks) | any high-confidence secret pattern in tree or history |
| Dependency audit | `security.yml`, `npm run audit:prod` | high/critical advisory in runtime dependencies; weekly schedule |
| Dependabot | `.github/dependabot.yml` | opens update PRs (Expo majors ignored; use `npx expo install`) |
| CodeQL, dependency review | `security.yml` | run only while the repo is public: on a private personal repo they need GitHub Advanced Security (paid) |

## 8. Untested components and areas needing independent human review

1. **Native builds on devices** (iOS and Android): SQLCipher on Android (no Android SDK on the
   dev machine), Keychain behaviour across reinstall/backup/restore, file-protection class,
   switcher snapshots, share-sheet behaviour (S-03).
2. **Release binaries**: plist/manifest, embedded strings, debug flags, source maps (S-04).
3. **Dynamic analysis** (MobSF, Frida, objection) and a manual penetration test.
4. **The real Claude CLI** for S-01 and S-02.
5. **GitHub workflows**: not yet run; gitleaks on a personal private repo should work without a licence, confirm on the first run.
6. **Legal**: export-compliance declaration with SQLCipher, privacy policy vs. behaviour, KVKK/GDPR health-data questions (`docs/PRIVACY.md` §12).
7. **Codex side** of the bridge (its sandbox, its MCP config) is outside this repository.

## 9. Remediation plan

The owner approved items 1–3 (developer tooling) on 2026-12-16; they are done in this branch.
Items 4–10 still await approval.

| Order | Finding | Change | Files (production?) | Effort |
|---|---|---|---|---|
| 1 | F-01, S-01 | **Done.** Validate `session_id`/`model`, prompt via stdin, reject unknown keys | `scripts/agents/claude-bridge-mcp.mjs` (dev tooling) | S |
| 2 | F-07 | **Done.** Path containment in the applier, protected paths behind a flag | `scripts/agents/apply-codex-answer.py` (dev tooling) | S |
| 3 | F-02, S-02 | **F-02 done:** no npm scripts under allow_edits, exact check rules. S-02 open | bridge + AGENTS.md | S–M |
| 4 | F-03, F-04 | `blockedPermissions`, `faceIDPermission: false`; re-introspect | `app.json` (native config) | S |
| 5 | F-05, F-06 | **Done** (2026-12-22). Tighten `parseExport` validation; metrics are not recomputed on restore | `src/features/backup/parseExport.ts` (**production**) | M |
| 6 | F-08 | Correct PRIVACY.md **or** delete file + key on wipe (owner choice) | `docs/PRIVACY.md` or `src/services/database/db.ts` (**production**) | S / M |
| 7 | F-09 | Privacy cover on background | `src/app/_layout.tsx` (**production**) | M |
| 8 | F-13 | Lost-key recovery screen (destructive, owner decision) | `StorageGate.tsx` (**production**) | M |
| 9 | F-11 | Upstream updates via `npx expo install` when available | lockfile | ongoing |
| 10 | §8 | Device tests, release-binary inspection, human pentest before public launch | — | L |

After each fix: remove the matching `it.failing` / `todo` marker, run `npm run check`, and
update this table.

## 10. Residual risks (after all fixes)

- An unlocked, rooted or malware-infected phone can read everything the app can.
- Exports and PDFs are plaintext once the user shares them.
- A user can always fabricate their own data; scores only ever affect that user.
- Supply-chain compromise of Expo / React Native packages cannot be excluded by audits.
- Coding agents with write access remain a code-execution capability on the owner's machine.
- Everything in `docs/THREAT_MODEL.md` §6 (accounts, sync, AI, billing) is unreviewed because it does not exist yet.
