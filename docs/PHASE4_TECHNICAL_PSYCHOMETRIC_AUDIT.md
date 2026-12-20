# MindIndex Phase 4: comprehensive technical and psychometric audit

**Status.** Complete; awaiting independent review and explicit owner approval before any
implementation (D-055). This is a read-only audit; only documentation changes.
- No production code, scoring engine, SCORING_VERSION or assessment configuration was changed.
- No simulation was run, and no new statistical method was implemented.
- No PR was merged.

**Authority.** D-055 (owner decision, 2026-12-20). The Phase 3 closure checkpoint is `604b87f`
(D-054).

**Baselines inspected:**
- **Production baseline:** `origin/main` at `49d6ddf` (the merge of PR #13).
- **Stacked PR branches,** inspected separately:
  - #14 `improve/statistical-inference-2-1` at `a2210a6`;
  - #15 `improve/statistical-engine-phase-3` at `803f7ea`;
  - #16 `improve/statistical-engine-phase-3-1` at `276c719`;
  - #17 `claude/sharp-hawking-73lsex`, closure checkpoint `604b87f`.

**Evidence labels:**
- **[F] Demonstrated defect:** a file and line show behaviour that is wrong against the product rules
  or the code's own documentation.
- **[R] Potential risk:** plausible, but not demonstrated.
- **[S] Verified from an official source**, with its URL and retrieval date.
- **[C] Conjecture or proposal.**

| Stage | Content | Status |
|---|---|---|
| 0 | Setup, D-055 | done |
| 1 | Psychometric audit of the four domains | done (checkpoint) |
| 2 | Data quality and capture; production analytics | done (checkpoint) |
| 3 | Repository and architecture | done (checkpoint) |
| 4 | Future research feasibility | done (checkpoint) |
| 5 | Prioritized remediation plan; executive summary | done |

---

## Executive summary (for the owner)

**What was done.** A read-only review of the production app (`main` at `49d6ddf`) and, separately,
of the open PRs #14–#17.
- **Nothing was changed.** No code, score, setting or merge was touched.
- **How the calculations were made.** All of them are exact arithmetic with stated assumptions.
  Nothing was simulated.
- **What was not imported.** No reliability figure from other apps or studies was used as if it
  described MindIndex.

**The main points, in plain language.**

1. **The four tasks are built carefully, but nobody yet knows how precise they are for one person
   from day to day.**
   - MindIndex has never measured its own day-to-day measurement error.
   - Until it does, no one can say how large a change has to be before it means something.
   - A small study using the existing daily tasks would answer this (P1-2).
2. **Three scoring issues can move a score for reasons that have nothing to do with the person.**
   - **Full sessions** are scored on a different scale from Daily sessions, but both feed the same
     baseline (PSY-1).
   - **A single slip** in the attention or memory task can push a very consistent user to the lowest
     band (PSY-2).
   - **The processing-speed task** cannot tell fast guessing from real performance (PSY-3).
   - All three are fixable together, in one scoring revision (P1-S).
3. **Timing on real phones has never been tested** (PSY-4). The reaction task depends on it, so this
   blocks release (P0-1).
4. **The Insights screen presents its statistics as more certain than they are.**
   - **It tests 44 pairs again on every visit.** Each test assumes days are independent, and they are
     not (AN-1 to AN-3).
   - **The labels overstate.** A "Clear pattern" at 14 days is compatible with no pattern at all
     (AN-4).
   - **The proposal** is to show plain side-by-side comparisons of your own days instead, with no
     "finding" labels and weekly updates (§3.3, P0-2).
5. **Some comparisons run in the wrong time order.**
   - Screen time and stress are logged for the whole day, but are paired with a session that
     usually happened earlier that day (DQ-4).
   - Pairing whole-day habits with the **next** day's session fixes this (P1-3).
6. **The large number on Today is a blend of the four domains, and its caption overstates how much
   it normally moves** (AN-7).
   - The proposal is to lead with the four domains and keep the blend secondary, labelled
     experimental (P1-1).
7. **Manual logging is protected against typing slips**, because sliders allow no free text. Two
   gaps remain:
   - nothing asks you to confirm an unusual value;
   - restored backups can carry values the app itself would refuse (DQ-1, DQ-2).
8. **Automatic tracking cannot measure short-form video.**
   - Apple's and Google's official interfaces report time per app (or per category or website),
     not per feature inside an app (§2.2).
   - Automatic sleep duration is available on both platforms.
9. **Privacy and security are sound by design, with gaps the repository's own tests already flag.**
   - The privacy notice says "delete all" removes the key, but it does not (P0-3).
   - Restored backups can carry scores that no recorded trial supports (P1-4).
   - A phone restored onto new hardware can lock you out of your data (P1-5).
10. **The statistical code in PRs #14–#16 is not used by any screen.** Merging it would add about
    2,800 lines of unqualified research code to the app. The recommendation is to keep it out of
    the app (ARC-6, §4.3).
11. **Future options:**
    - **Robustness bounds** describe how much your recorded history could change before a
      comparison flips. They are cheap and honest, but optional (§5.A).
    - **Randomized personal experiments** are possible, but a weekly-block design needs about
      **12 weeks** to detect even a large effect, and cannot reach a conventional test result at all
      within 4–6 weeks (§5.B).
    - **No reliable result should be promised within 30–90 days.**

**What happens next.**
- **Approval first.** This audit needs independent review and your explicit approval before any
  item is implemented (D-055).
- **The suggested first steps** are small and remove the most misleading claims: a descriptive
  Insights screen and a correct privacy statement (P0-2, P0-3). Then the device test (P0-1).

---

## 1. Psychometric audit

**Scope.** All four domains on `main` at `49d6ddf`: the task definitions, the scoring, the baseline
and timing.

**Method.**
- **Code reading.**
- **Deterministic arithmetic** in `docs/validation/phase4-calcs/psychometrics.py`, with its output in
  `psychometrics.out`. It does exact enumeration over binomial distributions, with no simulation.
- **What the arithmetic is.** Where it uses "true" hit or false-alarm rates, those are **illustrative
  assumptions**. They are not measured MindIndex properties.
- **What MindIndex has not measured.** It has no measured reliability coefficient, within-person
  error or minimum detectable change (SCORING_SPEC "Evidence still needed"; SCIENCE.md §7). None is
  imported here from other instruments or applications.

### 1.1 Task configuration as implemented

| Domain (task) | Daily scored trials | Full scored trials | Primary metric | Source |
|---|---|---|---|---|
| Reaction (simple RT) | 15; uniform foreperiod 1–4 s; 1.5 s window | 30 | median RT of valid hits | `tasks/reactionTime.ts:14–17, :36` |
| Attention (go/no-go) | 48 go + 12 no-go; ITI 0.5–0.9 s; 0.8 s window | 96 + 24 | d′, log-linear correction | `tasks/sustainedAttention.ts:17, :23`; `statistics/inference.ts:69–70` |
| Working memory (2-back letters) | 26 letters, 8 targets | 50, 15 | d′, log-linear correction | `tasks/workingMemory.ts:17, :22–23` |
| Processing speed (symbol–digit match, 2 buttons) | 45 s block | 90 s | correct responses per minute | `tasks/symbolMatch.ts:23`; `scoring-engine/session-metrics.ts:175` |

**Expected daily task time [D, illustrative response time]:** about 4.5 minutes (reaction 53 s,
attention 83 s, n-back 79 s, symbol 55 s). That excludes instructions, the pre-check and practice
feedback.

### 1.2 Findings

**PSY-1 [F] Daily and Full sessions are pooled into one baseline series, although their scores are
not on the same scale.**
- **Evidence.**
  - `features/analytics/buildAnalytics.ts:107` selects sessions by `assessmentId` and `variant`
    only. Both modes have the same variant (`standard`, `n2`), and Full is reachable from the Assess
    tab (`app/(tabs)/assess.tsx:52`).
  - With the log-linear correction, d′ depends on the number of trials:
    - A perfect session scores 4.09 (daily) against 4.62 (full) in attention, and 3.53 against 4.06
      in n-back. Both differences are about 0.53 d′, or 3.5 floor-scale units **[D]**.
    - Even away from the ceiling, the expected d′ differs at the same true rates. At illustrative
      rates of hit 0.97 and false alarm 0.10, it is 3.05 against 3.13 (attention) and 2.70 against
      2.91 (n-back) **[D]**.
  - Symbol match divides by a 45 s or a 90 s block, so warm-up and fatigue differ.
- **Consequence.** A Full session on a day scored against a mostly-Daily reference, or the reverse,
  can shift a relative score and its band for reasons unrelated to performance.
- **Remediation.** Choose one:
  1. key the baseline by mode;
  2. score only the daily-equivalent prefix of a Full session;
  3. exclude Full from the longitudinal series.

  Option 2 keeps one series without extra burden.
- **Change.** SCORING_VERSION bump, and a chart marker.

**PSY-2 [F] The d′ scores are coarse and have a ceiling. With the scale floor, a single trial can
flip a session from "usual" to the lowest band.**
- **Evidence [D]:**
  - **Step sizes.** One false alarm changes the daily attention d′ by 0.57, and one miss by 0.45. In
    the daily n-back, one miss changes it by 0.63, and one false alarm by 0.53. The scale floor is
    0.15 (`task-scoring.ts:38, :44`).
  - **The floor binds when the reference is mostly perfect.** If most reference sessions are
    perfect, the scaled MAD is 0, and the scale is the floor. A single false alarm then gives
    z = −3.8 (attention), and a single miss gives z = −4.2, clamped to −4 (n-back). The band is then
    "below usual" (`scores.ts:27–28`).
  - **Sampling noise alone is large.** At illustrative rates, the trial-sampling SD of one session's
    d′ is about 0.47–0.54 with daily trial counts. P(perfect session) is up to 0.12 in daily n-back.
- **Consequence.**
  - The primary metric cannot distinguish high performers: a ceiling effect.
  - Its variation is dominated by a handful of trials, so a "below usual" band can mean one slip.
  - **The mechanism is demonstrated; its prevalence in real users is unknown [R].**
- **Remediation.** Evaluate on existing and future data, without changing the task first:
  - a scale floor tied to the binomial sampling SD of the metric at the session's trial counts,
    instead of a constant 0.15;
  - reporting d′ together with hit and false-alarm counts;
  - a different primary metric for high performers, for example inverse efficiency or the
    RT-based secondary metrics already computed (`go_rt_median_ms`, `nback_rt_median_ms`).

  More no-go trials and n-back targets are discussed under §1.3.
- **Change.** SCORING_VERSION bump.

**PSY-3 [F] Processing speed: chance responding is not detected, and the primary metric rewards fast
guessing.**
- **Evidence.**
  - `correct_per_min` counts correct answers per minute of the time limit (`session-metrics.ts:175`).
  - The only accuracy rule is "error rate > 0.5 is invalid" (`session-metrics.ts:31, :185`).
  - With two buttons, chance accuracy is 0.5, and 54–55% of purely random sessions pass that rule
    **[D]**.
  - A random tap every 350 ms gives about 45 correct in 45 s, which is correct_per_min ≈ 60 **[D]**.
- **Consequence.**
  - A speed–accuracy shift, or disengaged tapping, can raise the processing-speed score.
  - The metric is not protected against chance responding.
- **Remediation.**
  - Make the validity rule accuracy significantly above chance: an exact binomial test on the
    session's responses.
  - Consider a guessing-corrected rate, (correct − incorrect) per minute, as the primary metric.
  - Report accuracy beside speed.
- **Change.** SCORING_VERSION bump.

**PSY-4 [F] The real-device timing protocol has never been run.**
- **Evidence.**
  - `docs/release/DEVICE_TIMING_PROTOCOL.md` requires results in `docs/TESTING.md` under "Device
    timing". No such section exists on `main`.
  - KNOWN_ISSUES: "Haptics, AppState backgrounding and timing still need a physical device".
- **Consequence.** RT-based metrics, especially reaction (primary) and the secondary RT metrics, have
  no evidence that the device's frame and touch timing is stable enough for within-person
  comparison. Timing is honestly flagged per session (`runner.ts` onset-lag rule;
  `session-metrics.ts:226–247`), but the flags themselves are not validated on hardware.
- **Remediation.** Run the protocol on the listed device classes before release.

**PSY-5 [R] Uncontrolled alternate-form variation.**
- **Evidence:**
  - **Reaction.** The foreperiods are drawn independently (`reactionTime.ts:36`). With 15 trials,
    the session mean foreperiod varies, with an SD of about 0.22 s **[D]**. A uniform foreperiod also
    has a rising hazard, so expectancy changes RT within the session.
  - **Symbol match.** The match proportion is a fresh coin flip per trial (`symbolMatch.ts:51`), so
    it varies between sessions. The key is re-randomised every session (`symbolMatch.ts:43`), so
    each 45 s block includes learning a new key.
  - **N-back.** Filler letters are random (`workingMemory.ts:43`), so the number of lures (n−1,
    n+1) differs between forms.
- **Consequence.** Form-to-form difficulty differences add between-session variance that looks like
  performance change. The size is unknown.
- **Remediation.** Use balanced forms:
  - a fixed multiset of foreperiods, shuffled;
  - an exact 50% match share;
  - lure counts controlled per form.

  These are cheap, change no trial count and add no burden.
- **Change.** Task version bump, with new form keys, and a SCORING_VERSION bump.

**PSY-6 [R] Practice effects are only partly handled.**
- **What exists.** Familiarisation is extended while a learning trend is visible, up to 6 sessions
  (`baseline.ts:223–242`), and values are never corrected.
- **What remains.** Symbol-key learning (PSY-5) and n-back strategy learning can continue past that
  window. KNOWN_ISSUES already lists the threshold and cap as assumptions.
- **Consequence.** Later "above usual" results may partly reflect practice.
- **Remediation.** Estimate per-task learning curves in the reliability study (§6) before changing
  the rule.

**PSY-7 [R] "Sustained attention" is a short go/no-go task.**
- **Evidence.** It has about 60 scored trials, in about 80 s.
- **Consequence.** That is too short to show a vigilance decrement. Its d′ mainly reflects response
  inhibition and discrimination at a fast pace. SCIENCE.md already says it differs from the SART.
  The user-facing domain label should not imply long-duration vigilance.
- **Remediation.** Copy review: for example, "attention (go/no-go)". This needs no scoring change.

**PSY-8 [R] Selective abandonment can partly defeat the "first session per day" rule.**
- **Evidence.**
  - Backgrounding marks the session interrupted, and invalid (`useTaskRunner.ts:86`;
    `session-metrics.ts:205`).
  - `firstSessionPerDay` skips invalid sessions (`baseline.ts:151`). A user who abandons a run that
    feels bad can therefore re-test, and the retry becomes the day's value.
  - The code comment's claim (`baseline.ts:140–144`) holds only for completed, valid sessions.
- **Consequence.** Small upward bias if abandonment depends on how the run is going. The prevalence
  is unknown.
- **Remediation.**
  - Store and show abandonment counts.
  - Flag days whose scored session followed an abandoned one.
  - Analyse the flagged days in the reliability study before deciding any rule change.

**PSY-9 [R] Device changes are marked, not handled.**
- **Evidence.** `deviceChanged` compares installation identifiers (`baseline.ts:261–265`). A device
  change produces only a chart marker (`app/(tabs)/trends.tsx:66`), and the reference is not
  re-established.
- **Consequence.** RT-based metrics include device latency. A new phone can shift scores without any
  change in the person (SCORING_SPEC already flags this).
- **Remediation.** Offer recalibration after a confirmed device change, as an owner decision listed
  in SCORING_SPEC.

**PSY-10 [R] Reaction median from 15 trials.**
- **Evidence.** SE(median) ≈ 0.32·σ_w with 15 trials, against 0.23·σ_w with 30 **[D]**. σ_w is not
  measured in MindIndex.
- **Consequence.** Unknown until σ_w is measured. Session-to-session noise may hide real change.
- **Remediation.** Measure σ_w and the between-session SD in the reliability study, then decide on
  trial counts (§1.3).

### 1.3 Trial counts, adaptive testing and optional extra sessions (proposals [C])

**The constraint.** Daily burden must be minimised, and the battery already takes about 4.5 minutes.
- **Lengthening every task is not proposed before reliability data exist.** The arithmetic shows
  diminishing returns. Doubling trials cuts the trial-sampling SD of d′ only from about 0.51 to 0.43
  in attention, and from about 0.47 to 0.43 in n-back, at the illustrative rates. The log-linear
  correction and ceiling limit the gain.
- **Re-balance before lengthening.** Most of the d′ coarseness comes from the small no-go and target
  counts: 12 and 8 daily. Moving trials from go to no-go, and from fillers to targets, at constant
  duration improves resolution without extra time. The effect on response prepotency must be judged.
- **Adaptive testing.**
  - **Advantages:** it avoids the ceiling (PSY-2) at a fixed time.
  - **Disadvantages:**
    - it changes the construct across sessions, which complicates within-person comparison and the
      baseline key (variant);
    - it needs an item-level model whose parameters MindIndex does not have;
    - it interacts with practice effects.

  It is not recommended before a reliability study.
- **Optional extra sessions.**
  - **Advantages:** averaging two sessions on some days reduces error without raising daily burden
    for everyone.
  - **Disadvantages:**
    - they conflict with `firstSessionPerDay`, which exists against cherry-picking;
    - they create unequal precision across days;
    - they risk compulsive use.

  If offered, the extra session must be pre-declared, counted regardless of its result, and shown as
  a separate, labelled series. Not recommended before the study.
- **Recommended order:**
  1. balanced forms (PSY-5);
  2. scoring fixes (PSY-1 to PSY-3);
  3. a pre-registered within-person reliability study, measuring σ_w, the between-session SD and
     learning curves;
  4. then decide trial counts per task.

### 1.4 Suitability of the primary metrics (summary)

| Domain | Primary metric | Suitable? | Main issue |
|---|---|---|---|
| Reaction | median RT | Reasonable for within-person use | 15 trials; device timing not verified; foreperiod expectancy (PSY-4, PSY-5, PSY-10) |
| Attention | d′ (log-linear) | Weak at high performance | ceiling and coarseness; mode mixing (PSY-1, PSY-2) |
| Working memory | d′ (log-linear) | Weak at high performance | 8 targets; ceiling; uncontrolled lures (PSY-1, PSY-2, PSY-5) |
| Processing speed | correct per minute | Not protected | rewards guessing; chance responding passes validity (PSY-3) |

**Not concluded here.** Within-person reliability, baseline stability and the minimum detectable
change are **unknown** for every domain. No claim about them can be made until the study in §6
exists.

## 2. Data quality and capture

**Scope.** On `main` at `49d6ddf`:
- the lifestyle log (input controls, limits, storage, restore);
- missingness and adherence;
- how logs are aligned in time with sessions;
- within-day aggregation;
- whether passive capture is feasible on iOS and Android.

**Method.** Code reading. The platform capabilities are checked against official documentation,
retrieved on 2026-12-20 and labelled [S]. Where a page does not state something, this report says
"not stated" and draws no inference from the silence.

### 2.1 Findings

**DQ-1 [R] Manual entry protects against decimal slips, but a slider's resting position can anchor
the answer. Nothing confirms an unusual value.**
- **Evidence.**
  - **There is no free-text entry.** Every duration is entered with a bounded slider or stepper in
    fixed steps: sleep 30 min, 0–14 h; screen time 30 min, 0–20 h; short-form video 15 min, 0–12 h;
    work 30 min, 0–16 h (`features/rhythm/logGroups.ts:28–40`, `logControls.ts:38–45`).
  - **Cross-field limits are enforced for new input.** These are the D-041 limits
    (`core/lifestyle/durationLimits.ts:17–22, 31–60`): for example, sleep plus awake activity must
    fit in 24 h, and short-form video cannot exceed screen time.
  - So a decimal slip (7.5 entered as 75) or a unit slip (hours read as minutes) cannot be made
    through the UI.
  - **Unit conversion has one owner.** Units are mixed in storage: sleep and work are in hours,
    screen time and short-form video in minutes. One function converts them
    (`logGroups.ts:24–26, 46–51`).
  - **Each empty field shows a resting position** that records nothing: sleep 7 h, screen time 3 h,
    short-form video 30 min, work 4 h (`logGroups.ts:28–40`).
  - **Nothing confirms an unusual value.** No code or string asks the user to confirm a value that
    is unusual against their own history. The only "unusual" copy in `src/i18n` is about time of
    day.
- **Consequence.**
  - **Anchoring [R].** A user who confirms a value near the resting position, without estimating,
    pulls reports towards it and shrinks their variance. Shrunken variance weakens every later
    association.
  - **Rounding to the step.** Reports are quantised to the step, which adds tied ranks to the
    Spearman analysis.
  - **Neither effect has been measured.**
- **Remediation [C].**
  1. **A non-blocking confirmation.** It would appear only when a value lies outside the user's own
     range so far (for example, beyond the observed min–max once 14 logs exist), or within one step
     of a ceiling. It shows the value back in words ("You entered 13 h 30 min of sleep. Keep?") and
     never prevents saving.
  2. **An optional "estimated / checked" marker** for durations. If adopted, it is a schema change.
  3. **A usability check of the resting position** before a redesign. Compare the distribution of
     recorded values with the resting values, as a descriptive check on existing data. It needs no
     new collection.
- **Version change.** None for item 1. A schema change for item 2.

**DQ-2 [R] Restored, legacy and stored values bypass the D-041 limits and enter the analysis
unflagged.**
- **Evidence.**
  - **Restore checks each field's range only.** `features/backup/parseExport.ts:222–228` accepts
    sleep and work at 0–24 h, and screen time and short-form video at 0–1440 min. It has no
    cross-field check: short-form video can exceed screen time, and sleep plus work can exceed 24 h.
  - **The database checks each column's range only** (`services/database/migrations.ts:61–66`, for
    example `sleep_hours` 0–24).
  - **Analysis eligibility keeps any finite duration** (`core/lifestyle/eligibility.ts:23–27`). Only
    ratings are restricted, to integers 0–10.
  - **This follows D-041 by design.** D-041 applies the new limits to new input only and never
    rewrites stored values.
- **Consequence.**
  - **What can enter.** A restored or older backup can carry combinations the current UI cannot
    produce, such as 20 h of sleep, or more short-form video than screen time.
  - **Their effect.** They enter the association pipeline without any marker. Spearman's ρ depends
    only on ranks, but the OLS detrending before it is not robust to outliers. A single extreme day
    can move both residual series.
- **Remediation [C].**
  - Keep D-041: never rewrite stored values.
  - Add a read-only **plausibility flag** computed at analysis time from the same D-041 rules.
    Flagged days would be excluded from associations and shown as "excluded: outside the input
    limits", with a count.
- **Version change.** It changes which days enter associations, so it is an analysis-version change
  recorded in SCORING_SPEC §9. It needs no schema change.

**DQ-3 [R] Missing data cannot be ignored here, and nothing records why it is missing.**
- **Evidence.**
  - **A day enters the association only with both records.** It needs a usable session for that
    domain and a log with at least one eligible value, on the same `localDate`
    (`features/analytics/associations.ts:39–60`). Every other day drops out.
  - **No reason is recorded for a missing session or log.** The only adherence data in the app is
    the self-reported yes / partly / no during an experiment (`core/experiments/index.ts:159–170`).
  - **There is no completeness summary.** The Insights screen shows paired-day counts against
    `minPairs` (`AssociationResults.tsx:52–64`), but no share of days with both records, and no
    comparison of days with and without a log.
- **Consequence.** If people skip the session or the log on bad days, both members of a pair are
  more likely to be missing exactly when the values are extreme.
  - **What this does.** It truncates the joint distribution and biases ρ, in a direction that cannot
    be known.
  - **What does not help.** Detrending and BH do not address this.
  - **Status.** The direction and size are unmeasured. This is a structural risk.
- **Remediation [C].**
  - Show completeness descriptively: the days with a session, with a log, and with both, over the
    analysis window.
  - Optionally, a one-tap reason when a session or log is skipped. This adds burden, so it should be
    tested for acceptability first.
  - Do not impute (product rule).

**DQ-4 [F] On the same date, part of the log describes the time before the session and part may
describe the time after it.**
- **Evidence.**
  - **Logs and sessions are joined on calendar date only** (`associations.ts:55–58`).
  - **The log's wording sets different time windows:**
    - sleep is "Sleep last night" (`i18n/en.ts:791`);
    - the evening prompt is "How did today go? Screens, stress and focus" (`en.ts:493`);
    - screen time, short-form video, work, stress, fatigue and focus describe the whole day.
  - **Order is not checked.** A session usually comes earlier in the day than the end of the day it
    is paired with. Sessions store `startedAtUtc`, but no code compares it with when the log was
    entered (`LifestyleLog.updatedAtUtc`, `types/lifestyle.ts:41–60`).
  - **The local date follows the session's start time.** A session started just after midnight is
    dated the next day, which pairs it with a "last night" that has not finished.
- **Consequence.**
  - **Reversed order.** For the "today" variables, the reported exposure can come after the
    measured performance.
  - **What the pattern then means.** A same-day association may reflect the session affecting the
    day (for example, a poor session followed by more stress or more screen use), or a common cause
    on that day. It does not show an effect of the habit on performance. The current sentence
    ("On days with more {variable}, your {domain} scores tended to be higher", `en.ts:408–410`) is
    associational. That is correct, but a user will naturally read it as habit → performance.
  - **Self-ratings.** Ratings such as focus and fatigue entered after a session may be shaped by
    the session result the user has just seen.
  - **The order is right for sleep only.** Sleep is the one variable whose wording matches the
    natural order (sleep, then session).
- **Remediation [C].**
  1. **Pair by temporal role.** Pair pre-session variables (sleep last night) with the same day's
     session. Pair whole-day variables with the **next** day's session, so a lagged pairing keeps
     the order.
  2. **Show the time window in each finding**: "screen time on the day before the session".
  3. Record when each log field was last edited, relative to the session. If adopted, it is a
     schema change.
- **Version change.** Pairing is an analysis change, recorded in SCORING_SPEC §9 with a method
  marker. No scoring change.

**DQ-5 [R] The first session of a day, the local date and the clock.**
- **Rationale for `firstSessionPerDay`** (`core/scoring-engine/baseline.ts:146–166`).
  - **Why it exists.** Taking the first valid session avoids rewarding repetition within a day and
    keeps one observation per day for the baseline. It is defensible.
- **Weaknesses:**
  - **Invalid sessions are skipped** (`baseline.ts:151`). A user can abandon or invalidate sessions
    until one "counts". This is PSY-8.
  - **Ordering follows the device's UTC timestamp**, and the date is the device's local date. A
    device clock that is wrong, or travel across time zones, can reorder or re-date sessions. The
    KNOWN_ISSUES entry "Sessions dated after 'today'… are still eligible for baseline construction"
    (`docs/KNOWN_ISSUES.md:17`) is still open, awaiting an owner decision.
  - **No future leakage in daily scores.** `buildAnalytics.ts:113–117` scores each day against
    `localDate < p.localDate` only. Future-dated rows enter only the calibration-progress baseline
    (`buildAnalytics.ts:109`) and the association series. They can enter the association series
    only if a log exists for that date, and logs dated after today are dropped
    (`associations.ts:51`).
- **Within-day aggregation of logs.**
  - The database holds one log per date: the `lifestyle_logs` row is keyed by `local_date`, and the
    first row per date is used (`associations.ts:49–53`).
  - Ratings are one value per day, so nothing is averaged within a day. That is correct for the
    current design.
- **Remediation [C].**
  - **Clock and travel:** resolve the open KNOWN_ISSUES decision. This changes scoring and needs a
    version bump.
  - **Selective abandonment:** see PSY-8, which proposes showing the count of abandoned or invalid
    sessions before the counted session, without changing scores.

### 2.2 Passive capture: what the platforms allow [S]

All pages were retrieved on 2026-12-20. Quotations are verbatim.

**Apple: Screen Time APIs** (DeviceActivity, FamilyControls).
- **What the API is for.** "Device Activity provides a privacy-preserving way for an application to
  monitor a person's application and website activity."
  (https://developer.apple.com/documentation/deviceactivity)
- **Usage data stays in a sandboxed extension.**
  - "To protect the user's privacy, your extension runs in a sandbox. This sandbox prevents your
    extension from making network requests or moving sensitive content outside the extension's
    address space."
  - The extension receives data "only … if the user has authorized your app for family controls".
  - Source: https://developer.apple.com/documentation/deviceactivity/deviceactivityreport
  - Whether the host app can read durations into its own storage is **not stated** on these pages.
    The documented design renders a report view inside the sandbox.
- **Authorisation for an individual.**
  - The call is `requestAuthorization(for: FamilyControlsMember.individual)`, on iOS and iPadOS 16
    and later. It requires the device owner's approval and biometric authentication.
    (https://developer.apple.com/documentation/familycontrols/authorizationcenter,
    https://developer.apple.com/documentation/familycontrols/familycontrolsmember/individual)
- **Entitlement.** "Before submitting your app to the App Store, you must request permission to use
  the entitlement."
  (https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.developer.family-controls)
- **Granularity.** "An event that represents an application, category, or website activity"
  (DeviceActivityEvent). **No feature-level granularity within an app is stated.**

**Apple: HealthKit sleep.**
- `HKCategoryTypeIdentifier.sleepAnalysis` provides samples with the stages awake, core (light or
  intermediate), deep and REM, plus asleepUnspecified and inBed.
  (https://developer.apple.com/documentation/healthkit/hkcategoryvaluesleepanalysis)
- No screen-time data type is stated on these pages.

**Android: UsageStatsManager.**
- **Permission.** "Most methods on this API require the permission
  android.permission.PACKAGE_USAGE_STATS. However, declaring the permission implies intention to
  use the API and the user of the device still needs to grant permission through the Settings
  application."
- **Aggregation.** "Usage data is aggregated into time intervals: days, weeks, months, and years."
- **Retention of events.** "Events are only kept by the system for a few days."
- Source: https://developer.android.com/reference/android/app/usage/UsageStatsManager
- **Events.** `UsageEvents.Event.ACTIVITY_RESUMED` carries a package name and a class name ("This
  may be null for certain events").
  (https://developer.android.com/reference/android/app/usage/UsageEvents.Event)
- **Identifying content within an app is not stated.**

**Android: Health Connect.**
- **Sleep.** `SleepSessionRecord` "Captures the user's sleep length and its stages", with the stages
  awake, sleeping, out of bed, light, deep, REM and awake in bed, under the `READ_SLEEP` permission.
  History beyond 30 days needs `READ_HEALTH_DATA_HISTORY`.
  (https://developer.android.com/reference/kotlin/androidx/health/connect/client/records/SleepSessionRecord,
  https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types)
- **No screen-time or app-usage type appears in the data-types table.** This is an absence from the
  table, not a stated prohibition.

**Implications for MindIndex** (inference from the [S] items, labelled [C]):
1. **Short-form video cannot be measured passively from these APIs.**
   - The documented granularity is the app, category or web domain on iOS, and the package or
     activity on Android.
   - Many apps mix short-form video with other content. App-level time is therefore **not** a
     measure of short-form video consumption, and must not be labelled as one.
   - Using the Android activity class name as a proxy would be an undocumented heuristic that
     varies by app version. It is not recommended.
2. **On iOS, total screen time could reach the app's own analysis only if the sandbox allowed it.**
   The pages do not say that it does. The documented route keeps the data inside a report
   extension. Feasibility for an on-device analysis is **unverified**. It needs a prototype and an
   entitlement request before any product promise.
3. **Passive sleep duration is documented on both platforms.**
   - The cost is a new health-data permission and its privacy disclosure, a change to the threat
     model, and a decision on wearable-derived against self-reported sleep.
   - The two are not interchangeable, so they would be separate variables, never merged.
4. **Android usage access is a Settings-level grant.** It adds onboarding friction. Raw events are
   retained only "a few days", so a daily on-device summary would be needed.

---

## 3. Existing production analytics

**Scope.** What production computes and shows on `main` at `49d6ddf`:
- the Insights associations;
- the pinned research question;
- the personal experiments;
- the composite headline on Today.

**Out of scope.** The stacked PRs #14–#16 contain unwired statistics modules that production does
not call. Stage 3 covers them.

### 3.1 What production does (facts)

**Associations** (`core/scoring-engine/analytics.ts:129–249`; SCORING_SPEC §9.2).
- **Family.** Each of the 10 active lifestyle variables is paired with each of the 4 domains' daily
  z, plus 4 lifestyle × lifestyle pairs (`observations.ts:6–11`). That is up to **44 tests**.
- **Per pair:**
  - take complete same-date pairs;
  - require n ≥ 14;
  - remove an OLS linear trend from both series;
  - compute Spearman's ρ on the residuals;
  - compute p from the t approximation (`statistics/distributions.ts:209–214`), which assumes
    independent observations.
- **Across the family.** BH runs over all tested pairs. A pair is reportable if q < 0.10 and
  |ρ| ≥ 0.3, where ρ is rounded first (`analytics.ts:239–248`).

**Recomputed on every visit.** `useAssociationQuery` (`features/data/hooks.ts:129`) recomputes the
analysis from all data each time Insights is opened. There is no fixed look schedule.

**What is shown:**
- **For a reportable pair:**
  - a strength tag, which is "Weak / Moderate / Clear pattern" by |ρ| at 0.3 and 0.5
    (`analytics.ts:113–115`, `en.ts:427`);
  - a sentence ("On days with more {variable}, your {domain} scores tended to be higher",
    `en.ts:408–410`);
  - the limitation "This association cannot establish cause…" (`en.ts:402`);
  - a disclosure "Paired days: n · ρ · q" (`FindingDetails.tsx:6–13`).
- **p is not displayed.**
- **Pinned question.** A tested pair that is not reportable shows "We checked this pair and found no
  clear pattern." (`research/QuestionSection.tsx:42–48`, `en.ts:368`).

**Experiments** (`core/experiments/index.ts:140–157`, `analytics.ts:255–320`).
- **What is compared.** The comparison is before against during, by calendar period. It does not
  depend on adherence, so the grouping is by assignment.
- **What is shown.** The median difference in index points, an overlap sentence from the
  rank-biserial r (`app/experiments/[id].tsx:69–96`), and "r · n" details.
- **What is not shown.** The Mann–Whitney p is computed but not displayed.
- **The method text.** It names expectation, practice, season, workload and illness as alternative
  explanations (`en.ts:606`). This is honest.

**Composite headline.**
- **What Today shows.** The large figure on Today is `index = round(100 + 10 · mean(domain z))`,
  clamped to 60–140, with ≥ 3 usable domains (`core/scoring-engine/scores.ts:89–117`;
  `app/(tabs)/today.tsx:115–129`).
- **What sits beneath it.** The four domains are listed below (`today.tsx:212–217`).
- **The caption.** It reads "100 is your baseline. 10 points is about one typical day-to-day swing"
  (`en.ts:130`).

### 3.2 Findings

**AN-1 [F] The p-values assume independent days. Daily cognitive and lifestyle series are not
independent, and the code's own documentation lists this.**
- **Evidence.**
  - **Where the assumption sits.** `correlationPValue` (`distributions.ts:209–214`) is the
    t-distribution p for n independent pairs. SCORING_SPEC §9.2 lists this as a limitation.
  - **Detrending does not fix it.** The OLS step (`analytics.ts:218–221`) removes only a linear
    trend. It does not remove autocorrelation or weekly cycles.
- **Size [D].** These figures use illustrative AR(1) coefficients. MindIndex has **not** measured
  autocorrelation.
  - **The approximation used.** For two AR(1) series with coefficients φ_x and φ_y, the effective
    number of pairs for a correlation is about n·(1 − φ_xφ_y)/(1 + φ_xφ_y) (Bartlett's
    approximation).
  - **With φ = 0.5 on both series:** this is 0.60·n.
  - **With φ = 0.7 on both series:** it is 0.34·n.
  - **The result.** At n = 14 the test then behaves as if about 8 or 5 pairs were available.
    Nominal p is too small, and q is too small with it.
- **Consequence.** The reportable flag is anti-conservative, by an amount that is not known.
- **Remediation.** See §3.3. Remove the inferential label, rather than repair it with a more complex
  model. Phase 3 and 3.1 showed that a repaired inferential method did not qualify (D-050, D-051,
  D-054).

**AN-2 [F] Repeated testing on every visit is not controlled.**
- **Evidence.**
  - **Unlimited looks.** The analysis is recomputed on every visit from 14 pairs onwards, with no
    spending rule (`hooks.ts:129`, `analytics.ts:129–249`).
  - **Size of the inflation.** This repository's own idealised calculation, in Track A revision 1
    §9 and `docs/validation/v3-criteria-calcs/` (commit `5dc17f8`), gives a probability of **0.364**
    that one null association is ever "significant" at the two-sided 0.05 level under daily
    re-testing from day 14 to day 365. It assumes i.i.d. Gaussian increments and a known variance.
- **What the 0.364 figure is not.** It is not a measured property of the app. Production also uses
  q < 0.10 rather than p < 0.05, so the true figure is not directly comparable. It is a lower-bound
  illustration of the mechanism, not an estimate.
- **Consequence.**
  - **Findings come and go.** A user who checks often will see patterns appear and disappear.
  - **What the label implies.** The flag implies one look at a controlled rate; this is not true.

**AN-3 [F] BH controls only the false discovery rate of a single look. It does not cover the
family across repeated looks, or the 44 tests under dependence.**
- **Evidence.**
  - **Dependence between tests.** BH (`analytics.ts:239`) is valid under independence or positive
    regression dependence. The 44 tests share outcomes (4 domain series) and exposures (10
    variables), and the dependence structure has not been verified.
  - **An earlier result.** Phase 3.1, under different estimators and not production, found BH FDR
    0.145 [0.103, 0.200] in scenario S5 against a 0.10 target (D-051). This shows that the
    mechanism can fail on data shaped like this.
- **Consequence.** "q < 0.10" is presented as error control that has not been demonstrated for this
  pipeline.

**AN-4 [F] The "Clear pattern" label tells the user more than n allows.**
- **Evidence.**
  - **How the tag is chosen.** It depends on |ρ| alone (`analytics.ts:113–115`; `en.ts:427`).
  - **Width at the minimum n [D].** At n = 14, a Fisher-z 95 % interval for ρ = 0.5 is roughly
    [−0.04, 0.81], and for ρ = 0.3 it is [−0.27, 0.72]. Both assume independence; under
    autocorrelation, AN-1, they are wider still.
- **Consequence.** At the minimum sample, a "Clear pattern" is compatible with no association.

**AN-5 [R] "No clear pattern" is read as an absence of an effect.**
- **Evidence.** A tested but non-reportable pair shows "We checked this pair and found no clear
  pattern." (`en.ts:368`). At n = 14 to about 30, non-detection mostly reflects low power. It is
  not evidence of no association.
- **Remediation.** Replace the wording with "Not enough evidence either way yet" (copy only).

**AN-6 [F] The same-day pairing mixes the time order** (DQ-4).
- **Evidence and consequence.** As DQ-4. It affects every row with a whole-day variable.

**AN-7 [F] The composite's scale caption is too large, and the composite is the headline that
displaces the four domains.**
- **Evidence [D].**
  - **How the composite is formed.** It is 10 × the mean of up to 4 z values.
  - **Its typical swing.** If each domain z has a day-to-day SD of about 1 and the average
    correlation between domains is ρ̄, the SD of the mean is √((1 + 3ρ̄)/4). That is 0.50, 0.63 and
    0.79 for ρ̄ = 0, 0.2 and 0.5.
  - **Why the caption is too large.** A typical swing is therefore about 5–8 points, not "about
    10", unless the domains are almost perfectly correlated. MindIndex has not measured ρ̄.
  - **The bands differ too.** The Today band uses zMean ≥ 1 or ≤ −1 (`today.tsx:129`), so "Above
    / below your usual" is rarer on the composite than on a single domain, and the composite is
    therefore not on the scale of the domain bands.
  - **The make-up varies.** On days with only 3 usable domains, the composite averages a different
    set of domains (`scores.ts:104–115`).
- **Consequence.**
  - The headline figure and its caption are not calibrated.
  - The figure leads the screen while the four domains are secondary. This conflicts with the
    instruction to preserve the four domains, and the composite is labelled EXPERIMENTAL in code
    (`scores.ts:82–86`) but not on screen.
  - Its reliability has not been measured. It may be higher or lower than a domain's.
- **Remediation [C].** Keep the composite available but secondary: remove it from the large figure,
  and lead with the four domains. Correct or remove the "10 points" caption. Label it experimental
  in the UI. Do not compute a new composite.
- **Version change.** The display only changes; no scoring change. Correcting the caption is copy
  only.

**AN-8 [R] The experiment comparison is honest in its wording, but a before/during design has
alternative explanations that persist, and its precision is not shown.**
- **Evidence.**
  - **Per period.** At least 5 days (`analytics.ts:260`).
  - **What is shown.** The median difference with an overlap sentence. No interval and no
    adherence-adjusted view (correctly so).
  - **Practice.** Practice effects run in the same direction as the period order. During typical
    early use, an experiment's "during" period always comes after its reference period.
- **Consequence.** A positive difference is expected on average from practice alone, early in use.
  The method text names this, but the headline number does not show it.
- **Remediation.** See §5 (randomized within-person experiments).

### 3.3 Proposed honest descriptive alternative (not implemented) [C]

**Principles.**
- Keep all four domains visible and primary.
- Describe; do not test.
- Every displayed number must be reproducible by the scoring engine, and has a stated window.

1. **Remove the inferential layer from Insights.**
   - Drop the reportable flag, q, the strength tags and "found no clear pattern".
   - Replace them with a **side-by-side descriptive comparison** for a pair the user chooses or
     pins, at a fixed variable split:
     - for example, "nights with < 6 h sleep" against "≥ 7 h";
     - or the user's own lower and upper thirds.
2. **For each pair, show:**
   - the number of days in each group;
   - the median domain z in each group, as index points;
   - the range or IQR in each group;
   - the time window, with the lag stated ("sleep the night before the session"; "screen time the
     day before").
3. **Show it only with enough days.**
   - The comparison appears only when each group has ≥ 7 days.
   - The fixed sentence is: "This compares your own days. It does not test whether the difference
     is real or what caused it."
4. **Show no ranking of findings across the 44 pairs.**
   - A ranked list recreates the multiplicity problem by selection.
   - Show pairs the user picked, or a fixed small set chosen before the data were seen.
5. **Fix the update schedule.** Recompute the descriptive display weekly (for example, alongside
   the weekly review), not on every visit. That reduces how often short-run noise is presented as
   change.
6. **Composite.** As AN-7: make it secondary, correct its caption, and label it experimental.
7. **Experiments.** Keep the descriptive output. Add the number of adherent days per period. Point
   to the randomized design in §5 if the user wants a test.

**What this does not do.**
- It does not reinterpret any earlier negative qualification decision.
- It does not implement a new estimator.
- It does not change any score.

**Version change.** Removing the inferential flags and changing the pairing changes the meaning of
the analysis output. Record it in SCORING_SPEC §9 as an analysis-method version change. Scores and
SCORING_VERSION are unaffected.

---

## 4. Repository and architecture

**Scope.** `main` at `49d6ddf`. The stacked PRs are covered separately in §4.3.

**Method.** Code reading, and these read-only tools:
- `knip` (`npm run lint:unused`);
- `npm audit --package-lock-only`, with and without dev dependencies;
- grep counts;
- the existing security audit (`docs/SECURITY_AUDIT.md`) and its `it.failing` gap tests.

**Two areas are excluded:**
- **Benchmarks.** None were run (performance is assessed by complexity).
- **Device testing.** None was done.

### 4.1 What is sound (facts)

**Architecture boundaries hold.**
- **`src/core` is pure.** It has no React, clock or `Math.random()`. A grep for `Date.now(`,
  `Math.random(`, `new Date()` and React imports in non-test `src/core` files finds only comments
  stating the rule.
- **Routes and other code are separate.** Routes live in `src/app`, and features, services and the
  design system live elsewhere.

**Type safety.**
- **Settings.** `strict` is on, and so is `noUncheckedIndexedAccess`.
- **Escape hatches in non-test `src`.** There are 3 uses of `any`, 2 non-null property accesses,
  0 `@ts-ignore`/`@ts-expect-error`, and 4 `eslint-disable`. There are about 62 casts to a named
  type (`as Foo`), mostly at parse and database boundaries. That is a low count for a codebase of
  this size.

**Storage.**
- **The engine is verified before the key is used.** SQLCipher is checked before any key is sent
  (`services/database/db.ts:15–17`).
- **A new key is persisted only after the schema read succeeds** (`db.ts:24–28`).
- **Errors are redacted** so that key material cannot leak (`db.ts:45–48`).
- **The key is device-bound.** It is stored `WHEN_UNLOCKED_THIS_DEVICE_ONLY` (`db.ts:12`).
- **Production web refuses to open storage** (`db.ts:38`).
- **One write queue.** Every write goes through one FIFO queue (`writeQueue.ts:100–109`, D-045),
  which prevents interleaved `BEGIN`.
- **Migrations are atomic and versioned** (`migrations.ts:166–180`). They are tested from older
  versions against real SQLite (`node:sqlite`) in `tests/unit/backup/restore.test.ts:60–137`.

**Restore and delete.**
- **Restore** is one queued transaction that replaces personal rows, checks demo-id conflicts first
  and leaves consent and demo rows alone (`restore.ts:49–89`).
- **Delete-all** empties all ten tables in one transaction, then runs `VACUUM` (`db.ts:63–82`).
  Preferences are reset, which cancels reminders through `applyReminders`
  (`app/(tabs)/profile.tsx:171–177`, `app/_layout.tsx:95–100`).

**Shared files are cleaned up.** The export and the PDF are deleted from the cache after sharing
(`exportFile.ts:32–40`, `shareReport.ts:46–56`).

**Backgrounding interrupts a running task** (`features/assessments/useTaskRunner.ts:86–91`). An
interrupted run is saved as interrupted and never scored (`app/assessment/[mode].tsx:148–156`).

**Test suite.**
- **Size.** 84 suites, 1,457 tests. The 5 skipped suites are environment-gated simulation or
  report runners (`FIXED_B_GENERATE`, `TEMPORAL_SIM`, the validation runners and the demo seeds),
  not disabled tests.
- **No `.only`** is in the tree.
- **Real SQL.** The database tests use real SQL through `node:sqlite` rather than mocks
  (`tests/unit/storage/isolation.test.ts:2`).

### 4.2 Findings

**ARC-1 [F] Security and privacy gaps confirmed by the repository's own tests remain open on
`main`.**
- **Evidence.** These `it.failing` tests pass because each gap still exists:
  - **F-08:** delete-all keeps the database key, but `docs/PRIVACY.md:77` says it "Also removes the
    local key" (`tests/security/storage-key.test.ts:129`).
  - **F-06:** import does not shape-check several fields, and imported `metrics` drive scores
    without being recomputed from trials (`tests/security/import-validation.test.ts:181–197`;
    `parseExport.ts:152–185`).
  - **F-05:** a free-text "research question" of any size is accepted from an import (`:169–173`).
  - **F-03:** unused Android template permissions are not blocked
    (`tests/security/static-invariants.test.ts:165`; `app.json` has no `blockedPermissions`).
  - **F-04:** a Face ID usage string is declared but never used (`static-invariants.test.ts:177`).
  - **F-09:** there is no app-switcher privacy cover.
  - **F-13:** a lost key leaves only Retry.
  - All of these are in `docs/SECURITY_AUDIT.md`.
- **Consequence.**
  - **F-08** is a published privacy statement that does not match behaviour.
  - **F-06** also matters for the psychometrics: a crafted or corrupted backup can plant scores
    that no trial supports, and they would enter the baseline.
  - **The rest** are minor or availability issues.
- **Remediation.**
  - **F-08:** correct PRIVACY.md, or rotate the key on delete. Rotation is destructive, so it needs
    the owner's decision.
  - **F-06:** validate the fields, and recompute metrics from trials on restore, rejecting any
    mismatch. Recomputation follows the scoring engine, so this needs no version change.
  - **F-03 and F-04:** configuration only.
  - **F-13:** the owner decision already pending.

**ARC-2 [R] Backups across devices: the database file can be restored without its key.**
- **Evidence.**
  - **The key never leaves the device.** It is `THIS_DEVICE_ONLY` (`db.ts:12`), so it is excluded
    from device backups by design, and the database is never replaced when unreadable
    (`db.ts:24–27`).
  - **Android behaviour is unchecked.** `app.json` does not set `android.allowBackup`, so Expo's
    default applies. Whether the database file is included in Android Auto Backup was **not
    verified** in this audit. It needs an introspected manifest.
- **Consequence.** On iOS (documented as F-13), and possibly on Android, a new device can restore an
  unreadable file and stop at Retry.
- **Remediation.**
  - Decide the device-transfer policy explicitly: exclude the database from OS backups and rely on
    the export, or offer "start with empty storage" after confirmation.
  - Verify the Android setting with `npx expo config --type introspect`.

**ARC-3 [R] Reminder scheduling fails silently.**
- **Evidence.** `applyReminders(...).catch(() => undefined)` and the weekly refresh
  (`app/_layout.tsx:95–100, 104–111`) swallow every error. The other silent catches are cosmetic:
  haptics, the system UI colour and the splash screen (`ThemeProvider.tsx:28`, `Button.tsx:101`,
  `_layout.tsx:31`).
- **Consequence.** A user can see reminders as "on" while none is scheduled. For example, the
  permission was revoked in OS settings, or scheduling threw. This hurts adherence, and adherence
  is the main data-quality lever (DQ-3).
- **Remediation.** On failure, show a technical-issue state on the reminder setting, using the
  warning colour, which the product rules allow for technical issues. Re-check the permission when
  the app becomes active.

**ARC-4 [R] Sharing deletes the file when the share call returns, and the receiving app may not
have read it yet.**
- **Evidence.** `Sharing.shareAsync` is awaited, then the file is deleted in `finally`
  (`exportFile.ts:37–39`, `shareReport.ts:52–55`).
- **Why this is a risk.** If, on a platform, the promise resolves before the receiving app reads
  the file (for example, an email client that attaches lazily), the attachment fails. This audit
  did not verify `shareAsync`'s resolution timing on either platform.
- **Remediation.** Verify on both platforms during the device pass (PSY-4 session). If needed,
  delete on the next app start instead of immediately, keeping the "no lingering copy" intent with a
  bounded delay.

**ARC-5 [R] Analytics are recomputed per screen, and the work grows quadratically with history.**
- **Evidence.**
  - **Quadratic work.** For every day, `buildAnalytics` filters all earlier points and rebuilds a
    baseline (`features/analytics/buildAnalytics.ts:113–117`). That is O(n²) baseline builds per
    task, for n days of history.
  - **Separate recomputation.** `useAnalytics` memoises per component (`features/data/hooks.ts:103–112`),
    so every mounted screen that calls it recomputes separately. The association query builds a
    second snapshot (`hooks.ts:175`).
- **Consequence.** It is negligible now. After 1–2 years of daily use, it could cause noticeable
  delays on low-end Android when a tab is opened. This was **not measured**.
- **Remediation.**
  - Hoist the analytics into one shared query or cache, keyed by the data version.
  - Make the per-day baseline incremental. Because the reference is fixed after calibration, most
    per-day rebuilds repeat the same work.
  - Both must keep the numbers identical, verified by the existing deterministic tests. They need no
    version change.

**ARC-6 [F] Unwired prototype statistics ship in the production bundle.**
- **Evidence.**
  - **Exported but unused.** `src/core/scoring-engine/index.ts:85–120` re-exports
    `temporal-associations.ts` (338 lines) and `temporal-inference.ts` (302 lines). No screen,
    feature or service imports them; the only non-test references are the index and the files
    themselves. The comment says "Prototype, not used by any screen".
  - **Unused types.** `knip` reports 23 unused exported types, most of them from these modules.
  - **Other unused exports:** `DAY_MINUTES`, `rulerStepWidth`, `rulerIndexAt`, `CHECK_IN_KEYS`,
    `yesterdayOf`, and two bridge helpers.
- **Consequence.**
  - The bundle is larger.
  - Reviewers must keep in mind which statistics are live.
  - It is easy to wire a non-qualified method by accident. Phases 3 and 3.1 ended negative, and
    D-054 closed that route.
- **Remediation.** Move research-only modules out of the app's import graph, for example into
  `research/` or `tests/`, or stop re-exporting them from the production index. Keep the files and
  their history. No version change.

**ARC-7 [R] Dependency hygiene.**
- **Evidence.**
  - **Production tree.** `npm audit --omit=dev` gives **24 moderate, 0 high, 0 critical**
    (css-what through react-native-svg; minimatch and glob through the Expo and Jest tooling). This
    matches `SECURITY_AUDIT.md` F-11: only css-what ships, and the app renders only its own SVG.
  - **npm's fixes are downgrades** (`expo@52`) and must not be applied.
  - **Misplaced dependency.** `eslint-config-expo` is listed under `dependencies` instead of
    `devDependencies` (`package.json:10`).
- **Remediation.**
  - Keep the high/critical gate.
  - Move `eslint-config-expo` to dev dependencies when the board next allows a `package.json` edit.
  - Take upstream updates through `npx expo install`.

**ARC-8 [F] CI: the dependency-review job fails since the repository became public.**
- **Evidence.**
  - **The job's condition.** It runs when `github.event.repository.private == false`
    (`.github/workflows/security.yml:84–97`).
  - **The failure.** Since the visibility change it runs, and fails with "Dependency review is not
    supported on this repository. Please ensure that Dependency graph is enabled" (observed on
    `604b87f`).
- **Remediation.** Enabling the dependency graph is a repository settings change. Per the owner's
  instruction, it needs **separate owner approval**. The alternative is a workflow condition change,
  which is a CI edit outside this read-only audit.

**ARC-9 [R] Platform compatibility is unverified on real devices.**
- **Evidence.**
  - **What is unverified.** The timing protocol (PSY-4) and the native rechecks
    (`docs/KNOWN_ISSUES.md:11`: safe inset, log-sheet gestures, large text) are still pending.
  - **Platform targets.** Web is a development preview only (`db.ts:38`). Everything else targets
    iOS and Android through Expo SDK 58.
  - **Background behaviour.** The release relies on correct `AppState` transitions on both
    platforms for interruption (`useTaskRunner.ts:86–91`), and has not been checked on devices.
- **Remediation.** Run one structured device pass covering timing, interruption, sharing (ARC-4),
  backup restore (ARC-2) and accessibility, on at least one low-end Android and one iPhone.

**ARC-10 [R] Restored data and the WAL file.**
- **Evidence.**
  - **WAL with no `secure_delete`.** `PRAGMA journal_mode = WAL` is set (`db.ts:42`), and
    `secure_delete` is not.
  - **What delete-all does.** It runs `VACUUM` but no explicit `wal_checkpoint(TRUNCATE)`.
  - **Still encrypted.** SQLCipher encrypts WAL pages, so residual pages remain encrypted.
- **Consequence.** It is low. Deleted rows may persist, encrypted, in the WAL or in free pages until
  a checkpoint. This matters only together with F-08, where the key is kept.
- **Remediation.** If F-08 is fixed by rotating the key, delete the `-wal` and `-shm` files too. If
  it is not, add `PRAGMA wal_checkpoint(TRUNCATE)` after `VACUUM`. Both are small storage changes,
  but they touch production code and need owner approval.

### 4.3 Stacked PRs #14–#16 (inspected separately)

| PR | Branch @ commit | `src` changes against `main` | Wired into any screen? |
|---|---|---|---|
| #14 | `improve/statistical-inference-2-1` @ `a2210a6` | 4 files, +544: `temporal-inference-v2.ts`, `statistics/calendar-ar1.ts`, index exports | No: `src/core` only |
| #15 | `improve/statistical-engine-phase-3` @ `803f7ea` | 7 files, +1,605: adds `multivariable-association.ts`, `calendar-gls.ts`, `regression-diagnostics.ts` | No |
| #16 | `improve/statistical-engine-phase-3-1` @ `276c719` | 9 files, +2,780: adds `multivariable-association-v2.ts`, `calendar-wild.ts` | No |
| #17 | `claude/sharp-hawking-73lsex` | the stack above plus documentation only (Phase 3.2, Track A, Phase 4) | No |

**What they share.**
- None of the stacked PRs changes `src/app`, `src/features`, `src/services`, `app.json` or
  `package.json`.
- All of them add re-exports to `src/core/scoring-engine/index.ts` and `src/core/statistics/index.ts`.

**Implication [C].**
- **What merging would do.** Merging the stack as it is would add about 2,800 lines of unwired,
  **non-qualified** statistical code to the production import graph. That makes ARC-6 worse.
- **What D-054 implies.** It closed this route and preserves the records. The research code can
  stay on its branches, or move to a research-only location, without entering the app bundle.
- **No merge is recommended in this audit.** The owner's instruction keeps the PRs open and
  unmerged.

---

## 5. Future research feasibility

**Scope.** Two options are assessed for feasibility only; neither is implemented:
- **A.** A finite-history sensitivity analysis (GPT Astra's proposal).
- **B.** Randomized within-person experiments.

**Method.** The arithmetic is exact, in `docs/validation/phase4-calcs/feasibility.py`, with its
output in `feasibility.out`:
- closed-form variances;
- exact counting of randomization sets;
- a normal approximation for power, stated as such.

**What it does not do.**
- **No simulation.** None was run.
- **Assumed parameters.** Every "true" parameter is an illustrative assumption. The day-to-day noise
  SD (σ), the lag-1 autocorrelation (φ) and the practice slope (β) have **not** been measured for
  MindIndex.

### 5.A Finite-history sensitivity analysis

**What it is [C].** A deterministic, worst-case statement about the **observed** history only. For
example: "the sign of this difference would stay the same under any correction of up to k
entries", or "under any correction of each entry by at most ε".

**What it is not.**
- It makes no claim about future days.
- It is not a significance test.
- It is not causal.

**Exact conditions [D].**
1. **Bounded outcome correction.**
   - **The condition.** Let D be the difference between group means (or medians), for example
      days with ≥ 7 h sleep against < 6 h. If every outcome may be off by at most ε, each group's
     mean or median moves by at most ε. The sign of D is robust **iff |D| > 2ε**.
   - **The proof.** Necessity: shift one group up by ε and the other down by ε. Sufficiency: a mean
     and a median are each monotone and 1-Lipschitz under uniform bounded perturbation.
2. **Bounded exposure misclassification.**
   - **Which entries can switch.** An entry within one input step of the split threshold (for
     example, ±30 min of sleep, DQ-1) may belong to either group.
   - **The extremes.** For b such borderline entries, the extremes of D are found by enumerating
     how many move each way, (m₁, m₂) ∈ [0, b]². For each pair, the extreme choice is the entries
     with the largest or smallest outcomes.
   - **The cost.** This is O(b² log b) and exact. No search over 2^b subsets is needed, because
     with the group sizes fixed, the mean is monotone in which entries are moved.
3. **Arbitrary change of k entries in a rank statistic.**
   - **The bound.** Let S be the Kendall statistic (concordant minus discordant pairs). Changing k
     of n entries can alter at most k(n−k) + k(k−1)/2 pairs, each by at most 2. So the sign of S is
     robust if **|S| > 2[k(n−k) + k(k−1)/2]**.
   - **Thresholds on τ = S / C(n, 2):**

     | n | k = 1 | k = 2 | k = 3 | k = 5 |
     |---|---|---|---|---|
     | 14 | 0.29 | 0.55 | 0.79 | not reachable |
     | 30 | 0.13 | 0.26 | 0.39 | 0.62 |
     | 90 | 0.04 | 0.09 | 0.13 | 0.22 |

   - **What it is.** A sufficient, worst-case condition. It is conservative, and it is not
     inferential.
4. **Missing days (Manski-type bounds).**
   - **The method.** If the m days without a pair could take any outcome within the z clamp ±4, the
     bounds on D follow from setting the missing outcomes to the extremes in each group.
   - **What they look like.** With realistic missingness these bounds are **wide and usually
     include zero**. Saying so honestly is the point of the analysis.

**Feasibility.**
- **Computation:** trivial. It is pure TypeScript and deterministic.
- **Testing:** exact. Brute-force enumeration on small n is a unit test, not a simulation.
- **Burden:** none, because it uses existing data.

**Preconditions.** These come before any display:
- the lag-correct pairing (DQ-4);
- removing the inferential flags (§3.3);
- choosing ε.
  - **For lifestyle inputs,** the input step gives a defensible ε for quantisation (DQ-1).
  - **For cognitive z,** no measured σ_w exists (§1). So ε must be shown as a **user-visible
    sensitivity curve** ("the direction holds for corrections up to ε = …"), not as a fixed
    assumed error.

**Risks.**
- **"Robust" is read as "real".** The copy must say what the bound covers (corrections of entries)
  and what it does not (chance, other causes, future days).
- **It does not remove other problems.** The temporal-order issue (DQ-4) and the
  measurement-quality issues (PSY-1 to PSY-3) stay; a sensitivity bound on a mis-paired or
  coarse outcome is still about that outcome.

**Assessment.** Feasible as a **descriptive add-on** to §3.3. It neither replaces nor depends on
inference. Suggested priority P3 (optional), after the P0/P1 items and §3.3.

### 5.B Randomized within-person experiments

**The current module (facts).**
- **What it compares.** It compares a reference period with a "during" period of 7, 14, 21 or 28
  days (`core/experiments/index.ts:13`), requiring at least 5 days per period
  (`analytics.ts:260`).
- **How the timing is chosen.** The user chooses the timing. No randomization exists.
- **What it reports.** It reports descriptively, with no p-value (§3.1).
- **What can explain a difference.** The order of the periods is confounded with practice, season
  and expectation (AN-8).

**Upgrade design [C].**
1. **Unit of assignment.** Use a block of L days (L ≥ the plausible carryover). The schedule is
   generated from a seed fixed and stored **before** the first block, and shown to the user one
   block at a time.
   - **Paired blocks:** random order within each adjacent pair. This is trend-robust.
   - **Complete randomization of blocks:** half of the blocks go to each condition.
2. **Pre-specified washout.** The first w days of each block are excluded from the outcome.
3. **One primary outcome per experiment.** It is one domain's daily z, chosen at setup. The other
   domains are descriptive only, which avoids the multiplicity in AN-3.
4. **Analysis by assignment (ITT).**
   - **The statistic** is the difference of means between assigned conditions over the non-washout
     days.
   - **The test** is an exact randomization test over the **actual** assignment set.
   - **Adherence** is recorded with one tap, as now, and reported. It never redefines groups.
5. **Fixed horizon.**
   - **One look:** one analysis at the pre-set end.
   - **Interim views:** these show adherence and completeness only, never the comparison. This
     avoids the repeated-look problem (AN-2).
6. **Missing outcomes.** Use the observed days only. Report the missing count by arm, and add
   Manski-type bounds (5.A item 4) as a sensitivity display. Do not impute.
7. **Expectancy.** Blinding is impossible. The outcome is task performance rather than self-report,
   which helps but does not remove motivation effects. State this in the method text.

**What a test can achieve [D]** (`feasibility.out`).
- **The discreteness floor.** It holds whatever the effect: a design with few randomization units
  cannot reach p < .05 at all.

  | Days | Design | Smallest two-sided p | MDE in SD units (φ = 0 to 0.6, β = 0 to 0.01) |
  |---|---|---|---|
  | 28 | weekly blocks, paired or complete | 0.50 / 0.33 | **not reachable** |
  | 28 | daily randomization | < 0.0001 | 1.00–1.06 |
  | 42 | weekly blocks, paired or complete | 0.25 / 0.10 | **not reachable** |
  | 56 | 4-day blocks, paired, washout 1 | 0.016 | 0.86–1.09 |
  | 56 | weekly blocks, complete, washout 1 | 0.029 | 0.81–1.38 |
  | 84 | weekly blocks, paired, washout 1 | 0.031 | 0.66–1.04 |
  | 84 | daily randomization | < 0.0001 | 0.60–0.63 |

- **MDE** is the normal-approximation minimum detectable effect at α = .05 two-sided and 80 %
  power, in SD units of the daily outcome noise.
- **Daily randomization** has the smallest MDE, but it assumes **no carryover**. That is not
  plausible for sleep regularity or for habits around short-form video. Switching conditions every
  day also adds burden.
- **Weekly blocks with washout** are the realistic design for habits. They need about **84 days**
  to reach a detectable effect of about **0.7–1.0 SD**. The figures assume measurement noise as it
  is now, so measurement improvements (§1) would lower them.

**What this means [C].**
- **Effects of this size are large.** An effect of 0.7–1.0 within-person SD in a daily cognitive
  score is large.
- **The data cannot say whether such effects occur.** MindIndex has no data showing whether habit
  changes produce effects of this size in its tasks, and no external figure is imported here as a
  MindIndex property.
- **So, in plain terms:** within 30–90 days, a randomized personal experiment can at best detect
  **large** effects, and only with weekly blocks lasting close to 90 days. A null result in that
  window is uninformative. **No valid finding should be promised within 30–90 days.** This follows
  the owner's constraint.

**Carryover.** The block length should exceed the plausible carryover, with the first day(s)
excluded:
- **Sleep regularity:** probably several days, so blocks of ≥ 7 days with w = 2.
- **Short-form video limits:** possibly shorter, so 4-day blocks with w = 1.

These are design assumptions. A design cannot test carryover with this few blocks.

**Burden.**
- **No extra sessions.** The outcome is the existing daily battery (about 4.5 min of task time,
  `psychometrics.out`).
- **Added per day:** one adherence tap.
- **Added per block:** one notice at the start, giving the condition for the block.
- **The main cost is duration.** Eight to twelve weeks of keeping a schedule is demanding.
  Adherence and drop-out should be measured in a pilot before any claim is made about usefulness.

**Ethics.**
- **Templates stay low risk.** Keep the current ones (`features/experiments/templates.ts:3–14`
  explicitly exclude sleep restriction, medication and testing more often).
- **No condition may require harm.** Never assign sleep restriction, substance use or skipped
  medication.
- **The user stays in control.** The user can stop at any time, with no penalty or streak framing.
- **Data stay local.**
- **No claims beyond the person.** Nothing is claimed about health or diagnosis.
- **Research use needs its own approval.** Aggregating personal experiments for research would need
  ethics review and consent under `docs/RESEARCH_PROTOCOL.md`. It is not covered by personal use.

**Dependencies.**
- PSY-1: a single scale per domain.
- PSY-3: a validity rule for symbol match.
- PSY-4: device timing.
- DQ-4: the time order.
- The removal of inferential flags elsewhere (§3.3), so the app presents one consistent kind of
  evidence.

**Assessment.**
- **Feasible as a research-grade option, with a long horizon.** A pilot should first measure
  adherence, drop-out and the within-person σ and φ of the primary outcomes.
- **Use the measured values.** The pilot's σ and φ replace the illustrative values above, and then
  set the block length and duration.
- **Priority P3 (optional research option).** The current descriptive module can stay as it is meanwhile, with AN-8's
  clarifications.

---

## 6. Prioritized remediation plan

**Classes.**
- **P0:** release-blocking.
- **P1:** scientific or technical integrity.
- **P2:** important.
- **P3:** optional.

**Effort.**
- **S:** under a day.
- **M:** a few days.
- **L:** a week or more, or a study.

**Version change.** "Analysis version" means a method change recorded in SCORING_SPEC §9 for the
association or experiment output. It does not change SCORING_VERSION.

**Avoiding unnecessary refactoring.**
- No item rewrites a module that works.
- The scoring changes are batched into **one** SCORING_VERSION bump (item P1-S below), so that the
  history gets one chart marker, not several.

**Authorisation.** Nothing here is authorised yet. Implementation requires independent review of
this audit and the owner's explicit approval (D-055).

### P0: release-blocking

| ID | Finding | Remediation | Depends on | Effort | Validation | Version change |
|---|---|---|---|---|---|---|
| P0-1 | **PSY-4, ARC-9.** The device timing protocol was never run; behaviour on real devices is unverified | One structured device pass on at least a low-end Android and an iPhone:<br>• timing protocol<br>• interruption<br>• sharing timing (ARC-4)<br>• backup restore (ARC-2)<br>• large text<br>Record results in `docs/TESTING.md` "Device timing" | Owner's devices | M | Protocol acceptance criteria in `DEVICE_TIMING_PROTOCOL.md` | None, unless timing fails. A failure would be a task change with a SCORING_VERSION bump |
| P0-2 | **AN-1 to AN-5.** Insights shows a "reportable" flag, q, and "Clear pattern" / "no clear pattern". These imply error control that independence, repeated looks and dependence do not support | Remove the inferential layer from Insights and the pinned question. Replace it with the §3.3 descriptive comparison: fixed split, n per group, medians, IQR, stated window, weekly refresh, and no ranking across the 44 pairs | DQ-4 pairing (P1-3) for the window wording; it can ship first with same-day wording plus a caveat | M | Component tests for absent flags and fixed copy; deterministic unit tests of group medians; i18n review (EN, TR) | Analysis version. No SCORING_VERSION change |
| P0-3 | **ARC-1, F-08.** Delete-all keeps the key, but PRIVACY.md says it removes it | Owner choice:<br>(a) correct PRIVACY.md (S); or<br>(b) rotate the key and delete the `-wal`/`-shm` files on delete-all (M, destructive path, owner approval) | Owner decision | S or M | The F-08 `it.failing` test is resolved one way or the other | None. Option (b) touches storage, not the schema |

### P1: scientific or technical integrity

| ID | Finding | Remediation | Depends on | Effort | Validation | Version change |
|---|---|---|---|---|---|---|
| P1-S | **One batched scoring revision:**<br>• **PSY-1:** Daily and Full are pooled.<br>• **PSY-2:** the d′ floor and ceiling.<br>• **PSY-3:** symbol match chance responding. | • **PSY-1:** score the daily-equivalent prefix of Full, or exclude Full from the series.<br>• **PSY-2:** a scale floor tied to the binomial sampling SD at the session's trial counts; show counts beside d′.<br>• **PSY-3:** a validity rule of an exact binomial test above chance; a guessing-corrected rate as the candidate primary metric. | Owner approval; the device pass (P0-1) first, so that timing changes and scoring changes are not confounded | M–L | Exact unit tests:<br>• perfect daily and full sessions on one scale;<br>• one-slip sessions no longer reach z = −4 from the floor alone;<br>• random responding is invalid at a stated rate, by exact enumeration.<br>Plus regression tests on the demo data | **SCORING_VERSION bump**, one chart marker, SCORING_SPEC update |
| P1-1 | **AN-7.** The composite's caption is wrong, and the composite is the headline over the four domains | Lead Today with the four domains. Keep the composite secondary and labelled experimental. Correct or remove "10 points is about one typical day-to-day swing" | None | S–M | Screen tests (`today.test.tsx`); copy review | None (display only) |
| P1-2 | **Reliability study** (no measured σ_w, between-session SD, practice curve or minimum detectable change for any domain; PSY-6, PSY-10, §1.3) | A pre-registered within-person study:<br>• it measures σ_w, the between-session SD, learning curves, abandonment (PSY-8), and Daily against Full;<br>• no new statistical engine; descriptive estimands with exact or standard intervals;<br>• its burden stays at the existing daily battery | P1-S (so it measures the revised metrics); ethics and consent under RESEARCH_PROTOCOL.md | L | A pre-registration document reviewed before data collection | None (study) |
| P1-3 | **DQ-4, AN-6.** Same-date pairing mixes the time order | Pair by temporal role: pre-session variables with the same day, whole-day variables with the **next** day's session. State the window in every row | P0-2 | S–M | Unit tests of the pairing on hand-built calendars, including sessions after midnight | Analysis version |
| P1-4 | **ARC-1, F-06.** Imported metrics drive scores without being checked against trials | Validate the nested fields. Recompute metrics from trials on restore and reject mismatches | None | M | Resolve the F-06 `it.failing` tests; a restore round-trip test | None (the scoring engine is unchanged) |
| P1-5 | **ARC-2, F-13.** A restore on a new device brings back the database without its key | Decide the device-transfer policy:<br>• exclude the database from OS backups and rely on the export; or<br>• offer "start with empty storage" after confirmation.<br>Verify Android `allowBackup` by introspection | Owner decision | S–M | Device pass (P0-1); introspected manifest | None |
| P1-6 | **ARC-1, F-03 and F-04.** Unused Android permissions; an unused Face ID string | `blockedPermissions` in `app.json`; `faceIDPermission: false` | None | S | Resolve the `it.failing` tests; `expo config --type introspect` | None |

### P2: important

| ID | Finding | Remediation | Depends on | Effort | Validation | Version change |
|---|---|---|---|---|---|---|
| P2-1 | **PSY-5.** Alternate forms are unbalanced | Balanced forms: a shuffled fixed set of foreperiods, an exact 50 % match share, controlled lures | It should coincide with P1-S, to share the bump | S–M | Exact tests of form properties | Task version and SCORING_VERSION (batch with P1-S) |
| P2-2 | **DQ-1.** No confirmation of an unusual value; a possible anchoring risk | A non-blocking confirmation outside the user's own range or near a ceiling. A descriptive check of values recorded at the resting position | None | S–M | Component tests; a descriptive count of values at the resting position | None (an optional marker would be a schema change) |
| P2-3 | **DQ-2.** Restored or legacy values bypass D-041 | A read-only plausibility flag at analysis time. Exclude flagged days, and show the excluded count | P0-2 | S | Unit tests with restored implausible combinations | Analysis version |
| P2-4 | **DQ-3.** Missingness is not shown | A completeness display: days with a session, with a log, and with both | P0-2 | S | Component test | None |
| P2-5 | **DQ-5, KNOWN_ISSUES.** Future-dated sessions still enter the baseline | Owner decision: exclude them from the baseline | Owner decision | S | Unit tests with a skewed clock | SCORING_VERSION (batch with P1-S) |
| P2-6 | **PSY-8.** Selective abandonment | Store and show abandonment counts. Flag days whose scored session followed an abandoned one | None (counts derive from stored sessions) | S | Unit tests | None |
| P2-7 | **PSY-9.** Device change | Offer recalibration after a confirmed device change (owner decision already listed) | Owner decision | S | Screen test | None (uses the existing recalibration event) |
| P2-8 | **PSY-7.** The label implies sustained vigilance | Copy: "attention (go/no-go)" or similar | None | S | i18n review | None |
| P2-9 | **AN-8.** Experiment results | Show adherent days per period. Name practice-effect direction in the headline caveat | None | S | Component test | None |
| P2-10 | **ARC-3.** Reminders fail silently | A technical-issue state on the reminder setting. Re-check permission when the app becomes active | None | S | Unit test with a rejected scheduler | None |
| P2-11 | **ARC-6.** Unwired prototypes in the bundle | Stop re-exporting research modules from the production index, or move them out of `src/` | None. Do **not** merge PRs #14–#16 into the app graph | S | `knip`; the typecheck; the bundle no longer contains them | None |
| P2-12 | **ARC-8.** The dependency-review CI job fails | Enable the dependency graph (a settings change, **needs separate owner approval**), or change the job's condition | Owner approval | S | A green CI run | None |
| P2-13 | **ARC-1, F-05 and F-09.** Free-text question on import; no app-switcher cover | Accept only preset question ids. Add a neutral cover when the app is inactive | None | S | Resolve the `it.failing` tests; manual device check | None |
| P2-14 | **ARC-4.** Sharing deletes the file when the call returns | Verify in P0-1. If needed, defer deletion to the next app start | P0-1 | S | Device pass | None |

### P3: optional

| ID | Finding | Remediation | Depends on | Effort | Validation | Version change |
|---|---|---|---|---|---|---|
| P3-1 | **§5.A.** Sensitivity bounds | A descriptive "direction holds for corrections up to …" display | P0-2, P1-3 | M | Brute-force enumeration tests on small n | Analysis version |
| P3-2 | **§5.B.** Randomized within-person experiments | A pilot first, measuring adherence, drop-out, σ and φ. Then the block design with a fixed horizon and an exact randomization test, around 84 days. **No promise of findings in 30–90 days** | P1-S, P1-2, P1-3 | L | Exact randomization-set tests; pilot report | Analysis version; the experiment record gains a seed and schedule (schema change) |
| P3-3 | **ARC-5.** Quadratic per-screen recomputation | One shared analytics cache; an incremental per-day baseline | None | M | Identical output on the existing deterministic tests | None |
| P3-4 | **ARC-7.** Dependency hygiene | Move `eslint-config-expo` to dev dependencies; upstream updates through `npx expo install` | Board claim on `package.json` | S | `npm run check`; `audit:prod` | None |
| P3-5 | **ARC-10.** WAL residue after delete | `wal_checkpoint(TRUNCATE)` after `VACUUM`, if P0-3 option (a) is chosen | P0-3 | S | Storage test | None |
| P3-6 | **§1.3.** Re-balance trial types at constant duration (more no-go trials and targets) | Only after P1-2 shows where precision is lacking | P1-2 | M | Exact d′ resolution tables; reliability study | Task version and SCORING_VERSION |

### Suggested order (roadmap)

1. **P0-2 and P0-3.** Insights becomes descriptive, and the privacy statement is corrected or the
   key rotated. Both are small, and they remove the main misleading claims.
2. **P0-1 device pass.** It brings P2-14, and the verification part of P1-5, along with it.
3. **P1-1, P1-3, P1-4, P1-6.** Display, pairing and import fixes, with no score change.
4. **P1-S with P2-1 and P2-5.** One batched SCORING_VERSION revision.
5. **P1-2.** Pre-register the reliability study, and run it on the revised metrics.
6. **P2 items** in any order.
7. **P3** only on evidence from step 5.

**What stays out of scope until step 5 reports:**
- inferential claims about individual associations;
- adaptive testing;
- optional extra sessions;
- any 30–90-day promise.

---

## Appendix: inspected files and commits per stage

**Stage 1** (on `origin/main` @ `49d6ddf`):
- `src/core/assessment-engine/{registry,runner,types}.ts` and `tasks/*.ts`;
- `src/core/scoring-engine/{session-metrics,task-scoring,baseline,scores,nbackTally}.ts`;
- `src/core/statistics/inference.ts` (dPrime);
- `src/core/timing/timingProtocol.ts`;
- `src/features/assessments/useTaskRunner.ts`;
- `src/features/analytics/buildAnalytics.ts:90–140`;
- `src/app/(tabs)/assess.tsx`, `today.tsx` and `trends.tsx` (references);
- `docs/SCORING_SPEC.md` §5–6 and "Evidence still needed", `docs/SCIENCE.md`, `docs/KNOWN_ISSUES.md`,
  `docs/release/DEVICE_TIMING_PROTOCOL.md`, `docs/TESTING.md`;
- calculations: `docs/validation/phase4-calcs/psychometrics.py` and `.out`.

**Stage 2** (on `origin/main` @ `49d6ddf`):
- `src/core/lifestyle/{durationLimits,eligibility}.ts`; `src/types/lifestyle.ts`;
- `src/features/rhythm/{logControls,logGroups}.ts`; `src/features/backup/parseExport.ts:112–228`;
- `src/services/database/migrations.ts:61–66` (lifestyle_logs);
- `src/core/scoring-engine/{analytics,observations,scores,baseline}.ts` (associations, experiments,
  composite, firstSessionPerDay); `src/core/statistics/distributions.ts:209–214`;
- `src/core/experiments/index.ts:140–170`; `src/features/experiments/buildExperimentView.ts`;
- `src/features/analytics/{associations,buildAnalytics}.ts`, `AssociationResults.tsx`,
  `FindingDetails.tsx`; `src/features/research/{questions.ts,QuestionSection.tsx}`;
- `src/app/(tabs)/{insights,today}.tsx`, `src/app/experiments/[id].tsx`; `src/i18n/en.ts` (insights,
  research, experiments, today, notification strings);
- `docs/SCORING_SPEC.md` §9.1–9.3, `docs/KNOWN_ISSUES.md`; Track A revision 1 §9 (commit `5dc17f8`);
- official platform documentation listed in §2.2 (retrieved 2026-12-20).

**Stage 3** (on `origin/main` @ `49d6ddf`, plus the PR branches at the commits in §4.3):
- `src/services/database/{db,writeQueue,migrations,restore,exportFile,repositories}.ts`;
- `src/features/report/shareReport.ts`; `src/stores/preferences.ts`;
  `src/services/notifications/reminders.ts`; `src/services/device/index.ts`;
- `src/app/_layout.tsx`, `src/app/(tabs)/profile.tsx`, `src/app/assessment/[mode].tsx`;
  `src/features/assessments/useTaskRunner.ts`; `src/features/data/{hooks.ts,StorageGate.tsx}`;
- `src/core/scoring-engine/index.ts`, `temporal-{associations,inference}.ts` (wiring only);
- `package.json`, `app.json`, `.github/workflows/{ci,security}.yml`;
- `tests/unit/storage/*`, `tests/unit/backup/restore.test.ts`, `tests/security/*` (gap tests);
- `docs/SECURITY_AUDIT.md`, `docs/PRIVACY.md:77`, `docs/KNOWN_ISSUES.md`;
- tools: `knip`, `npm audit --package-lock-only` (with and without `--omit=dev`), grep counts;
  `git diff --stat origin/main...<branch> -- src app.json package.json` for #14–#16.

**Stage 4** (on `origin/main` @ `49d6ddf`):
- `src/core/experiments/index.ts`, `src/features/experiments/templates.ts`,
  `src/core/scoring-engine/analytics.ts:255–320`;
- calculations: `docs/validation/phase4-calcs/feasibility.py` and `.out` (exact, closed form).

**Stage 5:** synthesis of stages 1–4; no new code inspected.

