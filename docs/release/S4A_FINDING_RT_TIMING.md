# S4-A finding F-S4A-1: reaction time rejected for timing on the Galaxy S23 FE

**Status: Open, unresolved.** Timing validation has **not** passed on any device. No threshold,
rule or code has changed because of this finding. Matrix rows T1 and T3 are not passed
(`DEVICE_VALIDATION_MATRIX.md`).

## 1. Observation (owner report, 2026-12-20)

| Item | Reported |
|---|---|
| Device | Samsung Galaxy S23 FE (slot AND-1), owner's phone |
| Build | EAS `preview` APK per `S4A_ANDROID_S23FE.md`. The build commit was not reported. Expected: branch head `827096c`, app code identical to `a09daa7`. To be confirmed |
| Event 1 | Daily four-task assessment: Reaction Time rejected with "The device couldn't keep stable timing." |
| Event 2 | Standalone practice run (`single` mode): Reaction Time rejected with the same message |
| Other tasks | Sustained attention, working memory and symbol match completed |
| Not yet available | Session export, timing fields, trial flags, display settings, battery mode, temperature |

These two events are owner observations. No trial-level data has been read yet. Everything in
§3 below comes from the source code and stays a hypothesis until §4 produces data.

## 2. How the message arises (fact, from the code at `a09daa7`)

The message is the translation of the validity reason `timing_poor` (`en.ts`,
`result.invalidReason.timing_poor`). The result screen shows only the **first** reason
(`invalidReasons[0]`). Two separate paths put `timing_poor` first:

- **Path A, session quality.** `computeTimingReport` (`src/core/timing/frameStats.ts`) sorts the
  recorded frame intervals and takes their median. An interval counts as "long" when it is greater
  than 2 × that median. A long ratio above 0.15 gives `quality: 'poor'`. For `reaction_time` only,
  `poor` invalidates the session (`session-metrics.ts`, `computeSessionMetrics`).
- **Path B, per-trial flags plus attribution.** A trial is flagged `timing_unstable` when any of
  these holds (`runner.ts`, SCORING_SPEC "Unreliable onset", D-016):
  - (a) a long interval falls within about ±1.5 frames of onset (`longFrameNear`);
  - (b) the onset callback ran more than 50 ms after the stimulus was emitted;
  - (c) the response arrived before the onset callback.

  Flagged trials give no valid RT (`hasValidRt`). If fewer than 8 valid RTs remain, or fewer than
  60 % of trials, the run is invalid. When ≥ 25 % of scored trials are flagged, `timing_poor` is
  put first, even if the session quality is `good`.

**Only reaction time can fail this way.** For the other three tasks, `poor` quality only adds a
"Limited" tag. Their validity rules count trials and outcomes, not valid RTs. So "the other tasks
completed" is **not** evidence that timing was good during them. If they showed a "Limited" tag,
timing was `poor` there too.

## 3. Candidate origins (the five areas the owner named)

### 3.1 Measurement instrument and QC implementation: most likely (inference)

**Facts.**
- In React Native 0.88 the New Architecture is always on (`isNewArchEnabled(): Boolean = true` in
  the gradle plugin).
- There, `requestAnimationFrame` is **not** tied to a displayed frame.
  `ReactCommon/react/runtime/TimerManager.cpp` says it is "the same as setTimeout(0)". The callback
  receives `performance.now()` at the moment it runs, not the vsync time.
- On Android, a zero-delay timer is stored with an integer-millisecond target
  (`JavaTimerManager.createTimer`). It fires on the next Choreographer `doFrame` whose frame time is
  strictly later. The JS callback then runs after a hop from the UI thread to the JS thread.
- So the "frame monitor" in `useTaskRunner.ts` measures how regularly a UI→JS→native timer round
  trip completes, at frame granularity. It does not measure when frames reach the screen.
- The long-frame rule (2 × median) assumes one fixed refresh rate per session.
- Arithmetic: with a 120 Hz median of 8.33 ms, the threshold is 16.67 ms. One 60 Hz interval is
  also 16.67 ms. If measurement jitter is symmetric, roughly half of all 60 Hz intervals land above
  the threshold.

**Inference, not verified on this unit.**
- The S23 FE display is described publicly as adaptive between 60 and 120 Hz. Android lowers the
  rate when screen content is static. Reaction time is the task with long static waits (foreperiods).
- If the panel drops to 60 Hz for a share f of the time while 120 Hz intervals still form the
  median, the long ratio is about 30f / (120 − 60f). That exceeds 0.15 for f between about 0.46 and
  0.67. The result is session quality `poor` with no real stall (path A).
- The rule is also non-monotonic. If f rises above about 0.67, the median becomes 16.7 ms and the
  same device reads `good`.
- Path B: the per-trial check looks for a long interval at the very moment the JS thread renders
  the stimulus. The refresh rate also tends to rise when content changes. The stimulus render, or the
  60→120 Hz switch, can create the long interval that flags the trial (self-interference).

### 3.2 Frame scheduling: likely contributor (inference)

At 120 Hz the timer round trip must finish within 8.33 ms, half the 60 Hz budget, or the tick moves
to the next frame. The interval then doubles and is counted long. React renders on each stimulus,
response and feedback change on the same JS thread. Garbage collection or a background process has
the same effect. Integer-millisecond truncation in the Android timer adds a small extra chance of
missing a frame.

### 3.3 Stimulus timestamps: possible contributor (inference)

The onset is the time of the first timer callback after the commit (`useLayoutEffect` →
`requestAnimationFrame`), not the presentation time. The code comment "onset ≈ the frame on which
the stimulus is drawn" is weaker than stated. Rule (b) fires only for lags over 50 ms. That needs
several missed frames or a slow render, so (b) alone is less likely to flag ≥ 25 % of trials.

### 3.4 Touch timestamps: not a direct cause (inference)

Responses are timed with `performance.now()` when the JS handler runs, not with the native event
timestamp. This adds latency and jitter to every RT (a validity limitation already listed in
KNOWN_ISSUES). It can trigger `timing_poor` only through rule (c), when the response beats the onset
callback. That needs an onset delay longer than a human RT (about 200 ms), which is unlikely.

### 3.5 Clock consistency: unlikely (fact, Android path)

Frame timestamps, onset, response and foreperiod all use the same `performance.now()` clock. The
monitor's first `last` value comes from it too. No mixed clocks were found. iOS was not examined.

## 4. Phone-only diagnostic procedure (no computer)

Run this on the same APK. It is diagnostic only: **no result here counts as timing validation.**

**Preparation (once).**
1. Battery above 50 %, phone not warm, Power saving **off**, other apps closed, notifications
   silenced.
2. Enable Developer options: Settings → About phone → Software information → tap **Build number**
   seven times.
3. Settings → Developer options → turn on **Show refresh rate**, if your One UI version has it. A
   small number (60 or 120) appears in a corner.
4. Note the current Settings → Display → **Motion smoothness** setting (Adaptive or Standard).

**Runs.** Use Practice → Reaction Time each time. Practice runs do not enter your baseline.

| Run | Motion smoothness | Watch and note |
|---|---|---|
| R1 | Adaptive | The overlay **while waiting** for the stimulus, and whether it changes when the stimulus appears or you tap. Accepted or rejected, and the exact message |
| R2 | Standard (60 Hz) | Accepted or rejected |
| R3 | Standard (60 Hz) | Accepted or rejected (repeat) |
| R4 | Adaptive | Accepted or rejected (repeat) |
| R5 (optional) | Adaptive, Power saving **on** | Accepted or rejected. A rejection here is expected and belongs to T2 |

Also note whether the other three tasks in the daily run showed a **Limited** tag on the result
screen.

**Reading the result.**

| Pattern | Points to |
|---|---|
| Rejected on Adaptive (R1, R4), accepted on Standard (R2, R3); overlay switches 60↔120 | §3.1: refresh switching meets the fixed-rate long-frame rule |
| Rejected on Standard too | §3.2 or §3.3: JS-thread load or onset lag. Export values needed |
| Overlay stays at 120 during rejections | Weakens the refresh-switching explanation |
| Accepted everywhere this time | Intermittent: repeat later and note temperature and battery |
| Other tasks showed "Limited" | Their timing was also `poor`; consistent with a device-wide measurement effect |

A Standard-mode pass is **not** a workaround and does not validate timing. It only discriminates
between hypotheses.

**Optional, most informative: read the session values on the phone.**
1. Profile → Export my data. In the share sheet, choose a target that **saves the file on the phone**
   (for example a "Save to" or Files option). The file holds all your assessment data: avoid cloud
   uploads and messaging apps.
2. Open the file in any offline text viewer that can search. If it does not open, skip this part.
3. Search for `"reaction_time"`. Use `startedAtUtc` to find the run you want. In that session, read
   these values or take a screenshot of only these lines:
   - `invalidReasons` (the full list, not only the first);
   - `timing.frameIntervalMedianMs`, `timing.frameIntervalP95Ms`, `timing.longFrameRatio`,
     `timing.quality`;
   - `metrics.scored_trial_count`, `metrics.valid_trial_count`, `metrics.false_start_count`.

| Values | Points to |
|---|---|
| median ≈ 8.3, `longFrameRatio` > 0.15, `quality: "poor"` | Path A with a 120 Hz median: the §3.1 signature |
| median ≈ 16.7 and `quality: "poor"` | Intervals ≥ 33 ms: real JS-thread stalls (§3.2) |
| `quality` "good" or "fair", `invalidReasons` starts `timing_poor` then e.g. `too_few_valid_trials` | Path B: per-trial onset flags (§3.1 self-interference or §3.3) |
| `invalidReasons` includes `too_many_false_starts` | The timing message hides a different primary failure |

## 5. Candidate remedies (none authorised or implemented)

Each needs an owner decision. Each also needs a spec entry, and a SCORING_VERSION bump where
validity changes. Each must be re-validated, including T2 induced-load runs proving that real
stalls are still detected. **Relaxing 0.15, the 2× multiple, 50 ms or 25 % is not a remedy.**

1. **Measure display frames natively.** Use a UI-thread frame callback (for example Reanimated
   `useFrameCallback`, present at 4.7.1) or a native module that reports Choreographer frame times.
   Before use, verify which clock its timestamps share with `performance.now()`.
   `DEVICE_TIMING_PROTOCOL.md` already names this route.
2. **Make the long-frame rule refresh-aware.** Judge each interval against the refresh period in
   effect, not one session median. This changes what "poor" means, so it is a QC redefinition
   needing specification and validation, not a looser threshold.
3. **Native touch timestamps** for responses, after their clock base is verified.
4. **Release-visible timing details** for a rejected reaction-time run (the §4 values on the result
   screen). This would make phone-only diagnosis practical. It needs a new APK.

## 6. Gaps this finding exposes

- `DEVICE_TIMING_PROTOCOL.md` does not address adaptive refresh. Its device table lists 60/90 Hz
  Android, and its pass row expects one stable median.
- Even a passing T1 run with the current instrument would show the regularity of the JS timer loop,
  not display timing. The T1 pass criteria need review together with remedy 1.
- KNOWN_ISSUES "Timing" described onset as "first animation frame after React commit". In RN 0.88
  it is the first zero-delay timer callback after the commit (corrected there).
