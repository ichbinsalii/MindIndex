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
nine tests pass. Three deliberate mutations of the tool each make tests fail.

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

## 8. Prospective acceptance criteria (to be approved before any device measurement)

Fixed here, before data, for the current pipeline and for any replacement.
- **Ground truth.** External high-speed video (≥ 240 fps) of the screen and fingertip, from a second
  device. The S23 FE cannot film its own screen.
- **Video RT.** RT_v = (frame of first finger contact − first frame with the stimulus visible) / fps.
- **Error.** e = stored `rtMs` − RT_v. It combines onset and response errors; it is not the onset
  error alone.

**Design.**
- Release APK at a recorded commit, Power saving off.
- Motion smoothness Adaptive and Standard, each with three practice reaction-time runs in `single`
  mode (20 trials each), so 60 scored trials per mode.
- Only video-unreadable trials are excluded, and they are reported.

| ID | Criterion | Threshold (engineering choice) |
|---|---|---|
| AC1 | Precision within each display mode | SD(e) ≤ 10 ms, a quarter of T3's 40 ms spread. At 240 fps video quantization contributes about 1.7 ms |
| AC2 | Stability | \|median(e) Adaptive − median(e) Standard\| ≤ 5 ms; run-to-run \|Δ median(e)\| ≤ 5 ms |
| AC3 | Flag validity (current pipeline) | Flagged trials show median \|e\| at least 5 ms larger than unflagged. Otherwise the flag does not identify measurement error on this device |
| AC4 | Load detection | Under Power saving on plus a download, either AC1 holds or the affected trials are flagged and their \|e\| is larger |
| AC5 | Clock domain (native touch timestamp only) | JS handler time − native timestamp ∈ [0, 100] ms for ≥ 99 % of trials; never below −1 ms |
| AC6 | Records | Thresholds unchanged. Historical records and their stored flags unchanged. Any replacement applies to new sessions under a new assessment version |

**Decision rules, fixed in advance.**
- The current pipeline meets AC1–AC4: no architectural change. The flag rule stays as it is until a
  separate owner decision (C2 is not authorised).
- AC3 fails while AC1 and AC2 hold: the flag removes good trials. The evidence goes to the owner.
- AC1 or AC2 fails: R3 (below), evaluated against the same criteria.

**Residual limit.** e cannot isolate P − O, so the effect on accuracy windows (§4) stays bounded
only indirectly.

## 9. Smallest defensible remediation plan

| Step | Content | Needs |
|---|---|---|
| R0 | D1 tool and C4 | Done (this revision) |
| R1 | Run D1 on the owner's export: per-session counts of "(b) excluded", "only (a)" and impossible estimates; counts near the window end | The export file (kept outside the repository) |
| R2 | Ground-truth measurement of the **current** pipeline per §8 | Owner approval of §8; a second device with ≥ 240 fps video. Frame-stepping in a phone gallery is enough |
| R3 | Only if R2 fails AC1/AC2: (i) native touch timestamp for responses; (ii) only if the onset side fails, a spike applying stimulus visibility on the UI thread with its frame timestamp. Each is measured against §8 | Separate authorisation; new APK |

**Not in the plan:**
- pinning the refresh rate;
- native presentation-fence modules;
- changes to the flag rule (C2) or to quality (C3);
- threshold changes;
- re-scoring history.
