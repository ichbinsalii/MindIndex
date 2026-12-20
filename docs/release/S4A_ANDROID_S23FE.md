# S4-A: Android device pass on the owner's Samsung Galaxy S23 FE (D-063)

Android-only first pass of `DEVICE_VALIDATION_MATRIX.md`.
- **iOS** rows stay Pending (D-063). The iOS release still requires them.
- **Low-end Android (AND-2)** also stays Pending. The S23 FE is an upper-mid-range phone with a
  120 Hz display, so it fills slot AND-1 and cannot stand in for the low-end case that P0-1 requires.

Nothing here counts as evidence until it is run on the phone and recorded (§5).

## 1. Build the APK (owner, on any computer with Node and git; no Xcode needed)

The APK must be built with the **existing EAS project and its Android keystore**, so that it
installs over the app already on the phone and keeps its data. The keystore lives in the
owner's Expo account. Only an EAS build started by that account uses it.

```sh
git fetch origin claude/phase5-w1
git checkout origin/claude/phase5-w1
# The app must be the accepted checkpoint a09daa7 (D-062). This must print nothing:
git diff --stat a09daa7 HEAD -- src app.json eas.json package.json package-lock.json assets
git rev-parse --short HEAD  # record this commit
npm ci
eas() { npx eas-cli@latest "$@"; }
eas login                   # the account that owns project @ichbinsali/mindindex
eas build -p android --profile preview
```

**Check the credentials prompt.** EAS should report that it uses the remote Android credentials
(the existing keystore).
- If it offers to **generate a new keystore**, stop and do not accept. A new keystore makes the APK
  impossible to install over the existing app, so the in-place migration test would be lost.

**When the build finishes,** EAS prints a build page link and a QR code. That link is the
installation link. Record the build ID and the commit printed above.

**Version code.** The `preview` profile does not increment it. Android accepts an update with the
same or a higher version code from the same signer. If the installer refuses with a
version-downgrade message, record it and run `eas build:version:set -p android` (one above the
installed code), then rebuild.

**Large test kit** (not committed). Generate it in the same checkout:

```sh
WRITE_S4_KIT=1 npx jest tests/release/s4-kit.test.ts
```

Copy these files from `docs/release/s4-kit/` to the phone's Downloads folder, by USB, Quick Share
or Google Drive:
- `disclosure-small.json`;
- `no-exclusion.json`;
- `unsupported-outcome.json`;
- `disclosure-large.json`.

All four are synthetic.

## 2. Before installing: protect your real data

The phone holds real personal data. **Several later steps replace it.**

1. Open the current MindIndex. Go to Profile → Export raw data (JSON), and save the file **off the phone**
   (Drive or computer). Name it `own-before-s4.json`.
2. Take screenshots of Today and Trends. They are the before picture for the migration.
3. **Do not uninstall the app.** Uninstalling deletes the database and its key. The test is an
   in-place update.

## 3. Install the update

1. On the phone, open the EAS build link and download the APK.
2. If Android asks, allow the browser to install apps: Settings → Apps → (browser) → Install
   unknown apps → Allow.
3. Open the APK. The installer should say **Update**, not Install. If it says Install, the
   signature or package differs: stop and record it.
4. If Play Protect warns about an unknown developer, choose More details → Install anyway. This
   is expected for internal builds.

## 4. Test order

The order keeps real data safe: real-data checks first, then the synthetic kit, then your own
data restored. IDs refer to `DEVICE_VALIDATION_MATRIX.md`.

**Settings for the whole pass:**
- Settings → Display → Motion smoothness: note the setting (Adaptive by default) and keep it fixed.
- Brightness fixed, Do Not Disturb on, Power saving off, unless a step says otherwise.

### Phase A: the real-data upgrade

| Step | IDs | Do | Record |
|---|---|---|---|
| A1 | D1, real migration | Open the updated app. Wait for Today. Force-quit (Recents → swipe away), reopen. | Opens without a storage error. Is there a Today note? Screenshot Profile → Data checks, even if it says "No data checks yet". |
| A2 | Real migration | Compare Today and Trends with the before screenshots. | Sessions still listed; anything moved to "Kept, not scored" and why. Do not judge the scores: a recalculated reference can change them. |
| A3 | T1–T3 | `DEVICE_TIMING_PROTOCOL.md` steps 1–2: five full batteries about 10 minutes apart, same posture and hand. These become real data; only the first run of each day counts towards scores. | Afterwards Profile → Export raw data (JSON), saved as `s23fe-timing.json`. |
| A4 | T2 | Two more runs with Power saving on, one during a large download. | Does the result screen say the quality was reduced? Screenshots. |
| A5 | T4 | Start a task, switch to another app for 5 s, return. | Run shown as interrupted, not scored, no blaming copy. |
| A6 | T5 | Run a battery with haptics on; lock the phone during a task once. | Haptic on response; lock gives an interrupted run. |
| A7 | D9 | Export JSON and PDF; share to Files; start a second share and cancel it. | The saved files open; cancelling shows no error. |
| A8 | V3, V4 | Open Trends → Markers; export the PDF. | Consistency-check marker listed; PDF context line present (only if the migration labelled something). |
| A9 | Export | Profile → Export raw data (JSON) again, off the phone: `own-after-upgrade.json`. | This is the backup that is restored at the end. |

### Phase B: the synthetic kit (replaces the data on the phone)

| Step | IDs | Do | Record |
|---|---|---|---|
| B1 | D3, V1, V2 | Profile → Restore → `disclosure-small.json` → confirm. Screen-record from the tap (quick panel → Screen recorder). | Time from the tap to the done screen (C1). Today note text; Data checks shows "Backup restored", the replacement line, 4 not counted, the version note, reaction time recalculated. Screenshots in light and dark. |
| B2 | A1, A2 | TalkBack on (Settings → Accessibility → TalkBack). Swipe through the note and Data checks. | Reading order; both buttons named; dismiss reachable. TalkBack off. |
| B3 | D10 | Dismiss the note, force-quit, reopen. | No note; Data checks still lists the restore. |
| B4 | V2 (TR) | Profile → language Turkish; open Data checks. Switch back. | Screenshots. |
| B5 | D4 | Restore `no-exclusion.json`. | No Today note; Data checks lists the restore with 0 not counted. |
| B6 | D5 | Restore `unsupported-outcome.json`. | Message "This version of MindIndex cannot read some records…"; data and Data checks unchanged from B5. |
| B7 | C2, D7 | Restore `disclosure-large.json`, screen-recording. During "Restoring", try to switch to Today. | Time to the done screen; any "app isn't responding" dialog; no crash. |
| B8 | C3–C5 | Close the sheet; time until Today scrolls. Open Trends → All; time until it scrolls. Force-quit, reopen, time to Today. | Three times, from the recordings. |
| B9 | D6 | Restore `disclosure-small.json` and force-quit while "Restoring" shows. Reopen. | Either the large-kit data or the complete small kit, never a mix; the app opens. |
| B10 | V5 | Settings → Display → Font size and style: largest; Screen zoom: largest. Check Today, Data checks, Restore. Reset afterwards. | Clipping, overlap or unreachable buttons. Screenshots. |
| B11 | V6, A4 | Cold launch in light and dark mode; then Settings → Accessibility → Visibility enhancements → Remove animations on, cold launch. | Launch looks right; animations respect the setting. |
| B12 | D8 | Profile → Delete all data. | Sessions, logs and Data checks entries gone; the app still works. |

### Phase C: your own data back

| Step | IDs | Do | Record |
|---|---|---|---|
| C1 | D3 (real) | Restore `own-after-upgrade.json`. | Restored; any note; your history is back. Keep `own-before-s4.json` until everything is confirmed. |

D11 (Android backup flag) needs the Android SDK on a computer
(`apkanalyzer manifest print <apk>`). If that is not available, it stays Pending.

## 5. Reporting

Send back, for each step: the matrix IDs, Pass / Fail / Not run, the measured times and the
names of the screenshots or recordings.
- Recordings and screenshots of real data stay with you: send only what you are comfortable sharing.
- Give the phone details: model, Android and One UI version (Settings → About phone → Software
  information), the build ID and the commit.
- The results are then written into `docs/TESTING.md` ("Device validation (S4)") and the matrix.
  Steps not run stay Pending.

## Open finding during S4-A

**F-S4A-1 (2026-12-20):** Reaction Time is rejected with "The device couldn't keep stable timing."
on this phone. Do not repeat runs to obtain a pass. The cause is trial-level timing flags, pre-existing
since `score-1.0.1` (finding revision 1). Phone-only A/B: `S4A_FINDING_RT_TIMING.md` §8 D3. Timing validation is not passed.
