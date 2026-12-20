# MindIndex Phase 4: comprehensive technical and psychometric audit

**Status.** In progress, built in stages with checkpoints. This is a read-only audit; only
documentation changes.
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
| 2 | Data quality and capture; production analytics | pending |
| 3 | Repository and architecture | pending |
| 4 | Future research feasibility | pending |
| 5 | Prioritized remediation plan; executive summary | pending |

---

## Executive summary (for the owner)

*Written at stage 5.*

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

*Stage 2.*

## 3. Existing production analytics

*Stage 2.*

## 4. Repository and architecture

*Stage 3.*

## 5. Future research feasibility

*Stage 4.*

## 6. Prioritized remediation plan

*Stage 5.*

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
