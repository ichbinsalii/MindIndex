# Independent review of Phase 6 session 8 and authorisation for session 9 (recorded verbatim)

- **Received:** 2026-12-22, relayed by the owner in the session, without a comment of their own. The reviewer's identity was not stated.
- **Reviewed commit:** `e70c45d4577cb84a3a556baae578301600b09bac`.
- **Response:** `docs/phase6/reviews/S8-response.md`.
- The text below is copied from the relayed message without edits. One line of the relaying tool above the title is left out.

---

# MindIndex — Phase 6, Session 9
# Independent Review of Session 8 and Authorisation for the Next Stage

Repository: ichbinsalii/MindIndex
Branch: claude/sleepy-dijkstra-63zq4h
Reviewed commit: e70c45d4577cb84a3a556baae578301600b09bac

## INDEPENDENT REVIEW VERDICT

CONDITIONAL APPROVAL FOR THE MEASUREMENT-FOCUSED, PAPER-ONLY STAGE.

The independent reviewer agrees with the proposed strategic change
in direction, subject to the corrections below.

The current 120-day individual randomized experiment should be
retired from the active development roadmap.

Preserve the research, mathematical developments, experimental
implementations, negative findings and reopening possibilities.

The evidence currently available does not justify promising
individual-level directional inference about short-video exposure
and next-day cognitive performance.

This does not establish that such effects are universally too small,
nonexistent or scientifically impossible to detect.

The owner authorises the paper-only work specified in this prompt.
Neither Phase 5 nor Phase 6 is authorised for closure.

---

# 1. SESSION INITIALISATION

Before doing anything else, read the current versions of:

- AGENTS.md
- AGENT_BOARD.md
- PHASE6_CHECKPOINT.md
- PROGRESS.md
- docs/DECISIONS.md
- docs/phase6/REVIEW_PACKAGE_S8.md
- docs/phase6/reviews/S7-review.md
- docs/phase6/reviews/S7-response.md
- docs/phase6/07_MEASUREMENT_ANALYSIS_SPEC.md
- docs/phase6/08_TASK_MEASUREMENT_PRECISION.md
- docs/phase6/09_EFFECT_PLAUSIBILITY.md
- docs/phase6/STATISTICAL_CORRECTIONS_S8.md

Verify the current branch, HEAD and working-tree status.

Identify any changes since the reviewed commit.

Give a brief checkpoint summary in Turkish before beginning.

Follow the repository's coordination and documentation rules.

Record this independent review verbatim in:

docs/phase6/reviews/S8-review.md

Prepare a point-by-point response in:

docs/phase6/reviews/S8-response.md

Do not silently overwrite historical decisions, protocols,
negative results or review records.

---

# 2. SCIENTIFIC INDEPENDENCE

You are explicitly expected to challenge the independent reviewer.

Do not accept a criticism simply because it is detailed,
mathematically sophisticated or confidently expressed.

Independently verify every important calculation and inspect the
original literature wherever possible.

If the reviewer is wrong, demonstrate why.

If your original conclusion remains justified despite a criticism,
defend it with evidence.

If both parties overlooked an issue, identify it.

Classify every substantive disagreement as one of:

- Confirmed defect
- Methodological weakness
- Unsupported assumption
- Ambiguous requirement
- Unnecessary complexity
- Legitimate disagreement
- Optional improvement
- No substantive disagreement

Use the existing evidence labels:

[M] Exact or numerical calculation
[D] Mathematical derivation
[L] Literature evidence
[E] Exploratory evidence
[P] Planning approximation
[J] Scientific or product judgment
[U] Unknown

Do not present illustrative calculations as measured properties
of MindIndex.

---

# 3. INDEPENDENT VERIFICATION OF SESSION 8

The independent reviewer reproduced the following outputs
byte-identically:

- review_s7_checks.py
- corrections_s8.py
- certification_s8.py
- measurement_s8.py

The reviewer also independently examined:

- The joint distributions of the d-prime scores.
- The Brownian crossing probabilities.
- A new finite-sample counterexample.
- Interval inversion and directional reporting.
- Missing, NaN and excessive CPU metadata handling.
- Relevant external scientific literature.

The interval and runner corrections passed isolated TypeScript
checks.

The reviewer did not rerun the complete Jest suite, lint,
typecheck, bridge tests or security suite.

The 1,605 reported tests therefore remain independently unverified.

No production changes were identified in the reviewed comparison.

---

# 4. REQUIRED CORRECTIONS

## D1. The conversion from paired effect sizes

Classification: Confirmed mathematical defect.

09_EFFECT_PLAUSIBILITY.md section 3 uses:

    daily-score effect = sqrt(2) × dz

It also states that heterogeneous treatment effects make this
a lower estimate.

The general identity is:

    dz = E[Delta] / SD(Delta)

Therefore:

    E[Delta] / sigma_daily
        = dz × SD(Delta) / sigma_daily

Consider the model:

    Y_i0 = alpha_i + epsilon_i0

    Y_i1 = alpha_i + tau_i + epsilon_i1

With equal occasion variances:

    Var(Delta)
        = 2 sigma² (1 - rho)
          + Var(tau_i)
          + 2 Cov(tau_i, epsilon_i1 - epsilon_i0)

The proposed conversion requires additional assumptions about
residual correlation, treatment heterogeneity, equal variances,
practice effects and covariance.

Under homogeneous effects and equal occasion variances, dz = 0.23
corresponds to:

Residual correlation     Converted effect
0.00                     0.325
0.25                     0.282
0.50                     0.230
0.80                     0.145

Required action:

- Independently verify this derivation.
- Correct the unconditional lower-bound claim.
- Retain 0.33 and 0.46 only as explicitly conditional scenarios
  if justified.
- Distinguish pooled pre-post effects from randomized
  between-condition contrasts.
- Distinguish within-person session variation from between-person
  variation.
- Explain the consequences of heterogeneous individual responses.
- Reassess whether any useful empirical bound can actually be
  derived from the published information.

Do not treat an unidentified conversion factor as a known constant.

## D2. Sleep-deprivation effect conversion

Classification: Confirmed defect.

The independent reviewer examined the full methods of:

Basner & Dinges (2011)
DOI: 10.1093/sleep/34.5.581

The total-sleep-deprivation comparison averaged seven alert test
bouts and ten sleep-deprived test bouts within subjects.

The partial-sleep-deprivation comparison also used averaged
performance across matched test bouts.

Multiplying those paired effect sizes by sqrt(2) does not directly
convert them into SDs of one daily MindIndex session.

Required action:

- Verify the original methods.
- Withdraw or correctly rederive the claim that total sleep
  deprivation produces 2.2–2.7 SD of one daily session.
- Explain the role of averaging, serial dependence and unequal
  numbers of observations.
- Preserve the supported qualitative finding that sleep
  deprivation affects vigilance.
- Do not invent an alternative numerical conversion where the
  necessary information is unavailable.

## D3. Brownian size bound and finite-sample validity

Classification: Methodological weakness with a confirmed
counterexample to stronger interpretations.

The independent reviewer obtained the following crossing
probabilities using an independent numerical method:

Information ratio    alpha 0.05    alpha 0.01
1.10                 0.0844        0.0190
1.25                 0.1074        0.0255
1.50                 0.1339        0.0332
2.00                 0.1699        0.0441
4.00                 0.2448        0.0681

These agree closely with the committed calculations.

However, Dambis–Dubins–Schwarz applies directly to continuous
local martingales. PRED produces a discrete-time martingale.

A possible proof route is an embedding through successive
Brownian exit times.

For predictable increments of magnitude b_t, the embedding times
have conditional mean b_t² and conditional variance 2b_t⁴/3.

Investigate and explicitly state the conditions required for:

- Predictability and conditional symmetry.
- A strictly positive lower information scale.
- A bounded information ratio.
- Negligible maximum increments.
- Concentration of the embedding clock.
- Convergence of redraw critical values.
- The distinction between pointwise and uniform asymptotic
  validity.
- The distinction between finite-sample and asymptotic bounds.

### NEW INDEPENDENT COUNTEREXAMPLE

Consider independent fair signs multiplied by predictable
magnitudes.

The first two magnitudes are 1.

If the first two signs agree, use nine further magnitudes of 2/3,
followed by six zeros.

If the first two signs disagree, use fifteen further magnitudes
of 2/sqrt(15).

There are 17 planned observations.

Under either history:

    V = 2 + 4 = 6

Therefore the information ratio is exactly 1.

There is no current-assignment effect on any day.

The magnitude selection depends only on earlier assignments.

The independent exact two-sided redraw calculation at level
0.05 gives:

First two signs agree:

    46 / 512 = 0.08984375

First two signs disagree:

    1152 / 32768 = 0.03515625

Overall rejection probability:

    0.5 × (0.08984375 + 0.03515625)
        = 0.0625

Independently reconstruct this example.

Check whether the calculation is correct, whether its assumptions
match the relevant mathematical claim and precisely what it does
and does not refute.

Preserve it as a regression example for the mathematical argument
if valid.

The reviewer considers it compatible with the asymptotic result
under negligible increments.

Avoid claiming a universal worst case unless extremality has
actually been established under the stated conditions.

### The exponential test

The reviewer accepts the conditionally symmetric exponential
supermartingale argument for the restricted null of no lag-1
effect on any day.

However:

- lambda must be fixed in advance or handled by a valid mixture
  or predictable strategy.
- Retrospective optimisation requires its own justification.
- Assignment-dependent observation and prediction leakage must
  be addressed.
- The guarantee does not automatically cover a zero-average-effect
  null with heterogeneous daily effects.
- The 1.6 and 1.4 sample-size multipliers are planning
  approximations under favorable tuning.

Verify these qualifications.

Do not expand this into a new estimator-development programme.

## D4. Observable d-prime differences

Classification: Confirmed defect.

The current calculation uses:

    noise = SD(observed d-prime) / local slope

    MDC95 = 1.96 × sqrt(2) × noise

This produces a local normal-approximation quantity expressed in
units of the hypothetical true parameter.

It does not directly produce the 95th percentile of differences
between two observed sessions.

The independent reviewer enumerated the complete joint binomial
distributions using MindIndex's log-linear correction.

Results:

Task          Hit / FA      Reported     Observed 95th percentile

Attention     0.97 / 0.10   1.75         1.391
Attention     0.99 / 0.10   2.10         1.346
2-back        0.85 / 0.10   1.90         1.599
2-back        0.95 / 0.05   2.39         1.445
2-back        0.70 / 0.15   1.67         1.599

In the 0.95 / 0.05 2-back example, the probability of two unchanged
observed sessions differing by more than 2.39 is approximately
0.0084%, rather than 5%.

Required action:

- Independently reproduce every row.
- Calculate the actual discrete distributions and their quantiles.
- Report the actual exceedance probabilities.
- Separate observed-score sampling SD, observed-score difference
  quantiles and local true-scale sensitivity equivalents.
- Explain the difference between local sensitivity and sensitivity
  to a finite change in the underlying parameter.
- Examine the consequences of ceiling effects.
- Explicitly label the assumptions concerning independent trials.

Apply the same conceptual distinction to the reaction-time and
symbol-matching calculations.

Do not call a normal approximation an exact 95th percentile.

## D5. Whole-pipeline MDC95

Classification: Confirmed mathematical defect.

08_TASK_MEASUREMENT_PRECISION.md section 6 item 4 currently uses:

    1.96 × sqrt(2) × SD(differences)

If the SD already comes from paired differences, the additional
sqrt(2) double-counts the variance contribution.

Under the usual centered Gaussian assumptions:

    MDC95 = 1.96 × SD(differences)

Alternatively, starting from a single-occasion measurement error:

    MDC95 = 1.96 × sqrt(2) × SEM_single

The existing formula inflates the threshold by approximately 41.4%.

Verify and correct this.

Also distinguish:

- Pure measurement error.
- Trial-sampling error.
- Actual day-to-day cognitive variation.
- Predictive intervals for observed differences.
- Minimal detectable change.
- Smallest meaningful change.

Differences between neighboring days can contain real cognitive
changes. Their distribution cannot automatically identify pure
measurement error.

Specify what data and assumptions would be necessary to estimate
each quantity.

## D6. State variance identification

Classification: Confirmed identification defect.

The subtraction:

    Daily variance - estimated trial-sampling variance

does not uniquely identify genuine cognitive state variance.

It can contain:

- Real daily cognitive variation.
- Shared session errors.
- Device effects.
- Context and interruptions.
- Form-dependent effects.
- Practice-model error.
- Other unmodelled variability.

Rename this quantity:

    Residual variance beyond estimated trial-sampling variance.

Explain the conditions under which a stronger interpretation
would be possible.

Reconcile the measurement analysis with the identification
limitations already established in Session 7.

Do not imply that one session per day is sufficient for a complete
psychometric validation.

---

# 5. LITERATURE THAT WAS MISSED

The independent reviewer identified several additional studies.

## Priority 1

Tu et al. (2023)

Can limiting bedtime smartphone use improve next-day working memory
among undergraduates with problematic smartphone use?

Psychiatry Research.

DOI: 10.1016/j.psychres.2023.115371

- 156 participants.
- Six-day within-person intervention.
- Three intervention nights and two control nights.
- Daily afternoon N-back testing.
- Reported improvement in next-day working memory.

This is a closer match to MindIndex than several previously used
studies.

The reviewer could verify the abstract and accessible article
sections, but could not establish a transferable within-person
effect size.

Attempt to obtain the original numerical results through legitimate
accessible sources.

Investigate:

- Intervention order and counterbalancing.
- Practice effects.
- Carryover.
- Baseline differences.
- Actual outcome measures.
- The treatment contrast.
- Whether effects were estimated within individuals.
- Whether a single-session within-person SD is identifiable.
- The reported uncertainty.
- Applicability to short-video restriction.

If the full numerical information cannot be accessed, report that
limitation explicitly.

## Priority 2

He et al. (2020)

Effect of restricting bedtime mobile phone use on sleep, arousal,
mood, and working memory: A randomized pilot trial.

DOI: 10.1371/journal.pone.0228756

Examine the actual group × time interactions, individual outcomes,
multiple comparisons and the transferability of the four-week
intervention.

## Priority 3

Hartmann et al. (2019)

The effects of prolonged single night session of videogaming on
sleep and declarative memory.

DOI: 10.1371/journal.pone.0224893

A repeated-measures experiment comparing prolonged evening gaming
with board gaming, followed by next-morning cognitive testing.

## Priority 4

Effects of evening smartphone use on sleep and declarative memory
consolidation in male adolescents and young adults (2024).

Examine the negative memory-consolidation finding alongside the
physiological effects.

## Literature assessment requirements

Perform a focused supplementary search for direct evidence of:

- Short-form video restriction and next-day tested cognition.
- Evening digital media exposure and next-day objective attention.
- Within-person smartphone-use interventions.
- Experimental exposure reduction and working memory.
- Individual variation in treatment response.
- Ecological validity of brief mobile cognitive assessments.

For each relevant study distinguish:

- Randomized from observational evidence.
- Within-person from between-person evidence.
- Acute from next-day and longer-term effects.
- Objective cognitive tests from self-reports.
- Assignment effects from adherence effects.
- Single-session effects from aggregated outcomes.

Prefer primary sources.

Check for corrections, retractions and publication status.

Do not manufacture precision from inaccessible papers.

Report search strategy and remaining evidence gaps.

A focused supplementary review is sufficient. Do not claim a
systematic review unless its methodological requirements are met.

---

# 6. STRATEGIC DECISION ON THE INDIVIDUAL EXPERIMENT

The owner accepts the recommendation to retire the current
120-day individual randomized experiment from active development.

This applies to the present design for assigning no-short-video
days and estimating next-day individual cognitive effects.

Preserve the possibility of reopening the research.

The current planning figures are:

True effect       Approximate probability of correct direction
                  in 120 days at alpha 0.01

0.20 SD           4–5%
0.33 SD           12.9%
0.46 SD           28.8%
0.50 SD           35.0%
0.78 SD           80%

Verify these as model-dependent planning approximations.

The 0.63 and 0.78 SD requirements belong to a particular OLS
planning scenario. They are not universal information limits.

Reassess whether any scientifically credible scenario materially
changes the strategic decision.

Potential reopening conditions include:

1. Credible direct evidence of a sufficiently large next-day
   assignment effect.
2. A prospectively identifiable subgroup with materially larger
   effects.
3. A validated measurement or design improvement that substantially
   reduces the required detectable effect.
4. A different product question with a more favorable information
   requirement.

A credible effect of 0.50 SD may justify reconsideration, although
it would remain insufficient for 80% power in the current strict
120-day scenario.

If new evidence contradicts the decision, explain why and return
the evidence for independent review.

Do not automatically resume the experiment.

---

# 7. NEW PRIMARY RESEARCH PRIORITY

The main research priority is now measurement quality.

The central question becomes:

How accurately, reliably and meaningfully can MindIndex measure
changes in an individual's cognitive performance using brief,
repeatable, mobile cognitive assessments?

The four existing domains remain the starting point:

- Reaction time.
- Sustained attention and response inhibition.
- Working memory.
- Processing speed.

Do not assume that the names of the tasks establish the validity
of the constructs they are intended to measure.

Investigate what each implemented task actually measures.

For each domain prepare a structured evidence assessment covering:

- Intended construct.
- Relevant established cognitive paradigms.
- Differences between MindIndex and validated reference tasks.
- Trial-sampling variability.
- Ceiling and floor effects.
- Practice and learning.
- Speed–accuracy trade-offs.
- Fatigue.
- Device and rendering latency.
- Form equivalence.
- Trial dependence.
- Within-person reliability.
- Reliability of change.
- Sensitivity to ordinary daily fluctuations.
- Construct validity.
- Ecological validity.
- Remaining identification limitations.

Use the existing implementation as the source of truth.

Distinguish psychometric properties of related literature from
properties empirically demonstrated for MindIndex itself.

---

# 8. REVISE THE FIRST-REAL-DATA ANALYSIS SPECIFICATION

Prepare a protocol suitable for future independent review.

It must include:

1. A precise construct definition for each task.
2. Prespecified trial exclusions.
3. Invalid-session criteria.
4. Minimum valid trial requirements.
5. Observable-score sampling uncertainty.
6. Within-session error estimation.
7. Replicate-session comparisons.
8. Practice-curve modelling and model-selection rules.
9. Dependence across trials, sessions and days.
10. Device, operating system and timing effects.
11. Missingness and dropout analysis.
12. Variance-component uncertainty.
13. Reliability of change at relevant time lags.
14. Sensitivity to genuine changes and measurement artefacts.
15. Prospective criteria for interpreting observed changes.
16. Criteria for withholding user-facing interpretations.
17. Required sample-size and precision calculations where
    analytically justified.
18. Explicit statements of what cannot be identified from the
    proposed data.

For reaction time, prepare a future comparison of:

- Median RT.
- Mean reciprocal RT.
- Appropriate lapse measures.
- Other defensible robust alternatives, only where justified.

Do not change the production scoring method during this session.

For each proposed empirical analysis, specify:

- What decision it informs.
- What evidence would count as supportive.
- What evidence would count as unfavorable.
- What outcome would remain inconclusive.
- What resources and approvals would eventually be required.

Avoid arbitrary universal reliability thresholds.

Explain the consequences of alternative thresholds and why a
particular requirement is appropriate for the intended use.

No human-participant work is authorised.

---

# 9. COMPLETE THE REMAINING PHASE 6 PAPER DELIVERABLES

Prepare the remaining documents using the repository's established
numbering and naming conventions.

## A. Limitations and negative findings

Produce a consolidated account of what was learned across the
previous statistical research phases.

Include:

- What was attempted.
- Which methods failed.
- Why they failed.
- Which conclusions were subsequently corrected.
- What remains unknown.
- Which findings are mathematical.
- Which findings are exploratory.
- Which limitations require real-world measurement.
- Which directions are no longer worth active development.

Preserve negative results.

Do not retrospectively reinterpret failed preregistered criteria
as successes.

## B. Descriptive reporting and abstention architecture

Design a scientifically defensible architecture for reporting
observed cognitive performance.

Investigate:

- Today's performance.
- Personal reference distributions.
- Recent averages.
- Weekly and monthly summaries.
- Uncertainty around observations.
- Practice-adjusted descriptions where justified.
- Data-quality indicators.
- Insufficient-data states.
- Device-change and measurement-quality warnings.
- Conditions requiring abstention.

Carefully separate:

1. An observed score.
2. A comparison with a personal reference.
3. A recent change.
4. A change exceeding expected measurement variability.
5. A statistically supported association.
6. A causal explanation.

Each level requires its own evidence.

An averaging window changes the quantity being measured.

Do not present a seven-day average as today's underlying state.

Evaluate when averaging is useful, what it conceals and how
serial dependence changes its uncertainty.

## C. Scientific claim and evidence matrix

Create a traceability matrix mapping every proposed user-facing
statement to:

- The underlying measurement.
- Required data.
- Required assumptions.
- Supporting evidence.
- Uncertainty.
- Known limitations.
- Minimum conditions for display.
- Conditions for abstention.
- Current validation status.

Include illustrative Turkish and English examples of scientifically
appropriate and inappropriate wording.

Avoid medical diagnoses, unsupported causal attribution,
unvalidated cognitive decline claims and misleading precision.

Investigate what useful and engaging information MindIndex can
provide without overstating its scientific capabilities.

## D. Integration proposal

Prepare an architecture proposal only.

Explain:

- Which existing components can be retained.
- Which experimental components should remain isolated.
- Which production dependencies would eventually change.
- How uncertainty would propagate through the scoring pipeline.
- How versioning and backward compatibility would work.
- How historical scores would be handled.
- How existing privacy and offline requirements would be preserved.
- How future validation would be incorporated.

Do not implement the proposal.

## E. Research and development roadmap

Prepare a prioritized roadmap separating:

- Work possible immediately without participant data.
- Device-based technical validation.
- Psychometric validation.
- Work requiring ethics, consent or human participants.
- Future statistical research.
- Product integration.
- Reopening criteria for previously retired methods.

For every major task, state:

- Scientific value.
- Expected information gain.
- Approximate implementation effort.
- Dependencies.
- Risk.
- Decision it could change.

Prioritize work that can materially improve measurement quality,
scientific credibility or the usefulness of the application.

Do not recommend additional complexity without identifying the
specific problem it would solve.

---

# 10. PROPOSED SCIENTIFIC CONCLUSION

Evaluate the following candidate conclusion independently:

"For the current MindIndex tasks, observation schedules and
available evidence, individual-level directional claims about
small next-day cognitive effects of habitual exposures have not
demonstrated adequate identification, precision and display
reliability.

The defensible product scope is descriptive reporting of observed
performance, personal reference distributions and appropriately
qualified changes over time.

Directional exposure–outcome conclusions should be withheld unless
a separately validated design supports them."

Determine whether this conclusion is:

- Scientifically justified.
- Too strong.
- Too weak.
- Missing important qualifications.

Improve it if necessary.

It is a proposed research conclusion, not an authorisation to
close Phase 6.

---

# 11. COMPUTATIONAL AND IMPLEMENTATION BOUNDARIES

AUTHORISED:

- Documentation and research specifications.
- Independent mathematical derivations.
- Literature verification.
- Exact enumeration.
- Deterministic numerical integration.
- Recalculation of existing committed records.
- Small deterministic calculations needed to resolve the
  reviewer's findings.
- Corrections to the relevant research documentation.
- Necessary reproducible calculation scripts under the existing
  research-calculation directory only.
- Existing repository validation checks.
- Documentation commits and push to the current research branch
  following repository rules.

NOT AUTHORISED:

- New Monte Carlo simulations.
- New development datasets.
- New stochastic seed exploration.
- Check 10.
- Check 12.
- Target run v0.3.
- Passive pilot.
- Full randomized grid.
- Direct W measurement.
- Confirmation seeds.
- Protocol freeze.
- New estimator development.
- Production implementation.
- Changes to cognitive tasks or production scoring.
- Production UI modifications.
- Recruitment or human-participant experiments.
- Access to real user data.
- Merging into main.
- Closing Phase 5.
- Closing Phase 6.

If an important question genuinely requires an unauthorised
activity, document the question, explain why it matters and
prepare a proposal for later review.

Do not perform that activity.

Do not invent additional approval gates for routine work already
authorised within this scope.

---

# 12. FINAL REVIEW PACKAGE

At the end of Session 9 prepare:

docs/phase6/REVIEW_PACKAGE_S9.md

Include:

1. Exact commit references.
2. A summary of completed work.
3. A point-by-point response to all S8 review findings.
4. Independently reproduced calculations.
5. Corrections and their consequences.
6. Newly identified scientific or mathematical defects.
7. A literature evidence table with verified identifiers.
8. The revised measurement specifications.
9. The descriptive architecture proposal.
10. The scientific claim and evidence matrix.
11. The proposed development roadmap.
12. A complete account of uncertainties.
13. A classified critique of this independent review.
14. A classified self-critique.
15. Explicit questions for the next independent review.
16. Reproduction instructions.
17. Confirmation that all authorisation boundaries were respected.

Update:

- AGENT_BOARD.md
- PHASE6_CHECKPOINT.md
- PROGRESS.md
- docs/DECISIONS.md

Preserve historical records and distinguish recommendations from
owner decisions.

Run the applicable repository checks before the final commit.

Return a concise Turkish report to the owner explaining:

- What was established.
- What turned out to be wrong.
- What remains scientifically unknown.
- What MindIndex can reasonably promise today.
- What MindIndex should avoid promising.
- Which next development investment would provide the highest
  scientific and practical value.

Also return a complete English independent-review request that
can be forwarded without requiring additional context.

---

# FINAL INSTRUCTION

The objective is to build a scientifically credible, useful,
privacy-preserving cognitive measurement product.

Do not optimise for the number of statistical methods implemented,
the number of documents produced or the apparent sophistication
of the system.

Optimise for measurement validity, interpretability, reproducibility,
honest uncertainty and meaningful information for the individual.

Question your own assumptions.

Question the reviewer's assumptions.

Preserve inconvenient findings.

If a simpler solution is scientifically stronger, recommend it.

If the evidence is insufficient, say so explicitly.

Begin Session 9.
