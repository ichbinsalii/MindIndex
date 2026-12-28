# S4-A finding F-S4A-1: trial-level timing flags invalidate reaction time (Galaxy S23 FE)

**Status: open; a measurement-reliability finding that predates schema 9.**

- **Not a schema-9 regression.** The timing logic has not changed since `score-1.0.1`
  (commit `a91f12c`, 2026-12-14). `runner.ts`, `useTaskRunner.ts`, `frameStats.ts` and the task
  modules have since received only export removals (`d22257d`). Invalid sessions also occur
  under `score-1.6.0`.
- **No timing validation has passed** on any device.
- **Diagnosed inside the phone on 2026-12-27** (D-079, `RT_TIMING_DIAGNOSIS.md` §5): 1 of 26 set-aside hits had
  a wrong onset. That is not the camera measurement and passes none of the criteria in §8. The owner then
  approved a new check and Android's touch time for the reaction test (D-080), and five runs on 2026-12-28
  confirmed them on this phone (`RT_TIMING_DIAGNOSIS.md` §7), again without a camera. The text below describes
  reaction `1.0.0`; attention and 2-back still work that way.
- **R2 and R2-S are deferred** (D-065, 2026-12-21) for lack of recording equipment and time. This is
  a deferral, not a waiver or a pass. F-S4A-1, F-S4A-2 and F-S4A-3 stay open. The criteria (§8) and
  the evidence are kept unchanged. Timing validation stays a release blocker.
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
| 2.3 | Owner: R1 provisionally accepted as diagnostic, not root cause (2026-12-21) | The 22 confirmed (a) trials are separated from the inferred ones (§10.1). The monitor interval is no longer equated with refresh rate, and the "not stalls" claim is withdrawn (§5). F-S4A-2 and F-S4A-3 are recorded as separate issues (§11). §8 revision 3: AC1–AC6 complete for review, with no threshold changed (§8.6), plus R2-S for attention and working memory (§8.3) |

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
| (a) | A monitor interval longer than 2 × `median` ends within 1.5 × max(`median`, 8 ms) plus its own length of the onset timestamp | With a monitor median of 16.7 ms, one skipped tick (an interval of 33.3 ms) qualifies. With 8.3 ms, any interval above 16.7 ms qualifies; R1 found many of 17–22 ms (§10.2). Sensitivity therefore depends on the monitor interval in effect, which is not the display refresh rate (corrected in rev. 2.3) |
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

## 5. Claims withdrawn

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
3. *"One long interval flags at most one trial"* (rev. 1). This is **qualified** (rev. 2). It holds
   only for stalls shorter than the spacing of onsets (§4).
4. *"The loop runs at ≈ 120 Hz / ≈ 60 Hz"* (rev. 2.2). This is **withdrawn** (rev. 2.3). The monitor
   interval is the period of a JS timer loop, not the display's refresh rate (§10.2).
5. *"Intervals between 2 × median and P95 are near-threshold intervals, not stalls"* (rev. 2.2). This
   is **withdrawn** (rev. 2.3). An interval below P95 can still be a genuine stall, and the export
   cannot tell them apart (§10.2).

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

## 8. Prospective acceptance criteria (revision 3, for owner review)

The criteria were set before any ground-truth data. They were revised at the owner's review of
D-064 (revision 2) and again after R1 (revision 3, 2026-12-21). **Revision 3 changes no numerical
threshold**; its changes are listed in §8.6. The criteria apply to R2, which measures the
**current** pipeline, and unchanged to any later replacement.

**Status of the thresholds.** Every number below is a **provisional engineering tolerance**, not a
validated psychometric standard. They are chosen for MindIndex's use: comparing one person's session
median RT on one device with that person's own baseline. Constant bias cancels in that comparison;
three things do not:
- dispersion, which adds noise to each session median;
- bias that shifts between sessions, runs or display settings, which reads as a change in
  performance;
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
- Reaction time and attention: tap on the stimulus itself (the response surface covers it).

| Source | Treatment |
|---|---|
| Temporal resolution | Frame period 4.17 ms. Each endpoint is the first frame showing the event. A difference of two endpoints has a triangular quantization error within ±4.17 ms (SD ≈ 1.7 ms) |
| Frame-rate accuracy | Calibrate per clip: count video frames between the first and last stimulus onsets and compare with the stored `onsetMs` difference (about 50 s). Use the measured rate when it differs from 240 by more than 0.5 %. App onset jitter of tens of ms over 50 s is under 0.1 % |
| Rolling shutter | Camera rows are read at different times (readout ≤ one frame period, unknown). Orient the camera so the stimulus and the touch point fall on the **same image rows**. With fixed geometry any residual is a constant offset (bias), not dispersion. Where they cannot share rows (the working-memory "match" button), the offset is constant and enters bias only |
| Display scan-out | The panel updates top to bottom over one refresh period, so the stimulus position fixes a constant offset. It differs between display settings; that difference is real user-facing timing and belongs to the between-setting estimand (AC2) |
| Display setting vs refresh rate | The condition is the **Motion smoothness setting** (Adaptive, Standard), not a measured refresh rate. The app's monitor interval is the period of a JS timer loop that fires on Choreographer frames (§2); it is reported as such and never as the panel's refresh rate. The video cannot resolve 120 Hz refreshes of a static stimulus, so the panel rate is not measured. If Developer options offer "Show refresh rate", the rate the OS reports is noted in a separate short observation before the measured runs, not during them (the overlay adds a composited layer). It is an OS report, not a measurement |
| Stimulus-on ambiguity | Operational definition: the first frame in which the stimulus centre is visibly lit. Partial frames from camera–display beating can shift this by one frame |
| Stimulus-off ambiguity (§8.3) | The first frame in which the stimulus centre is no longer lit. Same rows as the on frame, so rolling shutter cancels in a duration |
| Contact ambiguity | The first frame with no visible gap between fingertip and glass. The capacitive panel may detect a finger slightly before visible contact; this enters the bias |
| Coding repeatability | Re-code a random 25 % of trials (at least 20) blind, in shuffled order, at least 24 h later. Required: both endpoints within ±1 frame in ≥ 90 % of re-coded trials. Trials whose codings differ by more than 2 frames are unreadable. If more than 10 % of trials are unreadable, the measurement is **inconclusive** |
| Reference error σ_ref | Estimated from quantization plus the re-coding differences, expected 2–4 ms. Both the observed SD(e) and √(SD(e)² − σ_ref²) are reported. Pass and fail use the **observed** value, which is conservative |

**Definitions.**
- RT_v = (contact frame − stimulus-on frame) / measured fps.
- e = stored `rtMs` − RT_v. Writing O for the onset timestamp, P for presentation and L for the
  delay from physical contact to the JS handler, e = L + (P − O). e therefore combines the
  response-side and onset-side errors and cannot separate them.
- D_v = (stimulus-off frame − stimulus-on frame) / measured fps (§8.3).
- B_m = median(e) over the scored hits of display setting m.
- A trial's error is |e − B_m|. It is **erroneous** when |e − B_m| > 20 ms.
- Included: scored hits with a readable video, flagged or not. Not included: false starts and
  misses (counted and reported).

**Inference rules.**
- *Medians, quantiles, SDs and differences of medians:* 90 % percentile bootstrap, 2,000 resamples
  of trials within runs, fixed seed.
- *Proportions:* exact two-sided 90 % Clopper–Pearson interval.
- **Pass:** the whole interval is inside the tolerance. **Fail:** the point estimate is outside it.
  Otherwise **inconclusive**. Inconclusive is never treated as a pass.
- **Evaluability:** each display setting needs ≥ 30 readable scored hits; otherwise its criteria are
  inconclusive.
- **What the rule implies for proportions** (computed in advance). For an upper bound of 5 %:
  - with 40 trials, no count can pass (0 of 40 gives an upper limit of 7.2 %);
  - with 59 or more trials, only a count of 0 can pass;
  - with 80 trials, 0 passes, 1–4 are inconclusive and 5 or more fail.

  For a lower bound of 50 % on about 55 trials, at least 35 (≈ 64 %) are needed. These are
  consequences of the rule, not new thresholds. Pooling (stated per criterion) is used only where it
  is justified.

**Design (R2 core: reaction time).**
- Release APK at a recorded commit, battery 50–80 %, no overheating warning.
- Normal condition: Motion smoothness Adaptive and Standard. Two reaction-time runs each in `single`
  mode (20 trials, so 40 per setting), at least 10 minutes apart.
- Load conditions: AC4.
- About 120 trials in total, kept small because coding is manual frame-stepping.

### 8.2 Criteria (reaction time)

**AC1. Accuracy of the measurement** (normal condition, per display setting, all scored hits; the
same quantities on unflagged hits are reported and used in AC4).

| ID | Quantity | Estimand | Tolerance |
|---|---|---|---|
| AC1a | Signed bias | B_m | \|B_m\| ≤ 100 ms. Constant bias cancels within person; this bound catches a malfunctioning pipeline and keeps reported RT interpretable as task time plus modest latency |
| AC1b | Absolute error | P95 of \|e\| | ≤ 110 ms. Deliberately stricter than the bias and tail bounds together (which would allow about 125 ms): a bias near 100 ms passes only with a small spread, so a low SD cannot hide a large systematic error |
| AC1c | Dispersion | Robust SD = 1.4826 × MAD(e), and SD(e) | Robust SD ≤ 10 ms and SD ≤ 12 ms (the ordinary SD also reacts to tails). Under 5 % of the T3 variance (above) |
| AC1d | Tail share | Share of hits with \|e − B_m\| > 25 ms | ≤ 5 %. Pooled over both settings (about 80 hits) when AC2a passes; otherwise per setting, where it cannot pass (above). 25 ms is about six video frames, well above reference uncertainty |
| AC1e | Large errors | Every hit with \|e − B_m\| > 50 ms | Each must be flagged `timing_unstable`. One unflagged such hit is a fail |

**AC2. Stability.**

| ID | Estimand | Tolerance | Note |
|---|---|---|---|
| AC2a | Between-setting: Δ_set = B_Standard − B_Adaptive, each pooled over its runs | \|Δ_set\| ≤ 10 ms | A quarter of T3's spread. The setting can change between days without the person noticing, and a shift would read as a performance change. Expected SE ≈ 2.8 ms (40 hits, SD 10 ms) |
| AC2b | Between-run: within each setting, \|B(run 1) − B(run 2)\| | ≤ 15 ms | Noise alone gives SE ≈ 4 ms (20 hits per run). With two runs, a drift below about 10 ms cannot be detected; this is a limit of the design |

**AC3. Flag validity** (error measured as |e − B_m|; |e| reported as well).

| ID | Estimand | Tolerance | Evaluable when |
|---|---|---|---|
| AC3a | False negatives: erroneous share of **unflagged** hits, pooled over all R2 runs (normal and load, each with its own B) | ≤ 5 % | ≥ 10 unflagged hits. About 65 are expected, so only 0 erroneous can pass |
| AC3b | Precision: erroneous share of **flagged** hits, pooled likewise | ≥ 50 % | ≥ 10 flagged hits. About 55 are expected, so about 35 erroneous are needed |
| AC3c | Flag rate: flagged share of scored trials, normal condition, per setting | ≤ 10 % | Always. **Known before R2 to fail**: R1 found 46 % in reaction time (§10). Its failure alone is a question for the flag rule (C2, not authorised) and does not trigger R3 |
| AC3d | Sensitivity: flagged share of erroneous hits | Reported, no tolerance | ≥ 10 erroneous hits |

A part that is not evaluable is reported with its exact interval, never counted as passed, and
supports no claim about the flag rule.

**AC4. Load conditions**, reproducible on the phone, under Motion smoothness Adaptive, two runs of
20 trials each.

| ID | Condition |
|---|---|
| L1 | Power saving on, with "Limit CPU speed to 70 %" on and all other power-saving toggles recorded |
| L2 | L1 plus Settings → Device care → Performance profile "Light" (if offered; otherwise recorded as unavailable) |

Each load condition passes if **either**:
- **AC4(i), robust:** AC1a–c hold under load, and |B_load − B_Adaptive| ≤ 10 ms; **or**
- **AC4(ii), detected:** on the **unflagged** hits, AC1c holds and |B_load,unflagged −
  B_Adaptive,unflagged| ≤ 10 ms, AC3a holds, **and** the session is reported to the person. Reported
  means stored quality `fair` or `poor`, or an invalid result whose stored reasons include
  `timing_poor`.

A shift of more than 10 ms in the bias of unflagged hits that is **not** reported is an automatic
**fail**: it is the outcome that would corrupt a baseline silently.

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

### 8.3 Supplementary check for attention and working memory (R2-S)

**Why.** These tasks ran with a different monitor interval: about 8.7 ms against about 15.6 ms in
reaction time (§10.2). Their flagging also differed. Reaction-time results therefore cannot be
transferred to them. What matters for them is the response window and the letter's visibility, and
whether these are what the task specifies. RT precision matters less. **Scope:** normal condition
(Adaptive) only. No load conditions and no psychometric validation.

**Design.** Same set-up, coding rules and inference rules as §8.1, in the same filming session.
- **Attention:** two standalone runs (`single`: 64 go, 16 no-go each), at least 10 minutes apart.
  - Code every no-go trial: stimulus on and off (32 trials).
  - Code 30 go trials per run at positions fixed in advance with a fixed seed (from scored
    positions 3–80): stimulus on and contact (60 trials). Positions that turn out not to be hits
    are reported, not replaced.
- **Working memory:** one standalone run (`single`: 34 trials).
  - Code every trial's letter on and off.
  - Code contact on "match" hits (about 10), descriptive only.
- About 136 coded trials, roughly doubling the coding of R2.

**Why the attention bias is the window.** The window closes at O + 800 ms plus the timer's lateness
λ ≥ 0, and a touch counts only if its handler runs by then. The time available from presentation is
therefore W_eff = 800 + λ − (P − O) − L = 800 + λ − e. The median of e over attention hits, B_A,
measures how much of the 800 ms window is lost before the person can see the stimulus.

| ID | Estimand | Tolerance | Note |
|---|---|---|---|
| S1a | B_A = median(e), coded attention go hits | \|B_A\| ≤ 100 ms; robust SD ≤ 10 ms; SD ≤ 12 ms | AC1a and AC1c applied to attention. W_eff ≈ 800 − B_A |
| S1b | \|B_A(run 1) − B_A(run 2)\| | ≤ 15 ms | AC2b applied to attention. A shift changes the omission rate without any change in the person |
| S1c | B_A − B_Adaptive (reaction time) | Reported, no tolerance | Shows whether the two monitor regimes differ in bias |
| S2 | Attention display duration: Δ_A = median(D_v) − 800 ms over no-go correct rejections (the stimulus stays until the window ends); robust SD of D_v | \|Δ_A\| ≤ 25 ms; robust SD ≤ 10 ms | 25 ms is about 3 % of the window and six video frames. Commission errors end the display early; they are excluded and reported |
| S3 | Letter visibility: Δ_W = median(D_v) − 500 ms over trials with no response before the letter disappears; robust SD of D_v | \|Δ_W\| ≤ 25 ms; robust SD ≤ 10 ms | 25 ms is 5 % of the visibility. A response ends the display early; such trials are excluded and reported. The tail share is reported, not tested (about 30 trials, see §8.1) |
| S4 | Flag validity on coded attention hits: AC3a, AC3b, AC3c | As AC3 | About 11 unflagged hits are expected at R1's rate, so AC3a is barely evaluable. AC3c is known to fail (R1: 82 %) |
| S5 | Working-memory e on hits | Reported only | Too few hits. The 2,000 ms window makes a loss of tens of milliseconds immaterial to accuracy |

**Decision rules (R2-S).**
- **S1–S3 pass:** presentation timing of attention and working memory is acceptable on this device
  in normal use. §4's limitation is bounded by the measured W_eff and Δ_W.
- **Any of S1–S3 fails:** recorded as a limitation of the accuracy metrics on this device. The
  evidence goes to the owner. R3 needs separate authorisation. No scoring change and no re-scoring.
- **Inconclusive:** as in §8.4.

### 8.4 Decision rules for R2 (fixed in advance)

| Result | Consequence |
|---|---|
| Reference fails (re-coding below 90 %, more than 10 % unreadable, or failed fps calibration) | All of R2 is inconclusive |
| AC1, AC2 and AC4 pass | No architectural change for reaction time. Matrix T1 stays not passed while the flag rate exceeds T1's own limit |
| AC1, AC2 and AC4 pass; AC3b fails or AC3c fails | The flag discards good trials. The evidence goes to the owner for a decision on C2; nothing changes automatically |
| AC3a fails | The flag misses real errors. The evidence goes to the owner; R3 (onset side) or C2 may be proposed |
| AC1, AC2 or AC4 fails | R3 may be proposed and is measured against the same criteria |
| Any inconclusive part | Extended or repeated as the owner approves; never read as a pass |

### 8.5 Residual limits

- e does not separate the onset side (P − O) from the response side (L). S2 and S3 bound the
  difference between onset and offset delays, not either one alone.
- The attention and working-memory check has no load conditions.
- The results hold for this device, these settings and this build only.

### 8.6 Changes from revision 2

1. No numerical threshold changed.
2. The condition is named as a display **setting**; the monitor interval is not a refresh rate
   (§8.1). An optional OS-reported rate is noted outside the measured runs.
3. AC1 is evaluated on all hits; unflagged hits are reported and used in AC4(ii).
4. Proportions use exact Clopper–Pearson intervals, and the consequences for the planned sizes are
   stated. AC1d is pooled over settings when AC2a passes. AC3a and AC3b are pooled over all R2 runs.
5. Evaluability is ≥ 30 readable hits per setting.
6. AC3 is split into AC3a–d. AC3c is known from R1 to fail, and its failure alone does not trigger
   R3.
7. AC4(ii) "reported" is defined by stored fields.
8. The decision rules are a complete table (§8.4).
9. §8.3 (R2-S) is added for attention and working memory.

## 9. Smallest defensible remediation plan

| Step | Content | Needs |
|---|---|---|
| R0 | D1 tool and C4 | Done (rev. 2) |
| R1 | Run D1 on the owner's export: per-session counts of "(b) excluded", "only (a)" and impossible estimates; counts near the window end | **Done (rev. 2.2, §10)** |
| R2 | Ground-truth measurement of the **current** pipeline per §8 (AC1–AC4, AC6), after R1 | Owner approval of §8; a second device with native 240 fps video; manual frame coding of about 120 trials plus a 25 % blind re-coding |
| R2-S | Supplementary check of attention and working memory per §8.3 (S1–S5), in the same filming session | Owner approval of §8.3; about 136 more coded trials |

**R2 and R2-S are deferred (D-065, 2026-12-21):** recording equipment and scheduling are not available. Not a waiver.
| R3 | Only if R2 fails AC1, AC2 or AC4: (i) native touch timestamp for responses; (ii) only if the onset side fails, a spike applying stimulus visibility on the UI thread with its frame timestamp. Each is measured against §8 | Separate authorisation; new APK |

**Not in the plan:**
- pinning the refresh rate;
- native presentation-fence modules;
- changes to the flag rule (C2) or to quality (C3);
- threshold changes;
- re-scoring history.

## 10. R1 results: D1 on the owner's export (rev. 2.2, corrected in rev. 2.3)

**Input.** The owner's export of 2026-12-21: 10 sessions on the Galaxy S23 FE (Android 16), 278
scored trials. The export, the per-trial table and the report stay outside the repository. This
section gives counts, timing diagnostics and differences only, no person-level results.

**Labels used below.** "Fact" is read from the export or the code; "inference" is a reasoned
explanation that D1 cannot confirm. R1 is a diagnostic result, not a root-cause identification
(owner, 2026-12-21).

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

The column "Only (a) remains" counts the 22 confirmed (a) trials. The other 137 flagged trials are
attributed below, by what D1 can and cannot exclude.
- **No impossible estimates** (below −1 ms) in any session. The plans rebuilt from the stored seeds
  match: no `plan_mismatch` and no `version_mismatch`. This supports, but cannot prove for reaction
  time (§3, limit 4), that the reconstruction is correct.
- **Criterion (b) is not the driver.** It is excluded on 141 of 159 flagged trials (89 %). It
  remains possible on 18: 7 first trials (anchor not stored), 8 after an unanswered trial, 2 after
  a false start and 1 with an exact anchor. Above 51 ms, (b) is possible, never proven (§3,
  limit 1).
- **Attribution of the 159 flagged trials** (rev. 2.3). Only the first row is confirmed.

  | Class | Trials | By task (RT / attention / WM) | Criteria still possible | Status |
  |---|---|---|---|---|
  | Unanswered, (b) excluded | 22 | 0 / 13 / 9 | (a) only | **Confirmed (a)** |
  | Unanswered, (b) not excluded | 3 | 0 / 1 / 2 | (a) or (b) | Not attributed |
  | Answered, RT ≥ 150 ms, (b) excluded | 110 | 24 / 79 / 7 | (a) or (c) | (a) inferred, not confirmed |
  | Answered, RT ≥ 150 ms, (b) not excluded | 15 | 5 / 6 / 4 | (a), (b) or (c) | Not attributed |
  | Answered, RT < 150 ms, (b) excluded | 9 | 1 / 0 / 8 | (a) or (c) | Not attributed |

  - Why (a) is only inferred in the third row: (c) with an RT of 150 ms or more would need the onset
    callback to run at least 150 ms after emission. That is itself a JS-thread stall. It is
    unlikely, but D1 cannot exclude it, because the frame series is not stored.
  - So **(a) is confirmed on 22 of 159 trials (14 %)**. That (a) also drives most of the rest is an
    inference.
- **Window end.** No attention or working-memory response came within 50 ms of the window end.
  Responses after the window are not recorded, so how many misses a later presentation could have
  caused remains unknown.
- **Routine scheduling delay.** On unflagged trials with an exact anchor, the median of d1 + d2 is
  17–37 ms per session (all tasks). The onset timestamp normally comes that long after the planned
  time. RT is measured from the onset timestamp, so this delay is not RT
  bias in itself. Its relation to presentation is the open question for R2.

### 10.2 Two patterns (fact and inference, kept apart)

**The monitor interval depends on the task** (fact). On both days the monitor median was about
8.7–8.8 ms in attention and working memory, and about 14.8–16.0 ms in reaction time and processing
speed.
- This is the period of the JS timer loop (§2), **not the display's refresh rate**. Rev. 2.2 wrote
  "≈ 120 Hz" and "≈ 60 Hz"; that equation is withdrawn (§5, item 4).
- An 8.7 ms period implies Choreographer frames at least that often. A 15.6 ms period is compatible
  with a 60 Hz panel and also with a faster panel whose frames the loop skips.
- The export does not say why the interval differs by task.

**M1: in the ≈ 8.7 ms regime the "long" threshold lies below P95** (attention, working memory).
- Fact: 2 × median is 17.3–17.7 ms, below the session P95 of 19.7–21.8 ms. The long-interval share
  is 0.093–0.114 (quality `fair`).
- Fact by arithmetic: at most 5 % of intervals lie above P95, so at least about half of the "long"
  intervals lie between 2 × median and P95, about 17–22 ms.
- **Not established:** whether these intervals are callback jitter or genuine stalls. An interval of
  17–22 ms in this regime could be a missed frame of the timer loop, and possibly of the display.
  Rev. 2.2 called them "near-threshold intervals, not stalls"; that claim is withdrawn (§5, item 5).
- Inference: with this share and two to four intervals in the (a) window, independent long
  intervals would flag roughly 35–50 % of trials. 83 % of attention and 58 % of working-memory
  trials were flagged, so the flagging is not explained by the share alone.

**M2: in the ≈ 15.6 ms regime long intervals are rare but sit at the reaction-time onset** (reaction
time).
- Fact: the long-interval share is 0.006–0.008, and a long interval there is at least about 31 ms.
  Independent long intervals would flag about 5 % of trials. 30 of 65 reaction-time trials (46 %)
  were flagged.
- Fact: processing speed has the same monitor interval and 0 of 41 trials flagged.
- Inference: the long intervals in reaction time are locked to the stimulus event, which follows a
  static wait of 1–4 s. In processing speed the screen changes every few hundred milliseconds.
  The cause is unresolved. Candidates: the first render after an idle period, a display or refresh
  transition (not observable in the app), garbage collection or other work at that moment. The export holds no frame series,
  so D1 cannot separate them.

### 10.3 Other observations (fact)

The first two observations are recorded as separate issues, F-S4A-2 and F-S4A-3 (§11). Neither is
fixed.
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
- **R2 core measures reaction time only.** The attention and working-memory tasks run with the
  other monitor interval. At the owner's request (2026-12-21), a minimal supplementary check is
  proposed in §8.3 (R2-S).

## 11. Separate issues found in R1 (recorded, not fixed)

Both are pre-existing and independent of F-S4A-1's root cause. **No fix is authorised.** Both are in
`docs/KNOWN_ISSUES.md`.

### F-S4A-2: an anticipation on a flagged trial is counted as a response

- **Code** (`runner.ts`, `record`): when a trial is flagged `timing_unstable` and the task classifies
  the response as a false start with RT ≥ 0, the runner reclassifies it as if RT were 100 ms. It
  also drops the `anticipation` flag.
- **Intent:** with an unreliable onset, "too fast" says nothing about the person.
- **Where the premise fails:** presentation cannot precede emission, and the handler cannot run
  before the touch. A response handled less than 100 ms after **emission** was therefore made less
  than 100 ms after any presentation: it is an anticipation whatever the onset's reliability.
  - This is certain for case (c), whose RT is measured from emission.
  - In cases (a) and (b), RT is measured from the onset timestamp, which comes after emission. The
    time since emission is then not stored, so the same reasoning cannot be applied.
- **Observed:** Dec 18, reaction time, trial 12, RT 0.42 ms, case (c), outcome hit.
- **Effect:**
  - Reaction time: the false-start count is one too low and the hit count one too high. The RT
    statistics are unaffected, because the trial is flagged.
  - Attention and working memory: only the `anticipation` flag is lost. Outcomes and accuracy are
    unchanged.

### F-S4A-3: the timing reason is put first even when another reason invalidates the session

- **Code** (`session-metrics.ts`): when a completed session is invalid for any reason and at least
  25 % of its scored trials are flagged, `timing_poor` is prepended to the stored reasons. This
  happens even when the session's timing quality is `good`.
- **Display:** the result screen shows only the first stored reason (`result/[batteryId].tsx`).
- **Observed:** Dec 19 had 6 of 15 false starts (0.40, above the 0.30 limit), which alone invalidates
  the session. The person was told "The device couldn't keep stable timing".
- **Two problems:**
  1. *Order:* a reason that by itself invalidates the session is hidden behind a timing reason.
  2. *Name:* the reason name means poor session quality elsewhere, but here quality was `good`.
- **The stored reason list is complete,** so no information is lost. The validity decision is
  unchanged (the session was invalid either way).
