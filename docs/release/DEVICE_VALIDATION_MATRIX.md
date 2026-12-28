# S4 device-validation matrix (P0-1; D-056, D-059, D-062)

This matrix is the plan for the physical-device pass. **Every check is Pending until someone runs
it on a physical phone and records the evidence.**
- Results from the web preview, an iOS simulator, an Android emulator or Node/V8 are **never**
  device evidence. They may appear only in §6, labelled as references.
- A check that cannot be run stays **Pending**, with the reason. No result is written without a run.
- Release blockers stay in force until the matching checks pass (KNOWN_ISSUES, D-059, D-060).

Related protocols, not repeated here: `DEVICE_TIMING_PROTOCOL.md` (timing criteria) and
`ACCESSIBILITY_AUDIT.md` § "Device checks still required".

## 1. Devices

| Slot | Class | Why | Device, OS (fill in) |
|---|---|---|---|
| iOS-1 | Recent iPhone, 120 Hz | Variable refresh path, current iOS | Pending; deferred by D-063 (no Xcode access); required before an iOS release |
| iOS-2 | Older iPhone, 60 Hz | Slower CPU, baseline iOS | Pending; deferred by D-063 |
| AND-1 | Mid-range Android, 60/90 Hz | Most common Android class | Samsung Galaxy S23 FE (owner), 120 Hz, upper mid-range; S4-A, `S4A_ANDROID_S23FE.md`; in progress. Open finding F-S4A-1 (reaction time rejected for timing, `S4A_FINDING_RT_TIMING.md`) |
| AND-2 | Low-end Android | Worst case for timing and computation cost | Pending |

P0-1 requires at least one iPhone and one low-end Android. S4-A (D-063) covers AND-1 only. The
S23 FE is not a low-end device, so AND-2 and both iOS slots stay Pending and P0-1 is not
complete after S4-A.

## 2. Builds (reproducible)

Record the commit SHA of every build in the results.

**Android (physical device).**
1. `eas build -p android --profile preview` gives an APK with bundled JavaScript (`docs/release/BUILD.md`).
2. Install it from the download link, or with `adb install <file>.apk`.
3. Release-mode JavaScript is required: never use Metro debug builds for timing or cost checks.

**iOS (physical device).** The `preview` profile builds for the **simulator only**
(`eas.json`: `"ios": { "simulator": true }`), so it cannot be installed on an iPhone. Options:
- (a) A local Release build from Xcode on a Mac, onto a connected iPhone signed with the owner's
  Apple ID: `npx expo run:ios --device --configuration Release`. Check the flags with
  `npx expo run:ios --help` first. Personal-team signing has Apple's own limits (the app expires
  after a few days).
- (b) A TestFlight build (`production` profile; paid Apple Developer membership; `BUILD.md`).

Which option to use is the owner's choice. Until one is available, every iOS row stays Pending.

**Test data.** Use disposable data only.
- Never clear a real user's key or database.
- The S4 kit (`docs/release/s4-kit/`) is synthetic. It is generated and checked by `tests/release/s4-kit.test.ts`:
  - `disclosure-small.json`: 140 sessions over 40 days. Four reaction-time sessions carry a scoring version this app cannot check, so restoring it produces a disclosure with a recalculated reference.
  - `no-exclusion.json`: the same data, nothing excluded. Restoring it must produce no Today note.
  - `unsupported-outcome.json`: the clean kit with one unreadable trial outcome. It must be refused as `unsupported_records`, with nothing changed (row D5).
  - `disclosure-large.json`: 1,260 sessions over 360 days. It is not committed; generate it with `WRITE_S4_KIT=1 npx jest tests/release/s4-kit.test.ts`.
- Move the files to the phone with AirDrop, the Files app, or `adb push <file> /sdcard/Download/`.

**Older build for the upgrade path (D2).** Build `49d6ddf` (schema 7, before the consistency check) as described above.

## 3. Matrix

Status values: **Pending**, **Pass**, **Fail**, **Not applicable** (with reason). Evidence means
screenshots, screen recordings or exported JSON, named `<slot>-<id>-<yyyymmdd>.<ext>` and kept
outside the repository unless they contain synthetic data only.

### T: timing and interruption (PSY-4)

| ID | Check | Steps | Pass | Evidence | Status |
|---|---|---|---|---|---|
| T1 | Frame timing, normal | `DEVICE_TIMING_PROTOCOL.md`, procedure 1–2 | Its table: median interval ≈ refresh; `longFrameRatio` ≤ 0.05 in ≥ 4 of 5 runs; `timing_unstable` ≤ 5 % | Export JSON (Profile → export); read the fields listed in the timing protocol. The `/dev/timing` screen exists only in development builds, which are not valid for timing | **Not passed.** AND-1: open finding F-S4A-1 (revision 1): session quality `good`, but trial-level `timing_unstable` flags invalidate all four reaction-time sessions. The monitor measures a JS timer loop, not displayed frames. Prospective ground-truth criteria AC1–AC6 (external 240 fps video; revised 2026-12-21; provisional engineering tolerances) are in `S4A_FINDING_RT_TIMING.md` §8, awaiting owner approval (D-064). R1 done and accepted as diagnostic only (finding §10: criterion (b) excluded on 141 of 159 flagged trials, (a) confirmed on 22). Criteria revision 3 (§8, no threshold changed) and R2-S for attention and working memory (§8.3) await approval. **R2 and R2-S deferred (D-065, 2026-12-21): not a waiver; release blocker stays.** Other slots Pending |
| T2 | Degraded conditions detected | Same protocol, step 3 (Low Power, download) | Quality drops and the result screen says so | Screenshots + export | Pending |
| T3 | Within-device RT spread | 5 normal runs, one rested person | Reaction median spread ≤ 40 ms | Export | **Not passed.** AND-1: blocked by F-S4A-1 (rejected runs give no median); its ground-truth measurement is deferred (D-065). Reaction `1.1.0` (D-080): five runs in the `diagnosis` build stayed within 40 ms on 2026-12-28 (`RT_TIMING_DIAGNOSIS.md` §7); not read from an export, so this row is unchanged. Other slots Pending |
| T4 | Interruption mid-trial | Start a task; switch app for 5 s; return | Run marked interrupted, not scored, no penalty copy | Screen recording | Pending |
| T5 | Haptics and AppState | Run a battery with haptics on; lock the phone mid-task | Haptic on response; lock → interrupted | Notes | Pending |

### D: native database and backup (ARC-2, ARC-4, ARC-11, P1-5, F-13)

| ID | Check | Steps | Pass | Evidence | Status |
|---|---|---|---|---|---|
| D1 | Encrypted database opens | Fresh install; onboarding; one battery; force-quit; reopen | Data present after cold start; no storage error | Notes | Pending |
| D2 | Upgrade 7 → 9 with the attributed notice | Install the `49d6ddf` build; restore `disclosure-small.json` there (expected to be accepted, since the old import did not check consistency; not verified against that build; if it refuses, record the message and stop); install the current build over it; open Today | Today note appears; Data checks shows "Check after an app update", 4 not counted (version), reaction time recalculated; nothing deleted | Screenshots | Pending |
| D3 | Restore notice | Current build: restore `disclosure-small.json` | Restore succeeds; Today note; Data checks shows "Backup restored", the replacement line, 4 not counted, version note | Screenshots | Pending |
| D4 | No note without exclusions | Restore `no-exclusion.json` | No Today note; Data checks lists the restore with 0 not counted | Screenshot | Pending |
| D5 | Rejected file leaves data unchanged | Restore `unsupported-outcome.json` | "This version of MindIndex cannot read some records…"; data and notes unchanged | Screenshots before/after | Pending |
| D6 | Interrupted restore | Restore the large kit; force-quit during "Restoring" | On reopen: either the old data or the complete backup, never a mix; the app opens | Notes + screenshots | Pending |
| D7 | Reads during restore (ARC-11) | During a large restore, watch Today/Trends if reachable | No crash; after completion all screens show the restored data | Screen recording | Pending |
| D8 | Delete-all | Profile → delete all data | Sessions, logs and Data checks entries gone; app usable | Screenshots | Pending |
| D9 | Export and share timing (ARC-4) | Export JSON and PDF; share to Files, then cancel a second share | The receiving app has a complete file; cancel leaves no error | Notes | Pending |
| D10 | Dismissal survives restart (A10) | Dismiss the note; force-quit; reopen | No note; Data checks still lists the entry | Screenshots | Pending |
| D11 | Android backup flag (P1-5) | `apkanalyzer manifest print <apk>` or `aapt dump xmltree <apk> AndroidManifest.xml` | `allowBackup` value recorded for the owner's device-transfer decision. Also record `fullBackupContent`, `dataExtractionRules` and the requested permissions: the config expects only shared preferences, without SecureStore, in backups, and three unused permissions (`SECURITY_HARDENING_PLAN.md` H-11, H-12) | Command output | Pending |

### C: disclosure computation cost

The summary runs on the JavaScript thread: two full analytics builds. In Node/V8 the cost grows
faster than linearly with history length (§6). Hermes on a phone is expected to be slower. These
rows measure it.

| ID | Check | Steps | Pass (provisional; the owner may change it) | Evidence | Status |
|---|---|---|---|---|---|
| C1 | Restore to "done", small kit | Screen-record; tap Confirm on `disclosure-small.json` | Time from the tap to the done screen recorded; no system "not responding" dialog | Recording; frame count | Pending |
| C2 | Restore to "done", large kit | Same with `disclosure-large.json` | Time recorded; no "not responding" dialog (Android shows one after about 5 s of blocked input) | Recording | Pending |
| C3 | First Today after the large restore | Close the restore sheet; time until Today is interactive | Time recorded; scrolling works | Recording | Pending |
| C4 | Trends with a year of data | Open Trends after the large restore; switch to "All" | Time recorded; scrolling and scrubbing work | Recording | Pending |
| C5 | Steady state | Force-quit, reopen with the large dataset, open Today | Time to interactive recorded | Recording | Pending |

### V: visual appearance

| ID | Check | Steps | Pass | Evidence | Status |
|---|---|---|---|---|---|
| V1 | Today note | After D3, light and dark appearance | Quiet styling, no warning colour, buttons ≥ 44 pt, nothing clipped | Screenshots | Pending |
| V2 | Data checks screen, EN and TR | Open from the note, Profile and Trends | All lines readable; title, close action and dismiss visible | Screenshots | Pending |
| V3 | Trends markers | After D3 | "Backup restored" and "Consistency check introduced" markers listed | Screenshot | Pending |
| V4 | PDF report | Export the PDF after D3 | Context line with the restore date | PDF | Pending |
| V5 | Compact phone, largest text | Largest Dynamic Type / Android font and display size | No overlap or unreachable action on Today, Data checks, Restore | Screenshots | Pending |
| V6 | Launch and safe area | Cold launch, light and dark, Reduce Motion on and off | Matches `TESTING.md` launch checks | Recording | Pending |

### A: accessibility

| ID | Check | Steps | Pass | Evidence | Status |
|---|---|---|---|---|---|
| A1 | Screen reader, note | VoiceOver / TalkBack on Today after D3 | Note text read once, both buttons named, order text → buttons | Notes | Pending |
| A2 | Screen reader, Data checks | Swipe through the screen | Each entry's lines read in order; dismiss named; close reachable | Notes | Pending |
| A3 | Rest of the app | `ACCESSIBILITY_AUDIT.md` device checks | As listed there | Notes | Pending |
| A4 | Reduce Motion | Enable before launch | No animated transitions that ignore it | Notes | Pending |

## 4. Recording results

- Write results into `docs/TESTING.md`, section "Device validation (S4)". For each run, give:
  - the slot, device model and OS version;
  - the build commit and date;
  - each matrix ID with its status and the names of the evidence files.
- Update this file's Status column only from such a record.
- A failure goes to KNOWN_ISSUES with its ID. A timing failure follows "If a check fails" in
  `DEVICE_TIMING_PROTOCOL.md`.

## 5. Out of scope for S4

Scoring changes, new assessments, simulations, research data collection and merges are out of scope.
The one approved optimisation of analytics is described in §6; any other needs the owner.

## 6. Reference measurements (not device evidence)

Node 22 (V8, JIT) inside Jest, on the 4-core development container, 2026-12-20. These
numbers only show how the cost scales; a phone running Hermes will differ.

| Data | Sessions | `buildAnalytics` | Disclosure summary (2 builds + diff) | `parseExport` |
|---|---|---|---|---|
| 90 days | 315 | 159 ms | — | — |
| 180 days | 630 | 524 ms | — | — |
| 360 days | 1,260 | 1,178 ms | 2,791 ms (median of 5) | 176 ms |
| Small kit, 40 days | 140 | — | 149 ms | 22 ms |

**Finding (pre-existing, recorded for the owner).**
- *What was measured.* Doubling the history roughly triples `buildAnalytics`.
- *Inference from the code, not measured on a device:* for each scored day it rebuilds the baseline from all earlier days, which is quadratic per task.
- *Exposure.* This runs on the JavaScript thread whenever analytics are recomputed, for every user with a long history. It is not caused by the disclosure; the disclosure runs it twice, once per event.
- *What remains open.* C2–C5 will show whether it matters on a phone.
- *Possible fix.* An incremental baseline would not change any score. It would still touch the scoring path, so it needs owner authorisation and equivalence tests (goldens, r0/r1) before any change.

**Built as D-071 (2026-12-22)** in `referencesBeforeEachDay`, with the same order guard. The trial
below was made before that, on another branch.

**Trial of a fix, 2026-12-22 (in a copy outside the repository).** Same kind of
container, Node in Jest, median of 7 runs, sample histories marked as personal records.

| Data | Sessions | Before D-067 (`294d84a`) | Now (`bfca7ef`) | With the trial fix |
|---|---|---|---|---|
| 30 days | 96 | 31 ms | 31 ms | 15 ms |
| 90 days | 280 | 155 ms | 159 ms | 21 ms |
| 180 days | 604 | 434 ms | 462 ms | 23 ms |
| 360 days | 1,240 | 1,175 ms (1,049–1,398) | 1,321 ms (1,173–1,545) | 36 ms |
| 720 days | 2,372 | 4,062 ms | 3,545 ms | 66 ms |

- The simplification made no measurable difference: the ranges of the two versions overlap.
- The fix is in `buildAnalytics.ts` only; no scoring function changes. An established reference is
  frozen by definition, so later days can reuse it instead of building it again:

  ```ts
  const inOrder = points.every((p, i) => i === 0 || points[i - 1]!.localDate < p.localDate);
  let frozen: BaselineResult | null = null;
  const dailyScores = points.map((p, i) => {
    const b: BaselineResult = frozen ?? computeTaskBaseline(id, inOrder ? points.slice(0, i) : points.filter((q) => q.localDate < p.localDate), cfg);
    if (inOrder && b.status === 'established') frozen = b;
    // … unchanged
  ```

  Without `inOrder` it would be wrong: a clock that was set back can put an earlier session behind a
  later day. Such histories keep the present path.
- **Equality.** The whole output was identical for 1,500 generated histories (5–90 days; limited,
  invalid, unchecked and second-phone runs, shifted dates, recalibration, learning trends; 2,134 task
  histories out of order) and for samples up to 400 days. The test fails when the order guard is
  removed or a provisional reference is reused. The pinned digests and the r0 and r1 evaluations pass.
- **Not shown:** the gain on a phone.
- **Built on 2026-12-23** after the owner's approval, with
  `tests/unit/analytics/frozen-baseline.test.ts` as the lasting equality test.
