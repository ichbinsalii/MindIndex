# MINDINDEX Scoring Specification

**Scoring version:** `score-1.9.0` (`SCORING_VERSION` in `src/core/scoring-engine/task-scoring.ts`)

This document is the reference for every number MINDINDEX shows about task performance. The code in
`src/core/statistics` (pure math) and `src/core/scoring-engine` (scoring rules) implements it. Large
language models never compute or change these numbers.

> **Status of thresholds.** Every numeric threshold, window size and floor in this document is an
> **engineering assumption that requires validation** (pilot reliability and usability data). None
> of them is a scientifically established cut-off. They are kept in one place in the code so they
> can be changed, and changing one requires a version bump (see [Versioning](#10-versioning-policy)).

## 0. Principles

- Scores describe **task performance relative to the user's own baseline**. There are no population
  norms, percentiles or comparisons with other people.
- Raw trials are always kept. Every metric can be recomputed from them.
- Measurement quality (validity, timing, interruptions) is kept separate from performance. A
  technical problem never counts as poor performance. The session is just not scored.
- Lifestyle data never enters a performance score. It is used only in exploratory associations
  (§8).
- Determinism: the same input with the same `SCORING_VERSION` always gives the same output. Nothing
  in `src/core` reads the clock or calls `Math.random()`. Seeds and times are passed in.
- No function returns `NaN` or `±Infinity`. Non-finite inputs are dropped. If a statistic is
  undefined, the function returns `null`, leaves the metric out, or returns a typed "insufficient"
  result.

## 1. Statistical primitives (`src/core/statistics`)

| Function | Definition |
|---|---|
| `mean`, `sum` | Arithmetic mean over finite values (Kahan summation for bit-stable results). `null` if empty. |
| `sampleSd` | √(Σ(x−x̄)²/(n−1)); `null` if n < 2. |
| `median`, `quantile(p)` | Hyndman–Fan type 7 (linear interpolation, R/NumPy default); p ∈ [0, 1]. |
| `mad` | Raw median absolute deviation, median(\|x − median(x)\|). |
| `scaledMad` | `mad × 1.4826` (consistent estimator of σ under normality; Leys et al., 2013). |
| `coefficientOfVariation` | sampleSd / mean, only for mean > 0 (RT use-case); else `null`. |
| `ranks` | 1-based ranks, ties get the average rank. |
| `pearson` | Product-moment r over complete finite pairs; `null` if n < 3 or a series has (numerically) zero variance. |
| `spearman` | Pearson r of average ranks. |
| `linearResiduals(y, x)` | OLS residuals y − (a + b·x), used for detrending. |
| `theilSenSlope(y)` | Median of all pairwise slopes of y against index 0, 1, 2, … (Sen, 1968). Robust to outliers. |
| `normCdf` | Hart (1968) / West (2005) double-precision algorithm. |
| `invNormCdf` | Acklam's rational approximation plus one Halley refinement step. Accurate to about 1e-9 or better. |
| `regularizedIncompleteBeta` | Continued fraction (modified Lentz), Lanczos ln Γ. |
| `studentTCdf`, `correlationPValue(r, n)` | Two-sided p for H0: ρ = 0 via t = r√((n−2)/(1−r²)), df = n − 2. Computed as I₁₋ᵣ²((n−2)/2, ½). |
| `benjaminiHochberg` | BH-adjusted p-values (q), monotone, capped at 1, in original order (Benjamini & Hochberg, 1995). Invalid p are treated as 1 and still count toward m. |
| `dPrime` | z(H) − z(F) with the log-linear correction H = (hits+0.5)/(signal+1), F = (FA+0.5)/(noise+1) (Hautus, 1995). The correction is applied to every session so values stay comparable. `null` if either trial type has 0 trials. |
| `mannWhitney(a, b)` | U for `a`, normal approximation with tie-corrected variance and 0.5 continuity correction, two-sided p. Rank-biserial = 2U/(n₁n₂) − 1, where positive means `a` tends to be larger. `null` if either n < 3. |
| `mulberry32`, `hashStringToSeed` (FNV-1a), `shuffle` (Fisher–Yates, non-mutating), `randInt` | Seeded deterministic randomness. Not cryptographic. |

## 2. Trial exclusion rules

Applied by `computeSessionMetrics`:

1. **Practice trials** (`practice: true`) are never scored.
2. Trials flagged **`interrupted`** are never scored.
3. The **scored trials** are what remains. `scored_trial_count` = their number.
4. **RT statistics** also exclude trials flagged `timing_unstable` or `anticipation`, trials with
   RT < **100 ms** (engineering assumption), and trials with no or non-finite RT.
5. `valid_trial_count` = scored trials with no exclusion condition (no timing/anticipation flag, not
   a false start, and no RT that is below 100 ms or non-finite). **Read it as an RT-clean count, not
   as the number of trials that count** (F-S4A-1, C4; documentation only, no scoring change). It
   decides no validity rule and is stored and exported only. For sustained attention, working memory
   and symbol match, every scored trial enters the accuracy metrics whatever this count is: the
   outcome of a trial does not depend on its timing flag. The flag changes an outcome only for
   reaction time, where a fast response on a flagged trial is not made a false start. A low count
   there means few trials contributed to the RT-derived secondary metrics. The name is kept for
   format compatibility.

Accuracy counts (hits, misses, false alarms, correct rejections) use all scored trials. Timing
flags affect RT precision, not whether a response occurred.

**Unreliable onset (trial runner, since `score-1.0.1`).** A trial is flagged `timing_unstable` when
(a) a long frame occurred within ±1 frame of onset (reaction time `1.1.0`: see below), (b) the onset frame arrived more than
`ONSET_LAG_LIMIT_MS` = 50 ms after the stimulus was emitted, or (c) the response arrived before the
onset frame was confirmed (onset then falls back to the emission time). On such trials a fast
response is never converted into a false start or flagged `anticipation`: the timing failure is the
system's, not the person's. Responses during the foreperiod (RT < 0) remain false starts.

**Reaction time `1.1.0` on Android (D-080).** Instead of (a), a trial is flagged when the frame that holds the
light was completed more than 20 ms from the noted onset, or when Android reports no such frame. That frame is
the first one whose drawing began after React handed the light over. The response is the time Android gave the touch. A touch
dated before the request for the light is a false start; one dated between the request and the noted onset falls
under (c); one dated before the trial began is ignored. Where Android does not give these reports, the run is
timed as in `1.0.0`, and `timing.clock` says so.

## 3. Per-task metrics and validity

Reason codes are stable snake_case strings stored in `invalidReasons`.

### 3.1 Reaction time (`reaction_time`, domain `reaction`)

| Metric | Formula |
|---|---|
| `rt_median_ms` | median of valid RTs of `hit` trials |
| `rt_mad_ms` | raw MAD of the same RTs |
| `false_start_count` | scored trials with outcome `false_start` |
| `lapse_count` | valid RTs > **500 ms** |

Valid when all of these hold:
- ≥ **8** valid RTs (`too_few_valid_trials`)
- valid RTs ≥ **60%** of scored trials (`low_valid_trial_ratio`)
- false starts ≤ **30%** of scored trials (`too_many_false_starts`)

### 3.2 Sustained attention (`sustained_attention`, go/no-go, domain `attention`)

`expectsResponse: true` = go, `false` = no-go.

| Metric | Formula |
|---|---|
| `omission_rate` | go misses / go trials |
| `commission_rate` | no-go false alarms / no-go trials |
| `go_rt_median_ms` | median valid RT of go hits |
| `go_rt_cv` | sampleSd / mean of valid go-hit RTs; only if ≥ **5** such RTs |
| `dprime` | `dPrime(go hits, go misses, no-go FA, no-go CR)` |

Valid when all of these hold:
- ≥ **20** go trials (`too_few_go_trials`)
- ≥ **5** no-go trials (`too_few_nogo_trials`)
- omission rate < **0.5** (`high_omission_rate`)

This is a go/no-go-*inspired* task. It is not a validated clinical continuous performance test.

### 3.3 Working memory (`working_memory_nback`, domain `working_memory`)

Targets are trials with `expectsResponse: true`.

| Metric | Formula |
|---|---|
| `nback_hit_rate` | target hits / targets |
| `nback_false_alarm_rate` | non-target FAs / non-targets |
| `nback_accuracy` | (hits + correct rejections) / scored trials |
| `nback_dprime` | `dPrime(hits, misses, FA, CR)` |
| `nback_rt_median_ms` | median valid RT of target hits |

Valid when all of these hold:
- ≥ **5** targets (`too_few_targets`)
- ≥ **10** non-targets (`too_few_nontargets`)
- ≥ **1** response (`no_responses`)

Baselines are never shared across difficulty variants (e.g. 1-back vs 2-back) or run lengths (§6).

### 3.4 Processing speed (`symbol_match`, domain `processing_speed`)

| Metric | Formula |
|---|---|
| `correct_per_min` | correct / (timeLimitMs / 60 000). If there is no time limit, the span from the first scored stimulus onset to the last scored response is used. |
| `error_rate` | incorrect / (correct + incorrect) |
| `choice_rt_median_ms` | median valid RT of correct trials |

Valid when all of these hold:
- ≥ **10** responses (`too_few_responses`)
- error rate ≤ **0.5** (`high_error_rate`)
- a duration can be determined (`no_duration`)

### 3.5 Session status

If `status ≠ 'completed'`, the session is invalid and the status itself (`interrupted`,
`abandoned`, `invalid`) is the first reason. Metrics are still computed from the raw trials so they
can be inspected, but quality is `invalid` and the session never enters a baseline or score.

## 4. Quality classification

`quality` ∈ `usable | limited | invalid`:

1. Any validity reason → `invalid`.
2. Timing quality `poor`:
   - `reaction_time` → invalid (`timing_poor`), because its primary metric is an RT.
   - Other tasks → `limited`. Their primary metrics are accuracy-based, but RT-derived secondary
     metrics are less reliable.
3. Timing quality `fair`:
   - `reaction_time` → `limited`.
   - Other tasks → no effect.
4. `interruptionCount > 0` on a completed session → `limited`.
5. Otherwise → `usable`.

**Reason attribution (since `score-1.0.1`).** When a completed session is invalid and at least
`TIMING_UNSTABLE_REASON_SHARE` = 25 % of its scored trials are `timing_unstable`, `timing_poor` is
put first in the reasons, so the user sees the honest explanation (device timing) rather than
"too many missed". Validity itself is unchanged by this rule.

## 5. Primary metrics and scale floors (`TASK_SCORING`)

| Task | Domain | Primary metric | Direction | `minScale(median)` |
|---|---|---|---|---|
| reaction_time | reaction | `rt_median_ms` | lower is better | max(10 ms, 0.03 × median) |
| sustained_attention | attention | `dprime` | higher is better | 0.15 |
| working_memory_nback | working_memory | `nback_dprime` | higher is better | 0.15 |
| symbol_match | processing_speed | `correct_per_min` | higher is better | max(1, 0.03 × median) |

**Why a floor:** with a few very consistent sessions the MAD can be ~0, so a trivial change would
produce a huge z. The floor is an **engineering guard, not a scientific constant**, and its values
require validation.

## 6. Personal baseline (`computeBaseline`, `computeTaskBaseline`)

**Input.** `BaselinePoint`s (sessionId, startedAtUtc, localDate, value, installId, quality) for
**one** assessmentId + variant + run length. The caller excludes demo data (`isDemo`) and invalid sessions. Points
with quality `limited` may be passed in.

**Session-mode eligibility (since `score-1.5.0`).** Only Daily (`mode === 'daily'`)
and Full (`mode === 'full'`) sessions are eligible for longitudinal performance
analysis. Single-task sessions (`mode === 'single'`) are practice, regardless of
their assessment variant, completion status, quality or stored scoring version.
Apply `isEligibleForTrend` before first-session-per-day selection. A practice run
cannot occupy a day's first eligible position, advance familiarisation or
calibration, enter a reference or rolling window, or contribute to relative
scores, time-of-day comparisons, performance trends, chart context markers,
composites, weekly performance summaries, performance associations, experiment
comparisons or comparative report values. A practice-only day contributes no
performance point. A later eligible session on that day is evaluated under the
existing validity and first-session-per-day rules. Raw practice metrics remain
available in History, results and exports. Lifestyle logs remain independent of
session-mode eligibility. On the next analytics load, historical sessions,
including previously recorded Single runs, are re-evaluated under this
eligibility rule and all derived comparisons are rebuilt from eligible sessions.
Historical baselines, progress and displayed scores may therefore change.
Nothing is deleted, and stored session metrics, trials and original scoring
versions are preserved.

**Consistency eligibility (since `score-1.7.0`, P0-4).** A personal session qualifies for
calibration and scoring only when its consistency state is `consistent`
(`isQualifiedForCalibration`), whatever its provenance (`local`, `restored`, `unknown`). The
state comes from `checkConsistency` (`src/core/scoring-engine/consistency.ts`): the stored
status, quality, invalid reasons and metrics are recomputed from the stored trials with the
current session scorer and must match under the equality rule of
`docs/PHASE5_P0-4_PROVENANCE.md` §3.2, and the stored scoring and assessment versions must be in
the equivalence table (`MATCHING_SCORING_VERSIONS`, `MATCHING_ASSESSMENT_VERSIONS`). Records that
are `not_verifiable` (unknown version, or a structurally malformed record) or `inconsistent` are
dropped before first-session-per-day selection, exactly like practice runs: they cannot occupy
a day, advance familiarisation or calibration, enter a reference or rolling window, or
contribute to any relative score, composite, chart marker, weekly summary, comparison or report
value. They stay in History and on Trends ("Kept, not scored") with their raw primary metric and
the reason, never with a baseline-relative score, and are never called verified. Demo sessions
are exempt and stay isolated (`isDemo`). The labels are written at save (`local`), at restore
(`restored`, file labels ignored) and once by the schema-8 migration for pre-existing rows
(`unknown`). Imports reject `inconsistent` and malformed records; nothing stored is deleted or
rewritten, apart from the three label columns that the migration fills.

**Separate baselines per run length (since `score-1.8.0`, D-072).** Daily and Full runs have different
numbers of trials. The log-linear correction inside d′ depends on that number: a perfect run gives
4.09 (Daily) or 4.62 (Full) in attention, and 3.53 or 4.06 in 2-back. With one shared baseline and
unchanged ability, a Full run scored up to 0.9 z higher near the ceiling (simulated). The spread of
every metric also depends on the number of trials. Therefore:

- `runLengthOf` gives `daily` or `full`. Each length has its own familiarisation, reference, rolling
  window and status (`baselines`). A run is scored only against earlier days of the same length.
- The first valid eligible session of a day still represents that day over **both** lengths. A Full
  run before the daily check-in takes the day. A later run of the other length does not count.
- While the baseline of a length is calibrating, runs of that length have no z and do not enter the
  day comparisons (§9.10), even if the other length is established. Their results stay visible.
- Each **task version** has its own baseline as well (since `score-1.9.0`, D-080), by the same rules:
  another version measures differently. The baseline spoken of is that of the version of the latest
  result. An earlier version keeps its values; its runs are never compared with the new one.
- `mainLength` is the length the screens speak of (calibration progress, notes on the baseline): the
  one with the furthest baseline status, then the one with more days, then Daily.
- The results shown on the screens (§9.11) do not depend on a baseline and are not affected: they
  already state longer runs per daily run length.

A history of Daily runs alone keeps every score, baseline and composite of `score-1.6.0` (tested).
In a mixed history, Full days lose their z until eight earlier Full days exist, and references
that contained Full runs are rebuilt. Stored sessions and trials do not change.

**Config** (`DEFAULT_BASELINE_CONFIG`, all engineering assumptions requiring validation):

| Key | Default | Meaning |
|---|---|---|
| `familiarizationSessions` | 1 | The first N usable day-sessions are excluded from the reference (familiarity and early practice effect). |
| `maxFamiliarizationSessions` | 6 | Upper bound on familiarisation after the learning-trend extension (§6.1). Raised to at least `familiarizationSessions`; equal to it disables the extension. Since `score-1.2.0`. |
| `practiceTrendThreshold` | 1 | Improvement across a full reference, in reference-scale units, at which the learning curve counts as not yet flat (§6.1). Must be > 0. Since `score-1.2.0`. |
| `minSessions` | 7 | Reference sessions needed before any baseline or score is shown. |
| `referenceSessions` | 14 | Reference size at which the baseline is frozen. |
| `rollingWindow` | 7 | Most recent day-sessions in the rolling window. |
| `recalibratedAfterUtc` | — | Explicit recalibration instant. Only sessions strictly after it are used. |

Invalid config values fall back to the defaults, and `referenceSessions` is raised to at least
`minSessions`.

**Algorithm.**

1. Drop points that are `invalid`, have non-finite values, have an invalid `localDate`, or have a
   `startedAtUtc` without an explicit zone. Offset-less timestamps are rejected because their
   meaning depends on the device's time zone.
2. **First eligible session per day.** Sort by start time (ties broken by sessionId), then keep only the first
   remaining session for each `localDate`. A later re-test on the same day can never replace an
   earlier result. This removes any incentive to repeat tests until a "good" number appears
   (anti-cherry-picking and anti-compulsive). If the first session of a day is `limited`, that day
   gives no reference point; a later session the same day does not replace it.
3. If `recalibratedAfterUtc` is set, keep only sessions strictly after it. If that value cannot be
   parsed, the result is no data, never a silent fallback to the old history.
4. Usable sessions = remaining sessions with quality `usable`. Reference = usable sessions
   `[fam, fam + referenceSessions)`, where `fam` starts at `familiarizationSessions` and may be
   extended by the learning-trend rule (§6.1). `familiarizationUsed` reports the final `fam`.
5. If the reference has fewer than `minSessions` points → `{status:'calibrating', validSessions,
   required = familiarization + minSessions, remaining}`.
6. Otherwise:
   - `reference.median` = median of the reference values.
   - `reference.scale` = max(scaledMad, minScale(median)), always > 0.
   - `status` = `provisional` while n < `referenceSessions`, and `established` once it is reached.
   - **The reference is frozen once established.** Later sessions never move it, so long-term change
     stays visible instead of being absorbed by a drifting baseline. Users can re-baseline only
     through explicit recalibration, which is recorded and changes the fingerprint.
   - `rolling` = median and n of the last `rollingWindow` day-sessions, `usable` **and `limited`**.
     Recent performance is informative even when a session is only limited. `limited` sessions are
     kept out of the reference so that it is built only from the cleanest data.
   - `practiceSlopePerSession` = Theil–Sen slope of the reference values per session, or `null` if
     n < 5. It is reported for transparency. **No practice-effect correction is applied.** The
     directive allows one only when supported by evidence.
   - `deviceChanged` = the latest day-session's `installId` is not (one of) the most frequent
     installId(s) in the reference.
7. `baselineFingerprint(result)` = `SCORING_VERSION:` + 64-bit hex (two FNV-1a passes) of the
   version, status, config and reference session ids. Store it with each score for traceability.

### 6.1 Learning-trend extension (since `score-1.2.0`)

People usually get faster and more accurate during their first sessions of a new task because they
are learning the task, not because their underlying performance changed. A single familiarisation
session may not cover this, and a reference built on a still-rising curve would make later,
plateaued results look like improvement. MINDINDEX therefore lets the familiarisation period grow
while the learning curve is visibly still going. **No value is adjusted** (no "practice
correction"); only *which* sessions form the reference changes.

Applies only when the task's direction is known (`computeTaskBaseline`; `computeBaseline` without
`higherIsBetter` keeps a fixed familiarisation).

```
fam = familiarizationSessions
learningTrend = 'none'
while the candidate reference usable[fam, fam + referenceSessions) is FULL:
    drift = practiceDrift(values, scale(values), higherIsBetter)
          = Theil–Sen slope per session × (n − 1) / scale, signed so + = better
    if drift < practiceTrendThreshold:   learningTrend = 'none'; stop
    if fam ≥ maxFamiliarizationSessions: learningTrend = 'persisting'; stop
    fam += 1; learningTrend = 'settling'
```

- The check runs only on a **full** window. Before the first full window nothing is checked, so
  the earliest score appears at the same time as before (`familiarizationSessions + minSessions`
  usable sessions).
- While the window is sliding, the reference has fewer than `referenceSessions` points, so the
  baseline is `provisional` with `learningTrend = 'settling'`. It is never set back to
  `calibrating`: once a score has been shown, a score keeps being shown.
- **Frozen references stay frozen.** Each decision depends only on a full, fixed window of
  earlier sessions, so later sessions cannot change an `established` reference or its
  fingerprint.
- Only an *improving* trend extends familiarisation. A worsening trend is not a learning effect
  and is not hidden.
- `persisting`: the cap was reached while the trend was still present. The reference is frozen
  anyway, and the app says that results may still partly reflect getting used to the task.
- `scale` is the same robust scale as the reference (`max(scaledMad, minScale)`), so the threshold
  reads "the trend across the window is at least one usual day-to-day spread".
- The default cap (6) and threshold (1 scale unit) are engineering assumptions; per-task learning
  curves are to be measured in the pilot (SCIENCE.md §4).
- `familiarizationUsed`, `maxFamiliarizationSessions` and `practiceTrendThreshold` are part of the
  baseline fingerprint.

Not yet implemented, though the directive asks for it to be evaluated: time-of-day effects on the
baseline. `localHour` is stored, so this can be added later.

## 7. Relative score and composite

### 7.1 `relativeScore(value, reference, higherIsBetter)`

```
z = (value − reference.median) / reference.scale
z = −z            if lower is better        (so positive always = better than your own usual)
z = clamp(z, −4, 4), rounded to 2 dp (half away from zero)
band = above_usual if z ≥ 1, below_usual if z ≤ −1, else within_usual
```

The clamp exists because beyond ±4 the robust scale stops being a meaningful ruler, and one extreme
session should not dominate a composite. `null` for non-finite inputs or scale ≤ 0. "Below usual"
is an ordinary fluctuation, not a warning.

### 7.2 Composite (`computeComposite`), EXPERIMENTAL, not displayed since D-067

**No screen and no report shows this number.** It is still computed because the consistency notices
(`consistencyImpact.ts`) and the frozen evaluations compare it, and it is not stored. The "points"
of the day comparisons (§9.10) use the same scale for one task: `10 × z`.

- Only domains with quality **`usable`** count. `limited` does not.
- If fewer than `minDomains` (default **3**) count →
  `{status:'insufficient', reason:'too_few_usable_domains'}`. No composite is forced from inadequate
  data.
- Otherwise: `zMean` = mean of the (re-clamped) domain z values, and
  `index = clamp(round(100 + 10 × zMean), 60, 140)`.

**Meaning:** 100 = your own reference baseline, and 10 points ≈ one typical session-to-session
variation. This is an arbitrary product scale. **It is not a percentage, a percentile, an IQ, a
measure of brain health, or a diagnosis**, and it is never compared between people. Domain results
must always remain visible on their own. Whether combining domains is scientifically defensible is
an open question (equal weighting is an assumption, and domains may correlate).

## 8. Data-sufficiency state (`dataState`)

The first matching rule wins:

1. Session `interrupted` → **interrupted**. It is not scored and never penalised.
2. Baseline missing or `calibrating` → **calibrating** ("Establishing your baseline").
3. No session, non-completed session, or quality `invalid` → **insufficient_data**.
4. Quality `limited` **or** baseline `provisional` → **limited**.
5. Otherwise → **usable**.

No confidence intervals or confidence percentages are produced. The current method does not support
a formal interval for a single session.

### 8.1 Time-of-day context (`timeOfDayContext`, since `score-1.1.0`)

Descriptive only; it never changes a value, score, baseline or validity.

- History = local start hours of the task's earlier scored day-sessions (before today).
- With fewer than `minHistory` = **5** valid hours → `insufficient`.
- Typical hour = circular medoid: the observed hour with the smallest summed circular distance
  to all others (so 23:00 and 01:00 give midnight, not noon); ties → earliest hour.
- A session is `unusual` when its circular distance from the typical hour is ≥ `shiftHours` =
  **4** h. The UI then says the session is less comparable with the baseline.
- Engineering assumptions, not validated thresholds. Time of day is not yet modelled in the
  baseline itself (no stratification or adjustment).

## 9. Longitudinal analytics

### 9.1 Daily series (`buildDailySeries`)

- Returns one entry per calendar date in [start, end].
- `value` = the first eligible valid (usable or limited) session of the day, or `null` for missing days.
  Missing days are **never interpolated**.
- Dates are `YYYY-MM-DD` labels, mapped to UTC midnights, so every day is exactly 24 h. This makes
  the calculation immune to DST (tested on 2026-03-29 and 2026-10-25).
- Ranges longer than 36 600 days, or with invalid input, return `[]`.

### 9.2 Lifestyle associations (`analyzeAssociations`), exploratory only

**Not displayed since `compare-1.0.0` (Phase 5, D-056/D-057).** Insights and the PDF report no
longer show ρ, p, q, strength labels, reportability or any ranking. The engine and its tests are
retained unchanged; removing them belongs to P2-11. What is displayed instead is §9.10.

Defaults: `minPairs 14`, `alpha 0.10`, `minAbsRho 0.3` (engineering assumptions).

Eligible lifestyle variables are sleep hours, sleep quality, stress, mental fatigue, focus, energy, mood, screen minutes, short-form video minutes and study/work hours. Ratings are integer observations from 0 through 10 inclusive. Zero is recorded data. Null is missing. Historical 1–5 ratings are excluded from analysis without conversion. Historical durations remain eligible. Physical activity, caffeine and long-form video are excluded from the tested family. Apply eligibility before calculating complete pairs and the Benjamini–Hochberg adjustment.

For every lifestyle variable × domain pair:

1. Complete pairs = days where both values are finite. Duplicate dates keep the first after
   sorting, and invalid dates are dropped. If n < `minPairs`, the pair is untested with reason
   `insufficient_pairs`.
2. **Detrend** both series: take OLS residuals against days since the first day (calendar
   distance, so gaps are respected). This controls for practice effects and slow drift, which would
   otherwise make any two trending series look related. A series that is constant or perfectly
   linear in time is untested with reason `no_variation`.
3. Compute Spearman ρ on the residuals, and p from `correlationPValue(ρ, n)` (t approximation).
4. Apply Benjamini–Hochberg q across **all tested pairs** of the call.
5. Output, per pair: n, ρ (2 dp), p, q, direction (sign of ρ; ρ = 0 is labelled positive and is
   never reportable), and strength (|ρ| < 0.3 weak, < 0.5 moderate, ≥ 0.5 strong).
6. `reportable` = n ≥ minPairs **and** q < alpha **and** |ρ| ≥ minAbsRho. The thresholds use the
   rounded ρ, so the displayed value agrees with the flag.

Since `score-1.3.0`, `analyzeAssociationsWithLifestyle` adds the four ordered pairs in §9.5
to the same analysis. Their second value comes from lifestyle logs (`outcome`) instead of a
task (`domain`). The same engineering thresholds and detrending apply, including the default
14 complete days. One BH correction covers both families together, so domain q-values and
reportability may change in this opt-in analysis. Sleep hours × reaction is already a domain
pair and appears only once. `analyzeAssociations` retains its original domain-only family.

Only data is returned. Wording lives in the UI and i18n layer, and must be non-causal ("tended
to…", "more observations are needed").

**Limitations:**
- **Multiple comparisons.** BH controls the expected false discovery rate only among the pairs
  tested in that call. Repeatedly re-running the analysis as data accumulates inflates false
  discoveries further.
- **Confounding.** Days differ in many unmeasured ways (illness, workload, mood, schedule). An
  association is not an effect.
- **Small n.** With 14–30 days, ρ estimates are very imprecise and the t approximation to
  Spearman's p is rough.
- **Autocorrelation.** Daily observations are not independent. Linear detrending removes only a
  linear trend, so p-values are likely anti-conservative. The extra degree of freedom used by
  detrending is also not subtracted.
- **Self-report bias.** Lifestyle values are self-reported (recall, expectation and
  social-desirability effects), and the user can see their own scores, which may influence what
  they report.
- **Reverse direction.** For example, poor performance could prompt different behaviour.
- The method uses Spearman on linear residuals, which is a pragmatic hybrid. Non-linear trends are
  not removed.

### 9.3 Change markers (`markerPeriods`, `changePeriods`, stored as "experiments")

A marker is one habit and one day: "from today on". It has no duration, no daily note and no goal
(D-073). **Test results are not compared between its two sides (D-067).** Practice, the season and
ordinary day-to-day movement change them without random order of the days, so a few weeks cannot show
what the habit does. The former comparison (`compareExperimentPeriods`: medians of z, Mann–Whitney,
rank-biserial r) is no longer part of the app. It lives in `tests/helpers/experimentAnalysis.ts` for
the acceptance checks of the demo generator.

- **Placing.** Only on the current local day, one marker a day. A stored record whose habit this
  version does not know is not shown and does not take the day. It cannot be moved. It can be taken
  back only while its day has not passed. Otherwise the day could be chosen after seeing the values.
- **Periods.** Fixed when the marker is placed: `MARKER_WINDOW_DAYS` = **28** days on each side.
  Before = `[day − 28, day − 1]`, after = `[day + 1, day + 28]`, inclusive local dates, up to today.
  The marked day itself counts on neither side: part of it lies before the change, and the sleep
  logged on it is the night before. 28 days hold four of each weekday. The number is an engineering
  assumption.
- **Other markers.** A marker that lies inside these periods is named, because it moved the same
  measures. Its days are not removed.
- **Plans of earlier versions** are the same records. Each is shown as a marker on its first day and
  keeps its own reference period and its own last day. A plan stopped early ends on the local date on
  which it was stopped. A plan stopped on or before its first day has no day after it and is not shown.
  The if–then sentence, the set-up steps and the daily notes stay stored, exported and restored, but no
  screen shows them.
- **In the charts** the marked day is a dashed vertical line. Technical markers (device, task version,
  recalibration, consistency check, restore) are dotted.

### 9.4 Guide suggestion: removed

`guideSuggestion` picked a guide page when several days were below the "usual" band. It was removed
with the bands (D-067).

### 9.5 Early observations (`earlyObservations`, since `score-1.3.0`)

**Not displayed since `compare-1.0.0`.** Its user-median split and its reportability filter were
replaced on screen by the fixed bands in §9.10. The function and its tests are retained.

The fixed `LIFESTYLE_PAIRS` in order are short video minutes × stress, short video minutes ×
focus, sleep hours × focus, and screen minutes × sleep hours. These descriptive comparisons
are inconclusive and carry the self-report and confounding limitations in §9.2. They do not
change performance scores or undergo significance testing.

For §§9.5–9.6 use the first log per valid local date, ignoring future dates and keeping gaps.
Use demo logs only for an entirely demo input. Invalid today yields an empty window.
Windows and thresholds are **engineering assumptions**.

- Within the last 28 calendar days including today (`windowDays`), retain finite pairs.
  Require at least 7 paired days (`minDays` can raise this). Split on the personal median
  of the first variable. Equal values count toward n but join neither low nor high.
- Require at least 3 days per group. Insufficient results give counts and available medians,
  with reason `too_few_days`, `too_few_per_group` or `non_finite` for numerical overflow.
- Difference is the high group's second-variable median minus the low group's. Direction
  follows its sign (positive, negative or flat). Report only absolute differences of at least
  2.5 rating points on the 0–10 scale, 0.5 hours or 30 minutes, according to the second variable's unit.
  Apply the rating threshold to the unrounded difference between group medians.
  Historical 1–5 ratings do not contribute to paired counts, group medians or agreement counts.
- For reportable differences, `agreeingDays` counts low-group values strictly below the high
  median for a positive difference, strictly above for a negative one. The denominator is
  `nLow`. Otherwise the count is zero.

### 9.6 Week over week (`weekOverWeek`, since `score-1.3.0`)

Compare today through 6 days ago with 7 through 13 days ago, inclusive. For short video
minutes, sleep hours, stress, focus and screen minutes separately, return each week's finite
count and median (null if unavailable). Change is current minus previous in original units.
Fewer than 3 observations in either week or non-finite arithmetic yields `insufficient` and
null change. The 7-day windows and 3-day minimum are **engineering assumptions**.

Stress and focus use only eligible 0–10 ratings. Calculate each metric's valid count independently within each seven-day window. A week containing fewer than three eligible observations for that metric produces an insufficient comparison. Historical duration observations remain eligible across the scale transition.

### 9.7 Everyday measures around a marker (`compareLifeOutcomes`, since `score-1.4.0`)

**Purpose.** State the recorded everyday measures before and after a marked day: day
counts and medians, nothing else. These are descriptive observations in everyday units.
They never enter task scores, calibration, baseline selection or the composite.

**Inputs.** `compareLifeOutcomes(daily, periods, minPerPeriod = 5)` accepts daily
observations with canonical local dates (`YYYY-MM-DD`) and the marker's
`referenceStart`, `startDate` and last day (§9.3). The caller supplies one isolated
data set and only observations available at the time of the report.

| Metric | Accepted range | Display precision | Returned unit |
| --- | --- | --- | --- |
| `sleepHours` | 0–24 | 5 minutes | hours |
| `focus` | 0–10 | 0.1 | self-reported rating |
| `screenTimeMin` | 0–1440 | 1 minute | minutes |
| `shortVideoMin` | 0–1440 | 1 minute | minutes |

**Windows.** Use the local-date windows from §9.3. Before covers
`[referenceStart, startDate − 1 day]`. After covers `[startDate + 1 day, last day]`.
Both windows include their endpoints. Ignore `startDate` and dates outside the windows. Until D-073
the first day of a plan counted as a day of the plan.

**Duplicate dates.** The last input row for a local date wins. It replaces the
entire earlier row, including null fields. There is no field-by-field merge.
Each local date contributes at most one observation per metric.

**Missing data.** Process metrics independently. Ignore null, non-finite and
out-of-range observations. Retain valid zero durations and zero focus ratings.
Exclude historical 1–5 focus observations from both periods. Missing focus does not exclude other valid metrics from that date.
Never fill missing dates or substitute zero.
A day does not need a task score or an adherence entry to contribute.

**Minimum observations.** Require `minPerPeriod` usable days per metric in
each period. The default is 5. Round a finite override up to an integer, with
a floor of 3. A non-finite override
uses 5. These minimums are engineering assumptions, pending validation.

**Output.** Return all four metrics, each with `preN` and `afterN`.

- `insufficient` when either side has too few observations. Both medians are null. Counts remain
  available, including zero for an entirely missing period.
- `ok` when both sides qualify. Return `preMedian` and `afterMedian`.

There is no test, no effect size and no sentence about a direction. Until D-067 a rank-biserial r
chose between "most days were above", "below" and "overlap". The ±0.5 thresholds behind that had no
basis, so the sentences were removed.

**Rounding.** Take the median of unrounded values, then round. Use
`Math.round(x × scale) / scale`, with scale 12 for sleep, 10 for focus and
1 for minute durations. Exact positive half steps round upward. Sleep stays
in hours. The UI can convert it to hours and minutes.

**Interpretation.** This is an observational before/after comparison.
Self-report error, missing entries, weekday patterns, expectation effects
and other simultaneous changes limit interpretation. No causal conclusion,
significance claim or diagnosis follows. No p-value is displayed.
A personal task baseline is unnecessary for reporting these observations.
Performance scores retain their existing calibration requirements.

Weekly snapshots are outside this version.

### 9.8 Reliability thresholds

**Status:** Engineering assumptions under `score-1.6.0`, unchanged up to `score-1.9.0`. These rules determine
data sufficiency and comparability. Their presence does not establish measurement
reliability. This section documents existing behaviour without changing scores.

#### Implemented thresholds

File names below are relative to `src/core/scoring-engine/`.

| Source | Current rule |
|---|---|
| `session-metrics.ts` — `MIN_PLAUSIBLE_RT_MS`, `LAPSE_THRESHOLD_MS` | Exclude RTs below 100 ms from RT statistics. Count valid reaction-task RTs above 500 ms as lapses. A lapse alone does not invalidate a session. |
| `session-metrics.ts` — `VALIDITY_RULES.reaction_time` | ≥8 valid hit RTs, valid RTs ≥60% of scored trials, false starts ≤30%. |
| `session-metrics.ts` — `VALIDITY_RULES.sustained_attention` | ≥20 go and ≥5 no-go trials, omission rate <50%. The RT coefficient of variation separately requires ≥5 valid go-hit RTs. |
| `session-metrics.ts` — `VALIDITY_RULES.working_memory_nback` | ≥5 targets, ≥10 non-targets and ≥1 response. |
| `session-metrics.ts` — `VALIDITY_RULES.symbol_match` | ≥10 responses, error rate ≤50% and a determinable positive duration. |
| `session-metrics.ts` — `computeSessionMetrics`, `TIMING_UNSTABLE_REASON_SHARE` | Poor timing invalidates reaction time and limits other otherwise valid tasks. Fair timing limits reaction time. An interruption during an otherwise valid completed session limits quality. At ≥25% unstable scored trials, an already invalid completed session can receive a timing explanation first. This percentage does not independently invalidate a session. |
| `eligibility.ts` — `isEligibleForTrend`, `runLengthOf` | Daily and Full only, each with its own baseline, also per task version. Exclude Single practice before first-eligible-session selection. |
| `baseline.ts` — `DEFAULT_BASELINE_CONFIG` | Initially exclude 1 usable day for familiarisation. Require 7 subsequent usable days for a provisional reference and 14 for an established reference. On a full task reference, improving drift ≥1 reference-scale unit extends familiarisation one day at a time, up to 6 days. Freeze at the cap even if improvement persists. |
| `baseline.ts` — `computeBaseline` | Only usable first eligible day-sessions enter the reference. A limited first session retains that day's position. The rolling window includes usable and limited sessions, up to 7 by default. Reference slope requires ≥5 points. |
| `task-scoring.ts` — `TASK_SCORING` | Minimum reference scales are max(10 ms, 3% of absolute median) for reaction time, 0.15 for each d′ task and max(1, 3% of absolute median) for symbol match. |
| `scores.ts` — `dataState`, `DEFAULT_COMPOSITE_CONFIG` | No relative score before calibration. Provisional references or limited sessions give limited data status. The experimental composite requires ≥3 usable domains with finite z values. |
| `scores.ts` — `BAND_THRESHOLD`, `Z_CLAMP` | Bands start at ±1 reference-scale unit. Clamp z to ±4. Neither threshold establishes a reliably detectable change. |
| `time-of-day.ts` — `DEFAULT_TIME_OF_DAY_CONFIG` | Require ≥5 historical hours. A circular shift ≥4 hours is unusual. Descriptive only. |
| `analytics.ts` — `DEFAULT_ASSOCIATION_CONFIG`, `DEFAULT_EXPERIMENT_CONFIG` | Associations require ≥14 complete paired days, variation after detrending, BH-adjusted q <0.10 and rounded absolute ρ ≥0.30 to be reportable. Experiment comparisons default to ≥5 observations per period, with a floor of 3. |
| `observations.ts` — `earlyObservations`, `minStep`, `weekOverWeek` | Early observations default to ≥7 paired days in 28 days and ≥3 per median-split group. Reporting requires an absolute difference ≥2.5 rating points on the 0–10 scale, 0.5 hours or 30 minutes according to outcome. Weekly comparisons require ≥3 observations in each 7-day window. |

Sections 2–9 specify exclusions, ordering and boundary conditions. Lifestyle
and contextual analyses never modify task scores.

#### Evidence still needed

- Estimate test-retest agreement, within-person measurement error and the
  smallest distinguishable change for each task and variant.
- Evaluate familiarisation length, reference stability, scale floors, trial
  counts and the proportion of participants reaching calibration.
- Examine timing variability, device switches and interruption handling on
  real phones. `computeBaseline` reports `deviceChanged` from installation
  identifiers. That flag alone does not establish device equivalence or
  enforce separate references.
- Evaluate composite stability and whether its interpretation is understood.
  Assess association stability under missingness and repeated analysis.

No reliability coefficient, individual confidence interval or validated
change threshold is currently supplied. Simulated data and passing unit
tests establish no human measurement properties. Real-device engineering
checks in `docs/release/DEVICE_TIMING_PROTOCOL.md` are separate from human
reliability studies.

#### Proposed study criteria — needs owner decision, not implemented

These are candidate review criteria for discussion with a qualified
researcher before data collection. They have no effect on product behaviour.

| Candidate criterion | Proposed review threshold |
|---|---|
| Feasibility | ≥80% of scheduled sessions completed and ≥85% of completed task sessions usable. Report both denominators and uncertainty. |
| Calibration feasibility | ≥70% of enrolled participants reach a provisional reference for each scheduled daily task variant within 21 days. Report withdrawals and missing days separately. |
| Repeatability, subsequent measurement study | Per task and variant, review an absolute-agreement test-retest ICC with a candidate lower 95% confidence bound ≥0.70. Select the ICC model and sampling design before analysis. Also report within-person error in original units. |

The proposed numbers are planning assumptions. An ICC alone cannot establish
the precision of an individual's change. Report inconclusive estimates and
review device-specific results before making any reliability claim.

#### For the owner

**Proposals only — needs owner decision, not implemented.** After independent
review of measurement data, consider whether to require 14 usable reference
days before displaying any score, revise task-specific minimum trial counts
or scale floors, require recalibration after a confirmed device change, or
replace the ±1 band boundary with an empirically supported within-person
change threshold. Each could change displayed scores or their availability.
Any adoption requires evidence, explicit approval, tests and the versioning
process in §10.

### 9.9 Temporal associations (prototype, not displayed)

`analyzeTemporalAssociations` (`temporal-associations.ts`, version `temporal-0.1.0`) pairs
performance on day d with short-form video on day d − 1, and with the mean over days d − 3 … d − 1
and d − 7 … d − 1. Alignment is by calendar day, and a window must be fully recorded. The 12 tests
form a fixed family adjusted with BH, with BY reported alongside. No screen uses it, so no stored
or displayed output changes and `SCORING_VERSION` is not bumped. Full specification, measured
calibration and the Phase 2/3 proposals: `docs/STATISTICAL_ENGINE_SPEC.md`.

### 9.10 Descriptive day comparisons (`compareDays`, `compare-1.0.0`, displayed)

`compareDays` (`day-comparison.ts`, `DAY_COMPARISON_VERSION = 'compare-1.0.0'`) is the only
lifestyle analysis shown on Insights and in the PDF report (Phase 4 audit §3.3, P0-2; D-056).
It describes two fixed groups of the person's own days. It performs no test.

- **Window.** The 90 calendar days ending yesterday (`COMPARISON_WINDOW_DAYS`). Today is
  excluded, so a comparison does not change while today's check-in is in progress. Dates are
  local calendar dates; missing days are not filled in.
- **Pairing.** Same calendar date. Whether the habit came before or after that day's task is
  not recorded, and the screen says so. Lag pairing (P1-3) is out of scope.
- **Outcomes.** A task outcome is the usable domain z of the first usable session of the day
  (the same daily value every screen uses; practice and flagged sessions never count). It is
  shown as points, round(10·z), relative to the person's own baseline. A log outcome is the
  eligible recorded value (§9.2 eligibility: ratings are integers 0–10; durations as recorded).
- **Exposure.** The recorded value of the chosen variable. A rating recorded outside 0–10 is
  kept, never compared, and counted as "excluded by rule".
- **Fixed bands** (`COMPARISON_BANDS`, frozen, identical for every person, never chosen from
  results; values between the two bands are not compared):

  | Variable | Lower group | Higher group |
  |---|---|---|
  | Sleep hours | < 6 h | ≥ 7 h |
  | Screen time | < 120 min | ≥ 240 min |
  | Short-form video | < 30 min | ≥ 60 min |
  | Study or work | < 4 h | ≥ 8 h |
  | Ratings (sleep quality, stress, fatigue, focus, energy, mood) | ≤ 3 | ≥ 7 |

- **Minimum.** Both groups need at least 7 days (`COMPARISON_MIN_PER_GROUP`). Otherwise the
  status is `insufficient`, the group counts are shown and no statistic is computed.
- **Statistics.** Per group: n, median, first and third quartile (type-7 quantiles, Hyndman &
  Fan 1996). The difference is the higher group's median minus the lower group's median, in the
  outcome's unit. Nothing else: no p, q, interval, effect-size label, strength class,
  reportability flag or ranking.
- **Missingness.** Each comparison reports days in the window, days with the outcome, days with
  the exposure, days with both, days in the middle band and days excluded by rule.
- **Fixed sets and order.** Insights shows the pinned or suggested question (if any), then one
  person-chosen variable against all four domains in battery order, then the four fixed
  `LIFESTYLE_PAIRS` in their fixed order. The PDF report shows the three question pairs and the
  four log pairs, always all rows, in that fixed order. No row is hidden, promoted or sorted by
  its result.
- **Fixed copy.** "This compares your own days. It does not test whether the difference is
  real, whether it will continue, or what caused it."
- **Display rounding.** Medians, quartiles and the difference are each rounded only for display
  (task points to whole points; durations and ratings as in `formatLifestyle`). The difference is
  calculated from the unrounded medians and is never adjusted to agree with the rounded medians;
  the screen and the report say "calculated before rounding" (Phase 5 review round 1).
- **Report detail.** Each report row shows, per group, n, median and middle half in the outcome's
  unit, the completeness counts above (except the window, given once), the signed difference
  with its direction, and the method version.

- **Mixed set-ups.** `compare-1.0.0` does not separate installations or task versions. If the task
  results in the two groups, or the baselines behind their points, come from more than one, Insights
  and the report say so beside the difference (`mixedSetups`, D-067 review, point 3). The numbers are
  unchanged. Leaving such days out would change the method and needs a new version and an owner
  decision.

Lifestyle values never change a task score. No stored output changes: comparisons are computed
on display and not persisted.

**Versioning.** `compare-1.0.0` versions this display method on its own. `SCORING_VERSION`
stays `score-1.6.0`: task formulas, normalized metrics, eligibility, calibration, baselines and
performance scores are unchanged, and `SCORING_VERSION` is part of the baseline fingerprint
(`baselineFingerprint`), so a bump would mix stored versions before the P0-4 provenance and
migration work defines how versions are compared. This departs from the `score-1.6.0`
precedent (a lifestyle-analysis-only bump) and is recorded as D-057 for independent review.
The later `score-1.7.0` bump (P0-4, §10) changes which sessions enter a baseline; this display
method and `compare-1.0.0` are unchanged by it.
Any change to the window, bands, minimum, quantile type or fixed sets requires a new
`DAY_COMPARISON_VERSION`, tests and an entry here.

### 9.11 Shown results and recent results (`shown-1.0.0`, displayed since D-067)

What the screens and the report show for a task. **Descriptive only:** nothing here enters a
baseline, a relative score, a comparison or the composite, and `SCORING_VERSION` does not change.
Code: `src/core/scoring-engine/shown-results.ts`.

**Quantity per task (`shownValue`).**

| Task | Shown quantity | Decimals |
|---|---|---|
| `reaction_time` | `rt_median_ms` | 0 |
| `symbol_match` | `correct_per_min` | 1 |
| `sustained_attention` | mistakes = missed circles + taps on a diamond | 1 |
| `working_memory_nback` | mistakes = missed matches + taps on a letter that did not match | 1 |

- Counts come from the stored rates and the planned trial numbers (§3.2, §3.3). They are exact: a
  test runs every possible combination of misses and needless taps in every mode. If
  `scored_trial_count` differs from the plan, a rate gives no whole number, or the stored d′ is not
  the d′ of these counts, the result is null and the screens say that the counts are missing.
  Nothing is guessed. The d′ check exposes a run with the planned length but another number of
  targets (D-067 review, point 1). One case passes it: the same share of both kinds wrong. Its total
  is right, its two counts can be wrong. No generator of the app makes such a run. Sample data has a
  simulated d′ and the whole counts closest to it, so it is exempt.
- A longer run has more trials. Its mistakes are stated per daily run length (60 shapes, 26 letters).
- Adding both kinds of mistakes with equal weight is a display choice, not a measurement model. d′
  weighs them differently and stays the stored primary metric. Where one run is shown, both counts
  stand next to the sum, because the same sum can hide different behaviour. Medians, charts and the
  daily table of the report show the sum only. **Fewer mistakes do not have to mean better
  discrimination:** in a daily two-back, 1 of 8 matches found without a needless tap gives 7
  mistakes, 7 of 8 found with 7 needless taps gives 8. No text may say that a lower sum is better.

**Recent results (`recentResults`).** For a given day: the last 14 `usable` results **before** that
day, first valid session per day, after the familiarisation session, after the latest recalibration,
with the same task version and the same app installation. Missing days are not filled.

- **Familiarisation** is one usable day per task, counted once from the start of the history or the
  latest recalibration, as in the baseline. A new installation does not start a second one: the
  person already knows the task. Only the range starts again from zero.
- **Without a run today** the row uses the set-up of the latest result, so after a new installation
  it still shows the old range until the first new result.
- **Charts** draw the range across the whole width. If a chart also holds results from another
  set-up, Trends says that the shading uses only those that match the latest result.

- Fewer than 7: no range, only the number so far.
- Otherwise the values are rounded as shown and sorted, and the lowest and highest ⌊n / 4⌋ are left
  out. `lo` and `hi` are the ends of the rest, so both are results the person had. `within` counts
  the results in [lo, hi], ties included, so at least half of the n results are inside.
- 14 and 7 equal `referenceSessions` and `minSessions`. They are engineering defaults without
  validation. The range is a description of a few days. It is not a norm, a prediction interval or
  a test, and a result outside it has no meaning by itself. With unchanged performance and no ties a
  new result falls outside with probability 1 − (n − 1 − 2⌊n / 4⌋) / (n + 1): 50 % for n = 7 and
  53 % for n = 14. The task page says so.
- A run of limited quality shows its value, its label and its counts, but no range beside it. Limited
  runs never enter a range, so setting one beside it would invite a comparison the measurement does
  not support (changed after the D-067 review, point 4). Practice runs, unchecked runs and runs that
  are not scored show none either.
- Wherever a limited value is read (rows, history, chart readouts, daily table of the report) the
  label stands with it. A reaction value stands with its missed signals on every screen and in the
  report that shows a single run, also when the run was stored as `invalid`. Chart readouts show the
  value only.

**Answer counts (`answerCounts`).** For `symbol_match` the correct and wrong answers and the seconds
shown on the screens are derived from the stored rate and error share in the same exact way.

**A week or a report period (`periodResults`).** Per task: the median of the usable days, taken from
the values as shown; the number of usable days; the number of days of limited quality. No median is
given when the usable days come from more than one app installation or task version. Runs that were
not scored are counted and shown. Mistakes are stated with the run length they refer to.

## 10. Versioning policy

`score-1.7.0` (P0-4, D-058) changes session eligibility only: a personal session enters
calibration and scoring only if it is consistency-checked (§6, "Consistency eligibility"). The
session scorer (`computeSessionMetrics`), the saveRun status and quality derivation, task
formulas, metrics, floors, baseline configuration and the composite are unchanged, so
`score-1.7.0` is in the equivalence table next to `score-1.0.0`–`score-1.6.0`
(`docs/PHASE5_P0-4_PROVENANCE.md` §2). Sessions recorded before this version keep their stored
version and metrics. Displayed baselines and scores can change on the next analytics load where a
stored session is excluded; the measured effect on fixtures and demo data is reported in
`docs/PHASE5_P0-4_PROVENANCE.md` §5. No recalibration is requested.

`score-1.8.0` (D-072) changes which sessions share a baseline: Daily and Full runs each have their own
(§6). The session scorer, task formulas, metrics, floors and baseline configuration are unchanged, so
it is in the equivalence table as well. A history of Daily runs alone keeps every score. No
recalibration is needed.

`score-1.9.0` (D-080) gives each task version its own baseline. The session scorer, task formulas, metrics,
validity rules, floors and baseline configuration are unchanged, so it is in the equivalence table as well. A
history with one version per task keeps every score. No recalibration is needed.

`score-1.6.0` changes lifestyle analysis only. Task formulas, normalized metrics,
session eligibility, calibration, baseline selection and performance scoring remain
unchanged. Existing sessions retain their stored versions. This revision requires
no recalibration.

- `SCORING_VERSION` must be bumped for **any** change that can alter a stored or displayed output:
  formulas, thresholds, exclusion rules, floors, rounding, defaults, or statistical approximations.
  Refactors that provably keep outputs identical do not need a bump.
- Every session stores the `scoringVersion` it was scored with. Old sessions **keep their stored
  version and metrics**. They are re-scored only explicitly, from their raw trials, and that
  operation records the new version.
- Baselines are fingerprinted (`baselineFingerprint`), and the fingerprint includes
  `SCORING_VERSION`.
- Every change is documented here and in `CHANGELOG.md`, and architectural decisions go in
  `docs/DECISIONS.md`.
- The displayed lifestyle comparison carries its own analysis version (`DAY_COMPARISON_VERSION`,
  §9.10, D-057). It is not stored and cannot alter a task score or a baseline.
- The shown results carry their own version (`SHOWN_RESULTS_VERSION`, §9.11, D-067) for the same
  reason. D-067 removed displays and changed no stored or calculated value, so `SCORING_VERSION`
  stayed. `tests/unit/analytics/simplification-pin.test.ts` proves this with digests taken before.

## 11. References

- Benjamini, Y., & Hochberg, Y. (1995). Controlling the false discovery rate: A practical and
  powerful approach to multiple testing. *Journal of the Royal Statistical Society: Series B
  (Methodological), 57*(1), 289–300.
- Hautus, M. J. (1995). Corrections for extreme proportions and their biasing effects on estimated
  values of d′. *Behavior Research Methods, Instruments, & Computers, 27*(1), 46–51.
- Hyndman, R. J., & Fan, Y. (1996). Sample quantiles in statistical packages. *The American
  Statistician, 50*(4), 361–365.
- Leys, C., Ley, C., Klein, O., Bernard, P., & Licata, L. (2013). Detecting outliers: Do not use
  standard deviation around the mean, use absolute deviation around the median. *Journal of
  Experimental Social Psychology, 49*(4), 764–766.
- Sen, P. K. (1968). Estimates of the regression coefficient based on Kendall's tau. *Journal of the
  American Statistical Association, 63*(324), 1379–1389.

Numerical algorithms (implementation sources, not scientific claims): Hart's algorithm 5666 for the
normal CDF as presented by G. West (2005); P. J. Acklam's inverse-normal approximation; the Lanczos
approximation for ln Γ; and the modified Lentz continued fraction for the incomplete beta
(Numerical Recipes). They are verified in `tests/unit/statistics` against known reference values.
