# MindIndex Phase 4: comprehensive technical and psychometric audit

**Status.** Revision 3 (closure), 2026-12-20. **Phase 4 is accepted** by independent review round 3
(ACCEPT WITH MINOR REVISIONS), subject to recording the corrections, which revision 3 does
(Appendix D). No round 4 review is required. Revision 3 is ready for the owner's Phase 5 decision.
- **Round 1** returned MAJOR REVISION against `f1b05e6`. Revision 1 (`68138a5`) made the targeted
  corrections, with a point-by-point response in Appendix B.
- **Round 2** returned MINOR REVISION against revision 1. Revision 2 records the four remaining
  limitations it named, and adds the proposed Phase 5 roadmap (§7), including the staged
  battery-expansion workstream the owner asked for. The response is in Appendix C.
- **Round 3** returned ACCEPT WITH MINOR REVISIONS against revision 2 (`79d49be`). Revision 3 records
  its eleven corrections as implementation and qualification requirements, and adds the product
  workstream W3 (§7.11). The response is in Appendix D.
- **Not approved.** Implementation of anything here, Phase 5 included, requires a separate, explicit
  owner decision (D-055). This is a read-only audit; only documentation changes.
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
| R1 | Revision 1 after independent review round 1 (MAJOR REVISION) | done; Appendix B |
| R2 | Revision 2 after independent review round 2 (MINOR REVISION): four limitations, proposed Phase 5 roadmap (§7) | done; Appendix C |
| R3 | Revision 3 (closure) after independent review round 3 (ACCEPT WITH MINOR REVISIONS): eleven corrections recorded, workstream W3 | done; Appendix D. Phase 4 accepted |

---

## Executive summary (for the owner)

*Revised in revision 1, after independent review round 1, which returned MAJOR REVISION.
Revision 2 (round 2, MINOR REVISION) added point 13 and the "Phase 5" paragraph below. Revision 3
(round 3, ACCEPT WITH MINOR REVISIONS) refined both and closed Phase 4.*

**What was done.** A read-only review of the production app (`main` at `49d6ddf`) and, separately,
of the open PRs #14–#17.
- **What it is not.** It is a documentary and targeted source-code review, not a device or security
  certification.
- **Nothing was changed.** No code, score, setting or merge was touched.
- **How the calculations were made.** All of them are exact arithmetic with stated, illustrative
  assumptions. Nothing was simulated.
- **What was not imported.** No reliability figure from other apps or studies was used as if it
  described MindIndex.

**The main points, in plain language.**

1. **Nobody yet knows how precise the four tasks are for one person.**
   - **The gap.** MindIndex has never measured its own measurement error.
   - **Why the daily series cannot answer it.** One session a day cannot tell measurement error
     apart from real day-to-day change.
   - **The proposal.** A pre-registered study in which consenting volunteers sometimes take a second
     session on the same day. Everyone else keeps the normal low-burden routine (§6.2).
2. **Scoring issues that can move a score for reasons unrelated to the person:**
   - Full sessions are scored on a different scale from Daily sessions, but share one baseline
     (PSY-1).
   - A single slip can push a very consistent user to the lowest band (PSY-2).
   - Fast guessing is not detected in the speed task (PSY-3).
   - In the memory task, the first two letters can be real repeats scored as errors (PSY-11, new).
3. **Fixes come in two steps.**
   - **Before the study:** fixes that change what is shown or recorded, or need no tuning.
   - **After the study:** fixes that need measured evidence, such as the scale floor and the speed
     metric (§6.1).
   - **A proposal was withdrawn.** The first version proposed rejecting sessions that are not
     clearly above chance. It is withdrawn: that rule would exclude many genuine low-performance
     sessions (for example 27 % at 70 % accuracy over 30 responses).
4. **Timing on real phones has never been tested** (PSY-4). It is checked in the device pass (P0-1).
5. **Insights presents its statistics as more certain than they are.**
   - **How it tests.** It tests up to 44 pairs again each time new data arrive. Its p-value formula
     was designed for a different statistic and for independent days (AN-1 to AN-4).
   - **The fix (P0-2).** Replace the "finding" labels with a plainly specified side-by-side
     comparison of your own days. It keeps all four domains, with fixed groups, minimum sizes and
     dates (§3.3).
6. **Some comparisons run in the wrong time order** (DQ-4). The fix pairs on exact calendar dates,
   with explicit rules for sleep, midnight sessions, time-zone changes, edited logs and missing
   days.
7. **The large number on Today** is a blend of the four domains. Its caption ("10 points is about
   one typical swing") has never been checked. It should not lead the screen (AN-7).
8. **Manual logging.** Sliders prevent typing slips, but not wrong estimates. Restored backups can
   carry values the app would refuse (DQ-1, DQ-2).
9. **Automatic tracking cannot measure short-form video.** The official interfaces report time per
   app, not per feature (§2.2). Device-measured and self-reported values must stay separate.
10. **Release-blocking technical items:**
    - an incorrect privacy statement about deletion (P0-3);
    - restored backups whose scores are not checked against their trials (P0-4, promoted). Older
      backups must not be rejected just because the scoring later changed.
11. **Further technical items (P1):**
    - deletion, the encryption key and recovery need one joint design;
    - the screen can briefly show half-restored data;
    - unused research statistics are reachable from the app's code. Whether they actually ship in
      the built app is not yet verified.
12. **Future options are optional and long.**
    - **Robustness bounds** are descriptive, with proofs (§5.A).
    - **Randomized personal experiments** cannot reach a test result at all in 4–6 weeks with weekly
      blocks. About 12 weeks is a planning horizon for large effects, **not a promise** (§5.B).
13. **Four limitations stay on record** (revision 2):
    - **Missing sessions in an experiment.** Similar missing rates in the two conditions do not show
      that the condition left missingness unaffected. Bounds are always shown with any test (§5.B).
    - **Robustness bounds.** They let each entry be wrong on its own. Linked corrections are only a
      labelled variant that needs a stated reason (§5.A).
    - **Old backups.** Restored records whose scores cannot be checked are kept, but in a separate,
      marked history. They are never mixed silently with checked scores (ARC-1, P0-4).
      - **Records from before the change** get a third label, "unknown provenance". Nobody can tell
        whether they were made on this phone or restored.
      - **A matching recomputation proves arithmetic, not authenticity.** A consistent record is
        never called "verified".
    - **Scoring chosen from the study.** It must pass a check on independent data before it reaches
      users (§6.1, P1-V).
      - **Fallback.** If it fails, the old scoring stays only where its limits are acceptable.
        Otherwise the score is not presented as qualified.
      - **Precision is not meaning.** Good precision alone does not show what a score measures.

**Phase 5 (proposed, not approved; §7).**
- **Three workstreams.**
  - **W1** is this remediation plan.
  - **W2** is a staged expansion from four to nine assessments: Stroop, Task Switching, Response
    Inhibition (only if shown to be distinct from the go/no-go task), Verbal Memory and Prospective
    Memory.
  - **W3** is product and user-experience work (usability tests, onboarding, accessible charts,
    first-session value, weekly and monthly summaries, retention evaluation). It accompanies every
    stage.
- **The original four come first.** They stay the daily core. No new task can be qualified until
  the core four's own independent validation is complete (a hard gate).
- **Opting in is marked on the charts.** Trying a new task could also affect the core four over
  days, so opt-in dates are marked on their charts and the effect is studied.
- **New tasks stay experimental** until each one passes its own specification, reliability study,
  independent validation and an owner decision.
- **Low burden.** Nobody does nine tasks a day: the core four plus at most one rotating task. Days a
  task was not scheduled are never counted as missing.
- **Nine tasks are not nine abilities.** No new composite, and no automatic new statistical tests.

**What happens next.**
- **Approval first.** Implementation needs a separate, explicit owner decision. The decisions the
  reviewer lists before W1 step 1 are at the end of Appendix D.
- **Suggested first steps:** descriptive Insights, the privacy statement and backup integrity, then
  the device pass (§6.4).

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
| Working memory (2-back letters) | 26 scored letters after a separate 12-letter practice run: 8 targets (only at positions ≥ 2) and 18 non-targets, 2 of which are the initial positions that can never be targets (rev. 1) | 50 letters, 15 targets | d′, log-linear correction | `tasks/workingMemory.ts:17, :22–23` |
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
- **Remediation (revised in revision 1).** A prefix of a Full session is **not** assumed to be
  equivalent to a Daily form. Its sequence was not generated as a balanced Daily form (target
  placement, no-go share and foreperiods are drawn for the whole Full length), and warm-up differs.
  - **Now, with no comparability assumption:** exclude Full sessions from the longitudinal series
    and baseline. Show them separately and descriptively. This needs no parameter choice.
  - **Alternative:** key the baseline by mode. This makes Full a separate series with its own
    calibration, so the user takes on extra burden before it scores.
  - **Only after evidence:** design Full as "one complete balanced Daily form, then an extension",
    so that the prefix is a Daily form by construction. Then test equivalence in the reliability
    study (§6, P1-R) before any pooling. That is a task-version change.
- **Change.** Exclusion changes which sessions enter the baseline, so it needs a SCORING_VERSION
  bump and a chart marker (sequenced in §6).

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
  - **a candidate** scale floor tied to the binomial sampling SD of the metric at the session's
    trial counts, instead of a constant 0.15. This is a **candidate requiring validation** in the
    reliability study, not an established correction. It assumes independent trials and the
    sampling model in `psychometrics.py`, and its effect on band rates has to be measured;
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
- **Remediation (revised in revision 1).**
  - **The binomial validity rule is withdrawn as the primary proposal.** An exact one-sided test
    of above-chance accuracy, used as a validity gate, falsely invalidates genuine low performers
    **[D]** (`revision1.py`; independent Bernoulli responses assumed). Examples:
    - true accuracy 0.70 with 30 responses: 27 % of sessions invalid at α = .05, 57 % at α = .01;
    - true accuracy 0.80 with 15 responses: 35 % at α = .05.

    That would exclude the days, and the users, with the lowest performance. That is a biased and
    unacceptable cost. The current rule rejects only 0.6 % of sessions at 0.70 / 30, but passes
    50–62 % of chance sessions.
  - **The binomial model's own limits.** It assumes independent responses. Balanced stimulus forms
    (PSY-5), response dependence (alternation or perseveration) and response-dependent stopping
    (the number of responses depends on speed in a timed block) all violate that model. Under a
    balanced form, a constant "always the same button" strategy scores exactly 50 %. That is
    deterministic, not binomial. Any gate built on a binomial p-value is therefore approximate.
  - **Preferred direction [C].**
    - **The primary metric:** a guessing-corrected rate, (correct − incorrect) per minute. Chance
      responders then score near 0 **without** being excluded, and low performers keep their data.
    - **A descriptive flag:** "near chance" (for example accuracy ≤ 0.55), shown beside the score.
      It does not invalidate.
    - **Implausible speed:** response times below a physiological floor can be flagged
      separately.
    - **Validation:** the candidate metric's reliability and its false-flag rate are evaluated in
      the reliability study before adoption.
  - Report accuracy beside speed.
- **Change.** SCORING_VERSION bump, once adopted after the study (§6).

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
- **Evidence (corrected in revision 1).**
  - **The asymptotic formula.** The standard error of a sample median is approximately
    1/(2·f(m)·√n), where f(m) is the density of the RT distribution at its median.
  - **What the first version got wrong.** It wrote SE ≈ 1.2533·σ_w/√n (0.32·σ_w at n = 15). That
    constant, √(π/2), holds only for **Gaussian** sampling. RT distributions are right-skewed, so it
    does not apply to them, nor to arbitrary symmetric distributions.
  - **What holds without that assumption [D].** The ratio SE(n = 15) / SE(n = 30) ≈ √2 = 1.41,
    asymptotically, for any continuous distribution with f(m) > 0. The asymptotics are themselves
    approximate at n = 15.
  - **What is not measured.** Neither f(m) nor σ_w is measured in MindIndex.
- **Consequence.** Unknown until σ_w is measured. Session-to-session noise may hide real change.
- **Remediation.** Measure σ_w and the between-session SD in the reliability study, then decide on
  trial counts (§1.3).

**PSY-11 [R] (new in revision 1) N-back: the two initial scored positions can be de facto matches
scored as non-targets.**
- **Evidence.**
  - **How the scored sequence is generated.** It is generated separately from the practice
    sequence (`tasks/workingMemory.ts:61–63`). Targets are placed only at indices ≥ n
    (`workingMemory.ts:33`). The fillers at indices 0 and 1 are drawn from all 8 letters, because no
    "back" letter exists inside the scored sequence (`:38–44`). Both positions are scored as
    non-targets (`session-metrics.ts:129–134`).
  - **Why they can match.** The runner shows practice, then a `practice_done` break, then the
    scored run (`runner.ts:24`). A participant still holding the last practice letters may correctly
    detect a repeat across the break.
  - **How often [D].** With an 8-letter pool, each initial position repeats the practice letter
    two back with probability 1/8. At least one of the two does in 23 % of sessions
    (`revision1.py`).
- **Consequence.** A correct "match" response there is scored as a false alarm, which moves d′ by
  about 0.5 (PSY-2). The prevalence depends on whether users reset after the break, which is
  unknown.
- **Remediation.** Make the initial positions unscored, or generate them excluding the last
  practice letters. That is a task-version change, batched with the form changes (§6).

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
- **Recommended order (revised in revision 1; see §6 for the dependency resolution):**
  1. Task-form changes that alter raw data (balanced forms, PSY-5; the Full design, PSY-1;
     PSY-11), as one task-version change.
  2. The pre-registered reliability study with replicate assessments (§6, P1-R), on the frozen task
     versions. Candidate scorings are evaluated on the same raw trials.
  3. Scoring parameter choices (PSY-2 floor, PSY-3 metric) from the study's evidence, as one
     SCORING_VERSION bump.
  4. Then decide trial counts per task.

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

**DQ-1 [R] Sliders reduce decimal and unit slips, but they do not prevent wrong duration reports. A
slider's resting position can anchor the answer, and nothing confirms an unusual value.**
- **Evidence.**
  - **There is no free-text entry.** Every duration is entered with a bounded slider or stepper in
    fixed steps: sleep 30 min, 0–14 h; screen time 30 min, 0–20 h; short-form video 15 min, 0–12 h;
    work 30 min, 0–16 h (`features/rhythm/logGroups.ts:28–40`, `logControls.ts:38–45`).
  - **Cross-field limits are enforced for new input.** These are the D-041 limits
    (`core/lifestyle/durationLimits.ts:17–22, 31–60`): for example, sleep plus awake activity must
    fit in 24 h, and short-form video cannot exceed screen time.
  - So a decimal slip (7.5 entered as 75) or a unit slip (hours read as minutes) cannot be made
    through the UI. That **reduces** one error type only. Sliders do **not** prevent an incorrect
    duration report: a misremembered night, an estimate, or the wrong day's value
    (clarified in revision 1).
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
    Spearman analysis. The step bounds the **quantisation** error only (at most half a step if
    users round to the nearest step). It is **not** a validated bound on total measurement error,
    which also includes recall and estimation error of unknown size.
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
- **Remediation [C] (specified in revision 1).**
  1. **Pair by temporal role, on exact calendar dates.**
     - Pre-session variables (sleep last night) are paired with the session on the **same** local
       date D.
     - Whole-day variables (screen time, short-form video, work, stress, fatigue, focus, mood,
       energy) logged for date D−1 are paired with the session on date D.
     - The pair exists **only** if a log for exactly D−1 exists. It is **never** taken from the
       previous available observation, and a missing calendar day is never bridged.
  2. **Sleep timing.** "Sleep last night" belongs to the night that ends on the morning of the log's
     date. It is paired only with a session that starts after that night. A session dated D but
     started before the user's usual wake time (see 3) is not paired with D's sleep entry.
  3. **Sessions after midnight.**
     - **The rule.** For analysis only, a session started between local midnight and a fixed cutoff
       (proposed 04:00) is assigned to the previous **analysis day**. It is not paired with sleep
       that has not happened yet.
     - **What it does not change.** The stored `localDate` and all scores are unchanged.
     - **Why the cutoff is fixed.** It is fixed and stated, not personalised, so it cannot be tuned
       to the data.
  4. **Time-zone changes.**
     - **What is stored.** Sessions store their UTC offset (`utcOffsetMin`). Lifestyle logs do not:
       `LifestyleLog`, `types/lifestyle.ts:41–60`, has only `localDate` and `updatedAtUtc`.
     - **The rule.** A session whose UTC offset differs from that of the previous day's session
       (travel, a daylight-saving change) is excluded from lagged pairs and counted as
       "excluded: time-zone change".
     - **What stays.** Same-day pairs on that day stay.
     - **An optional schema change.** Storing the offset with each log would allow the same check on
       the log side.
  5. **Log revisions.** A whole-day log for D−1 that was last edited **after** the session on D
     started (`updatedAtUtc`) is still paired. It is flagged as "revised after the session",
     because the report may then be informed by the result, and counted. Per-field edit times would
     need a schema change. That is optional, and not required for the pairing.
  6. **Show the time window in each finding**: "screen time on the day before the session".
  7. **Device-measured variables.** If they are ever added (§2.2), they stay **separate** from the
     self-reported fields: separate names, storage and analysis rows. They are never merged,
     substituted or imputed for one another.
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
   - The two are not interchangeable. They would be separate variables, never merged, and never
     substituted for one another when one is missing (DQ-4 item 7).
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

**Recomputed whenever the data change (corrected in revision 1).**
- **What triggers it.** `useAssociationQuery` (`features/data/hooks.ts:129–137`) recomputes,
  deterministically, from all data whenever the underlying session or log data change. Writes
  invalidate the queries.
- **What does not.** Revisiting Insights with unchanged data reproduces the same result. It is
  **not** a new statistical look.
- **Every change is a new look.** A new session or log, typically once a day, changes the input
  and so is a new look. There is no fixed look schedule.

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

**AN-1 [F] The displayed q-values rest on an uncalibrated p-value. Its approximation was derived
for Pearson correlations of independent pairs, and it is applied to a detrended Spearman
correlation (revised in revision 1).**
- **Evidence.**
  - **Where the assumption sits.** `correlationPValue` (`distributions.ts:209–214`) is the
    t-distribution p for a **Pearson** correlation of n independent bivariate-normal pairs.
  - **What it is applied to.** Here it is applied to Spearman's ρ of OLS residuals
    (`analytics.ts:218–227`). For ranks of residuals, that approximation's calibration has not been
    verified for this pipeline at n = 14–30, even under independence.
  - **The code's own documentation.** SCORING_SPEC §9.2 lists independence as an assumption.
  - **Detrending.** The OLS step removes only a linear trend. Any autocorrelation or weekly cycle
    that is present remains.
- **Illustration [D], conditional.** This is a Pearson-based approximation, not a calibrated result
  for detrended Spearman correlations.
  - **The approximation.** **If** both series follow AR(1) with coefficients φ_x and φ_y, Bartlett's
    approximation gives an effective number of pairs of about n·(1 − φ_xφ_y)/(1 + φ_xφ_y).
  - **Values.** That is 0.60·n at φ = 0.5 and 0.34·n at φ = 0.7.
  - **Not every series is autocorrelated.** A real user's series need not be: a series with φ ≈ 0
    loses nothing on this count. MindIndex has not measured autocorrelation in user data.
- **Consequence.** The nominal error rate behind the reportable flag is **not demonstrated**. Under
  positive autocorrelation it is anti-conservative, by an amount that is unknown and varies by
  user.
- **Remediation.** See §3.3. Remove the inferential label, rather than repair it with a more complex
  model. Phase 3 and 3.1 showed that a repaired inferential method did not qualify (D-050, D-051,
  D-054).

**AN-2 [F] Repeated testing as data accumulate is not controlled (corrected in revision 1).**
- **Evidence.**
  - **Unlimited looks.** Every change to the data, from 14 pairs onwards, produces a new test of
    every pair at the same threshold, with no spending rule (`hooks.ts:129–137`,
    `analytics.ts:129–249`).
  - **What is not a look.** Opening Insights again with unchanged data is **not** a new look (§3.1).
    The first version said "on every visit"; that was wrong.
  - **Size of the inflation.** This repository's own idealised calculation, in Track A revision 1
    §9 and `docs/validation/v3-criteria-calcs/` (commit `5dc17f8`), gives a probability of **0.364**
    that one null association is ever "significant" at the two-sided 0.05 level under daily
    re-testing from day 14 to day 365. It assumes i.i.d. Gaussian increments and a known variance.
- **What the 0.364 figure is not.**
  - **Not measured, and not a lower bound.** It is not a measured property of the app, and **not a
    demonstrated lower bound** on the production false-display risk. The first version called it a
    lower-bound illustration; revision 1 withdraws that.
  - **Production differs from the model.** Production uses BH q < 0.10 across up to 44 pairs, a
    detrended Spearman statistic, |ρ| ≥ 0.3 and gaps in the data.
  - **What it does show.** It illustrates the repeated-look mechanism under idealised assumptions.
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
  - **Width at the minimum n [D], illustrative.** These are Fisher-z intervals, which are derived
    for **Pearson** correlations of independent bivariate-normal pairs. For Spearman's ρ of
    residuals they are approximate illustrations, not calibrated intervals. At n = 14, the interval
    for ρ = 0.5 is roughly [−0.04, 0.81], and for ρ = 0.3 it is [−0.27, 0.72]. **If** the series are
    positively autocorrelated (AN-1), they are wider still.
- **Consequence.** At the minimum sample, a "Clear pattern" is compatible with no association.

**AN-5 [R] "No clear pattern" is read as an absence of an effect.**
- **Evidence.** A tested but non-reportable pair shows "We checked this pair and found no clear
  pattern." (`en.ts:368`). At n = 14 to about 30, non-detection mostly reflects low power. It is
  not evidence of no association.
- **Remediation.** Replace the wording with "Not enough evidence either way yet" (copy only).

**AN-6 [F] The same-day pairing mixes the time order** (DQ-4).
- **Evidence and consequence.** As DQ-4. It affects every row with a whole-day variable.

**AN-7 [F] The composite's scale caption is unverified, and the composite is the headline that
displaces the four domains (revised in revision 1).**
- **Evidence.**
  - **How the composite is formed.** It is 10 × the mean of up to 4 domain z values. Each z is
    (value − reference median) / max(scaled MAD, floor), clamped to ±4.
  - **Domain z need not have unit variance.** A scaled MAD equals the SD only for Gaussian data
    without the floor. Heavy tails, the scale floor (PSY-2), the clamp, and drift after the
    reference period all make the day-to-day SD of a domain z differ from 1, in either direction.
  - **The caption's figure is a claim about that variance.** "10 points is about one typical
    day-to-day swing" (`en.ts:130`) is equivalent to SD(composite z) ≈ 1. That is not verified.
- **Conditional illustration [D].** This is conditional on illustrative assumptions, not a
  calibration.
  - **The formula.** If each domain z had day-to-day SD s, and the average correlation between
    domains were ρ̄, then SD(mean of 4) = s·√((1 + 3ρ̄)/4).
  - **With s = 1:** that is 0.50·s, 0.63·s and 0.79·s for ρ̄ = 0, 0.2 and 0.5, which is about
    5–8 points.
  - **When the caption could hold.** Only if s is well above 1, or ρ̄ is close to 1.
  - **What is unmeasured.** MindIndex has measured neither s nor ρ̄.
- **The bands differ too.** The Today band uses zMean ≥ 1 or ≤ −1 (`today.tsx:129`). The relative
  frequency of composite bands and domain bands depends on the same unmeasured s and ρ̄, so they are
  not demonstrably on one scale.
- **The make-up varies.** On days with only 3 usable domains, the composite averages a different set
  of domains (`scores.ts:104–115`).
- **Consequence.**
  - The headline figure and its caption are not calibrated.
  - The figure leads the screen while the four domains are secondary. This conflicts with the
    instruction to preserve the four domains, and the composite is labelled EXPERIMENTAL in code
    (`scores.ts:82–86`) but not on screen.
  - Its reliability has not been measured. It may be higher or lower than a domain's.
- **Remediation [C].** Keep the composite available but secondary: remove it from the large figure,
  and lead with the four domains. Remove the "10 points" caption until the reliability study
  (§6, P1-R) measures the composite's day-to-day variation. Label it experimental in the UI. Do not
  compute a new composite.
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

*This section was fully specified in revision 1.*

**Principles.**
- Keep all four domains visible and primary.
- Describe; do not test. This display makes no claim of statistical error control.
- Every displayed number must be reproducible by the scoring engine, and has a stated window.

**1. What is removed.** These go from Insights and from the pinned question:
- the reportable flag;
- q;
- the strength tags ("Weak / Moderate / Clear pattern");
- "found no clear pattern".

**2. What remains: a descriptive two-group comparison** per pair, for pairs the user picks or pins,
or for a fixed small set of pairs chosen before the data were seen. Ranking across the 44 pairs is
not allowed: a ranked list recreates multiplicity by selection.

**3. Specification.**

| Element | Rule |
|---|---|
| Pairing | Exact calendar dates with the temporal roles in DQ-4: sleep on the same date, whole-day variables on D−1. Never the previous available observation |
| Window | The last 90 analysis days ending **yesterday** (today is excluded, so a half-logged day never enters). Window start and end are shown as dates |
| Eligible days | Days in the window with a usable session for the domain (`quality === 'usable'`) **and** an eligible exposure value on the exact paired date. Days flagged by DQ-2 (plausibility), DQ-4 (time-zone change) or the post-midnight cutoff rules are excluded, with their counts shown |
| Groups, durations | A fixed, pre-stated threshold per variable, the same for every user. For example sleep: "under 6 h" against "7 h or more", with the middle excluded. Screen time and short-form video use fixed bands shown in the copy. Thresholds are set once in SCORING_SPEC §9 and never tuned to a user's data |
| Groups, 0–10 ratings | Low = 0–3, high = 7–10, middle excluded. This is fixed |
| Ties at a threshold | A value **equal** to a threshold belongs to the group whose rule includes it ("7 h or more" includes 7 h). Each rule is written with an explicit ≤ or ≥, so no value is ambiguous |
| Minimum group size | ≥ 7 eligible days in **each** group. Otherwise: "Not enough days in both groups yet: {nLow} / {nHigh} of 7." No partial statistic is shown |
| Statistics shown | Per group: the number of days, the median domain z (as index points), and the IQR. Plus the difference of medians. No p, q, interval or strength label |
| Missingness | Shown beside every comparison: days in the window, days with a usable session, days with a log on the paired date, days excluded by rule. There is no imputation and no carry-forward |
| Update semantics | The statistic is recomputed whenever the data change. Each display carries an "as of {date}" stamp. A weekly presentation cadence (for example in the weekly review) is a **presentation decision only**. It is **not** statistical error control, and the copy does not imply that it is |
| Fixed copy | "This compares your own days. It does not test whether the difference is real, whether it will continue, or what caused it." |

**4. Composite.** As AN-7: make it secondary, remove the caption pending measurement, and label it
experimental.

**5. Experiments.** Keep the descriptive output and add the number of adherent days per period. For
a randomized design, see §5.B.

**What this does not do.**
- It does not reinterpret any earlier negative qualification decision.
- It does not implement a new estimator.
- It does not change any score.

**Version change.** The meaning of the analysis output changes. Record it in SCORING_SPEC §9 as an
analysis-method version change. Scores and SCORING_VERSION are unaffected.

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
- **One write queue.** Every write goes through one FIFO queue (`writeQueue.ts:18–27`, D-045; line reference corrected in revision 1),
  which prevents interleaved `BEGIN`. Reads are **not** isolated from an open transaction. See ARC-11
  (added in revision 1).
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
- **Size, separated by branch (corrected in revision 1).**
  - **On `main` at `49d6ddf`** (Jest, run in the detached worktree): 71 suites passed and 3
    skipped; 1,335 tests passed and 5 skipped.
  - **On the audit branch** `claude/sharp-hawking-73lsex`, which carries the PR #14–#16 code and
    tests: 84 suites passed and 5 skipped; 1,457 tests passed and 11 skipped.
  - **The skipped suites** are environment-gated simulation or report runners (`FIXED_B_GENERATE`,
    `TEMPORAL_SIM`, the validation runners and the demo seeds), not disabled tests.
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
  - **F-06 (revised in revision 1; promoted to P0, §6 P0-4).**
    - **Validate the nested fields.**
    - **Verify imported metrics with the scorer that matches each session's stored versions.** Each
      session stores `assessmentVersion` and `scoringVersion`.
    - **What the code can do now.** It contains only the **current** scorer
      (`saveSession.ts:66` stamps `SCORING_VERSION`). A session whose stored scoring version equals
      the current one can be recomputed from its trials and compared. On a mismatch, the restore is
      rejected with a clear message.
    - **Older versions.** A session with an older scoring version must **not** be rejected merely
      because the current algorithm differs. It is restored as-is and flagged "not verifiable:
      scoring version {v}".
    - **Kept, but never silently mixed (revised in revision 2).** Not-verifiable records are
      preserved in full: trials, metrics and both stored versions. By default they form a
      separate, marked **"unverified history"**:
      - **Excluded by default** from the verified baseline, the z-scores, the bands, the composite,
        the descriptive comparison (§3.3) and the reports.
      - **Still visible.** They are shown in their own marked series or section, so no data are
        hidden, and in exports with their verification state.
      - **Inclusion is never silent.** If a user or the owner policy includes them in a baseline,
        every affected chart, score and export carries a visible marker that the baseline uses
        unverified records.
    - **What it costs.** Excluding them changes the scores of affected users compared with today. It
      therefore needs a SCORING_VERSION bump and a chart marker. The owner decision is now whether
      to allow the visible-inclusion option, not whether to mix by default.
    - **Two separate properties, recorded separately (revised in revision 3).**
      - **Provenance: where the record came from.** It has **three states**:
        - **local:** created by the app on this device after the provenance field exists;
        - **restored:** imported from a backup file after the provenance field exists;
        - **unknown provenance:** the record existed before the provenance field. Today there is no
          provenance column on `assessment_sessions` (`migrations.ts:18–40`), and restore replaces
          all personal rows in one transaction (`restore.ts:42–45`). So a pre-existing record may
          be local or restored, and nobody can tell which. It is **never** classified as local or
          as verified.
      - **Metric consistency: whether the stored metrics follow from the stored trials.**
        - **consistent:** recomputed with a scorer that matches the record's task and scoring
          versions, and equal to the stored metrics;
        - **not verifiable:** no matching scorer is available;
        - **inconsistent:** recomputed and not equal. An import with such a record is rejected. A
          pre-existing record found inconsistent at migration cannot be rejected after the fact: it
          is preserved, labelled and excluded from calibration.
      - **Consistency is not authenticity.** A consistent record shows only that its metrics follow
        arithmetically from its trials. It cannot show that the trials came from a real session on
        a real device, because a fabricated backup can be internally consistent. So no restored or
        unknown-provenance record is ever described as "verified" or "authentic". The word used is
        "consistency-checked".
    - **Calibration by default:**
      - **Included:** local records, and consistency-checked records, whether restored or of
        unknown provenance. Each keeps its provenance label in charts and exports.
      - **Excluded:** not-verifiable and inconsistent records. They stay in the marked unverified
        history above, preserved with their historical presentation and their provenance labels.
    - **Recompute where possible.** The number of not-verifiable records should be kept as small as
      the evidence allows.
      - **Use the change history.** Some SCORING_VERSION changes did not change the session-metric
        formulas. For example, `score-1.6.0` "changes lifestyle analysis only"
        (`docs/SCORING_SPEC.md:651` on `main`).
      - **What that allows.** Where the specification and the code history show that the
        session-metric formulas and the task content (`assessmentVersion`) are unchanged between a
        record's versions and the current ones, recomputing with the current scorer **is** a
        matching recomputation. An equivalence table per version pair, with the evidence for each
        entry, is part of P0-4.
      - **Where the formulas changed,** a versioned historical scorer is needed to recompute.
      - **This audit has not built the table** or checked each historical version.
    - **Migration and chart discontinuity.**
      - **Why scores can change.** Excluding records from calibration can change a user's frozen
        reference and therefore later scores. For a long-term user whose early sessions are older
        and not verifiable, the reference would be rebuilt from later sessions.
      - **What the migration records.** It writes a dated migration event. Charts show a marker on
        that date, with a plain explanation, and SCORING_SPEC records the change with the
        SCORING_VERSION bump.
      - **How many users this affects** depends on the equivalence table above. It must be measured
        on test fixtures and demo data before release, not assumed.
      - **The owner approves the policy** with its migration and versioning implications (Appendix D).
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

**ARC-5 [R] Analytics are recomputed per screen, and the work grows super-linearly with history
(complexity corrected in revision 1).**
- **Evidence.**
  - **Per task.** For each of the n daily points, `buildAnalytics` filters all points to the earlier
    ones (O(n) each, so **O(n²) aggregate filtering**) and rebuilds a baseline from them
    (`features/analytics/buildAnalytics.ts:113–117`). That is **O(n) baseline rebuilds**.
  - **The cost of one rebuild.** Each rebuild calls `computeBaseline`
    (`core/scoring-engine/baseline.ts:195`), which re-sorts its input in `firstSessionPerDay`
    (`baseline.ts:157`) and computes medians. That costs at least O(k log k) for k earlier points.
  - **The total.** It is therefore **O(n² log n)** per task, not "O(n²) baseline builds".
  - **Per screen.** `useAnalytics` memoises per component (`features/data/hooks.ts:103–112`), so
    every mounted screen that calls it recomputes separately. The association query builds a second
    snapshot (`hooks.ts:175`).
- **Consequence.** It is negligible now. After 1–2 years of daily use it could cause noticeable delays
  on low-end Android when a tab is opened. This was **not measured**: no benchmark was run.
- **Remediation.**
  - Hoist the analytics into one shared query or cache, keyed by the data version.
  - Make the per-day baseline incremental. Because the reference is fixed after calibration, most
    per-day rebuilds repeat the same work.
  - Both must keep the numbers identical, verified by the existing deterministic tests. They need no
    version change.

**ARC-6 [F] Unwired prototype statistics are in the production source import graph. Whether they
are in a release bundle is not verified (revised in revision 1).**
- **Evidence.**
  - **Exported but unused.** `src/core/scoring-engine/index.ts:85–120` re-exports
    `temporal-associations.ts` (338 lines) and `temporal-inference.ts` (302 lines). No screen,
    feature or service imports them; the only non-test references are the index and the files
    themselves. The comment says "Prototype, not used by any screen".
  - **Unused types.** `knip` reports 23 unused exported types, most of them from these modules.
  - **Other unused exports:** `DAY_MINUTES`, `rulerStepWidth`, `rulerIndexAt`, `CHECK_IN_KEYS`,
    `yesterdayOf`, and two bridge helpers.
  - **What is and is not shown.** This shows inclusion in the **source import graph**: the
    modules are reachable from the production index. Whether Metro includes them in a release
    bundle, or drops unused re-exports, was **not** verified. No release bundle was built or
    inspected in this audit.
- **Consequence.**
  - **The bundle size.** Possibly a larger bundle. This is **unverified**, and no bundle-size claim
    or reduction is asserted until a release bundle (`npx expo export`) has been inspected.
  - Reviewers must keep in mind which statistics are live.
  - It is easy to wire a non-qualified method by accident. Phases 3 and 3.1 ended negative, and
    D-054 closed that route.
- **Remediation.** Move research-only modules out of the app's import graph, for example into
  `research/` or `tests/`, or stop re-exporting them from the production index. Keep the files and
  their history. Verify the effect by inspecting a release bundle before and after. No version
  change.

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

**ARC-10 [R] Delete-all, the key lifecycle, WAL cleanup and recovery must be designed together
(broadened in revision 1).**
- **Evidence.**
  - **Delete-all** empties the tables and runs `VACUUM` (`db.ts:63–82`). It keeps the key, which is
    F-08 (ARC-1).
  - **No explicit WAL step.** `PRAGMA journal_mode = WAL` is set (`db.ts:42`), and
    `secure_delete` is not. There is no explicit `wal_checkpoint(TRUNCATE)`. SQLCipher encrypts WAL
    pages, so any residue is encrypted.
  - **The key is created lazily, once** (`db.ts:19–28`), and never rotated.
  - **An unreadable database is never replaced** (`db.ts:24–27`), so a lost key leaves only Retry
    (F-13; ARC-2).
- **Consequence.** These four behaviours interact:
  - **Rotating the key** (one F-08 option) without deleting the database, `-wal` and `-shm` files
    would make the old file unreadable, which is exactly the F-13 state.
  - **Keeping the key** (the other F-08 option) leaves encrypted residue readable by anyone who
    later holds the key.
  - **A recovery path** ("start with empty storage") has to be safe against accidental use while
    the key is only temporarily unavailable, for example while the device is locked.
- **Remediation [C].** Review them as **one** design: delete-all, key rotation or retention, removal
  of the WAL and SHM files, and the recovery flow. Owner decisions are needed on F-08 and F-13.
  Destructive steps need explicit owner approval. Verify on devices (P0-1). These are storage
  changes, not schema changes.

**ARC-11 [R] (new in revision 1) Reads are not isolated from an open write transaction on the shared
connection.**
- **Evidence.**
  - **The code documents it.** "Reads are not queued; a read during a transaction sees its
    uncommitted rows." (`writeQueue.ts:13`)
  - **Restore.** It deletes all personal rows, then reinserts them, inside one transaction
    (`restore.ts:65–87`).
  - **Delete-all.** It does the same (`db.ts:66–79`).
  - **What can read meanwhile.** Any read issued meanwhile can observe an intermediate state, for
    example an empty or partly restored history. That includes a React Query refetch, or the
    weekly-reminder activity read when the app becomes active (`_layout.tsx:104–111`).
  - **The cache keeps it.** Queries use `staleTime: Infinity` (`_layout.tsx:36`), so such a snapshot
    stays cached until the next invalidation.
  - **After a failed restore, nothing is invalidated** (`app/restore.tsx:66–68`). A snapshot read
    during a transaction that was then rolled back can therefore remain on screen.
- **Consequence.** The UI can transiently, or until the next write, show a state that never committed.
  No stored data is corrupted. This is a display-consistency risk. It is **not demonstrated** on a
  device.
- **Remediation [C].**
  - Invalidate all queries after **any** restore or delete attempt, successful or not.
  - Optionally gate reads behind the write queue while a replace-all transaction runs, for example
    with a "maintenance" flag that pauses queries.

  Neither changes scores or the schema.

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
  **non-qualified** statistical code to the production **source import graph**. That makes ARC-6
  worse. Whether it would reach a release bundle is unverified (ARC-6).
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

*Proofs and admissibility rules were added in revision 1. Revision 2 (round 2) made independent
entry errors the default: tie-block coupling is now only a justified, labelled variant. Revision 3
(round 3) limited each proof to the case it covers, and made δ a displayed range.*

**What it is [C].** A deterministic, worst-case statement about the **observed, finite history
only**. For example: "the sign of this difference would stay the same under any correction of up
to k entries", or "under any correction of each entry by at most ε".

**What it is not.**
- It makes no claim about future days or about a population.
- It is not a significance test or an interval.
- It is not causal.

**Setting and admissibility.**
- **The groups.** These are the two fixed groups of §3.3. H is the high-exposure group with n_H
  eligible days and outcomes y, and L is the low-exposure group with n_L days. The statistic is
  D = T(H) − T(L), where T is the mean or the median.
- **An assignment is admissible only if:**
  1. **Each group keeps at least the §3.3 minimum size** (7 days). In particular no group can become
     empty, so D is always defined.
  2. **Only borderline entries can move.** These are entries whose recorded exposure lies within a
     band δ of a threshold. Every other entry stays in its group.
     - **δ is a sensitivity parameter, not an error bound (revision 3).** One input step (DQ-1) is
       an **illustrative** value. It is not an established bound on reporting error.
     - **Display a range.** The display shows a range of δ values (for example one, two and three
       input steps), as with ε, rather than one δ.
  3. **Entry errors are independent (default; revised in revision 2).** Each borderline entry may
     move on its own, **including entries that share the same recorded value**.
     - **Why.** Two days with the same report can have different true values, because each report
       carries its own error. Forcing them to move together would assume a common error that has
       not been shown.
     - **The coupled variant is not the default.** It requires equal reports to move together as a
       tie block. It is allowed only when a coupled correction is **explicitly justified** and the
       justification is recorded, for example one known systematic error shared by those entries,
       such as a single misconfigured source or a documented rounding rule. It is then labelled
       "coupled corrections" and shown **beside** the primary bound, never in its place.
     - **The independent bound is the primary, conservative result.** Every coupled assignment is
       also an independent one, so the coupled admissible set is a subset of the independent set.
       **When all other constraints are identical** (the same δ, minimum sizes and destinations),
       the coupled extremes therefore cannot give a wider bounding interval than the independent
       extremes. Reporting only the coupled bound could overstate robustness.
  4. **The middle band is a third option.** Where a middle band is excluded (§3.3), a borderline
     entry may move between its group and the excluded band. The sizes then change asymmetrically.
     The proofs below cover this by letting m_H→∅ and m_L→∅ be further counts.

**1. Bounded outcome correction (means and medians).**
- **The condition.** Every outcome may be off by at most ε, independently. The sign of D is robust
  **iff |D| > 2ε**, provided that the uniform shifts below are feasible.
- **Where only "if" holds (revision 3).** With clipping (the z clamp [−4, 4]) or any other
  constraint, a uniform ±ε shift may not be feasible for every entry. Then |D| > 2ε remains a
  **sufficient** condition for robustness, not a necessary one.
- **Proof for the mean.**
  - **Upper bound.** Each mean is an average of terms moving by at most ε, so it moves by at most ε.
  - **Attained.** Adding +ε to every entry of one group and −ε to the other moves D by exactly 2ε.
- **Proof for the median.**
  - **Monotone.** The median is monotone: raising any entry cannot lower it.
  - **Equivariant.** It is translation-equivariant: med(y + c) = med(y) + c.
  - **Bounded.** So y − ε ≤ y′ ≤ y + ε entrywise implies med(y) − ε ≤ med(y′) ≤ med(y) + ε, and the
    bound is attained by uniform shifts.
  - **Even group sizes.** These use the average of the two middle order statistics. Each is
    monotone and equivariant, so the same argument holds.

**2. Bounded exposure misclassification (borderline reassignment).**
- **The setting.** Fix the counts: m₁ entries moved H→L and m₂ moved L→H, chosen from the
  borderline sets B_H ⊆ H and B_L ⊆ L. Entries move independently (rule 3, the default). We seek
  the extreme of D. The minimum of D is shown; the maximum is symmetric.
- **Ties in the outcome or the exposure need no special treatment here.** Under independent errors,
  equal values are simply equal elements of a multiset, and any of them may be chosen.
- **Mean.**
  - **The new statistic.** Let X be the sum of the moved H entries and Y the sum of the moved L
    entries. With a = n_H − m₁ + m₂ and b = n_L − m₂ + m₁ fixed:
    D = (S_H − X + Y)/a − (S_L − Y + X)/b.
  - **Its slopes.** ∂D/∂X = −(1/a + 1/b) < 0 and ∂D/∂Y = +(1/a + 1/b) > 0.
  - **The minimum.** It **maximises X**, by taking the m₁ largest outcomes in B_H, and **minimises
    Y**, by taking the m₂ smallest outcomes in B_L. The two choices are independent, so the greedy
    choice is exact for those counts.
  - **The cost.** Enumerating (m₁, m₂) over the admissible range is O(|B_H|·|B_L|) after sorting.
- **Median** (a separate argument, because the median is not additive).
  - **Fix the counts.** Let H′ = (H minus the moved set M₁) ∪ M₂.
  - **Removal.** Removing the m₁ **largest** values of B_H leaves a multiset whose order statistics
    are each ≤ those left by removing any other m₁ values from B_H. This is order-statistic
    dominance: removing larger elements never raises any remaining order statistic.
  - **Addition.** Adding the m₂ **smallest** values of B_L gives order statistics each ≤ those
    obtained from any other m₂ values.
  - **H′ is minimised.** The median is a monotone function of the order statistics, so med(H′) is
    minimised by this choice.
  - **L′ is maximised by the same choice.** L′ = (L minus M₂) ∪ M₁: L loses its smallest borderline
    values and gains H's largest ones. So med(L′) is maximised by the **same** choice.
  - **The conclusion.** D = med(H′) − med(L′) is minimised. The greedy choice is exact for the median
    too, for fixed counts.
- **Tie blocks (the coupled variant only, if explicitly justified under rule 3).**
  - **Why the greedy choice can fail.** With tie blocks, the moved sets must be unions of whole
    blocks. For a given number of moved entries, the greedy choice may not be attainable.
  - **What replaces it.** For the **mean**, choosing blocks to maximise X subject to a total count
    m₁ is a 0/1 knapsack in which an item's weight is its block size. It is solved exactly by dynamic
    programming over counts, in O(#blocks · |B_H|), and the same applies to Y.
  - **For the median.** The dominance argument holds only among attainable sets. It is computed
    exactly by enumerating block subsets, which is feasible because borderline tie blocks are few,
    or by DP over counts with the order-statistic check.
  - **The guarantee.** In both cases the result is exact. No heuristic is used.
  - **How it is shown.** As a secondary, labelled result beside the independent bound of this item,
    which stays primary.
- **What the greedy proofs cover (revision 3).** They hold for **independent, fixed-count,
  two-group** reassignment between H and L. Any case beyond that needs its own exact optimisation,
  checked against brute-force enumeration on small n:
  - **the middle band,** a third destination;
  - **the coupled variant** (the tie blocks above);
  - **the missing-day types** of item 4.
- **The middle band.** Moves into or out of an excluded band change a, or b, alone. The greedy
  argument is **not** assumed to carry over. The extreme is computed exactly by enumerating the
  counts per destination, and within each count vector by an exact search that is verified by
  brute force on small n.

**3. Arbitrary change of k entries in a rank statistic.**
- **The bound.** Let S be the Kendall statistic (concordant minus discordant pairs). Changing k
  of n entries can alter at most k(n−k) + k(k−1)/2 pairs, each by at most 2. So the sign of S is
  robust if **|S| > 2[k(n−k) + k(k−1)/2]**.
- **What it is.** A sufficient, worst-case condition. It is conservative, and it is not
  inferential.
- **Thresholds on τ = S / C(n, 2)** (`feasibility.out`). Ties make S smaller, so the condition stays
  sufficient:

  | n | k = 1 | k = 2 | k = 3 | k = 5 |
  |---|---|---|---|---|
  | 14 | 0.29 | 0.55 | 0.79 | not reachable |
  | 30 | 0.13 | 0.26 | 0.39 | 0.62 |
  | 90 | 0.04 | 0.09 | 0.13 | 0.22 |

**4. Missing days: unknown outcome **and** unknown exposure membership.**
- **Types of missing day** in the window:
  - **(i)** exposure known, outcome missing;
  - **(ii)** outcome known, exposure missing;
  - **(iii)** both missing.
- **The bounds.** Outcomes lie within the z clamp [−4, 4].
  - **(i)** The day's group is known. Its outcome is set to −4 or +4 adversarially.
  - **(ii)** The day may belong to H, to L or to neither (the middle band, or excluded). Its known
    outcome is placed adversarially among those three options.
  - **(iii)** Both the membership (H, L or neither) and the outcome (±4) are chosen adversarially.
- **Computation.**
  - **Mean.** For fixed counts per destination, the slope argument suggests that the extremes take
    outcomes at ±4, with the known outcomes of type (ii) days sorted as in item 2. Because this case
    has more than two destinations, that structure is **not** taken as proven (revision 3). It is
    computed by exact enumeration of the counts and destinations, and checked by brute force on
    small n.
  - **Median.** The same applies: an exact search, checked by brute force, with no dominance
    shortcut assumed.
  - **Admissibility.** The rules above still apply: no empty group, and minimum sizes.
- **What these bounds look like.** With realistic missingness they are **wide and usually include
  zero**. Saying so honestly is the point of the analysis.

**Feasibility.**
- **Computation:** trivial. It is pure TypeScript and deterministic.
- **Testing:** exact. Brute-force enumeration of all admissible assignments on small n is a unit
  test against the closed-form or greedy results, not a simulation. The tests also check that the
  coupled bound never lies outside the independent bound.
- **Burden:** none, because it uses existing data.

**Preconditions.** These come before any display:
- the lag-correct pairing (DQ-4);
- the §3.3 groups and rules;
- choosing ε.
  - **For lifestyle inputs,** the input step bounds quantisation only (DQ-1). It is **not** a
    validated bound on total reporting error, so ε is shown as a sensitivity parameter there too.
  - **For cognitive z,** no measured σ_w exists (§1). So ε must be shown as a **user-visible
    sensitivity curve** ("the direction holds for corrections up to ε = …"), not as a fixed
    assumed error.
- **the error model:** independent entry errors by default; any coupled variant with its recorded
  justification (setting, rule 3).

**Risks.**
- **"Robust" is read as "real".** The copy must say what the bound covers (corrections of entries
  in the recorded history) and what it does not (chance, other causes, future days).
- **It does not remove other problems.** The temporal-order issue (DQ-4) and the
  measurement-quality issues (PSY-1 to PSY-3) stay; a sensitivity bound on a mis-paired or
  coarse outcome is still about that outcome.

**Assessment.** Feasible as a finite-history, **descriptive** add-on to §3.3. It neither replaces nor
depends on inference. Priority P3 (optional).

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
   - **The test** is a randomization test over the **actual** assignment set. It is exact only
     under the sharp null and the conditions in "Inference assumptions" below.
   - **Adherence** is recorded with one tap, as now, and reported. It never redefines groups.
5. **Fixed horizon.**
   - **One look:** one analysis at the pre-set end.
   - **Interim views:** these show adherence and completeness only, never the comparison. This
     avoids the repeated-look problem (AN-2).
6. **Missing outcomes.** Report the missing count by arm. A complete-case randomization test is
   exact only under the extended sharp null below, which the data cannot verify (assumption 3). So
   whenever any outcome is missing, Manski-type bounds (5.A item 4) are **always** shown with the
   test, never only when the rates look different. Do not impute.
   - **In the ordinary user interface, bounds are preferred (revision 3).** Any p-value is shown
     only in a detail view, and only with its condition stated (assumption 3).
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
  power, in SD units of the daily outcome noise. These values are **planning illustrations** under
  assumed φ, β and σ. They are **not** verified finite-sample power of the randomization test. Its
  discreteness, the variance of a single realized assignment set, and the true outcome distribution
  all change actual power.
- **Daily randomization** has the smallest MDE, but it assumes **no carryover**. That is not
  plausible for sleep regularity or for habits around short-form video. Switching conditions every
  day also adds burden.
- **Weekly blocks with washout** are the realistic design for habits. Under the illustrative
  assumptions, about **84 days** are needed before effects of about **0.7–1.0 SD** reach 80 %
  planning power. Even then, a finding is **not** guaranteed. The figures assume measurement noise
  as it is now, so measurement improvements (§1) would lower them.

**What this means [C].**
- **Effects of this size are large.** An effect of 0.7–1.0 within-person SD in a daily cognitive
  score is large.
- **The data cannot say whether such effects occur.** MindIndex has no data showing whether habit
  changes produce effects of this size in its tasks, and no external figure is imported here as a
  MindIndex property.
- **So, in plain terms:** within 30–90 days, a randomized personal experiment can at best detect
  **large** effects, and only with weekly blocks lasting close to 90 days. A null result in that
  window is uninformative.
  - **No valid finding should be promised within 30–90 days, nor after 84 days.** Eighty-four days
    is a planning horizon, not a promise. This follows the owner's constraint and the review.

**Inference assumptions (added in revision 1).**
1. **The sharp null.** An exact randomization test is a test of Fisher's sharp null hypothesis.
   - **What it says.** On every day, the primary outcome would have been the same under either
     condition: y_t(A) = y_t(B) for all t.
   - **Exact for that null only.** Under it, every outcome is fixed and only the assignment is
     random. The randomization distribution of the statistic is then known exactly, and the p-value
     is exact for that null, whatever the outcome distribution or autocorrelation.
2. **The sharp null is not a statement about the average effect.** Rejecting it says that the
   condition affected the outcome on **some** days. It does not say how large the average effect
   is. Inference on an average treatment effect (Neyman-type) needs a variance estimate and is only
   approximate with this few blocks. The product would report the sharp-null test and a descriptive
   difference. No confidence interval for an average effect is claimed unless it is separately
   justified.
3. **Missing outcomes.** A complete-case test is exact only if missingness is also unaffected by the
   assignment. That is, the extended sharp null also fixes the missingness indicators:
   m_t(A) = m_t(B).
   - **Where it breaks.** If a condition changes whether the user completes the session that day
     (for example, a demanding condition reduces adherence), complete-case analysis is **not**
     exact. The test may then reflect missingness rather than the outcome.
   - **Similar rates do not establish it (revised in revision 2).** Each day reveals the
     missingness under its assigned condition only; the other potential indicator is never
     observed. Equal missing rates in the two arms are therefore compatible with
     assignment-dependent missingness: for example, one condition can cause some sessions to be
     missed while other sessions are missed for unrelated reasons, with the counts balancing out.
     A difference in rates is evidence **against** the assumption. A similar rate is **not**
     evidence **for** it.
   - **What to do.**
     - Report the missing count by arm.
     - Whenever any outcome is missing, show the item 6 bounds together with the test result.
     - **The p-value is conditional (revision 3).** When any outcome is missing, a complete-case
       randomization p-value is presented as **conditional on the extended sharp null**. It is
       never presented as an unconditionally valid result. Its label reads "valid only if the
       condition did not affect which sessions were missed (not checkable from these data)".
     - **Withholding rule, additional only.** If missingness differs by arm beyond a threshold fixed
       in the pre-specification (assumption 5), do not report a test result, only the bounds. This
       is an **additional** withholding rule. Falling within the threshold removes neither the
       conditional label nor the bounds, and is never evidence that the assumption holds.
4. **Carryover and washout, defined.**
   - **No carryover beyond w days.** On every non-washout day of a block, the potential outcome
     depends only on that block's assigned condition, not on earlier blocks.
   - **The washout.** The first w days of each block are excluded because they may depend on the
     previous block.
   - **The sharp null needs no carryover assumption.** Under the null there is nothing to carry
     over, so the test stays valid.
   - **Interpretation does.** A rejection is interpreted as an effect of the current condition only
     under the no-carryover-beyond-w assumption, which the design cannot test with this few blocks.
5. **Pre-specification.** The statistic, the primary domain, the washout, the horizon and the
   handling of missing days (including the withholding threshold of assumption 3) are fixed before
   the first block. They are stored with the seed.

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
- PSY-3: a guessing-corrected speed metric (no binomial validity gate; revision 1).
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

*This section was revised in revision 1, following the independent review of round 1.*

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

**Authorisation.** Nothing here is authorised. Implementation requires a separate, explicit owner
decision (D-055; independent review round 1).

### 6.1 Resolving the dependency between scoring design and reliability evidence

**The problem.**
- **Scoring needs the study.** Some scoring parameters (the PSY-2 floor, the PSY-3 metric, trial
  counts) should be chosen from reliability evidence.
- **The study needs fixed scoring inputs.** A reliability study needs fixed task forms and fixed
  scoring inputs.

**The resolution.** Separate what changes the **raw data** from what changes only the **scoring of
raw data**:
1. **Version A: before the study.** These are task and form changes that alter what is presented or
   recorded, together with scoring corrections that need **no** parameter choice:
   - balanced forms (PSY-5);
   - unscored or regenerated n-back initial positions (PSY-11);
   - excluding Full sessions from the longitudinal series (PSY-1);
   - excluding future-dated sessions from the baseline (DQ-5, an owner decision).

   This is one task-version change and **one SCORING_VERSION bump**. It is frozen for the study.
2. **The study (P1-R)** runs on Version A. Raw trials are stored (they already are). Every candidate
   scoring is **pre-registered** and computed on the **same raw trials**:
   - the current floor against the binomial-SD floor;
   - correct per minute against the guessing-corrected rate;
   - d′ against an RT-based metric.

   The study then reports the reliability and the minimum detectable change of each candidate. No
   new raw data are needed per candidate.
3. **Version B: after the study, in two steps (revised in revision 2).**
   - **Selection (P1-B).** The scoring candidate is chosen from the study's evidence among the
     pre-registered candidates. Nothing changes in production at this step.
   - **Independent validation (P1-V).** A candidate chosen because it looked best on the P1-R data
     has an optimistic estimate of its own reliability on those data: the selection itself favours
     candidates whose sampling error happened to be favourable. So its qualification figures must
     come from data that played no part in the selection:
     - either a **held-out partition** of P1-R, split by **participant** (not by day, since days of
       one person are dependent), with the split fixed in the pre-registration before any data are
       seen;
     - or a **prospective validation sample** collected after the selection, under the same
       pre-registered protocol.

     The qualification criteria (for example the SEM and MDC₉₅ limits, and the validity-rule
     false-rejection rate) are pre-registered with the candidates.
     - **Also pre-registered (revision 3):**
       - the minimum validation precision;
       - the participant count and the replicate count per participant;
       - the rule for choosing between a held-out partition and a prospective sample.
     - **Clustering.** Sessions are clustered within participants, so every estimate and interval
       accounts for that clustering, for example with a random-effects model or a participant-level
       resampling scheme fixed in advance. Treating sessions as independent is not allowed.
     - **Participant-level separation** validates the scoring procedure across users. That is its
       purpose here.
     - **If the selected candidate fails** on the validation data:
       - **Fallback.** The Version A scoring for that parameter remains in production **only where
         its known limitations are acceptable**, as recorded in the validation report and approved
         by the owner. For example, the PSY-2 floor problem may not be acceptable.
       - **Otherwise, qualification is withheld.** The affected score is not presented as a
         qualified score: it is labelled, or not shown, by owner decision.
       - **Either way,** the result is reported.
     - **Reliability is not construct validity.** Passing P1-V shows measurement precision. It does
       not show that the score reflects the intended construct, and no such claim follows from it.
   - **Qualification.** Only a candidate that passes P1-V reaches production, with a **second
     SCORING_VERSION bump** and an owner decision.
   - **The trade-off.** A held-out split costs precision in the selection step; a prospective sample
     costs time. The pre-registration chooses one and states why.

**Why two bumps rather than one.**
- **Waiting for one bump** would leave PSY-1 and PSY-11, which are demonstrated or structural data
  problems, unfixed during the study. It would also make the study measure the wrong series.
- **Each bump gets a chart marker** and a SCORING_SPEC entry.
- **If the owner prefers a single bump**, the alternative is to run the study with PSY-1 handled by
  **analysis-side exclusion** only. There would be no product change, and the bump would come after
  the study. That is acceptable, but it is weaker, because users would keep seeing pooled scores
  meanwhile.

### 6.2 P1-R: pre-registered reliability study (design outline)

**Why a daily series alone is not enough.** A once-daily observational series cannot, in general,
separate measurement error from genuine day-to-day change. Both appear as day-to-day variance.
Separating them needs **replicate assessments** close in time, where the true state is assumed
nearly constant.

**Who takes part.**
- **A consenting research subsample** only, under `docs/RESEARCH_PROTOCOL.md` with ethics review
  and informed consent.
- **Ordinary users** keep the existing low-burden daily battery, unchanged.
- **No data are collected** until the study is approved by the owner and pre-registered.

**What each source of variation is, and how it is estimated:**

| Component | What it is | How it is estimated (pre-registered) |
|---|---|---|
| Trial-sampling variation | Error from the finite number of trials within one session | Within-session split-half (odd/even trials), and the exact binomial sampling model for d′ counts, from the trials already recorded. No extra burden |
| Within-day measurement error | Session-to-session difference on the same day, beyond trial sampling | **Scheduled replicate sessions:** on pre-set study days, a second full Daily battery a fixed interval after the first (proposed 60–120 min), with counterbalanced form order. Interval effects (fatigue, time of day) are a known partial confound, reported as such |
| Genuine between-day variation | Variance of the true daily level | Variance of day means minus the within-day error component (standard random-effects decomposition) |
| Practice effects | Systematic change with session count | Session index as a fixed effect; learning curves per task |
| Form effects | Difficulty differences between forms | Form identifiers randomized under Version A forms; form as a fixed or random effect |
| Device effects | Latency and screen differences | A crossover sub-subsample using two devices in counterbalanced order on the same days |
| Minimum detectable change | The smallest change exceeding measurement error | MDC₉₅ = 1.96·√2·SEM, with SEM from the within-day error. Reported per task, per candidate scoring, and for the composite, under the error assumptions stated below |

**Error assumptions behind SEM and MDC₉₅ (stated explicitly; revision 3).** The pre-registration
states these, and the report checks them where the data allow:
- **Replicate pairs.** Within a replicate pair, the true daily level is the same for both sessions,
  apart from the known interval confounds (fatigue, time of day, order). Those are modelled as
  fixed effects or reported.
- **Independence.** The two replicates' errors are independent of each other and of the true level.
- **Constant variance.** The error variance is constant across people and levels, or its dependence
  on level is modelled and reported. Otherwise SEM is reported per stratum.
- **The 1.96 multiplier** assumes approximately normal difference scores. Otherwise an
  empirical-quantile MDC is reported beside it.
- **Clustering.** Pairs are clustered within participants, and the variance components account for
  that.

**How the analysis is done.**
- **Standard methods.** It uses standard variance-components estimation with standard intervals. It
  needs no new statistical engine and no simulation.
- **Planning arithmetic [D].** With k replicate pairs, the SD of within-day error is estimated with
  a relative standard error of about 1/√(2k) under normality. That is about 10 % at k = 50 and 7 %
  at k = 100.
- **What is fixed in advance.** The final number of participants and study days is set in the
  pre-registration from the precision targets. It is not fixed here.

**Burden.**
- **For participants:** one extra battery on scheduled study days only, for example 2 days a week
  over 6 weeks, plus device crossover days for the sub-subsample.
- **For ordinary users:** no change.

**Outputs.**
- per-task SEM and MDC₉₅;
- the share of between-day variance;
- practice curves and form effects;
- device offsets;
- the selection between candidate scorings for Version B (P1-B), which still needs independent
  validation (P1-V) before production;
- a measured basis for the composite's caption (AN-7) and for trial counts (§1.3).

### 6.3 Remediation items

#### P0: release-blocking

| ID | Finding | Remediation | Depends on | Effort | Validation | Version change |
|---|---|---|---|---|---|---|
| P0-2 | **AN-1 to AN-5.** Inferential flags, q, and strength labels on Insights | Remove them. Replace them with the §3.3 descriptive comparison (fully specified). Keep all four domains | DQ-4 pairing (P1-3) for window wording. It can ship first with same-day wording plus a caveat | M | Component tests (no flags, fixed copy); deterministic tests of groups, ties, minimum sizes and windows; i18n review (EN, TR) | Analysis version |
| P0-3 | **ARC-1, F-08.** The privacy statement does not match delete-all | (a) correct PRIVACY.md now (S); key rotation only as part of P1-7 (ARC-10) | None for (a) | S | The F-08 test is resolved | None |
| P0-4 | **ARC-1, F-06 (promoted).** Backup integrity: imported metrics drive scores unverified | Validate the nested fields. Record provenance in three states (local, restored, **unknown provenance** for every pre-existing record) and metric consistency separately (consistent, not verifiable, inconsistent). Recompute with matching task and scoring versions wherever the per-version equivalence table allows; reject inconsistent imports. Preserve not-verifiable and inconsistent records in a marked **unverified history**, excluded from calibration by default; any inclusion is visible and marked. Never call a record "verified" when only its consistency is checked. Document the migration and mark the chart discontinuity (revisions 2–3) | Owner approval of the three-state provenance policy | M | The F-06 tests are resolved; restore round-trips with current-version and older-version sessions; migration tests showing pre-existing rows become "unknown provenance"; tests that not-verifiable rows never enter calibration unmarked; the equivalence table checked against the code history | **SCORING_VERSION bump** (default exclusion can change affected users' scores); schema (provenance, consistency, migration event) |
| P0-1 | **PSY-4, ARC-9.** Physical-device verification | One structured device pass covering timing, interruption, sharing timing (ARC-4), backup restore (ARC-2), read-isolation behaviour during restore (ARC-11) and large text, on at least a low-end Android and an iPhone | Owner's devices | M | `DEVICE_TIMING_PROTOCOL.md` criteria; results in `docs/TESTING.md` | None, unless timing fails |

#### P1: scientific or technical integrity

| ID | Finding | Remediation | Depends on | Effort | Validation | Version change |
|---|---|---|---|---|---|---|
| P1-3 | **DQ-4, AN-6.** Temporal alignment | Exact-date lag pairing with the DQ-4 rules: sleep timing, post-midnight cutoff, time-zone exclusion, revision flags, no bridging of missing days | P0-2 | S–M | Unit tests on hand-built calendars, covering midnight, DST, travel, revisions and gaps | Analysis version |
| P1-1 | **AN-7.** Composite headline and caption | Lead with the four domains. Keep the composite secondary and labelled experimental. Remove the caption until P1-R measures its variation | None | S–M | Screen tests; copy review | None |
| P1-A | **Version A** (§6.1): PSY-5 forms, PSY-11 n-back initial positions, PSY-1 Full exclusion, DQ-5 future dates | One task-version change and one SCORING_VERSION bump, frozen for P1-R | P0-1 (do not confound timing with form changes); owner decision on DQ-5 | M | Exact tests of form properties; Full excluded from the baseline; regression tests on demo data | **SCORING_VERSION bump** (A) and task version |
| P1-R | **The reliability study** (§6.2) | Pre-registered, with replicate assessments in a consenting subsample | P1-A; ethics and consent; owner approval | L | Pre-registration reviewed before any data collection | None (study) |
| P1-B | **Version B selection:** PSY-2 floor candidate, PSY-3 metric (guessing-corrected rate and near-chance flag; **no** binomial validity gate), trial counts | Chosen from P1-R evidence among pre-registered candidates. **No production change at this step** (revision 2) | P1-R | M | P1-R report; exact unit tests of the chosen scoring | None (selection only) |
| P1-V | **Independent validation of the Version B selection** (new in revision 2; extended in revision 3) | Evaluate the selected candidates against the pre-registered qualification criteria on data not used for selection: a participant-level held-out partition of P1-R, or a prospective sample (§6.1 step 3). Pre-register the minimum precision, the participant and replicate counts, and the choice rule; account for clustering within participants. If a candidate fails, Version A remains only where its limitations are acceptable; otherwise qualification is withheld. Reliability is not construct validity. Production qualification needs an owner decision | P1-B; the split or the sample fixed in the P1-R pre-registration | M–L | Validation report against the pre-registered criteria, with the error assumptions checked; exact unit tests of the qualified scoring | **SCORING_VERSION bump** (B), only after it passes |
| P1-5 | **ARC-2, F-13.** Restore onto a new device without the key | Device-transfer policy (owner decision). Verify Android `allowBackup` by introspection | Owner decision; P0-1 | S–M | Device pass; introspected manifest | None |
| P1-6 | **ARC-1, F-03 and F-04.** Unused permissions and the Face ID string | `blockedPermissions`; `faceIDPermission: false` | None | S | Resolve the `it.failing` tests; introspection | None |
| P1-7 | **ARC-10.** Delete-all, the key lifecycle, WAL and recovery as one design | One reviewed design: delete-all, key rotation or retention, WAL and SHM removal, safe recovery flow | P0-3; owner decisions on F-08 and F-13 | M | Storage tests; device pass | None (storage, not schema) |
| P1-8 | **ARC-11.** Reads during replace-all transactions | Invalidate queries after any restore or delete attempt. Optionally pause reads during replace-all | None | S | Unit test: a failed restore invalidates the queries | None |

#### P2: important

| ID | Finding | Remediation | Depends on | Effort | Validation | Version change |
|---|---|---|---|---|---|---|
| P2-2 | **DQ-1.** Unusual values; anchoring | A non-blocking confirmation. A descriptive check of values at the resting position | None | S–M | Component tests | None (optional marker = schema) |
| P2-3 | **DQ-2.** Values outside D-041 | A read-only plausibility flag at analysis time; excluded count shown | P0-2 | S | Unit tests | Analysis version |
| P2-4 | **DQ-3.** Missingness | A completeness display (part of the §3.3 specification) | P0-2 | S | Component test | None |
| P2-6 | **PSY-8.** Selective abandonment | Abandonment counts and flags. Also measured in P1-R | None | S | Unit tests | None |
| P2-7 | **PSY-9.** Device change | Offer recalibration after a confirmed change (owner decision) | Owner decision | S | Screen test | None |
| P2-8 | **PSY-7.** Label | "attention (go/no-go)" or similar | None | S | i18n review | None |
| P2-9 | **AN-8.** Experiment results | Adherent days per period; a practice-direction caveat | None | S | Component test | None |
| P2-10 | **ARC-3.** Reminders fail silently | A technical-issue state; re-check permission when the app becomes active | None | S | Unit test | None |
| P2-11 | **ARC-6.** Prototypes in the source import graph | Stop re-exporting research modules, or move them out of `src/`. Inspect a release bundle before and after. Do not merge #14–#16 into the app graph | None | S | `knip`; the typecheck; inspection of the release bundle | None |
| P2-12 | **ARC-8.** The dependency-review job | A settings change (**separate owner approval**) or a workflow condition change | Owner approval | S | A green CI run | None |
| P2-13 | **F-05, F-09.** Free-text question; switcher cover | Preset ids only; a cover when the app is inactive | None | S | `it.failing` tests; device check | None |
| P2-14 | **ARC-4.** Share timing | Verify in P0-1; defer deletion if needed | P0-1 | S | Device pass | None |

#### P3: optional

| ID | Finding | Remediation | Depends on | Effort | Validation | Version change |
|---|---|---|---|---|---|---|
| P3-1 | **§5.A.** Sensitivity bounds | A descriptive, finite-history display with the admissibility rules of §5.A | P0-2, P1-3 | M | Brute-force enumeration tests against the greedy and DP results | Analysis version |
| P3-2 | **§5.B.** Randomized experiments | A pilot, then a block design with a sharp-null randomization test and the §5.B assumptions. **No promised finding**, at 30–90 days or at 84 days | P1-A, P1-R, P1-3 | L | Exact randomization-set tests; pilot report | Analysis version; the experiment record gains a seed and schedule (schema) |
| P3-3 | **ARC-5.** O(n² log n) per task, per screen | A shared analytics cache; an incremental baseline | None | M | Identical output on the deterministic tests | None |
| P3-4 | **ARC-7.** Dependency hygiene | `eslint-config-expo` moved to dev dependencies; upstream updates | Board claim | S | `npm run check`; `audit:prod` | None |
| P3-6 | **§1.3.** Re-balance trial types at constant duration | Only on P1-R evidence; part of a later task version | P1-R | M | Exact d′ resolution tables; P1-R | Task version and SCORING_VERSION |

### 6.4 Order (revised, following the reviewer's recommendation)

1. **P0-2, P0-3 (a) and P0-4.** Descriptive Insights, an accurate privacy statement, backup
   integrity.
2. **P0-1.** Physical-device verification, including the verification parts of P1-5, P2-14 and P1-8.
3. **Temporal alignment, completeness and data quality.** P1-3, P2-2, P2-3, P2-4, and P1-1 (no
   score change).
4. **Reviewed, versioned task-form and scoring changes, Version A (P1-A).** The versioning and
   study-design dependency is resolved by §6.1 **before** this is approved.
5. **The pre-registered reliability study (P1-R).** Then the **Version B selection (P1-B)** from its
   evidence, its **independent validation (P1-V)**, and only then production qualification.
6. **The remaining technical improvements:** P1-5 to P1-8, then P2.
7. **Optional research:** P3-1, P3-2, and the rest of P3.

**What stays out of scope until step 5 reports, including P1-V:**
- inferential claims about individual associations;
- adaptive testing;
- optional extra sessions for ordinary users;
- any promise of findings within any horizon.

---

## 7. Proposed Phase 5 roadmap (not approved)

*New in revision 2, following independent review round 2 and the owner's stated intention to expand
MindIndex from four to nine cognitive assessments. Revision 3 (round 3) added the corrections
recorded in Appendix D and the product workstream W3 (§7.11).*

**Status.** This is a **proposal only**.
- **What waits.** Phase 5 starts only after an explicit owner approval. Until then there is no
  production implementation, no scoring change, no simulation, no research data collection and no
  merge.
- **Phase 3 stays closed.** D-054 and D-055 are preserved. Nothing in Phase 5 reopens passive
  confirmatory inference, reinterprets the negative Phase 3.1 result, or uses any Phase 3 seed or
  engine.
- **Evidence labels.** Everything here is a proposal [C], except the arithmetic marked [D]
  (`docs/validation/phase4-calcs/revision2.py` and `.out`) and the code facts marked [F].

**Three workstreams.**
- **W1, the original four:** the remediation plan of §6, in the order of §6.4.
- **W3, product and user experience (added in revision 3):** usability, onboarding, accessible
  visualisation, first-session value, summaries and retention evaluation. It runs alongside every
  implementation stage of W1 and W2 (§7.11).
- **W2, staged battery expansion:** five new assessments, added in stages and kept experimental until
  each one is qualified on its own.
  - Stroop.
  - Task Switching.
  - Response Inhibition, subject to demonstrated distinction from the existing go/no-go task.
  - Verbal Memory.
  - Prospective Memory.

### 7.1 Principles

1. **The original four come first.** Preserve and improve them before any new task is qualified.
   - **They stay the daily core.** This protects the continuity of every existing user's series.
   - **New tasks never change them.** A new task never alters the core tasks' forms, order,
     instructions or timing. Rotating tasks run **after** the core four, so their fatigue or
     instruction load cannot reach a core score in the same session.
   - **Prospective-memory and delayed-recall designs follow the same rule.** They must not embed
     cues, intentions to remember, or study lists inside the core four. Holding an intention or a
     word list during a core task would change that task's demands, and its scores would no longer
     be comparable with the past.
   - **Ordering does not protect against everything (revision 3).** Running new tasks after the
     core four protects against some **immediate** effects within a session. It does not protect
     against:
     - **anticipation:** knowing that another task follows;
     - **cross-day fatigue;**
     - **learning transfer between tasks,** for example Stroop practice changing go/no-go
       performance over days.

     So:
     - opt-in and opt-out dates for every experimental task are **recorded**, and **marked on the
       core charts**;
     - possible cross-task effects on the core four are **evaluated in E2**, against the
       pre-registered core series;
     - affected core scores are **never silently recalibrated.** Any adjustment would be a reviewed,
       versioned change with a chart marker.
2. **Each new assessment stands on its own.** Each gets its own task specification, validity rules,
   versioning, calibration and validation requirements (§7.3). Nothing is inherited from the core
   four by default.
3. **Nine tasks are not nine constructs.** Overlap is expected, for example:
   - Stroop, Response Inhibition and go/no-go all involve inhibiting a prepotent response;
   - Task Switching overlaps with both;
   - Verbal Memory and the 2-back task both load on memory;
   - Prospective Memory draws on attention and memory.

   So:
   - tasks are named after the **task**, not after an ability ("Stroop task", not "inhibition
     score"), as PSY-7 already recommends for go/no-go;
   - **no new composite and no new domain** without a structural justification from MindIndex's own
     data and an owner decision. The current composite (four domains) is not extended
     automatically;
   - distinctness is **measured**, not assumed (§7.5).
4. **Nobody completes all nine daily.** The schedule is a low-burden core plus rotation (§7.6).
5. **Not scheduled is not missing.** A day on which a task was not due is never a missing day for
   that task (§7.7).
6. **No automatic confirmatory testing.** New outcomes are descriptive until a separate,
   pre-registered analysis says otherwise (§7.8).
7. **Experimental and qualified assessments are kept apart** (§7.9).

### 7.2 Stages of W2, and their gates relative to W1

| Stage | Content | Earliest start (gate) | Output |
|---|---|---|---|
| **E0** Specification | One task specification per new task (§7.3), documentation only. Response Inhibition also gets its pre-registered distinctness criterion (§7.5) | Owner approval of Phase 5. It can run in parallel with W1 steps 1–3, because it is documentation only | Reviewed specifications |
| **E1** Experimental implementation | The task, opt-in and labelled experimental (§7.9); the schedule record (§7.7); the experimental flag | W1 steps 1–2 done (P0 items, including the device pass P0-1); Version A frozen (P1-A, §6.1), so new runner work cannot be confounded with the core form changes; E0 specification approved | Experimental task available to users who opt in |
| **E2** Per-task evidence | A pre-registered reliability study with replicate sessions, as in §6.2, per task; practice curve; device timing; localisation equivalence; distinctness from existing tasks; then **independent validation** of any scoring selected from that study (the P1-V rule, §6.1 step 3) | E1 for that task; ethics and consent; owner approval. It must not change the P1-R protocol for the core four: if it shares participants, that is a pre-registered amendment made before any data are collected | Per-task report against pre-registered criteria |
| **E3** Qualification | Owner decision; SCORING_SPEC section; the task's own assessmentVersion and scoring config; a SCORING_VERSION bump when its scores enter production views | E2 passed for that task, including independent validation. **Hard gate (revision 3):** core P1-V completed, and every core qualification failure resolved, either by an accepted fallback or by withheld qualification with an owner decision (§6.1 step 3) | A qualified production assessment |

**Which gates are hard (revision 3).**
- **E0** may proceed in parallel with W1, after Phase 5 approval.
- **E1** (experimental only) is possible after the stated safety gates (the P0 items, including the
  device pass) and the Version A gate.
- **E3** is hard-gated on core P1-V and on the resolution of core qualification failures.

**Waves (proposed order).** Each wave enters E1 only after the previous wave has reached the E2
analysis, so burden and the number of new outcomes grow one step at a time. The owner can change the
order.
- **Wave 1: Task Switching and Stroop.**
  - **Why first.** Short trials, many trials per minute, and stimuli that need little or no
    language (Stroop needs colour words; see §7.4).
- **Wave 2: Response Inhibition.**
  - **The circular dependency, resolved (revision 3).** Distinctness evidence needs data, and data
    need a task. So:
    - **E0:** the distinctness criterion is pre-registered (§7.5) before any data exist;
    - **E1:** an **experimental prototype** is built, opt-in and labelled like any experimental
      task (§7.9), solely to collect that evidence;
    - **E2:** the distinctness analysis runs on the prototype's data;
    - **E3:** it can qualify as a **separate assessment** only after the distinctness evidence has
      passed, and after every other E2 criterion.
  - **Until then,** the prototype is never presented as a separate ability or a qualified
    assessment.
  - **If distinction is not shown,** it is not added as a separate assessment. It may at most
    become a pre-registered variant of go/no-go, or be dropped. Its experimental data are kept and
    stay labelled.
- **Wave 3: Verbal Memory and Prospective Memory.**
  - **Why last.** Both need language-equated item pools in Turkish and English, both need a delay
    inside the session, and Prospective Memory yields very few scored events per session (§7.4).

### 7.3 What every new assessment needs (task specification template)

| Element | Requirement |
|---|---|
| Construct statement | What the task is intended to reflect, and **what it does not measure**. No diagnostic or clinical claim; no population norms (AGENTS.md guardrails). Copy for memory tasks in particular must not suggest screening for any condition |
| Forms | Balanced, seeded forms with exact, testable properties (as PSY-5 asks for the core four): trial-type counts, position constraints, no structurally ambiguous items (the PSY-11 lesson) |
| Trial and duration budget | A daily form of at most about 1.5 min task time [C], against about 4.5 min for the core four (`psychometrics.out`). A Full form only if separately justified, on its own scale and never pooled with the daily form (the PSY-1 lesson) |
| Metrics | One pre-specified primary metric and named secondary metrics. If the primary is a difference score, its reliability is addressed explicitly (§7.4) |
| Validity rules | Pre-specified, with their **false-rejection rate evaluated** before use (the lesson of the withdrawn binomial gate): genuine low performance must not be invalidated |
| Versioning | Its own `assessmentVersion` and scoring config. While experimental, an experimental scoring version that never bumps the global SCORING_VERSION; at qualification, a SCORING_SPEC section and a SCORING_VERSION bump |
| Calibration | Its own baseline, keyed by task and variant, and **by locale** for language-dependent tasks. Its familiarisation length, minimum sessions and windows are set from its own practice curve and cadence, not copied from the core four (§7.6) |
| Device timing | Covered by the device timing protocol before E2 (as P0-1 for the core four) |
| Accessibility | 44 pt targets, screen-reader instructions, Reduce Motion, Dynamic Type. Colour-dependent tasks need a non-colour alternative (§7.4) |
| Localisation | Turkish and English forms **equated** on the pre-specified item properties, with equivalence checked in E2. A change of locale starts a new baseline for language-dependent tasks |
| Privacy | Trials and item ids only. No free-text responses: for memory tasks, recognition formats or item-id matching rather than typed recall (compare F-05) |
| Validation (E2) | Replicate-based SEM and MDC₉₅, under the error assumptions of §6.2; practice curve; device offset; localisation equivalence; distinctness (§7.5); cross-task effects on the core four (§7.1); independent validation of any selected scoring (P1-V rule, with clustering). Reliability is not construct validity: neither reliability nor low correlation with other tasks establishes what a task measures |

### 7.4 Task-specific notes

**Stroop.**
- **Language.** Colour words must be read automatically in the session's language. A user's Stroop
  baseline is therefore per locale.
- **Colour vision.** A colour-word Stroop cannot be completed as intended with some colour-vision
  deficiencies. A non-colour variant (for example a spatial or a number-quantity conflict task) is
  needed. It is a **different variant with its own baseline**, never pooled with the colour version.
- **Response mapping.** On a touchscreen this is a colour-to-button mapping, which is learned. That
  adds to the practice effect and needs a practice block.

**Task Switching.**
- **What the effects are.** Switch cost and mixing cost are **difference scores** (below).
- **Trials.** Enough switch and repeat trials are needed within the duration budget. The cue
  design is fixed in the specification.

**Response Inhibition.**
- **Gate.** Distinction from go/no-go must be shown before it becomes a separate assessment (§7.5).
- **Design.** A stop-signal design is one candidate [C]. Its metric depends on a model of the race
  between going and stopping, and on an adaptive stop-signal delay. That is a separate
  specification and validation burden, which E0 must cost honestly.

**Verbal Memory.**
- **Item pools.** Turkish and English word lists equated on pre-specified lexical properties, with
  enough parallel lists that a user does not relearn the same list.
- **Delay.** Any delay is filled inside the rotating slot. The core four are not used as the filler
  (§7.1, principle 1). A long delay across hours would need a second prompt, adding burden and
  missingness; it is out of scope unless separately justified.
- **Format.** Recognition or item selection, not typed recall (privacy; typing errors).

**Prospective Memory.**
- **Embedding.** The intention is formed and the cues appear **inside its own slot**, after the
  core four. Never inside the core tasks (§7.1).
- **Resolution [D].** With k fixed, equally weighted binary cues per session, accuracy takes only
  k + 1 values (step 1/k):
  1 cue gives 0 or 1; 4 cues give steps of 0.25 (`revision2.out`). So a daily score has very coarse
  resolution and is prone to ceiling. Whether any metric is usable at the per-session level is an
  E2 question. It must not be assumed.

**Difference scores: a mathematical limit, not an imported figure [D].**
- **The formula.** For D = X − Y (for example incongruent minus congruent RT), classical test
  theory gives

  rel_D = (s_X²·rel_X + s_Y²·rel_Y − 2·s_X·s_Y·r_XY) / (s_X² + s_Y² − 2·s_X·s_Y·r_XY).

  With equal variances this is rel_D = ((rel_X + rel_Y)/2 − r_XY) / (1 − r_XY).
- **Its assumptions (revision 3).** Both forms assume classical test theory with **uncorrelated
  measurement errors in the two components**. Components measured in the same session, block or
  trials can share error, for example from a momentary lapse that slows both. Then the error
  covariance must be estimated (from the replicate design) and included, and the simple formula is
  not used as it stands.
- **What it implies.** The more strongly the two components correlate, the less reliable their
  difference. With illustrative values rel_X = rel_Y = 0.8, rel_D is 0.80 at r_XY = 0, 0.50 at
  r_XY = 0.6, and 0.33 at r_XY = 0.7 (`revision2.out`). These are **illustrations, not MindIndex
  properties**, and no coefficient from another study is imported.
- **What follows.** Whether the primary metric of Stroop and Task Switching is a difference score
  or an alternative is a **pre-registered candidate choice decided by E2 evidence**, with
  independent validation, exactly as for the core four's Version B.

### 7.5 Distinctness, including the Response Inhibition gate

- **Why it is measured.** Nine tasks are not assumed to be nine constructs (§7.1).
- **What is measured.** MindIndex is within-person, so distinctness is assessed on **within-person,
  day-level** scores, corrected for each task's measurement error from the replicate study (E2):
  r_true = r_obs / √(rel_X·rel_Y). This is the standard correction for attenuation, given as a
  formula only.
- **Its requirements (revision 3):**
  - **The same estimand.** rel_X and rel_Y must be reliabilities for the **same within-person,
    day-level estimand** as r_obs, from the replicate design. A pooled between-person reliability is
    not a substitute.
  - **Error independence.** Errors are assumed independent between the two tasks and of the true
    scores. Tasks taken in the same session can share error (fatigue, a distraction), and that
    covariance must be estimated or the assumption stated as a limitation.
  - **Uncertainty from both sources.** The interval for r_true propagates the uncertainty of r_obs
    and of both reliability estimates, for example with a participant-level resampling scheme
    fixed in advance. It never treats the reliabilities as known.
  - **No silent truncation.** A corrected value outside [−1, 1] is reported as it is, with a note
    that the inputs are inconsistent or imprecise. It is never silently clipped to ±1.
- **The Response Inhibition gate.**
  - **Pre-registered in E0, before any data:** the comparison metric for go/no-go (d′), the
    correction, the interval method, and an absolute-correlation threshold τ.
  - **The gate, defined (revision 3).** It **passes only if the entire uncertainty interval** of
    the corrected correlation **lies within (−τ, +τ)**. Otherwise it fails, including when the
    interval is too wide to decide, and Response Inhibition is not added as a separate assessment.
  - **Passing is not proof of a separate ability.** Passing the gate shows the scores are not
    interchangeable in this sample. Low correlation alone does not establish construct validity or
    incremental usefulness.
- **Other tasks.** Their corrected correlations with the core four and with each other are
  **reported descriptively** in E2. They inform labelling and any future composite decision, but
  they are not confirmatory tests.

### 7.6 Low-burden core and rotating schedules

**The proposal [C].**
- **Daily core:** the original four, unchanged (about 4.5 min task time).
- **Rotation:** at most **one** new task per day, after the core four, from a **deterministic,
  seeded schedule** generated and stored when the user opts in (§7.7). No catch-up: a missed slot
  is not carried over, so the schedule stays independent of behaviour.
- **Within a wave:** two tasks alternating, so each is due every 2nd day.
- **Never all nine.** No day requires more than the core four plus one task (about 6 min of task
  time with the proposed budget).

**What a cadence costs in calendar time [D]** (`revision2.out`). The current baseline counts are used
only as a yardstick (familiarisation 1, maximum 6; minimum 7; reference 14;
`baseline.ts:46–53` on `main`):

| Cadence | First score (8 sessions) | Full reference (15) | Full reference at familiarisation cap (20) | Rolling window of 7 spans |
|---|---|---|---|---|
| Daily (core four) | 8 days (10 at 80 % adherence) | 15 (19) | 20 (25) | 7 days |
| Every 2nd day (wave of two) | 15 (19) | 29 (36) | 39 (49) | 13 days |
| Every 4th day (four rotating) | 29 (37) | 57 (72) | 77 (97) | 25 days |
| Every 5th day (all five rotating) | 36 (46) | 71 (90) | 96 (121) | 31 days |

**How to read the table (revision 3).**
- **Full-adherence values** are exact calendar counts.
- **The adherence values** come from c·(n/a − 1) + 1. That is an **expected** waiting time under
  independent, constant-probability adherence, with the first scheduled opportunity on day one.
- **All rounded values are planning illustrations,** not guaranteed durations. Real adherence is
  neither independent nor constant.

**What this shows.**
- **Rotating all five at once is slow.** A first score would take about 5 weeks at full adherence,
  and a full reference about 10 weeks. The rolling window would cover a month. That supports
  waves of two tasks.
- **Waves of two are a reasonable starting design,** not an empirically established optimum.
- **Actual burden must be validated.** This covers instructions, practice blocks and any memory
  delay, not only task time, through the usability work of W3 and the E2 studies.
- **Per-task calibration is needed.** Practice and forgetting across 2–5-day gaps differ from daily
  practice. So familiarisation length and window sizes are set per task from its own E2 practice
  curve, not copied from the daily core.
- **The research study is different.** E2 participants may take a denser, pre-registered schedule
  with replicates. That burden applies to consenting participants only, never to ordinary users.

### 7.7 Scheduled non-assessment versus genuinely missing data

- **The schedule is stored.** It contains the schedule version, the seed, the start date, the task
  list and the cadence. Every opt-in, opt-out or pause creates a new schedule version from that date.
  Any day's due tasks can then be recomputed exactly.
- **States per task and local date:**
  - **pending (not yet due or still open, added in revision 3):** the current local day before its
    cutoff. It is never classified as missing;
  - **not scheduled:** not a gap and not missing. It is not counted in completeness and is never
    drawn as a missing day;
  - **scheduled and completed** (valid or invalid, with the existing quality states);
  - **scheduled and abandoned or interrupted;**
  - **scheduled and missing:** the only state shown as a missing day. It is drawn as a gap and
    never interpolated (AGENTS.md);
  - **paused by the user:** not counted as missing, and labelled as a pause.
- **Completeness and adherence** are counted over scheduled days only, once a day is no longer
  pending.
- **Separate counts (revision 3).** Completion, validity and abandonment are kept as separate counts.
  They are never merged into one adherence figure.
- **Boundaries without retroactive change.** A schedule version applies from its start date. A
  change (opt-in, opt-out, pause, a new wave) takes effect from the next local day under the DQ-4
  date rules. It **never** rewrites the assignments of past days, including days already shown as
  missing.
- **Unscheduled voluntary sessions** are recorded with an "unscheduled" flag, and kept out of the
  scheduled series and the baseline by default (owner decision). This is consistent with the
  existing exclusion of optional extra sessions until P1-R reports (§6.4).
- **Dates.** The local date follows the DQ-4 rules (post-midnight cutoff; time-zone handling using
  the session's `utcOffsetMin`).
- **This is a schema change.** A schedule table, a per-session scheduled/unscheduled flag, and an
  export format version bump. Import validation must also accept experimental tasks and schedules
  (compare F-06).

### 7.8 No automatic expansion of confirmatory testing

- **New outcomes are descriptive only.** No new task outcome enters any association list, Insights
  pair or experiment outcome automatically.
- **Insights stays as P0-2 defines it.** After P0-2 it is a descriptive comparison for the four
  domains. Adding a qualified task to it is a separate, versioned owner decision. It is never
  automatic, and never inferential.
- **Confirmatory analysis needs its own pre-registration.** Any confirmatory analysis of a new
  outcome needs its own pre-registration, with its own multiplicity plan. It does not join an
  existing family of tests.
- **Personal experiments (P3-2)** may use a new task as the primary outcome only after that task is
  qualified.
- **Phase 3 is not reopened.** None of this revives passive confirmatory inference (D-054).

### 7.9 Experimental versus qualified assessments

| | Experimental | Qualified |
|---|---|---|
| Access | Opt-in in Settings; can be switched off at any time with no penalty or streak framing | Part of the battery, as the owner decides |
| Labelling | "Experimental" on every screen, chart and export row | Normal |
| What is shown | The session's own raw results, labelled; **no** baseline-relative score, band or z, because the task has no qualified calibration ("Establishing your baseline" rules still apply) | Baseline-relative scores under its SCORING_SPEC section |
| Today, composite, Insights, PDF report, reminders | **Excluded** | Only by a separate decision; the composite never automatically (§7.1) |
| Exports | Included, marked experimental, with the task's assessmentVersion and experimental scoring version | Included |
| Versioning | Experimental scoring version; no global SCORING_VERSION bump | Its own assessmentVersion and SCORING_SPEC section; SCORING_VERSION bump at qualification |
| Demo data | Isolated and labelled (`isDemo`), as for all demo data | Same |

**Conditions on experimental scoring versions (revision 3).** Separate experimental scoring
versions are acceptable only if:
- **production scores are unaffected:** tests show that the qualified scores are identical with
  experimental tasks on or off;
- **export and restore support them,** including import validation of experimental records and
  their versions;
- **the global versioning guardrails stay intact:** every change to production scoring still bumps
  SCORING_VERSION and is recorded in SCORING_SPEC.

**Promotion** from experimental to qualified requires every E2 criterion, including independent
validation, plus an explicit owner decision (E3). A task that fails can stay experimental, be
revised under a new experimental version, or be retired. Its data are kept and stay labelled.

### 7.10 What Phase 5 does not authorise

- **No changes to existing decisions or PRs.** It does not change D-054, D-055, the Phase 3.1
  result, or PRs #14–#17.
- **No skipped gates.** It does not skip W1: no new task is qualified before the original four
  have passed their own steps (§7.2).
- **No ability claims.** It does not claim that any task measures a distinct ability, or that the
  battery as a whole measures anything beyond task performance relative to the user's own
  baseline.

### 7.11 W3: product and user-experience workstream (added in revision 3)

**Why it is a workstream of its own.** Round 3 asked that UI and UX work accompany each
implementation stage, rather than being left to a late phase. Measurement changes that users cannot
understand, or that make the app harder to use, would undermine W1 and W2.

**What exists today (facts, from `docs/ROADMAP.md`).**
- **Built:** onboarding, a weekly summary (`/week`), and accessibility basics (labels, 44 pt targets,
  Reduce Motion).
- **Not done:** the two-language usability test (30–50 people) and the VoiceOver/TalkBack device
  audit are still open in Phase A. There is no monthly summary.
- **No product analytics:** privacy-safe analytics (M7) is not started, so the app collects no
  usage telemetry.

**W3 items [C].**

| Item | Content |
|---|---|
| Early usability testing | Moderated sessions in Turkish and English, **before** each user-visible stage ships, building on the open Phase A usability test. Small rounds repeated per stage, not one late study |
| Onboarding | Explains the baseline period ("Establishing your baseline"), what the scores are (task performance relative to the user's own baseline) and are not, and the experimental opt-in (§7.9). No fear-based or diagnostic copy |
| Accessible data visualisation | Non-colour encodings; screen-reader summaries of every chart; gaps drawn as gaps; visible markers for discontinuities (scoring-version bumps, the provenance migration, experimental opt-in and opt-out dates); tabular figures; Dynamic Type without clipped labels |
| First-session value | What a user gets before any baseline exists: the session's own results, plainly explained, and progress toward the baseline. No baseline-relative score before calibration (AGENTS.md guardrails) |
| Weekly and monthly summaries | Descriptive only and consistent with the §3.3 rules: no inferential labels, no ranking, no streak framing. The monthly summary is new |
| Retention evaluation | Done through consented usability and pilot studies, with no dark patterns, streak-loss punishment or fear-based prompts. Any in-app measurement needs the separate privacy and consent decision below |

**One user-experience deliverable per implementation stage:**
- **W1 step 1 (descriptive Insights):** comprehension testing of the new comparison and its copy
  in both languages.
- **W1 step 2 (device pass):** the VoiceOver/TalkBack and large-text audit, run together with the
  device pass.
- **W1 step 3 (data quality):** visualisation of gaps, completeness and flags.
- **W1 steps 4–5 (Version A, Version B):** explaining chart markers and score changes.
- **P1-R and E2:** participant onboarding, consent and burden feedback.
- **W2 E1:** the opt-in flow and experimental labels.
- **W2 E3:** integration into the main views, only after qualification.

**Every user-visible stage** also covers loading, empty, error and success states, and EN/TR copy
review (AGENTS.md).

**Privacy and consent.** Any research data collection or telemetry, including retention metrics,
needs **separate privacy and consent decisions** before it starts: an updated privacy statement, a
DPIA where required, and explicit opt-in. Neither Phase 5 approval nor W3 implies them.

---

## Appendix A: inspected files and commits per stage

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

**Revision 1** (on `origin/main` @ `49d6ddf`):
- `src/core/assessment-engine/tasks/workingMemory.ts` (sequence generation, initial positions);
  `src/core/assessment-engine/runner.ts:24` (phases);
- `src/core/scoring-engine/{session-metrics.ts:127–144, scores.ts:18–25, baseline.ts:146–166, 195}`;
- `src/features/data/hooks.ts:100–137`, `src/app/restore.tsx:58–69`, `src/app/_layout.tsx:36`;
- `src/services/database/{writeQueue.ts, migrations.ts:29}`; `src/features/assessments/saveSession.ts:66`;
- Jest on the `main` worktree (test counts);
- calculations: `docs/validation/phase4-calcs/revision1.py` and `.out`; `psychometrics.py` median-SE
  section corrected, and `.out` regenerated.

**Revision 3** (on `origin/main` @ `49d6ddf`):
- `docs/SCORING_SPEC.md:649–653` (versioning policy; `score-1.6.0` changes lifestyle analysis only);
- `src/app/` route list (no monthly summary route; `week.tsx` exists);
- no new calculations.

**Revision 2** (on `origin/main` @ `49d6ddf`):
- `src/core/scoring-engine/baseline.ts:24–53` (baseline configuration, used as a yardstick in §7.6);
- `src/services/database/migrations.ts:18–40` (no provenance column on `assessment_sessions`);
- `src/services/database/restore.ts:42–45` (replace-all restore);
- calculations: `docs/validation/phase4-calcs/revision2.py` and `.out` (exact, closed form: schedule
  arithmetic, the difference-score reliability formula with illustrative values, prospective-memory
  resolution). No simulation.


## Appendix B: point-by-point response to independent review, round 1

**The review.** It is recorded verbatim in `docs/validation/phase4-reviews/round1-review.md`, and
returned MAJOR REVISION against commit `f1b05e6`.

**How to read the responses.** **Accepted** means the change was made where shown. **Accepted,
with a finding** means the change was made, and the check behind it found something new. No item
was disputed.

**Scope of revision 1.**
- **Unchanged:** no production code, no scoring version, no simulation, no research data, no merge.
  Phase 3 is not reopened.
- **Preserved:** D-054 and D-055.
- **No literature added:** no broad literature review and no new statistical architecture were
  added.
- **New arithmetic:** the only new calculations are exact, in `docs/validation/phase4-calcs/revision1.py`.
  `psychometrics.py` was corrected in its median-SE section only, and its output regenerated.

### 1. Psychometrics

| # | Review point | Response | Where |
|---|---|---|---|
| 1.1 | PSY-1 to PSY-3 materially supported | Noted | §1.2 |
| 1.2 | Daily–Full comparability without assuming prefix equivalence | **Accepted.** Prefix equivalence is no longer assumed. Now: exclude Full from the series (no parameter choice). Alternative: keying by mode. Only after evidence: a Full design that **contains** a complete balanced Daily form, with its equivalence tested in P1-R | PSY-1; §6.1 Version A |
| 1.3 | The sampling-error floor is a candidate | **Accepted.** Relabelled as a candidate requiring validation, evaluated in P1-R and adopted only in Version B | PSY-2; §6.1 |
| 1.4 | False rejection of an above-chance binomial rule | **Accepted, with a finding.** The exact computation (`revision1.py`) shows heavy false invalidation of genuine low performers: 27 % at accuracy 0.70 with 30 responses, α = .05; 57 % at α = .01. The binomial **gate is withdrawn**. Replaced by a guessing-corrected rate plus a non-invalidating near-chance flag, validated in P1-R | PSY-3; P1-B |
| 1.5 | Balanced forms, response dependence, response-dependent stopping | **Accepted.** All three are stated as violations of the independent-Bernoulli model. Under a balanced form a constant strategy scores exactly 50 %, deterministically. Any binomial gate is approximate | PSY-3 |
| 1.6 | Median SE constant 1.2533 is Gaussian-only | **Accepted.** Corrected to SE ≈ 1/(2 f(m) √n). Only the distribution-free ratio √2 (n = 15 against 30) is kept. `psychometrics.py` was corrected and regenerated | PSY-10; `psychometrics.out` §4 |
| 1.7 | N-back: the 26 letters and the actual counts | **Accepted, with a finding.** Verified: 26 scored positions after a separate 12-letter practice run; 8 targets at positions ≥ 2; 18 non-targets, including the 2 initial positions, which can never be targets but are scored. The calculations used 8 and 18, which is consistent. New PSY-11: the initial positions repeat the practice letter 2 back with probability 1/8 each (23 % of sessions have at least one), so a correct "match" would be scored as a false alarm | §1.1 table; PSY-11 |
| 1.8 | No imported reliability coefficients | Kept. None is imported | Throughout |

### 2. Reliability study

| # | Review point | Response | Where |
|---|---|---|---|
| 2.1 | Daily series cannot separate error from real change | **Accepted** | §6.2 |
| 2.2 | Pre-registered study with replicates in a consenting subsample; ordinary users unchanged | **Accepted.** Design outline: scheduled same-day replicate batteries at a fixed interval, counterbalanced forms, a device crossover sub-subsample. Ordinary users unchanged. No data collection without owner approval, ethics review and pre-registration | §6.2 |
| 2.3 | Distinguish the six components | **Accepted.** A table of each component with its estimation method; MDC₉₅ = 1.96·√2·SEM | §6.2 |
| 2.4 | Scoring–evidence dependency | **Accepted.** Resolved by separating raw-data changes (Version A, before the study) from scoring-parameter choices (Version B, after the study, from candidates computed on the same raw trials). The trade-off of two bumps against one is stated | §6.1 |

### 3. Data quality

| # | Review point | Response | Where |
|---|---|---|---|
| 3.1 | Sliders do not eliminate wrong reports | **Accepted.** The title and evidence were reworded | DQ-1 |
| 3.2 | Quantisation is not a total-error bound | **Accepted.** Stated in DQ-1 and in §5.A's ε guidance | DQ-1; §5.A |
| 3.3 | Exact calendar dates, never the previous available observation | **Accepted** | DQ-4 item 1 |
| 3.4 | Sleep timing, midnight, time zone, revisions, missing days | **Accepted.** Explicit rules for each. The offsets that are stored and not stored were verified: logs have no UTC offset | DQ-4 items 2–5 |
| 3.5 | App-level usage is not short-form video | Kept and reinforced | §2.2 |
| 3.6 | Separate self-reported and device variables | **Accepted** | DQ-4 item 7; §2.2 item 3 |

### 4. Production analytics

| # | Review point | Response | Where |
|---|---|---|---|
| 4.1 | P0-2 release-blocking; remove flags, q and labels; keep the four domains | Accepted | §3.3; P0-2 |
| 4.2 | Specify thresholds, ties, minimum sizes, windows, missingness, updates | **Accepted.** A full specification table | §3.3 |
| 4.3 | Weekly refresh is presentation only | **Accepted.** The earlier claim that it "reduces" noise as control was removed | §3.3 |
| 4.4 | AN-2: unchanged-data revisits are not looks | **Accepted.** Corrected in §3.1 and AN-2. The query recomputes on data change only (`hooks.ts:129–137`) | §3.1; AN-2 |
| 4.5 | 36.4 % is an illustration, not a lower bound | **Accepted.** The "lower-bound" wording was withdrawn | AN-2 |
| 4.6 | AN-1, AN-4: Pearson-based illustrations against calibrated Spearman inference | **Accepted.** Both were reworded. The p formula is Pearson-derived and uncalibrated for detrended Spearman; the Fisher-z intervals are illustrative | AN-1; AN-4 |
| 4.7 | Do not assume all series are autocorrelated | **Accepted.** Conditional wording ("if"), with φ ≈ 0 users noted | AN-1 |
| 4.8 | AN-7: scaled-MAD z need not have unit variance | **Accepted.** The composite SD is s·√((1 + 3ρ̄)/4), conditional on the unmeasured s and ρ̄. The caption is "unverified", not "wrong"; remove it until it is measured | AN-7 |

### 5. Security and architecture

| # | Review point | Response | Where |
|---|---|---|---|
| 5.1 | Promote backup validation to P0 | **Accepted.** It is now P0-4 | §6.3 |
| 5.2 | Verify with the appropriate versions; do not reject historical backups | **Accepted.** Verified: only the current scorer exists in the code. Sessions at the current version are recomputed and compared. Older-version sessions are restored and flagged "not verifiable", with an owner decision on their baseline use. A versioned scorer registry is optional | ARC-1; P0-4 |
| 5.3 | Read isolation | **Accepted, with a finding.** New ARC-11. Reads during a replace-all transaction can see intermediate state. Queries use `staleTime: Infinity`, and a **failed** restore does not invalidate them (`restore.tsx:66–68`) | ARC-11; P1-8 |
| 5.4 | Delete-all, key lifecycle, WAL, recovery together | **Accepted.** ARC-10 broadened into one joint design item | ARC-10; P1-7 |
| 5.5 | Source import graph against release bundle | **Accepted.** ARC-6 and §4.3 now claim only the source graph. The bundle is unverified | ARC-6; §4.3 |
| 5.6 | Verify bundle contents before size claims | **Accepted.** No size claim is made. Bundle inspection is added to P2-11's validation | ARC-6; P2-11 |
| 5.7 | Complexity | **Accepted.** O(n) rebuilds, O(n²) aggregate filtering, and a re-sort in each rebuild: **O(n² log n)** per task | ARC-5 |
| 5.8 | Test counts on main against the branch | **Accepted.** Main: 71 suites, 1,335 tests (Jest). Branch: 84 suites, 1,457 tests | §4.1 |
| 5.9 | Preserve PRs #14–17 unmerged | Kept | §4.3 |

**Also corrected while revising.** Two `writeQueue.ts` line references in the first version had been
read from a concatenated listing. They are corrected to `writeQueue.ts:18–27` and `:13`.

### 6. Future research

| # | Review point | Response | Where |
|---|---|---|---|
| 6.1 | Separate proofs for means and medians | **Accepted.** Mean: the slope argument (∂D/∂X < 0, ∂D/∂Y > 0). Median: order-statistic dominance plus monotonicity. Both show the greedy choice is exact for fixed counts | §5.A item 2 |
| 6.2 | Admissible assignments, ties, empty groups, coupled constraints | **Accepted.** Minimum sizes (no empty group), borderline-only moves, tie blocks moving together (exact DP or enumeration), a middle band as a third destination | §5.A setting; item 2 |
| 6.3 | Missing days with unknown exposure membership | **Accepted.** Three missing-day types, with adversarial membership among H, L and neither, and outcomes at ±4 | §5.A item 4 |
| 6.4 | Finite-history and descriptive only | Accepted and stated | §5.A |
| 6.5 | Sharp null | **Accepted** | §5.B "Inference assumptions" 1 |
| 6.6 | Sharp null against average treatment effect | **Accepted.** No average-effect interval is claimed without separate justification | §5.B assumptions 2 |
| 6.7 | Complete-case exactness under assignment-dependent missingness | **Accepted.** An extended sharp null over missingness indicators; otherwise bounds, and no test result if missingness differs by arm | §5.B assumptions 3; item 6 |
| 6.8 | Carryover and washout | **Accepted.** Defined: no carryover beyond w days. Validity under the sharp null is separated from interpretation | §5.B assumptions 4 |
| 6.9 | MDE values are planning illustrations | **Accepted** | §5.B |
| 6.10 | No promise after 84 days | **Accepted** | §5.B; §6.3 P3-2; executive summary |

### 7. Revised priorities

| # | Review point | Response | Where |
|---|---|---|---|
| 7.1 | The recommended seven-step order | **Accepted** as the order of §6.4. Step 4 is limited to Version A (raw-data and no-parameter changes). Parameter-dependent scoring (Version B) follows the study in step 5, which resolves the stated dependency | §6.1; §6.4 |
| 7.2 | Resolve versioning and study-design dependencies before scoring approval | **Accepted** | §6.1 |

**What was still open for the owner after revision 1** (superseded by the list at the end of
Appendix C):
- the choice between one and two SCORING_VERSION bumps (§6.1);
- F-08 and F-13 policy (P0-3, P1-7);
- baseline use of not-verifiable restored sessions (P0-4);
- DQ-5 (future-dated sessions);
- the dependency-graph setting (ARC-8).

---

## Appendix C: response to independent review, round 2

**The review.** It is recorded verbatim in `docs/validation/phase4-reviews/round2-review.md`. It
returned MINOR REVISION against revision 1 (`68138a5`), and asked for no further broad audit or
statistical research cycle.

**Scope of revision 2.**
- **Unchanged:** no production code, no scoring or SCORING_VERSION change, no simulation, no
  research data, no merge. Phase 3 is not reopened.
- **Preserved:** D-054 and D-055.
- **No literature added.** The only new arithmetic is exact and deterministic, in
  `docs/validation/phase4-calcs/revision2.py`.

### Remaining limitations

| # | Review point | Response | Where |
|---|---|---|---|
| L1 | Similar missingness rates between randomized arms do not establish assignment-independent missingness | **Recorded.** Only one potential missingness indicator is observed per day, so equal rates are compatible with assignment-dependent missingness. Bounds are now shown **whenever** any outcome is missing, and the complete-case result carries a label that its validity cannot be checked from the data. A pre-specified difference in rates still withholds the test; falling within it removes neither the label nor the bounds | §5.B item 6; assumptions 3 and 5 |
| L2 | Sensitivity analysis must permit independent entry errors unless coupled corrections are explicitly justified | **Recorded.** Independent entry errors are now the default (rule 3), including entries with equal recorded values. Tie-block coupling is a labelled variant that needs a recorded justification, shown beside the primary bound. The independent bound is never narrower, because the coupled admissible set is a subset of it; the tests check this | §5.A setting, rule 3; item 2; feasibility; preconditions |
| L3 | Preserve unverifiable historical backup records, but do not silently mix them with verified longitudinal scores | **Recorded.** Not-verifiable records are kept in full, in a separate, marked unverified history. They are excluded from verified baselines and scores by default; any inclusion is visible and marked. This changes affected users' scores, so P0-4 now carries a SCORING_VERSION bump and a schema change. Rows restored before a verification state exists cannot be identified afterwards, and that is stated rather than guessed around | ARC-1 (F-06); §6.3 P0-4 |
| L4 | Scoring candidates selected using reliability-study data require independent validation before production qualification | **Recorded.** Version B now has three steps: selection (P1-B, no production change), independent validation (new P1-V, on a participant-level held-out partition or a prospective sample fixed in the pre-registration), then qualification with an owner decision. A candidate that fails keeps the Version A scoring for that parameter. The same rule applies to every new assessment (§7.2 E2) | §6.1 step 3; §6.2 outputs; §6.3 P1-B, P1-V; §6.4 step 5 |

### Battery-expansion roadmap requirement

| # | Requirement | Response | Where |
|---|---|---|---|
| R1 | Add a staged battery-expansion workstream to the proposed Phase 5 roadmap (Stroop, Task Switching, Response Inhibition subject to distinction from go/no-go, Verbal Memory, Prospective Memory) | **Added** as workstream W2, with stages E0–E3 and three waves | §7; §7.2; `docs/ROADMAP.md` |
| R2 | Preserve and improve the original four assessments first | **Added.** W1 (the §6 plan) gates W2. The core four stay the daily core and are never altered by a new task. Rotating tasks run after them, and no cue, intention or study list is embedded in them | §7.1 principle 1; §7.2 gates |
| R3 | Give every new assessment its own task specification, validity rules, versioning, calibration and validation requirements | **Added** as a per-task specification template, with task-specific notes (colour vision, locale, difference scores, prospective-memory resolution) | §7.3; §7.4 |
| R4 | Do not assume nine tasks represent nine independent cognitive constructs | **Added.** Task names rather than ability names; no new composite or domain without a structural justification and an owner decision; distinctness measured, with a pre-registered gate for Response Inhibition | §7.1 principle 3; §7.5 |
| R5 | Do not require users to complete all nine assessments daily | **Added.** At most the core four plus one rotating task per day | §7.1 principle 4; §7.6 |
| R6 | Design low-burden core and rotating assessment schedules | **Added.** A deterministic, seeded schedule; waves of two alternating tasks; the calendar cost of each cadence [D] | §7.6 |
| R7 | Distinguish scheduled non-assessment from genuinely missing data | **Added.** A stored, versioned schedule and explicit per-day states. Only "scheduled and missing" is a gap; completeness is counted over scheduled days | §7.7 |
| R8 | Do not automatically expand confirmatory statistical testing to all new outcomes | **Added.** New outcomes are descriptive. Any confirmatory analysis needs its own pre-registration and multiplicity plan; nothing joins Insights automatically | §7.8 |
| R9 | Keep experimental assessments separate from qualified production assessments | **Added.** Opt-in, labelled, excluded from Today, the composite, Insights, reports and reminders. Promotion needs E2 evidence including independent validation, plus an owner decision | §7.9 |
| R10 | Do not reopen Phase 3 | **Confirmed.** D-054 and D-055 are preserved, and nothing in Phase 5 revives passive confirmatory inference | §7 status; §7.8; §7.10 |

**What was still open for the owner after revision 2** (superseded by the list at the end of
Appendix D):
- **explicit approval of Phase 5** (W1 and W2). Nothing starts before it;
- the choice between one and two SCORING_VERSION bumps (§6.1);
- whether visible inclusion of unverified history is offered (P0-4);
- F-08 and F-13 policy (P0-3, P1-7);
- DQ-5 (future-dated sessions);
- the wave order and the treatment of unscheduled voluntary sessions (§7.2, §7.7);
- the dependency-graph setting (ARC-8).

---

## Appendix D: response to independent review, round 3 (closure)

**The review.** It is recorded verbatim in `docs/validation/phase4-reviews/round3-review.md`, with
the request in `round3-request.md`. It returned **ACCEPT WITH MINOR REVISIONS** against revision 2
(`79d49be`).
- **What it found.** Revision 2 is ready for the owner's Phase 5 decision.
- **What it requires.** The corrections below are recorded as implementation and qualification
  requirements.
- **What follows.** No round 4 review is required.

**Scope of revision 3.**
- **Unchanged:** no production code, no scoring or SCORING_VERSION change, no simulation, no
  research data, no merge. Phase 3 is not reopened.
- **Preserved:** D-054 and D-055.
- **Nothing new computed or researched:** no new calculations and no literature.

| # | Correction | Response | Where |
|---|---|---|---|
| 1 | §5.B: a complete-case p-value is conditional on the extended sharp null; any rate threshold is only an additional withholding rule; bounds preferred in the ordinary UI | **Recorded** | §5.B item 6; assumption 3 |
| 2 | §5.A: subset argument under identical constraints; greedy proofs limited to independent, fixed-count, two-group reassignment; exact optimisation checks for other destinations and coupling; δ illustrative, shown as a range; the iff needs feasible uniform shifts, otherwise only sufficient | **Recorded.** The middle band and the missing-day bounds no longer rely on the greedy structure: they use exact enumeration checked by brute force | §5.A rule 2, rule 3, items 1, 2, 4 |
| 3 | ARC-1, P0-4: a third state, unknown provenance; no false "local" or "verified"; preservation with labels; exclusion of unverifiable records from verified calibration; consistency distinct from authenticity; recomputation with matching versions where possible; migration and chart discontinuity documented | **Recorded.** Provenance (local, restored, unknown) and metric consistency (consistent, not verifiable, inconsistent) are separate fields. Consistency-checked records are never called "verified". A per-version equivalence table, based on the specification and the code history, maximises matching recomputation; for example `score-1.6.0` changed lifestyle analysis only. A dated migration event is written, with a chart marker | ARC-1; §6.3 P0-4 |
| 4 | P1-V: pre-registered precision, participant and replicate counts, and choice rule; clustering; stated SEM and MDC₉₅ error assumptions; Version A fallback only where acceptable, otherwise withhold qualification; reliability is not construct validity | **Recorded** | §6.1 step 3; §6.2 (error assumptions); §6.3 P1-V |
| 5 | §7.2: core P1-V and resolved core qualification failures as a hard gate for E3; E0 in parallel; E1 after the safety and Version A gates; the Response Inhibition circularity resolved | **Recorded.** The prototype is experimental only, until the distinctness evidence passes | §7.2 |
| 6 | §7.1: cross-task transfer; opt-in and opt-out dates recorded and marked on core charts; evaluated in E2; no silent recalibration | **Recorded** | §7.1 principle 1; §7.3 |
| 7 | §7.4–7.5: assumptions of the difference-score formula; attenuation with same-estimand reliabilities; propagated uncertainty; no silent truncation; the distinctness gate as an interval within (−τ, +τ); low correlation is not validity; the k + 1 statement conditions | **Recorded** | §7.4; §7.5 |
| 8 | §7.6: the formula as an expected waiting time; rounded values are illustrations; waves of two as a starting design; actual burden validated | **Recorded** | §7.6 |
| 9 | §7.7: a pending state; separate completion, validity and abandonment counts; boundaries without retroactive change; no catch-up and the unscheduled exclusion retained | **Recorded** | §7.7 |
| 10 | §7.9: conditions for experimental scoring versions | **Recorded** | §7.9 |
| 11 | A product workstream: usability, onboarding, accessible visualisation, first-session value, weekly and monthly summaries, retention evaluation; UX alongside every stage; separate privacy and consent decisions for research or telemetry | **Added** as W3 | §7 intro; §7.11; `docs/ROADMAP.md` |

**Owner decisions before W1 step 1** (from the review):
1. Approve a limited Phase 5 implementation scope.
2. Approve descriptive Insights without inferential labels or ranking (P0-2).
3. Correct the privacy statement immediately (P0-3 (a)). Defer destructive key changes to a
   separately reviewed design (P1-7).
4. Approve the three-state provenance policy and its migration and versioning implications (P0-4).
5. Confirm that PRs #14–#17 remain preserved and unmerged, and that production implementation
   starts from the verified `main` baseline (`49d6ddf`).

**Separate approval:** the dependency-graph setting (ARC-8).

**Later decisions, not needed before W1 step 1:**
- one or two SCORING_VERSION bumps (§6.1);
- whether visible inclusion of unverified history is offered (P0-4);
- F-13 policy (P1-5, P1-7);
- DQ-5;
- the W2 wave order and unscheduled voluntary sessions (§7.2, §7.7);
- any research or telemetry privacy and consent decision (§7.11).

**Final status.**
- **Accepted.** Phase 4 is accepted and closed with this revision.
- **Still closed.** Phase 3 remains closed.
- **Nothing authorised by the review.** No simulation, passive confirmatory method, production
  implementation, research collection or merge is authorised by the review itself.
- **Next.** W1 implementation starts only after explicit owner authorisation.
