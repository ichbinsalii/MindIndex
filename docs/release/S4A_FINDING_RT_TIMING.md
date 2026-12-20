# S4-A finding F-S4A-1: trial-level timing flags invalidate reaction time (Galaxy S23 FE)

**Status: Open. Pre-existing measurement reliability finding.**
- **Not a schema-9 regression.** The timing logic has not changed since `score-1.0.1` (commit
  `a91f12c`, 2026-12-14). `runner.ts`, `useTaskRunner.ts` and `frameStats.ts` received only export
  removals afterwards (`d22257d`). Invalid sessions also occur under `score-1.6.0`.
- Timing validation has **not** passed on any device.
- No threshold, rule, scoring or app code has changed. T1 and T3 are not passed.

| Revision | Basis | Result |
|---|---|---|
| 0 | Owner symptom report, code reading | Hypothesis: session-level frame quality (path A) fails through 60/120 Hz switching |
| 1 | Owner's analysis of the raw export | **Revision 0 refuted for the two latest sessions** (quality `good`). The failure comes from trial-level `timing_unstable` flags (path B) |

## 1. Evidence (owner's export analysis, reported 2026-12-20)

**Reaction Time.** All four sessions are invalid.

| Session (local date as reported) | Scorer | Valid trials | Frame median / P95 (ms) | Long-frame ratio | Session quality |
|---|---|---|---|---|---|
| Dec 18 | `score-1.6.0` | 8 / 15 | not reported | not reported | not reported |
| Dec 19 | `score-1.6.0` | 3 / 15 | not reported | not reported | not reported |
| Dec 21, daily | `score-1.7.0` | 7 / 15 | 15.56 / 18.23 | 0.006 | good |
| Dec 21, single | `score-1.7.0` | 8 / 20 | 15.66 / 18.25 | 0.007 | good |

**Sustained attention.** The latest session completed with 11 / 60 valid trials.

**Not available.**
- Which criterion flagged each trial: not stored.
- The frame-interval series: not stored; only its summary is kept.
- Timing fields of the attention session.
- The display mode during the runs.

## 2. Global versus trial-level classification (fact, code)

| | Session quality (`computeTimingReport`) | Trial flag (`runner.ts`, `longFrameNear`) |
|---|---|---|
| What it reads | All scored-phase intervals | Intervals in a window around one onset |
| Long | > 2 × session median (here > 31.1 ms) | > 2 × median of the last 120 intervals (here about 31 ms) |
| Rule | Ratio > 0.15 → `poor`, which invalidates reaction time only | Any long interval in the window → `timing_unstable` |
| Effect | Validity of reaction time; "Limited" elsewhere | Trial gives no valid RT; it still counts for accuracy (§6) |

**The two readings measure different things, so they can disagree without contradiction.**
- The session ratio is diluted by idle intervals. The trial check samples exactly at the stimulus
  event.
- Example (inference: the counts use estimated durations). A 15-trial run with 1–4 s foreperiods
  lasts about 45 s, about 2,700 intervals at 15.6 ms. A ratio of 0.006 is then about 16 long
  intervals. That is enough to flag 8 trials if long intervals cluster at stimulus and response
  events.
- So `good` session quality does not show that trial onsets were stable.

**Gap (fact).** Session quality ignores the share of flagged trials when a session is otherwise
valid. An attention session with 49 of 60 trials flagged is `usable`, and its RT-derived secondary
metrics rest on 11 trials or fewer.

## 3. Exact conditions for `timing_unstable` (fact, code; SCORING_SPEC "Unreliable onset", D-016)

Here `median` is the median of the last 120 recorded intervals.

| | Condition | At a 15.6 ms median |
|---|---|---|
| (a) | An interval longer than 2 × `median`, whose end lies within 1.5 × max(`median`, 8 ms) + its own length of the onset timestamp, before or after | A long interval is ≥ 31 ms. One missed vsync at 60 Hz (33.3 ms) qualifies. At 120 Hz, roughly 4 vsyncs are needed |
| (b) | Onset timestamp more than 50 ms after the stimulus was emitted (`ONSET_LAG_LIMIT_MS`) | — |
| (c) | Response handled before the onset timestamp was taken | Onset falls back to the emission time |

The flag's sensitivity therefore depends on the refresh rate in effect, which the device chooses.

## 4. Frame estimation and stimulus scheduling

**Facts.**
- **The monitor measures a timer loop, not frames.** In React Native 0.88 `requestAnimationFrame`
  is a zero-delay timer (`TimerManager.cpp`). On Android it fires on the next Choreographer frame
  (`JavaTimerManager`), with `performance.now()` taken when the JS callback runs. The "frame monitor"
  measures a UI→JS timer loop at frame granularity, not displayed frames.
- **Order at each onset:**
  1. the foreperiod timer fires and the emission time is taken;
  2. React renders and commits the stimulus on the JS thread;
  3. a layout effect requests the onset timer;
  4. the next frame tick fires it, and the onset timestamp is taken.

  The stimulus render happens inside the window that criterion (a) inspects.
- **Construct.** Every delay in steps 1–4 happens *before* the onset timestamp, so the timestamp
  already contains it. Criteria (a) and (b) therefore exclude trials for a delay that does not bias
  the RT as computed. What can bias the RT is not checked:
  - latency after the timestamp (UI-thread mount, compositor, refresh switching);
  - response-side delay: touches are timed with `performance.now()` in the JS `onTouchStart`
    handler, not with the native event timestamp.

**Inference (likely, not proven).** On this device the stimulus render sometimes pushes the JS
thread past one vsync. The monitor interval that ends at the onset tick then lasts about 33 ms, and
(a) fires.

**Limit on that inference.** In the attention task, trials are at least 500 ms apart and the window
is under about 60 ms, so one long interval can flag at most one trial. If the attention session's
long ratio is of the same order as above (not reported), (a) alone cannot flag 49 trials. Then (b)
also fires. The split is undetermined.

## 5. Adaptive refresh (60/120 Hz)

- **Fact.** A median of 15.56 ms is neither 16.67 ms (60 Hz) nor 8.33 ms (120 Hz).
- **Inference.** It fits a loop ticking at about 60 Hz with skewed callback jitter, or a mix of
  single and double 120 Hz ticks. The stored summary cannot tell these apart.
- Revision 0's mechanism (session ratio above 0.15 through switching) is refuted for the two latest
  sessions.
- **What remains (inference).** The flag's threshold corresponds to one missed vsync at 60 Hz but
  about four at 120 Hz. A change of display rate therefore changes the flag rate. This *may* explain
  the variation between sessions (3/15 versus 7–8/15). This is not shown.

## 6. Do flagged trials count for accuracy metrics?

**Fact: yes, by design** (SCORING_SPEC: "Accuracy counts … use all scored trials. Timing flags
affect RT precision, not whether a response occurred.").

| Task | Uses all scored trials, flagged included | Excludes flagged trials |
|---|---|---|
| Sustained attention | omission rate, commission rate, d′ | go RT median, go RT CV |
| Working memory | hit rate, false-alarm rate, accuracy, d′ | n-back RT median |
| Symbol match | correct per minute, error rate | choice RT median |

**The "11 / 60" figure is `valid_trial_count`.** It counts trials with no timing or anticipation
flag, no false start and a plausible RT, so it is an RT-clean count. It appears in the export only,
plays no part in attention validity, and its name overstates what it means.

**Scientific justification: mostly justified, with caveats (assessment).**
- **The windows start at the onset callback.** The response window (attention 800 ms, n-back
  2000 ms) and the n-back visibility (500 ms) are timed from it. A delay *before* the timestamp
  does not shorten them.
- **Excluding flagged trials would add no protection.** The flag cannot see the failure that would
  matter for accuracy: the stimulus appearing later or for less time on screen than JS records.
  Excluding these trials would discard up to 80 % of attention data and select trials by device
  load.
- **Caveat.** Display latency after the timestamp and JS delay before the response timestamp shorten
  the effective window for every trial alike. Only responses within tens of milliseconds of the
  window end are affected. Size unknown.

## 7. Root-cause status

| Established | Not established |
|---|---|
| The mechanism is trial-level (path B), not session quality | Which of (a), (b) or (c) fires, and how often |
| The finding is pre-existing, not schema 9 | Whether the render cost, refresh switching or both drive (a) |
| Accuracy metrics are not affected by the flags | The size of post-timestamp and response-side latency |
| Criteria (a)/(b) target delays already inside the onset timestamp | |

## 8. Next diagnostic steps (proposed; no scoring change)

- **D1, offline reconstruction from the existing export.** No app change and no new build.
  - Foreperiods are deterministic from the stored `seed` and `mode` (`buildPlan`).
  - In the scored phase the next trial starts immediately after the previous record. So the emission
    time is about the previous record time (response time, or onset + response window) plus the
    foreperiod.
  - Estimated onset lag = `onsetMs` − emission. A lag over 50 ms points to (b). A small lag on a
    flagged trial points to (a) or (c), and the RT separates (c).
  - Also compare the RTs of flagged and unflagged trials.
  - Timer quantization adds up to about one frame of uncertainty; feasibility to be verified. Needs
    the owner's export, kept outside the repository.
- **D2, only if D1 is inconclusive.** Needs authorisation and a new APK. Record per trial which
  criterion fired, the onset lag and the nearest long interval. These are diagnostic fields only:
  flags, validity and scoring stay the same; the export and import format changes.
- **D3, phone-only A/B** of Motion smoothness Adaptive versus Standard, refresh-rate overlay
  (revision 0 procedure, still valid for refresh dependence):
  1. Settings → About phone → Software information → tap Build number seven times.
  2. Developer options → Show refresh rate.
  3. Run Practice → Reaction Time twice under Adaptive and twice under Standard. Note accepted or
     rejected, and the overlay value while waiting.

  A Standard-mode pass is not a remedy and validates nothing.

## 9. Proposed correction (justified in principle; details after D1/D2)

Each item needs an owner decision, a SCORING_SPEC entry and a versioning decision. Old sessions keep
their stored flags and are not re-scored.

- **Acceptance criteria are fixed before any device run.** They must include:
  - induced-load runs (T2) still produce flags or `poor`;
  - synthetic unit cases: a stall after the onset timestamp is flagged, one wholly before it is not;
  - the flagged versus unflagged RT comparison.
- **No change is accepted because it raises the pass rate.**

| # | Correction | Assessment |
|---|---|---|
| C1 | Take the onset from the first UI-thread frame after the stimulus is mounted (native frame callback; Reanimated `useFrameCallback` is available, its clock base still to be verified against `performance.now()`). Take the response from the native touch timestamp. Redefine "unreliable onset" as a long UI-thread interval at the onset frame | **Recommended.** Measures what the flag claims; also removes the response-side JS delay |
| C2 | Interim: restrict (a) to long intervals that end after the onset timestamp; keep (b) as a stored diagnostic, not an exclusion | Smaller change, still blind to presentation latency. It lowers the flag rate, so it can be mistaken for loosening. Acceptable only with the criteria fixed in advance |
| C3 | Let the share of flagged trials limit session quality for RT-derived metrics (all tasks) | Closes the §2 gap. A scoring change |
| C4 | Document `valid_trial_count` as an RT-clean count | Docs only; renaming would change the format |

**Recommended order:** D1 first, then C1 with acceptance criteria written before any run.
