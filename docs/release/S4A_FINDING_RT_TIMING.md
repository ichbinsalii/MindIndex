# S4-A finding F-S4A-1: trial-level timing flags invalidate reaction time (Galaxy S23 FE)

**Status: open; a measurement-reliability finding that predates schema 9.**

- **Not a schema-9 regression.** The timing logic has not changed since `score-1.0.1`
  (commit `a91f12c`, 2026-12-14). `runner.ts`, `useTaskRunner.ts`, `frameStats.ts` and the task
  modules have since received only export removals (`d22257d`). Invalid sessions also occur
  under `score-1.6.0`.
- **No timing validation has passed** on any device.
- **Nothing that affects results has changed:** no threshold, scoring rule, historical record or
  app behaviour. Matrix checks T1 and T3 are not passed. The owner's decision on what may be done
  next is D-064.

| Rev. | Basis | Result |
|---|---|---|
| 0 | Owner symptom report; code reading | Hypothesis: session quality (path A) fails through 60/120 Hz switching |
| 1 | Owner's raw-export analysis | Rev. 0 refuted for the two latest sessions, which have quality `good`. Mechanism: trial-level flags (path B) |
| 2 | D-064: D1 tool, C4, C1 feasibility | Two rev. 1 claims withdrawn (§5). Identifiability of D1 established on synthetic data. **D1 has not yet run on owner data: the export has not been provided to this session.** Prospective acceptance criteria defined (§8) |
| 2.1 | D-064 provisionally accepted (2026-12-21); owner review of the criteria | §8 revised: estimands for bias, absolute error, dispersion and tails; between-mode and between-run estimands; flag false positives and negatives with a sparse-data rule; reproducible load conditions; clock domain separated from dispatch latency; video reference uncertainty. Thresholds are provisional engineering tolerances. Still awaiting approval |
| 2.2 | R1: D1 on the owner's export (2026-12-21) | No impossible estimates. (b) excluded on 141 of 159 flagged trials; (a) proven on 22. Two patterns: a near-threshold "long" rule at the ≈ 120 Hz loop (attention, working memory) and long intervals locked to the reaction-time onset at ≈ 60 Hz. Whether the flags are right is still open: R2 (§10) |

## 1. Evidence (owner's export analysis, reported 2026-12-20)

**Reaction time sessions.**

| Session (local date) | Scorer | Valid trials | Frame median / P95 (ms) | Long-frame ratio | Quality |
|---|---|---|---|---|---|
| Dec 18 | `score-1.6.0` | 8 / 15 | not reported | not reported | not reported |
| Dec 19 | `score-1.6.0` | 3 / 15 | not reported | not reported | not reported |
| Dec 21, daily | `score-1.7.0` | 7 / 15 | 15.56 / 18.23 | 0.006 | good |
| Dec 21, single | `score-1.7.0` | 8 / 20 | 15.66 / 18.25 | 0.007 | good |

**Sustained attention.** The latest session completed with `valid_trial_count` 11 of 60. Its timing
fields were not reported.

**Not stored** (so no export can supply them):
- which criterion flagged a trial;
- the frame-interval series;
- the emission time of each stimulus;
- the display refresh rate.

## 2. Exact conditions for `timing_unstable` (fact, code)

`median` is the median of the last 120 monitor intervals. At the reported 15.6 ms median, "long"
means more than about 31 ms.

| | Condition | Notes |
|---|---|---|
| (a) | A monitor interval longer than 2 × `median` ends within 1.5 × max(`median`, 8 ms) plus its own length of the onset timestamp | At 60 Hz one missed vsync (33.3 ms) qualifies; at 120 Hz about four are needed. Sensitivity therefore depends on the refresh rate in effect |
| (b) | Onset timestamp more than 50 ms after emission | Cannot fire when (c) applies: the onset callback returns early once a response is in |
| (c) | Response handled before the onset callback | Onset falls back to the emission time |

**Session quality is a different estimand** (fact): it is the share of *all* intervals above
2 × the session median, with `poor` above 0.15.
- It is diluted by idle intervals, while (a) samples the stimulus event. `good` quality with flagged
  trials is therefore not a contradiction.
- Session quality ignores the share of flagged trials when a session is otherwise valid. C3, which
  would address this, is not authorised.

**What the monitor is** (fact):
- In React Native 0.88, `requestAnimationFrame` is a zero-delay timer (`TimerManager.cpp`).
- On Android it fires on a Choreographer frame, and the timestamp is taken by `performance.now()`
  when the JS callback runs.
- The monitor is therefore a UI→JS timer loop at frame granularity. It does not observe drawing or
  display.

## 3. D1: seed-based reconstruction and its identifiability

**Tool.** `tests/release/d1/reconstructOnsets.ts`, run by `tests/release/d1-onset-reconstruction.test.ts`.
- The tool only reads stored trials.
- Owner data is used only on request: `D1_EXPORT=<file>`. The export and any report stay outside
  the repository.

**Model** (runner, scored phase):
- the next trial starts at the end of the previous one, the anchor A;
- emission E = A + intended foreperiod + d1, where d1 is the lateness of the foreperiod timer;
- onset O = E + d2.

The stored record gives O. It gives A exactly when the previous trial was answered.

- **Estimate.** est = O − (A + intended foreperiod) = d1 + d2. When A is a timer (no answer, or the
  feedback after a false start), its lateness is added. Every term is ≥ 0, so est is an **upper
  bound on d2**, the quantity criterion (b) compares with 50 ms.
- **Intended foreperiods** come from the stored seed and mode (`buildPlan`). For attention and
  working memory the rebuilt stimulus sequence must match the stored one, or the session is
  rejected (`plan_mismatch`). The version must match (`version_mismatch`).

**What D1 can recover.** Each item was verified by injecting known delays into the real `TaskRunner`;
ten tests pass. Three deliberate mutations of the tool each make tests fail.

| Recoverable | Condition |
|---|---|
| Actual minus intended time from anchor to onset timestamp (d1 + d2), exactly | Previous trial answered |
| The same plus the lateness of the anchor timer (an upper bound) | Previous trial unanswered, or a false start |
| "(b) did not fire" | est ≤ 51 ms (50 ms + 1 ms tolerance) |
| "only (a) remains" | Flagged, unanswered, and (b) excluded |
| Reconstruction failure | Any estimate below −1 ms is impossible under the model |

**What D1 cannot recover (identifiability limits).**
1. **A late waiting timer (d1) and a late onset (d2) look the same.** A synthetic test runs
   d1 = 60, d2 = 0 against d1 = 0, d2 = 60. Only the second trips (b), yet the stored onsets and
   the estimates are identical. Above 51 ms, (b) is "possible", never proven.
2. **(a) can never be confirmed or excluded directly**, because the frame series is not stored. On
   an answered flagged trial, (a) and (c) both remain possible.
3. **The first scored trial is not identifiable.** Its anchor is the phase start, which is not
   stored.
4. **For reaction time, a wrong plan is detected only indirectly.** All stimuli are identical, so the
   stimulus check is empty. A wrong plan shows up only through impossible negative estimates
   (verified in a test). The task code and RNG have been unchanged since 2026-12-14.
5. **Nothing in D1 relates any of these times to the physical presentation of the stimulus**, or
   to the physical touch.

## 4. The attention session (49 of 60 trials flagged)

**Accuracy metrics do not depend on the flags** (fact, code).
- Every task's `classify` ignores flags.
- The runner uses the flag to change an outcome only for reaction time, where a fast response on a
  flagged trial is not made a false start.
- Omission, commission and d′ (attention) and hit rate, false-alarm rate, accuracy and d′ (working
  memory) are identical whether or not a trial is flagged. Only the RT-derived secondary metrics
  lose the flagged trials. In this session they rest on at most 11 trials.

**Accuracy metrics still depend on timing** (stated as a limitation, not resolved).
- The response window (attention 800 ms, working memory 2000 ms) is timed from the onset callback.
  So is the working-memory letter's 500 ms visibility.
- If the physical presentation P comes later than the onset timestamp O, the effective window
  shrinks by P − O. Responses then shift from hit to miss near the window end.
- The size of P − O is unknown (§6), so the flags' invariance does not establish that accuracy is
  measured correctly.
- D1 counts responses within 50 ms of the window end, which shows how many trials such a shift
  could touch.

**How D1 can apply to this session.**
- The 12 no-go trials and any misses are unanswered, so only (a) or (b) can have flagged them. D1
  can prove (a) on those with est ≤ 51 ms.
- A correction to rev. 1: a single long interval normally flags at most one trial, because onsets
  are at least 500 ms apart. A stall of several hundred milliseconds could span two onsets.
  Without the attention session's timing fields, 49 flags cannot yet be attributed.

## 5. Rev. 1 claims withdrawn

1. *"Delays before the onset timestamp are already contained in it, so they do not bias RT."*
   This is **withdrawn as unproven**.
   - The onset timestamp O is taken in JS after the commit, on the next timer tick. P is when the
     panel shows the stimulus. P comes after the UI-thread mount, the render thread, composition and
     scan-out.
   - O − P is unknown in sign and size. A late commit may also change it, for example by missing a
     UI frame.
   - Whether (a) and (b) protect anything is an empirical question (§8).
2. *"C1 measures what the flag claims."* This is **withdrawn**. A UI-thread frame callback is not
   display presentation (§6).

## 6. C1 technical feasibility (investigation only; nothing implemented)

| Topic | Finding | Basis |
|---|---|---|
| `performance.now()` clock | `std::chrono::steady_clock`, "duration from system boot" (`NativePerformance.cpp`, `primitives.h`) | Fact, source |
| Native touch timestamp | `nativeEvent.timestamp` = `MotionEvent.getEventTime()` (`TouchEvent.kt`), documented as the `SystemClock.uptimeMillis` base (`Event.kt`); integer milliseconds | Fact, source |
| Same clock domain? | Both are expected to be `CLOCK_MONOTONIC` on Android, but this is not established. It must be measured on the device (AC5). Resolution is 1 ms; the touch panel's scan latency is unknown and not removed | Inference; device check needed |
| Event-dispatch latency | Responses are timed when the JS `onTouchStart` handler runs. That includes input dispatch, the UI→JS hop and any JS-thread backlog, so it grows under load. A native timestamp would remove everything after the input event's creation | Fact (path); size unknown |
| Reanimated `useFrameCallback` | Its timestamp is Choreographer `frameTimeNanos` / 1e6 (`NodesManager.kt`): the vsync that starts a UI-thread frame. It is **not** presentation, and it does not say which frame contains a given Fabric mount | Fact, source |
| Display presentation | No presentation time or refresh rate is exposed to JS by RN core or the installed Expo modules. RN's `FrameMetrics` observer is dev-tools only (`FrameTimingsObserver.kt`). Android platform presentation APIs were not verified here (docs host not reachable) | Fact (search); platform APIs unverified |
| Refresh-rate variability | Not observable in-app without native code. The flag's sensitivity varies with it (§2) | Fact |

**Conclusion.** No timestamp available in the app is physical presentation. A replacement onset
timestamp would still be a proxy. It can be accepted only against external ground truth. The one
change that is low in risk and small in scope is the native touch timestamp. It is still subject to
AC5, and it addresses only the response side.

## 7. C4 (done, documentation only)

- `valid_trial_count` is documented as an RT-clean count in SCORING_SPEC §2 item 5 and in the
  `MetricKey` comment. It decides no validity rule. The name is kept for format compatibility.
- No scoring change.

## 8. Prospective acceptance criteria (revision 2, awaiting owner approval)

The criteria were set before any data, and revised at the owner's review of D-064 (2026-12-21).
They apply to R2, which measures the **current** pipeline, and unchanged to any later replacement.

**Status of the thresholds.** Every number below is a **provisional engineering tolerance**, not a
validated psychometric standard. They are chosen for MindIndex's use: comparing one person's session
median RT on one device with that person's own baseline. Constant bias cancels in that comparison;
three things do not:
- dispersion, which adds noise to each session median;
- bias that shifts between sessions, runs or display modes, which reads as a change in performance;
- tail errors, which move trials across the fixed 100 ms and 500 ms limits.

The reference point is T3's within-device spread of ≤ 40 ms over five runs for a rested person. That
is itself a provisional assumption, roughly an SD of 17 ms. A measurement error with SD 10 ms adds
about 1.25 × 10 / √15 ≈ 3 ms of SD to a 15-trial median, under 5 % of that variance.

### 8.1 Reference: 240 fps video and its uncertainty

**Set-up.**
- A second device films the S23 FE screen and fingertip at a native 240 fps. Confirm that the
  whole clip is high frame rate (some phones record only a middle segment in slow motion). Do not
  use interpolated "super slow-mo" modes.
- Film from the side at a low angle (about 10–20° to the screen plane), so the gap between fingertip
  and glass is visible.
- Tap on the stimulus itself (the response surface covers it).

| Source | Treatment |
|---|---|
| Temporal resolution | Frame period 4.17 ms. Each endpoint is the first frame showing the event. The RT difference then has a triangular quantization error within ±4.17 ms (SD ≈ 1.7 ms) |
| Frame-rate accuracy | Calibrate per clip: count video frames between the first and last stimulus onsets and compare with the stored `onsetMs` difference (about 50 s). Use the measured rate when it differs from 240 by more than 0.5 %. App onset jitter of tens of ms over 50 s is under 0.1 % |
| Rolling shutter | Camera rows are read at different times (readout ≤ one frame period, unknown). Orient the camera so the stimulus and the touch point fall on the **same image rows**. With fixed geometry any residual is a constant offset (bias), not dispersion |
| Display scan-out | The panel updates top to bottom over one refresh period, so the stimulus position fixes a constant offset. It differs between 60 and 120 Hz; that difference is real user-facing timing and belongs to the between-mode estimand (AC2) |
| Stimulus-frame ambiguity | Operational definition: the first frame in which the stimulus centre is visibly lit. Partial frames from camera–display beating can shift this by one frame |
| Contact-frame ambiguity | Operational definition: the first frame with no visible gap between fingertip and glass. The capacitive panel may detect a finger slightly before visible contact; this enters the bias |
| Coding repeatability | Re-code a random 25 % of trials (at least 20) blind, in shuffled order, at least 24 h later. Required: both endpoints within ±1 frame in ≥ 90 % of re-coded trials. Trials whose codings differ by more than 2 frames are unreadable. If more than 10 % of trials are unreadable, the measurement is **inconclusive**, not passed |
| Reference error σ_ref | Estimated from quantization plus the re-coding differences, expected 2–4 ms. Both the observed SD(e) and √(SD(e)² − σ_ref²) are reported. Pass and fail use the **observed** value, which is conservative |

**Definitions.**
- RT_v = (contact frame − stimulus frame) / measured fps.
- e = stored `rtMs` − RT_v. e combines response-side and onset-side errors.
- Included: scored hits with a readable video. Not included: false starts and misses (reported).

**Inference rule for every criterion.** Estimate with a 90 % percentile-bootstrap interval: 2,000
resamples of trials within runs, fixed seed.
- **Pass**: the whole interval is inside the tolerance.
- **Fail**: the point estimate is outside it.
- Otherwise **inconclusive**. Inconclusive is never treated as a pass.

**Design.**
- Release APK at a recorded commit, battery 50–80 %, no overheating warning.
- Normal condition: Motion smoothness Adaptive and Standard, two practice reaction-time runs each in
  `single` mode (20 trials, so 40 per mode), runs at least 10 minutes apart.
- Load conditions: §AC4.
- About 120 trials in total. This is kept small on purpose, because coding is manual frame-stepping.

### 8.2 Criteria

**AC1. Accuracy of the measurement** (normal condition, per display mode).

| Quantity | Estimand | Tolerance |
|---|---|---|
| Signed bias | B = median(e) | \|B\| ≤ 100 ms. Constant bias cancels within person; this bound catches a malfunctioning pipeline and keeps reported RT interpretable as task time plus modest latency |
| Absolute error | P95 of \|e\| | ≤ 110 ms. Deliberately stricter than the bias and tail bounds together (which would allow about 125 ms): a bias near 100 ms passes only with a small spread, so a low SD cannot hide a large systematic error |
| Dispersion | Robust SD = 1.4826 × MAD(e), and the ordinary SD(e) | Robust SD ≤ 10 ms and SD ≤ 12 ms (the ordinary SD also reacts to tails). Justified above: < 5 % of the T3 variance |
| Tails | Share of trials with \|e − B\| > 25 ms; the largest \|e − B\| | ≤ 5 % of trials; every trial with \|e − B\| > 50 ms is flagged `timing_unstable` (links to AC3). 25 ms is about six video frames, well above reference uncertainty |

**AC2. Stability** (estimands defined explicitly).
- **Between-mode:** Δ_mode = B(Standard) − B(Adaptive), each mode pooled over its runs.
  Tolerance |Δ_mode| ≤ 10 ms, a quarter of T3's spread. Rationale: the display mode can change
  between days without the person noticing, and a shift would be read as a performance change.
  Expected precision with 40 trials per mode and SD 10 ms: SE ≈ 2.8 ms.
- **Between-run:** within each mode, R_run = |B(run 1) − B(run 2)|. Tolerance ≤ 15 ms.
  - With 20 trials per run and SD 10 ms, noise alone gives SE ≈ 4 ms for the difference, so 15 ms
    leaves room for noise while catching drift.
  - With only two runs, a drift below about 10 ms cannot be detected. This is stated as a limit of
    the design.

**AC3. Flag validity**, using absolute measurement error.
- The trial error is |e − B| for the trial's mode. Constant bias is excluded because it cannot harm a
  within-person comparison. |e| is reported as well.
- A trial is **erroneous** when |e − B| > 20 ms: about five video frames, twice the dispersion
  tolerance, and beyond reference uncertainty.
- **False negative** (erroneous, not flagged): it enters RT statistics. Requirement: erroneous
  trials ≤ 5 % of **unflagged** trials.
- **False positive** (flagged, not erroneous): it removes a good trial. Requirement: at least 50 %
  of flagged trials are erroneous (precision), and no more than 10 % of trials are flagged under
  normal conditions. The current ~50 % flag rate would fail this unless half of those trials really
  are in error.
- **Sparse data:**
  - Precision is evaluable only with ≥ 10 flagged trials, and the false-negative rate only with
    ≥ 10 unflagged trials.
  - Sensitivity (flagged among erroneous) is reported only with ≥ 10 erroneous trials, pooled
    across modes if AC2 passes and including the load runs.
  - Below these counts, the part is **not evaluable**. It is reported with exact (Clopper–Pearson)
    intervals and never counted as passed.
  - A part that is not evaluable leaves the flag rule as it is and supports no claim about it.

**AC4. Load conditions**, reproducible on the phone, under Motion smoothness Adaptive, two runs each.

| ID | Condition |
|---|---|
| L1 | Power saving on, with "Limit CPU speed to 70 %" on and all other power-saving toggles recorded |
| L2 | L1 plus Settings → Device care → Performance profile "Light" (if offered; otherwise recorded as unavailable) |

Each load condition passes if **either**:
- **(i) robust:** AC1 holds, and |B_load − B_normal(Adaptive)| ≤ 10 ms (the AC2 between-mode
  estimand applied to load); **or**
- **(ii) detected:** the unflagged trials meet AC1 dispersion and tails, their bias shift is
  ≤ 10 ms, the false-negative requirement of AC3 holds, **and** the session is reported to the person
  (quality `fair`/`poor` or an invalid result with a timing reason).

A shift in the bias of unflagged trials of more than 10 ms that is **not** reported is an automatic
**fail**: this is the outcome that would corrupt a baseline silently.

**AC5. Native touch timestamp** (replacement only; needs an instrumented build, so it is not
evaluable in R2). Two separate questions:
- **AC5a, clock-domain equivalence.** A plausible difference alone does not establish it. Pass
  requires all three:
  1. *Same rate:* over each run, the slope of `performance.now()` at the handler against the native
     timestamp is 1 within 1 × 10⁻⁵ (≤ 0.6 ms drift per minute).
  2. *Same epoch:* the minimum of (handler time − native timestamp) per run is ≥ −1 ms (the 1 ms
     resolution) and stable across runs within 2 ms.
  3. *Same behaviour across suspend:* runs before and after locking the phone for at least 5 minutes
     keep that minimum within 2 ms.

  Source evidence says both clocks are `CLOCK_MONOTONIC` (§6). These checks are necessary, not
  sufficient. A single native call reading both clocks would be conclusive but needs native code,
  which is out of scope.
- **AC5b, event-dispatch latency.** L = handler time − native timestamp, reported as median, P95 and
  maximum under the normal and load conditions. No pass threshold: it describes what the current
  JS-time response path adds. If P95(L) ≤ 5 ms under normal and load conditions, adopting native
  timestamps brings little benefit (an input to the R3 decision).

**AC6. Records** (accepted). Thresholds unchanged. Historical records and their stored flags
unchanged. Any replacement applies to new sessions under a new assessment version.

**Decision rules, fixed in advance.**
- AC1, AC2 and AC4 pass for the current pipeline: no architectural change. The flag rule stays as
  it is unless the owner decides otherwise on AC3 evidence (C2 is not authorised).
- AC3 shows many false positives while AC1, AC2 and AC4 pass: the flag discards good trials. The
  evidence goes to the owner; nothing changes automatically.
- AC1, AC2 or AC4 fails: R3 may be proposed and is evaluated against the same criteria.
- Any inconclusive result: the measurement is extended or repeated as owner-approved, never read as
  a pass.

**Residual limits.** e does not isolate the onset-to-presentation offset P − O, so the effect on the
accuracy tasks' response windows (§4) is bounded only indirectly. Results hold for this device and
these settings only.

## 9. Smallest defensible remediation plan

| Step | Content | Needs |
|---|---|---|
| R0 | D1 tool and C4 | Done (rev. 2) |
| R1 | Run D1 on the owner's export: per-session counts of "(b) excluded", "only (a)" and impossible estimates; counts near the window end | **Done (rev. 2.2, §10)** |
| R2 | Ground-truth measurement of the **current** pipeline per §8 (AC1–AC4, AC6), after R1 | Owner approval of §8; a second device with native 240 fps video; manual frame coding of about 120 trials plus a 25 % blind re-coding |
| R3 | Only if R2 fails AC1, AC2 or AC4: (i) native touch timestamp for responses; (ii) only if the onset side fails, a spike applying stimulus visibility on the UI thread with its frame timestamp. Each is measured against §8 | Separate authorisation; new APK |

**Not in the plan:**
- pinning the refresh rate;
- native presentation-fence modules;
- changes to the flag rule (C2) or to quality (C3);
- threshold changes;
- re-scoring history.

## 10. R1 results: D1 on the owner's export (rev. 2.2)

**Input.** The owner's export of 2026-12-21: 10 sessions on the Galaxy S23 FE (Android 16), 278
scored trials. The export, the per-trial table and the report stay outside the repository. This
section gives counts, timing diagnostics and differences only, no person-level results.

**Labels used below.** "Fact" is read from the export or the code; "inference" is a reasoned
explanation that D1 cannot confirm.

### 10.1 Counts (fact)

| Session | Task, version | Scored | Flagged | (b) excluded | Only (a) remains | Answered |
|---|---|---|---|---|---|---|
| Dec 18 | Reaction time, 1.6.0, daily | 15 | 7 | 7 | 0 | 7 |
| Dec 18 | Attention, daily | 60 | 50 | 48 | 9 | 40 |
| Dec 18 | Working memory, daily | 26 | 12 | 8 | 5 | 6 |
| Dec 18 | Processing speed, daily | 17 | 0 | – | – | – |
| Dec 19 | Reaction time, 1.6.0 | 15 | 6 | 3 | 0 | 6 |
| Dec 21 | Reaction time, 1.7.0, daily | 15 | 7 | 6 | 0 | 7 |
| Dec 21 | Attention, daily | 60 | 49 | 44 | 4 | 45 |
| Dec 21 | Working memory, daily | 26 | 18 | 16 | 4 | 13 |
| Dec 21 | Processing speed, daily | 24 | 0 | – | – | – |
| Dec 21 | Reaction time, 1.7.0, single | 20 | 10 | 9 | 0 | 10 |
| **All** | | **278** | **159** | **141** | **22** | **134** |

- **No impossible estimates** (below −1 ms) in any session. The plans rebuilt from the stored seeds
  match: no `plan_mismatch` and no `version_mismatch`. This supports, but cannot prove for reaction
  time (§3, limit 4), that the reconstruction is correct.
- **Criterion (b) is not the driver.** It is excluded on 141 of 159 flagged trials (89 %). It
  remains possible on 18: 7 first trials (anchor not stored), 8 after an unanswered trial, 2 after
  a false start and 1 with an exact anchor. Above 51 ms, (b) is possible, never proven (§3,
  limit 1).
- **Criterion (a) is proven on 22 trials** (attention 13, working memory 9): flagged, unanswered,
  with (b) excluded.
- **On the 134 answered flagged trials, (a) and (c) remain.** For the 125 with a response 150 ms
  or more after the onset timestamp, (c) needs a response handled before the onset callback ran
  although it came that long after it. This is implausible (inference), so (a) is the likely cause
  on these trials.
- **Window end.** No attention or working-memory response came within 50 ms of the window end.
  Responses after the window are not recorded, so how many misses a later presentation could have
  caused remains unknown.
- **Routine scheduling delay.** On unflagged trials with an exact anchor, the median of d1 + d2 is
  17–37 ms per session (all tasks). The onset timestamp normally comes one to two 60 Hz
  frames after the planned time. RT is measured from the onset timestamp, so this delay is not RT
  bias in itself. Its relation to presentation is the open question for R2.

### 10.2 Two patterns (fact and inference, kept apart)

**The loop rate depends on the task** (fact). On both days the monitor median was about
8.7–8.8 ms (≈ 120 Hz) in attention and working memory, and about 14.8–16.0 ms (≈ 60 Hz) in
reaction time and processing speed. The export does not say why the effective rate differs by
task.

**M1: at ≈ 120 Hz the "long" threshold lies inside the normal spread** (attention, working memory).
- Fact: 2 × median is 17.3–17.7 ms, below the session P95 of 19.7–21.8 ms. The long-interval share
  is 0.093–0.114 (quality `fair`).
- Fact by arithmetic: at most 5 % of intervals lie above P95, so at least about half of the "long"
  intervals lie between 2 × median and P95. They are near-threshold intervals, not stalls.
- Inference: with this share and two to four intervals in the (a) window, independent long
  intervals would flag roughly 35–50 % of trials. 81 % of attention and 58 % of working-memory
  trials were flagged. Near-threshold intervals explain much, but not all, of the flagging there.

**M2: at ≈ 60 Hz the long intervals are rare but sit at the reaction-time onset** (reaction time).
- Fact: the long-interval share is 0.006–0.008, and a long interval there is at least about 31 ms.
  Independent long intervals would flag about 5 % of trials. 30 of 65 reaction-time trials (46 %)
  were flagged.
- Fact: processing speed runs at the same rate and has 0 of 41 trials flagged.
- Inference: the long intervals in reaction time are locked to the stimulus event, which follows a
  static wait of 1–4 s. In processing speed the screen changes every few hundred milliseconds.
  The cause is unresolved. Candidates: the first render after an idle period, a display or refresh
  transition, garbage collection or other work at that moment. The export holds no frame series,
  so D1 cannot separate them.

### 10.3 Other observations (fact)

- **An anticipation recorded as a hit.** Dec 18, reaction time, trial 12: RT 0.42 ms, flagged,
  outcome hit. The response was handled 0.42 ms after the stimulus was emitted, so the touch
  physically preceded any possible presentation. Under the runner's safeguard, a fast response
  on a flagged trial is not made a false start. The trial is excluded from RT (flagged), but the
  false-start count is one too low. No change is authorised.
- **A reason message that hides false starts.** Dec 19: 6 of 15 trials were false starts (0.40,
  above the 0.30 limit), which alone invalidates the session. The message shown first was the
  timing one, because the flagged share was at least 0.25. The stored reasons are complete; only
  their order of presentation misleads. No change is authorised.
- **Working memory, Dec 21, trials 29–37.** Responses 31–116 ms after the onset timestamp, mostly
  false alarms (rapid repeated "match"). This is response behaviour, not timing. The outcomes do
  not depend on the flags (§4).
- **Flagged versus unflagged hit RT** (descriptive only). Flagged hits were slower by about 14 ms in
  reaction time (29 vs 26 trials) and about 19 ms in attention (80 vs 14). The rough standard error
  is about 20 ms, the data are pooled across days and the trials are not comparable (different
  positions and anchors). This neither shows nor excludes a bias, and no conclusion is drawn.

### 10.4 What R1 changes for R2 and the criteria

- **R1 cannot say whether the flags are right.** D1 shows *which* criterion fired. It does not show
  whether the onset or response timestamps are wrong. That needs the external reference in R2.
- **AC3's flag-rate clause will fail for the current pipeline on this device.** The flag rate in
  normal use is 40–83 % (reaction time 46 %), far above 10 %. R2 would still decide between two
  readings:
  - (i) the timestamps meet AC1/AC2/AC4, so the flags are mostly false positives, and the remedy
    lies in the flag rule (C2, not authorised);
  - (ii) the timestamps fail, so the flags track real error, and R3 applies.
- **The sparse-data rule should not bind.** At the observed rate, about 120 reaction-time trials
  give about 55 flagged and 65 unflagged trials.
- **R2 measures reaction time only.** The attention and working-memory tasks run at the other loop
  rate, and their P − O is not covered. Extending R2 to them would be a scope change for the
  owner to decide; it is not proposed here.
