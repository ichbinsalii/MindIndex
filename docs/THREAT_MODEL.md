# MINDINDEX — Threat Model (as built)

Version 1.0, 2026-12-16, written for the security audit in `docs/SECURITY_AUDIT.md`.
Scope: the code on `main` at `864c550` plus the developer tooling in the repository.

`docs/SECURITY.md` describes the *planned* security model (Supabase, RLS, AI, billing). This
document describes **what exists in the code today**. Where the two differ, this one is the
description of the current attack surface. Re-run this model before any planned component is
built (section 6).

---

## 1. System as built

MINDINDEX is an offline, local-first Expo / React Native app. On a phone it:

- runs four timed cognitive tasks and stores sessions and trials;
- stores optional self-reported lifestyle logs, experiments and a preset "personal question";
- computes scores on the device (`src/core/scoring-engine`), relative to the user's own baseline;
- exports a JSON file or a PDF report through the OS share sheet, and restores from a JSON file;
- schedules **local** notifications (reminders, weekly review).

It has **no** server, account, login, network client, analytics SDK, crash reporter, AI call,
HealthKit / Health Connect integration, StoreKit / in-app purchase or cloud sync. A static test
(`tests/security/static-invariants.test.ts`) fails if a network client is added to `src/`.

### Components and data stores

| ID | Component | Location | Data | Protection |
|---|---|---|---|---|
| C1 | App UI and logic | `src/app`, `src/features` | all records in memory | OS process isolation |
| C2 | Scoring and statistics | `src/core` (pure TS) | derived scores | none needed (pure) |
| C3 | Main database `mindindex.db` | app sandbox, expo-sqlite | sessions, trials, lifestyle logs, experiments, consent, profile, question | SQLCipher, random 256-bit raw key |
| C4 | Database key `mindindex.db.key.v1` | iOS Keychain / Android Keystore-backed SecureStore | key material | `WHEN_UNLOCKED_THIS_DEVICE_ONLY` |
| C5 | Install id `mindindex.installId.v1` | SecureStore (default accessibility) | random UUID | Keychain / Keystore |
| C6 | Preferences `mindindex.preferences.v1` | `expo-sqlite/kv-store` (separate, **unencrypted**) | theme, language, reminder times, wake time, demo flag, onboarding flag | sandbox only |
| C7 | Export / report temp files | app cache, deleted after share | full personal export (JSON) or PDF | sandbox; deleted in `finally` |
| C8 | Local notifications | OS notification centre | generic strings + allowlisted route | no personal values in content |
| C9 | Web preview (development only) | browser OPFS | same as C3, **unencrypted** | blocked when `!__DEV__` |

### Developer and supply-chain components

| ID | Component | Location | Privilege |
|---|---|---|---|
| D1 | Codex → Claude MCP bridge | `scripts/agents/claude-bridge-mcp.mjs` | spawns the `claude` CLI as the owner, in the repo, with an allowlisted tool set |
| D2 | Codex answer applier | `scripts/agents/apply-codex-answer.py` | writes files named in an LLM-written answer |
| D3 | CI | `.github/workflows/*.yml` | GitHub-hosted runner, `GITHUB_TOKEN` |
| D4 | npm dependency tree | `package-lock.json` (1,486 packages) | runs at build time; parts ship in the app |
| D5 | EAS build / submit | `eas.json` (no secrets in repo) | signing credentials held by Expo / Apple / Google, outside the repo |

---

## 2. Data-flow diagram

```
                    ┌──────────────────────── Phone (TB1: device / app sandbox) ────────────────────────┐
                    │                                                                                   │
  User ──touch──▶ C1 App UI ──▶ C2 scoring (pure) ──▶ C1 screens                                        │
                    │   │                                                                               │
                    │   ├──SQL (parameterised)──▶ C3 mindindex.db  ◀──key── C4 Keychain/Keystore         │
                    │   ├──prefs──▶ C6 kv-store (unencrypted)                                            │
                    │   ├──schedule──▶ C8 local notifications ──tap(route)──▶ C1  (TB3)                  │
                    │   └──export──▶ C7 cache file ──▶ OS share sheet ──────────────▶ other apps (TB4)   │
                    │                                                                                   │
  Files app / mail ─┼──picked JSON (untrusted, TB2)──▶ parseExport ──▶ restore ──▶ C3                    │
  Other app / web ──┼──mindindex:// deep link (TB3)──▶ Expo Router ──▶ C1                                │
  Guide screen ─────┼──Linking.openURL(static https DOI)──▶ browser (TB5)                                │
                    └───────────────────────────────────────────────────────────────────────────────────┘
                         ▲ OS backup (iCloud / Google) of sandbox files (TB6) — key is not migrated

  ┌──────────── Developer machine (TB7) ────────────┐        ┌──────── GitHub (TB8) ────────┐
  │ Codex ──MCP JSON-RPC──▶ D1 bridge ──argv──▶ claude CLI  │        │ D3 CI runner ◀── push / PR  │
  │ Codex answer.md ──▶ D2 applier ──writes──▶ repo files   │        │  npm ci (D4), tests, audit  │
  └─────────────────────────────────────────────────┘        └──────────────────────────────┘
```

## 3. Trust boundaries

| ID | Boundary | What crosses it | Trust decision in code |
|---|---|---|---|
| TB1 | App sandbox ↔ rest of the device | files, Keychain items, IPC | SQLCipher for records; key `ThisDeviceOnly`; prefs unencrypted by design |
| TB2 | Import file → app | an arbitrary JSON file chosen by the user | `parseExport` validates, one transaction, demo and consent records refused |
| TB3 | Deep links and notification taps → router | `mindindex://…` URLs, notification `data.route` | Expo Router exposes every route; params validated per screen; notification routes allowlisted |
| TB4 | App → share sheet → other apps | unencrypted JSON export, PDF | user-initiated, warning shown, temp file deleted |
| TB5 | App → browser | static DOI URLs from bundled guide content | constant https URLs |
| TB6 | Sandbox → OS backup | DB file (ciphertext), prefs | key not migrated; Android backup rules include only shared prefs |
| TB7 | Codex (LLM agent) → bridge / applier → owner's shell and files | prompts, session ids, model names, file edits | allowlisted CLI tools; **no argument validation** (F-01); **no path containment** (F-07) |
| TB8 | Repository → CI runner | workflow code, dependencies | read-only token (after this audit), SHA-pinned actions |

## 4. Attackers considered

| ID | Attacker | Capability | Realistic for this app? |
|---|---|---|---|
| A1 | Person with brief access to an unlocked phone | uses the app UI, app switcher | yes |
| A2 | Person with a locked, lost or stolen phone | file-system access only with an OS exploit | partly (OS-dependent) |
| A3 | Malware / other app on the device | IPC, deep links, reading shared files | yes for deep links and shared files |
| A4 | Sender of a crafted "backup" file | controls an import file the user restores | yes (social engineering) |
| A5 | Backup-store access (cloud account takeover) | reads device backups | yes |
| A6 | Malicious or compromised dependency | code in build or runtime | yes (supply chain) |
| A7 | Prompt-injected or compromised coding agent | controls bridge arguments, answer files | yes on the developer machine |
| A8 | Network attacker | — | **no traffic exists** today |
| A9 | Remote API client / other users | — | **no API, no accounts** today |

## 5. Threats and attack surfaces (STRIDE per surface)

| # | Surface | Threat (STRIDE) | Attacker | Current control | Residual / finding |
|---|---|---|---|---|---|
| T1 | C3 database at rest | Information disclosure | A2, A5 | SQLCipher, random raw key, schema read before key persist | Device unlocked or rooted defeats it. Native behaviour untested on device |
| T2 | C4 key | Disclosure / loss | A2, A5 | `WHEN_UNLOCKED_THIS_DEVICE_ONLY` | Lost key → DB unusable, Retry-only dead end (F-13, known) |
| T3 | Delete-all | Repudiation / disclosure of deleted data | A1 | rows deleted, `VACUUM` | Key kept although PRIVACY.md says it is removed (F-08) |
| T4 | C6 preferences | Disclosure | A2 | none (by design, non-sensitive) | Wake time and reminder times are mildly personal (info) |
| T5 | App switcher snapshot / screenshots | Disclosure | A1 | none | No privacy overlay on sensitive screens (F-09) |
| T6 | Import (TB2) | Tampering, DoS | A4 | strict validator, size and count limits, single transaction | Free-text question accepted (F-05); several fields not shape-checked; imported metrics drive scores (F-06) |
| T7 | SQL layer | Tampering (injection) | A4 | parameters everywhere; template SQL only with constant identifiers | none found; covered by tests |
| T8 | Deep links (TB3) | Spoofing / elevation | A3 | per-screen param validation; restore needs file pick + destructive confirm | Any app can open any route (info, F-14) |
| T9 | Notifications (C8) | Disclosure on lock screen | A1 | generic copy, no values | none found |
| T10 | Export / PDF (TB4) | Disclosure | A1, A3 | warning, temp file deletion, HTML escaping in PDF | Unencrypted by design; Android share/deletion race untested (S-03) |
| T11 | Native config | Elevation / privacy | A3 | ATS no arbitrary loads | Unused Android permissions (F-03); unused Face ID string (F-04) |
| T12 | Dependencies (D4) | Tampering | A6 | lockfile, npm registry + integrity for all 1,486 entries | 26 moderate advisories (F-11); no SCA gate before this audit |
| T13 | MCP bridge (D1) | Elevation of privilege | A7 | allowlisted tools, read-only default, no shell | Unvalidated argv (F-01) → suspected flag injection (S-01); edit+execute (F-02); `git diff --output` (S-02) |
| T14 | Answer applier (D2) | Tampering / elevation | A7 | anchors must match once; dry mode | Writes outside the repo, absolute paths (F-07) |
| T15 | CI (D3) | Tampering, secret exposure | A6 | no secrets used | Default token scope and tag-pinned actions before this audit (F-10, fixed here) |
| T16 | Web preview (C9) | Disclosure | dev only | blocked when `!__DEV__` | Development data unencrypted (documented) |

## 6. Components that do not exist yet (re-model before building)

Authentication, authorization / RLS, server API and Edge Functions, network transport and TLS,
cloud sync, account deletion, AI insights, analytics (PostHog), crash reporting (Sentry), billing
(StoreKit / RevenueCat), HealthKit / Health Connect, biometrics / app lock. Each brings new trust
boundaries (TB-server, TB-vendor) and the threats T1–T10 in `docs/SECURITY.md`. The OWASP API
Security Top 10 becomes applicable with the first endpoint.
