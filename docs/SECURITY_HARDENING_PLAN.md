# Security and dependency hardening: findings and plan (D-059 item 6)

**Date:** 2026-12-21 · **Branch:** `claude/phase5-w1` · **Status:** review and plan only.
- No dependency, configuration, workflow, setting or application code was changed.
- Every item in §4 needs the owner's separate approval.
- This document updates and supersedes the plan in `SECURITY_DEPENDENCY_ASSESSMENT.md` §6
  (2026-12-20). That document's snapshot, advisory analysis and Dependabot table still stand.
- The 2026-12-16 `SECURITY_AUDIT.md` remains the base audit. Its finding IDs (F-xx, S-xx) are
  reused here where a finding continues.

**Method** (this session, 2026-12-21):
- `npm audit` (full and `--omit=dev`) and `npm ls --all`;
- `expo config --type introspect`;
- reading the native sources of `expo-secure-store` 58.0.4 and `expo-file-system` in
  `node_modules`;
- reading `src/services/database/**`, `src/features/backup/**` and `src/stores/preferences.ts`;
- GitHub REST API: repository settings, workflow runs and job logs.

**Not done:**
- no device or release-binary inspection;
- no dynamic testing.

Statements about device behaviour are marked as unverified.

**Scale.**

| Field | Values |
|---|---|
| Severity | High / Medium / Low / Info: impact × likelihood for this app today (offline, single user, no server) |
| Exploitability | What an attacker or fault needs |
| Evidence | **Test** (an automated test pins it), **Source** (read in code), **Config** (introspected), **CI** (workflow log or API), **Unverified** (needs a device) |
| Cost | S (under a day), M (a few days), L (more) |
| Release impact | **Blocker** (unresolved material security or integrity risk, D-059), **Before release**, **After release**, **None** |

## 1. Summary

- **No Critical or High finding.** The app is offline, has no accounts and no network client.
  SQLCipher with a random 256-bit key in Keystore/Keychain is verified by tests.
- **One integrity blocker, already known:** the import-contract gaps (H-05). A non-ISO timestamp
  in a backup makes a session silently unscored and unlisted.
- **New: the CI security gate is red on `main`** (H-15), because of a false positive. A gate that is
  always red hides real findings.
- **New: the repository is public** (verified, H-10). Nothing personal was found committed, but there
  is no ignore rule for personal exports or build outputs. GitHub's free secret scanning, push
  protection, dependency graph and Dependabot alerts are all off (H-16, H-17).
- **Android backup excludes the database** (H-11). Verified from source and config; not yet on a
  device.
- **The timing release blocker (F-S4A-1) is unaffected by this work** and stays open.

## 2. Findings by area

### A. Dependencies and production exposure

| ID | Finding | Sev. | Exploitability | Evidence | Cost | Release |
|---|---|---|---|---|---|---|
| H-01 (F-11) | `npm audit`: 24 moderate, 0 high, 0 critical, both full and `--omit=dev`. Same 7 advisories in 3 roots as on 2026-12-16 (css-what ×3, minimatch ×2, glob ×2). Only css-what ships, via react-native-svg. It is reached only when SVG `<style>` CSS is parsed, and `src/` has no `SvgXml`/`SvgCss`/`SvgUri`/`LocalSvg` (0 matches). The counts changed from 26/24 to 24/24 because npm counts dependents differently; the advisories are the same | Low | None with current code; would need app-parsed third-party SVG | CI (audit), Source (grep) | – (monitor) | None; re-check at release |
| H-02 (DEP-1) | `eslint-config-expo` is in `dependencies`. This puts lint tooling, and its minimatch chain, into the production audit set | Info | – | Source | S | None |
| H-03 (DEP-2) | `dependabot.yml` ignores only *major* updates of SDK-managed packages. Patch and minor PRs (#6–#9) still open, and #8 (worklets 0.14) would break Reanimated 4.7.1 if merged. The dev group bundles two majors (#5) | Low | Process: an accidental merge | Source, CI (open PRs) | S | None |

**Not proposed:**
- `npm audit fix --force` (npm's suggested fixes are SDK downgrades);
- any SDK-managed package moved outside `npx expo install`.

### B. Local database encryption and key management

**Verified (test):**
- SQLCipher is checked (`PRAGMA cipher_version`) before any key is read.
- The key is 32 bytes from `expo-crypto`.
- A stored key must be exactly 64 hex characters.
- A new key is saved only after the schema read succeeds, and an existing key is never rotated
  (`tests/unit/storage/open.test.ts`, `tests/security/storage-key.test.ts`).
- Native errors are redacted.

| ID | Finding | Sev. | Exploitability | Evidence | Cost | Release |
|---|---|---|---|---|---|---|
| H-04 (F-13) | **Lost key leaves a Retry-only screen.** New detail (Android): when the Keystore key is missing or out of sync, `expo-secure-store` deletes the stored entry and returns null (`SecureStoreModule.kt`). `db.ts` then generates a key, fails the schema read and refuses to save it. The file is never overwritten, but it stays unreadable. On Android this needs Keystore loss or corruption. A reinstall deletes the database too. | Low (availability, not confidentiality) | Not attacker-driven | Source | M (owner decision: confirmed "start empty" path) | Before release (decision) |
| H-04b | `WHEN_UNLOCKED_THIS_DEVICE_ONLY` applies on iOS only. On Android the key is a Keystore-wrapped entry without user authentication, which is the platform norm for an app with no app lock | Info | Rooted or unlocked device | Source | – | None |

### C. Backup, restoration and deletion

**Verified:**
- A restore is one transaction inside the write queue.
- Every session is consistency-checked before the transaction.
- Demo records are refused.
- There is a 25 MB limit before reading.
- On Android the file picker returns the picked file without copying it into the app cache
  (`FileSystemModule.kt`, Source).

| ID | Finding | Sev. | Exploitability | Evidence | Cost | Release |
|---|---|---|---|---|---|---|
| H-05 (F-05, F-06 remainder; SEC-1) | **The import contract does not validate** the personal question (free text of any size), `startedAtUtc`/`endedAtUtc` (ISO-8601), `localHour`, `utcOffsetMin` or the device object. A non-ISO start time passes as `consistent`, then the session is **silently never scored and not listed as "Kept, not scored"** | Low (security); material for integrity | A crafted or hand-edited backup file | Test (`it.failing` and characterisation tests in `tests/security/import-validation.test.ts`) | M | **Blocker** (recorded release risk I4; D-059 integrity) |
| H-06 (S-03) | The share temp file is deleted in `finally`. If the process is killed while the share sheet is open, a plaintext export can stay in the app's private cache until the OS clears it | Low | Needs the unlocked device or a backup of the cache (the cache is not backed up, H-11) | Source; Unverified on device | S (delete stale `mindindex-export-*` and report files at start) | After release |
| H-07 (F-08, docs resolved) | Delete-all empties every table and vacuums, but keeps the key, as documented. Freed pages and the WAL can hold remnants until a checkpoint; they are encrypted | Info | Device plus key | Test | – | None |

### D. Sensitive data exposure through logs and exports

**Verified:**
- `src/` has no `console.*` (lint rule and static test).
- Notifications carry no personal values (test).
- Native logs in `expo-secure-store` name only the key alias, never the value (Source).
- `expo-sqlite` logs no SQL (Source).

| ID | Finding | Sev. | Exploitability | Evidence | Cost | Release |
|---|---|---|---|---|---|---|
| H-08 (F-12, accepted) | Exports and PDFs are plaintext once shared, and the export carries the pseudonymous install id | Info | Whoever receives the shared file | Source | M if changed | None (accepted) |
| H-09 (F-09) | No cover in the app switcher; results are visible in its snapshot | Low | The unlocked phone in hand | Source (absence) | M | Before release (owner decision) |
| H-10 (new) | **The repository is public** (API: `visibility: public`). (i) `.gitignore` has no rule for `mindindex-export-*.json`, `*.apk`, `*.aab` or `*.keystore`, so an accidental `git add -A` would publish personal data. (ii) The S4-A documents publish owner-derived diagnostics: device model and OS, session dates, trial counts, one 0.42 ms trial. No scores or absolute RTs were found. The owner should confirm this is acceptable | Low (Medium if an export were committed) | An accidental commit; anyone can read the repository | CI (API), Source | S | Before release (i); owner decision (ii) |

### E. Android backup configuration

| ID | Finding | Sev. | Exploitability | Evidence | Cost | Release |
|---|---|---|---|---|---|---|
| H-11 | `allowBackup="true"`. `fullBackupContent` (Android ≤ 11) and `dataExtractionRules` (Android ≥ 12, for both **cloud backup and device transfer**) include only `sharedpref`, without `SecureStore`. The SQLCipher database, its WAL, the unencrypted preferences store (non-sensitive by design) and the cache are therefore excluded. Confidentiality would hold even if they were included, because the key is not transferable | Info (positive) | – | Config (introspect), Source (plugin XML) | S (device check) | Before release: device check pending |
| H-12 (F-03; SEC-2) | The introspected manifest requests `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE`, which the app does not use. The release APK's merged manifest has not been inspected | Low | No exploit; wider permission surface and Play data-safety answers | Config | S (`blockedPermissions` in `app.json`) | Before release (after the S4-A APK) |

### F. Data integrity and transaction isolation

**Verified:**
- One connection.
- Every write runs through the FIFO write queue or the migration step inside `open()` (grep of
  every `runAsync`/`execAsync` site).
- Session save, restore, wipe and demo reseed are transactional.
- Migrations complete before the database is handed out.

| ID | Finding | Sev. | Exploitability | Evidence | Cost | Release |
|---|---|---|---|---|---|---|
| H-13 (new) | **Reads are not isolated from a write in progress** (documented in `writeQueue.ts`). `exportAll` runs separate SELECTs outside the queue. An export taken while a session is being saved could contain a session with only part of its trials. A later import would **reject** that file as inconsistent, so nothing is silently corrupted; the cost is an unusable backup. It needs an export and a save at the same moment, which the UI makes unlikely | Low | Not attacker-driven | Source (not reproduced) | S (run `exportAll` inside `serializeWrite`) | After release |
| H-14 | The write queue is tested only with `node:sqlite` | Low | – | Test; Unverified on device | – (S4 check) | Before release (device check) |

### G. CI security checks and dependency update strategy

| ID | Finding | Sev. | Exploitability | Evidence | Cost | Release |
|---|---|---|---|---|---|---|
| H-15 (new) | **The Security workflow fails on `main`.** The scheduled run of 2026-12-21 failed in gitleaks with one `generic-api-key` finding: the hex alphabet `"0123456789abcdef"` in `tests/native/cipher.c:52` (commit `ee051a3`), a **false positive**. The repository's own scanner passes (tree and history). PR runs scan only PR commits, which is why this shows now | Medium (process: a gate that is always red hides real leaks) | – | CI (job log) | S (`.gitleaksignore` with that one fingerprint) | **Before release** |
| H-16 (new) | Dependency review fails on every PR: "Dependency graph is not enabled". The job runs because the repository is public | Low | – | CI (job log) | S (owner enables Dependency graph) | Before release |
| H-17 (SET-1, widened) | Dependabot alerts, secret scanning and push protection are all disabled (API). All are free on a public repository | Low | A secret pushed without warning | CI (API) | S (owner settings) | Before release |
| H-18 (DEP-3) | Actions are pinned to v4.4.0 releases that target Node 20. The runner forces Node 24 and warns that Node 20 is deprecated (job log). Dependabot majors #1–#4 are unevaluated; their release notes are outside this session's access | Low | Future runner breakage | CI (job log) | M (one at a time) | None now |
| H-19 | CodeQL (security-extended) runs and succeeds. Its alerts cannot be read from this session (API 403), so the owner should check the Security tab once | Info | – | CI | – | Before release (owner check) |

## 3. Release blockers from this review

| Item | Status |
|---|---|
| H-05 import contract (integrity) | Resolved by SEC-1 (Phase 5 finalization) on the parse path and direct restore calls; local tests only |
| H-15 red security gate | Green on this branch (CI-1); `main` after a merge |
| H-12 permissions, H-10 (i) ignore rules, H-16/H-17 settings | Before release |
| H-04, H-09, H-10 (ii) | Owner decisions before release |
| H-11, H-14, release-manifest inspection | Device checks, pending (S4) |
| F-S4A-1 timing validation | **Blocker** (deferred R2/R2-S, D-065); not part of this plan |

## 4. Prioritised remediation plan (each item needs separate approval)

| Order | ID | Change | Touches | Cost | Why this order |
|---|---|---|---|---|---|
| 1 | CI-1 (H-15) | Add `.gitleaksignore` with the single fingerprint `ee051a35cc72e4978123dd7f2896cdcd9a5aa015:tests/native/cipher.c:generic-api-key:52`. Do not add a broad allowlist | CI config only | S | Restores a meaningful gate; no app change |
| 2 | REPO-1 (H-10 i) | `.gitignore`: `mindindex-export-*.json`, `*.apk`, `*.aab`, `*.keystore`, `credentials.json` | Repository hygiene | S | Prevents publishing personal data from a public repository |
| 3 | SET-1 (H-16, H-17) | **Owner, GitHub settings:** enable Dependency graph, Dependabot alerts, secret scanning and push protection | Settings (owner only) | S | Free; fixes the failing dependency review |
| 4 | SEC-1 (H-05) | Import validation as specified in the 12-20 assessment §6.1: known question ids only; ISO-8601 UTC timestamps; `localHour` 0–23; `utcOffsetMin` −840…840; device object field by field; rejection before any write. The `.failing` tests become passing tests | `src/features/backup/parseExport.ts` (production; import contract) | M | The only integrity blocker |
| 5 | SEC-2 (H-12) | `blockedPermissions` for the three permissions; re-introspect; inspect the next release APK's manifest | `app.json` (shared, native config) | S | Before the next APK, after S4-A |
| 6 | DEC-1 (H-04, H-09, H-10 ii) | Owner decisions: lost-key "start empty" path; app-switcher cover; acceptability of the public S4-A diagnostics | Decision first | – | Product decisions; no code until decided |
| 7 | DEP-1, DEP-2 (H-02, H-03) | Move `eslint-config-expo` to `devDependencies` at the same version. Dependabot: ignore all update types for SDK-managed packages and stop grouping majors. Close #6, #8, #9 with an explanation (owner) | `package.json`, lockfile, `dependabot.yml` | S | Hygiene; removes wrong-merge risk |
| 8 | DEP-3 (H-18) | Actions majors one at a time, each on its own branch with green CI | Workflows | M | Before Node 20 is removed from runners |
| 9 | INT-1 (H-13) | Run `exportAll` inside `serializeWrite` | `repositories.ts` (production) | S | Low risk; optional |
| 10 | TMP-1 (H-06) | Delete stale export and report files from the cache at start | Production | S | Optional |

**Device checks to add to S4 (pending; no change needed):**
- Android backup exclusion (`adb shell bmgr` or a device-transfer test) for H-11;
- write-queue behaviour on the device (H-14);
- the release APK's merged manifest (H-12, S-04).

**Out of scope here:**
- password-protected exports;
- key rotation (ARC-10);
- an app lock;
- tamper detection;
- SDK upgrades;
- iOS items F-04 and S-04 (deferred with iOS, D-063).

## 5. Limits

- No device, release binary or dynamic test. Device statements are marked unverified.
- Release notes of third-party actions were not read (outside this session's repository scope).
- CodeQL results were not readable (API 403).
- Advisory data is as of 2026-12-21.

## 6. Implementation status (Phase 5 finalization)

Evidence levels: **local** = `npm run check` in the development container; **CI** = a GitHub
Actions run on this branch; **device** = a physical-device check. Nothing below has device evidence.

| Item | Status | Evidence |
|---|---|---|
| CI-1 (H-15) | `.gitleaksignore` with the one reviewed fingerprint; a test pins the one-fingerprint-per-line format | local and CI (Security run 50889936941: 294 commits scanned, only that fingerprint skipped); `main` stays red until a merge |
| REPO-1 (H-10 i) | `.gitignore` covers exports, APK/AAB/IPA, keystores, `credentials.json`; a test checks with `git check-ignore` | local |
| SET-1 (H-16, H-17) | **Open, owner only** (GitHub settings are not changed by agents) | – |
| SEC-1 (H-05) | Done: parse path and direct `restoreFromExport` calls; historical-compatibility tests | local |
| SEC-2 (H-12) | **Deferred until the next APK** | – |
| DEC-1 | **Open, owner decisions** | – |
| DEP-1 (H-02) | Done: `eslint-config-expo` in `devDependencies`, same version; lockfile changes only dev flags | local (`npm ci --dry-run`, `npm ls`) |
| DEP-2 (H-03) | Done: SDK-managed packages ignored for every update type; dev tooling grouped minor/patch only. Closing PRs #6, #8, #9 stays with the owner | config validated locally |
| DEP-3 (H-18) | **Open** (not authorised in this round) | – |
| INT-1 (H-13) | Done: `exportAll` reads inside the write queue; a test shows an export during a restore sees all or nothing, and fails without the queue | local; device behaviour of the queue is H-14 (pending) |
| TMP-1 (H-06) | Done: at each native process start, `removeStaleTempFiles` deletes `mindindex-export-<date>.json` and `mindindex-report-<date>.pdf` in the cache and the PDFs expo-print leaves in `<cache>/Print/`; other files are untouched (tested with a mocked file system) | local; not run on a device |

**New note from TMP-1 (iOS, unverified, deferred with iOS):** the iOS document picker opens files
with `asCopy: true` (`expo-file-system` `FilePickingUtils.swift`), so a picked backup is copied
into the app's temporary Inbox and stays there until the OS clears it. The app cannot delete the
picked file on Android, where it is the user's original. Not changed; to check with the iOS device
run (D-063).
