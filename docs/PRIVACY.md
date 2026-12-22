# MINDINDEX — Privacy Design and Legal Review Checklist

Status: working document, version 0.1.

**Compliance is NOT claimed.** This document describes the privacy design intent and lists legal questions. It is not legal advice and not a privacy policy. No lawyer has reviewed it. GDPR, KVKK, US state laws and app-store rules must be assessed by qualified professionals before any public launch. Nothing here should be read as a statement that MINDINDEX complies with, or is exempt from, any law or regulation.

Implementation status labels used below: **design** = decided in the directive or this document, **planned** = not yet built, **implemented** = in the codebase and tested. As of this version, this document does not confirm that anything is implemented. Engineers must update the status column when features ship.

---

## 1. Principles

- Cognitive task performance and lifestyle logs are treated as highly sensitive, whether or not a law classifies them as "health data".
- Local-first. The app is fully usable without an account (guest mode) and without a network.
- Data minimization. Collect only what a feature needs.
- No sale of data. No advertising use. No data brokers.
- Scores are never provided to employers, schools, banks, insurers or governments for eligibility, surveillance or profiling. No public profiles, leaderboards or social comparison.
- Privacy controls, export and deletion are free and always available.

---

## 2. Data inventory

| Data | Examples | Where stored | Purpose | Retention (proposed) | Status |
|---|---|---|---|---|---|
| Task trials | per-trial stimulus, response time, correct/error | Device (encrypted local DB). Cloud only if sync is on. | Compute scores, quality checks, reproducibility | Until the user deletes it or the account | design |
| Sessions | task id and version, start time (UTC and local date), valid trial count, timing quality, interruptions | Same | Scores, trends, data-quality states | Same | design |
| Device info | device model class, OS and version, app version, frame-rate/timing quality | Same | Device-bias detection, "device changed" state | Same | design |
| Derived results | task scores relative to the own baseline, a combined value that is not displayed, baseline snapshots, score version | Same | Day comparisons, consistency notices | Same | design |
| Personal question | One optional preset id, no free text | Encrypted local database on mobile | Display an existing comparison and prioritize the matching field | Until removed, replaced or all data is deleted. Included in JSON export | implemented |
| Lifestyle logs | sleep, stress, short-form video time, screen time, caffeine, activity, mental fatigue (all optional, self-reported) | Same | Exploratory within-person associations | Same | design |
| Consent records | consent type, version, timestamp, granted or withdrawn | Device, and cloud if account | Prove and honour choices | Kept while the account exists, plus a legally advised period (to decide) | design |
| Account data | email or auth identifier, auth provider | Cloud auth service (Supabase planned) | Sign-in, sync | Until account deletion | planned |
| Sync metadata | sync event ids, timestamps | Cloud | Idempotent sync | Until account deletion | planned |
| Subscription entitlements | plan, status, platform receipt id | Cloud, plus the payment provider | Access to paid features | Until account deletion, subject to financial record law (legal question) | planned |
| Deletion requests | request id, timestamp, status | Cloud | Show that deletion happened and completed | Short, legally advised period (to decide) | planned |
| AI insight input | none: no AI-processing feature is authorised or implemented (see 7) | Nothing is sent to any AI provider. | — | — | not authorised |
| Analytics events | screen views and feature usage, no health values (see 8) | PostHog (planned) | Product improvement | To decide, proposed 12 months or less | planned |
| Crash and error reports | stack traces, app and OS version, scrubbed | Sentry (planned) | Fix bugs | To decide, proposed 90 days or less | planned |
| Raw audio | not collected in v1. Optional future verbal fluency only. | Not stored by default | n/a | If ever added: processed locally when feasible, otherwise deleted immediately after authorised processing | design |

Not collected: contacts, location, advertising identifier, precise screen-content, other apps' content. Short-form video and screen-time data are self-entered unless the user later opts into an OS integration. OS integrations (Screen Time, UsageStats, HealthKit, Health Connect) are optional, revocable, and need a separate platform and policy check before implementation.

---

## 3. Local-first and guest mode

- Guest mode: no account, no server contact for user data. All data lives on the device.
- Consequence to tell users clearly: if the device is lost or the app is deleted, guest-mode data is lost unless the user exported it.
- Creating an account and turning on cloud sync is a separate, optional step with its own consent.
- Demo data is labelled and isolated (`isDemo`) and is never sent to the cloud as real data.

## 4. Optional cloud sync

- Off by default. Explicit opt-in. Can be turned off at any time.
- Server stores only the data the user chooses to sync. Row Level Security isolates users (see SECURITY.md).
- Transport over TLS.
- Sync must be idempotent and must not re-create data after the user has deleted it.
- Region and processor location: **not decided.** Needs legal input (cross-border transfers under GDPR and KVKK).

## 5. Encryption at rest

- Native startup checks for SQLCipher before using a device-generated key from expo-secure-store.
  A failed schema read blocks input and offers a retry. Device backup and restore require testing.
  Browser development previews are unencrypted. Production web storage is disabled.
- Key is not synced and is not in the code, logs or backups the app controls.
- Limits to disclose: encryption at rest does not protect against a compromised, unlocked or rooted device, or malware with the user's rights. Keychain and Keystore behaviour with OS backups and device migration must be tested (whether the key survives a restore, and what happens if it does not).
- Server side: provider encryption at rest. Details depend on the vendor and are to be confirmed.

## 6. Export, deletion, consent

### Export
- User can export all their data in a machine-readable format (JSON and CSV planned), including raw trials, results, lifestyle logs and consent history.
- Export is free. It is generated on the device. The app warns before sharing an unencrypted JSON file of personal records, even in demo mode. The user controls saved copies.

### Deletion
- Local: delete all data on the device, with a confirmation step. It deletes the **active local records**: in one transaction every row of the eleven local tables (sessions, trials, lifestyle logs, baseline events, experiments and their days, run checks, consent records, the research question, the profile, and the dated schema-migration events), then it compacts the database (`VACUUM`), and the app resets its preferences (`src/services/database/db.ts` `wipeAllUserData`; `src/app/(tabs)/profile.tsx`).
- This is deletion of the app's active records, **not a guarantee of irreversible erasure** of every copy:
  - it keeps the encrypted database file and the database key in the iOS Keychain / Android Keystore (this device only, available when unlocked), so the app keeps working afterwards. The key is not removed or rotated, and the file and its write-ahead log are not deleted. Whether encrypted residue of deleted rows remains in them has not been measured; anything that remains stays encrypted with that key;
  - copies outside the app are not affected: files the person exported, and operating-system or device backups (iCloud, Google) if those include app data;
  - MindIndex holds no server copy, so there is nothing on our side to restore from.
- Removing or rotating the key, and deleting the file and its log, is a separate reviewed design (Phase 4 audit P1-7, ARC-10); until then this document must not claim it (corrected in Phase 5, P0-3 (a), audit finding F-08).
- Uninstalling the app removes the app's own files, including the database, from the device. It does not remove exported files or OS backups, and on iOS the key may stay in the Keychain after the app is removed (without the database file it opens nothing). Uninstalling is not a guarantee that no recoverable copy exists anywhere.
- Cloud: account deletion creates a `deletion_requests` record. The server deletes all user-owned rows, including backups within a documented period, and revokes sessions. Third parties (analytics, error monitoring, payment provider) must also be covered. The status is shown to the user.
- Failure handling: if any step fails, the request stays open and is retried and alerted on. Tests must prove that no user-owned row remains (SECURITY.md, T10).
- Deletion must not be blocked by a paywall.

### Consent records and withdrawal
- Separate, specific consents (not bundled): (a) core processing of task and lifestyle data on the device, (b) cloud sync, (c) AI processing of aggregated statistics, (d) product analytics, (e) crash reports if not covered by another basis, (f) any future OS integration, (g) any future microphone use. The legal basis for each needs assessment. Consent might not be the right basis for all of them.
- Each consent stores version of the text shown, timestamp, and decision. Withdrawal is as easy as granting, and takes effect immediately. Withdrawal of sync consent stops sync and offers deletion of cloud copies.
- No dark patterns. No feature is unavailable for refusing optional consents.

---

## 7. AI processing

**Status: not authorised and not implemented.** No AI-processing feature exists in the app, and no user data is sent to any AI provider. The points below are design constraints for a possible future feature; building it needs a separate owner decision.

- AI wording would be generated only on the server, in an Edge Function. The mobile app never holds AI provider keys.
- Input would be limited to aggregated, de-identified descriptive values of the kind Insights shows (for example: "sleep under 6 h vs 7 h or more, attention: n days per group, median and middle half per group, difference of medians"; SCORING_SPEC §9.10). No inferential statistics are produced or displayed. No user id, email, device id, raw trials, free text, dates that identify, or raw audio.
- Output is validated against a schema. Any number in the text must match a number supplied by the deterministic analytics engine, otherwise the output is rejected (SECURITY.md, T7).
- AI never creates or changes scores.
- The AI provider contract must prohibit training on the data and set a retention limit. Not yet agreed. Open item.
- The app works fully without AI. AI is opt-in (consent type c).
- Whether aggregated statistics from one person are truly "de-identified" is a legal and technical question. Small-n aggregates may be re-identifiable in combination with other data. Treat them as personal data until assessed.

## 8. Analytics (PostHog planned)

- Opt-in or opt-out basis to be decided by legal review. Default for EU users is likely opt-in.
- Events carry no cognitive, lifestyle or health values and no free text. Allowed: screen name, feature used, app version, coarse platform. Pseudonymous id only, rotated on reset.
- **No session replay or autocapture on sensitive screens** (assessments, results, lifestyle logs, insights, export, deletion). If replay is used at all, those screens must be masked or blocked. Safer default: no session replay in v1.
- IP address handling, region of hosting and retention to be configured and checked.
- An allow-list of event names and properties is enforced in code, with a test that fails on any unlisted property.

## 9. Error monitoring (Sentry planned)

- Scrub before send: no scores, task data, lifestyle values, email, tokens or request bodies. Breadcrumbs from UI text and network bodies disabled.
- Use `beforeSend` and `beforeBreadcrumb` scrubbers, user id omitted or pseudonymous, and a test that feeds sample sensitive payloads and checks they are removed.
- Do not attach screenshots or view hierarchies.
- Region and retention to be configured.

## 10. Prohibited uses (restated)

- Never sell individual data. Never share it for advertising.
- Never provide scores or inferences to employers, schools, banks, insurers or governments for eligibility, surveillance or discriminatory profiling. If a government or court demands data, that is a legal process to be handled by counsel and disclosed to the user where lawful.
- No leaderboards, rankings, public profiles or social comparison.
- No use of user data to train models without separate explicit consent.
- Enterprise or B2B features that expose individual scores are out of scope.

## 11. Children

The intended audience is adults aged 18 and over. Age gating and handling of under-18 users (including GDPR Art. 8 style age-of-consent rules and COPPA-type rules) need legal input. Not assessed.

---

## 12. Legal review checklist

Each row is a question for qualified counsel. The "known" column records only facts that were checked against a primary or authoritative source during drafting. It is not an assessment of MINDINDEX.

### 12.1 EU / UK GDPR

| Question | Notes |
|---|---|
| Does MINDINDEX process "data concerning health" (special category) under Art. 9? | Art. 9(1) lists data concerning health among special categories whose processing is prohibited by default. Art. 9(2)(a) allows processing on explicit consent for specified purposes. Whether task performance, sleep and stress logs count as health data is a legal judgment. Treat as possibly yes until counsel decides. (Checked: gdpr-info.eu Art. 9 text.) |
| Legal basis per purpose | Core app, sync, AI, analytics, crash reports each need a basis. If special category, an Art. 9 condition is needed in addition to an Art. 6 basis. |
| Explicit consent mechanics | Granular, withdrawable, recorded (see section 6). |
| Data subject rights | Access, rectification, erasure, restriction, portability, objection. Confirm how export, deletion and guest mode meet each. Articles to be confirmed by counsel (access Art. 15, erasure Art. 17, portability Art. 20, withdrawal of consent Art. 7(3)). |
| DPIA | Likely needed for large-scale sensitive data. Counsel to decide. |
| Controller or processor roles | For Supabase, PostHog, Sentry, AI provider, RevenueCat or store billing. DPAs with each. |
| International transfers | Hosting region, US vendors, transfer mechanism. |
| Representative and DPO | Whether needed, where the company is established. |
| Privacy notice | Must match actual practice, in plain language. |
| Security | Art. 32 style measures and breach notification process. |

### 12.2 Turkey, KVKK (Law No. 6698)

| Question | Notes |
|---|---|
| Is the data "special category" personal data? | Health data is a special category under Art. 6(1) of Law No. 6698 (checked: KVKK Authority English text and commentary). Sources found during drafting describe a 2024 amendment (Law No. 7499) that changed the processing conditions for special categories. Counsel must confirm the current text and Authority guidance before relying on this. |
| Legal basis, explicit consent form | Explicit consent requirements, language and form (Turkish text required for Turkish users). |
| Data controller registration (VERBIS) and thresholds | Whether the company must register. Not checked here. |
| Information duty and data subject rights | Art. 10 and Art. 11 style duties. Not verified in this review. Confirm. |
| Security obligations | Art. 12 style obligations and Authority guidance on measures for special categories. Not verified in this review. Confirm. |
| Cross-border transfer | Current KVKK rules and any 2024 changes. Not verified in this review. Confirm. |

### 12.3 United States

| Question | Notes |
|---|---|
| Washington My Health My Data Act (RCW chapter 19.373) | A state law on "consumer health data" with consent requirements for collection and sharing, and enforcement through the Washington Consumer Protection Act, including private action (checked: Washington Attorney General and Legislature sources, and law-firm summaries). Whether task performance and lifestyle logs are "consumer health data", and what the current effective dates and thresholds are, need counsel. Sources in drafting disagreed on exact dates for different sections, so do not rely on a date from this document. |
| Other state laws | Other states may have consumer health data provisions. Not reviewed or verified here. Comprehensive state privacy laws (California and others) may also apply. Counsel to list applicable laws by user location. |
| FTC | Unfair or deceptive practices and the Health Breach Notification Rule for non-HIPAA health apps. Not reviewed here. |
| HIPAA | Not expected to apply to a direct-to-consumer app that is not a covered entity or business associate. Counsel to confirm. |
| Medical-device status | FDA and EU MDR classification depends on intended use and claims. Needs regulatory counsel. No exemption is claimed. |

### 12.4 App stores

| Store | Checked fact | Action |
|---|---|---|
| Apple App Store Review Guidelines | 5.1.3 covers health, fitness and medical data: health data gathered through HealthKit and related sources may not be used for advertising, marketing or use-based data mining, and personal health information may not be stored in iCloud. Apps that conduct health-related human subject research need participant consent and approval from an independent ethics review board. 1.4.1: apps with health measurements must disclose data and methodology behind accuracy claims. (Checked on developer.apple.com, which may change.) | Re-read current guidelines before each submission. Keep claims within SCIENCE.md section 9. Do not store health data in iCloud. A research pilot inside the app needs ethics approval and consent flows. |
| Google Play | All apps must complete the Health apps declaration in Play Console, including apps without health features. Apps using Health Connect must declare data types, and must not be misleading in health and medical functionality. A privacy policy is required. (Checked via Google Play Console Help and Android developer pages, which may change.) | Complete the declaration. Re-check policy text at submission. |
| Both | Privacy nutrition label and Data safety form must match real behaviour, including SDKs (PostHog, Sentry, RevenueCat). | Audit every SDK before release. |

### 12.5 Other

- Consumer-protection and advertising law for claims (see SCIENCE.md section 9).
- Subscription and billing law (auto-renewal disclosures).
- Accessibility law.
- Data retention periods to be fixed by counsel and written in the policy.
- Breach notification process and contacts.

---

## 13. Open items

1. Decide hosting region and vendor list; sign DPAs.
2. Decide legal bases and consent wording per purpose; have it reviewed.
3. Decide retention periods (analytics, errors, consent, deletion records, backups).
4. Confirm AI provider terms (no training, retention).
5. Confirm Keychain/Keystore key behaviour on backup and restore.
6. Write the public privacy policy only after the above, and only after legal review.
