# Statistical inference validation, Phase 3 (Stage B pilot and Stage C report)

**Scope.** This is the pilot of the pre-registered protocol in `docs/STATISTICAL_ENGINE_PHASE3.md` §10.
- **Seeds and commit.** Seeds `p3dev|…`, run once at commit 3a5869e on 2026-12-19 (14:20–17:11 UTC,
  4 shards). Later commits change only documents and do not touch the simulator, runner or engine.
- **Not a confirmation run.** The confirmation seeds `p3confirm|…` have never been used.
- **Production unchanged.** That covers associations (SCORING_SPEC §9.2), scores, calibration,
  assessment timing, the schema, demo coefficients and `SCORING_VERSION`.
- **What the numbers describe.** They describe the simulated generators only, not people.

## 1. Result under the pre-registered rules

**No minimum number of observations is selected** (§10.6).
- **S3 fails for every candidate (30, 45, 60, 90).** In one Tier R unit, M1 rejects a true null too
  often: R-hetero, 120 days, attention.
  - Null rejection at α 0.05 is 0.164 (19 of 116 accepted tests), Wilson 95% [0.107, 0.242]. Since
    L > 0.10, the verdict is a fail.
- **S1, S2 and S4 hold for every candidate.**
  - S1 and S2: Tier P has no calibration fail and no bias fail.
  - S4: the assessable share is 1.000 at minimum 30–60 and 0.813 at minimum 90.

Under §10.6 the consequence is: **confirmation for M1 is not proposed without review.** This report
therefore pauses at Stage C, as instructed. Section 6 lists what a reviewer can decide.

## 2. Three separate questions

### 2.1 Implementation correctness: what the deterministic tests establish

The Stage A suites check that the code computes what the specification says, against independent
references where feasible:
- `regression-diagnostics.test.ts` (9 tests): analytic and rotated eigenvalues; Cholesky and the
  inverse; VIF and κ against analytic values and independent auxiliary regressions; singular
  designs.
- `calendar-gls.test.ts` (6 tests): the GLS fit against a dense Σ⁻¹ reference with calendar gaps;
  order and drop invariance; leave-one-day-out with a planted outlier.
- `multivariable-association.test.ts` (22 tests):
  - alignment and sampling: alignment by calendar day; no future leakage; same-day video excluded;
    identical complete-case samples across M0, M1 and M2;
  - estimation: recovery of a planted slope; null behaviour; adjustment for a known confounder;
    the standardized-effect formula;
  - every refusal reason, including singular and collinear designs, a near-unit-root series,
    influence and residual df;
  - reproducibility: determinism; input-order invariance; seed sensitivity;
  - the BH family with a refused test; no mutation of input; the result contract;
  - the production isolation guard and the `SCORING_VERSION` pin.
- `multivariable-sim.test.ts` (5 tests): the generator itself (determinism, steps and clamping, MCAR
  rates, truths, grid counts).
- **Mutation checks.** Two deliberate faults were each caught by the suites, and both files were
  restored:
  - a same-day exposure (dayOffset 0);
  - a doubled per-minute scale.

These tests establish that the arithmetic and data handling follow the specification. They do not
establish that the inference is calibrated. That is Section 2.2.

### 2.2 Simulation performance: what this pilot shows

Unless stated otherwise, the numbers are for M1 at minimum 30, the smallest candidate (nothing was
selected).

**Tier P, where the generator is close to the model's assumptions.**

| | |
|---|---|
| Per-unit verdicts (92 units × 5 measures = 420 that apply) | **0 fail**, 71 pass, 324 inconclusive, 25 insufficient data |
| Pooled null rejection α 0.05 (clustered by dataset) | 0.048 [0.044, 0.053], **pass** |
| Pooled 95% coverage | 0.946 [0.942, 0.950], **pass** |
| FDR (BH q 0.10, 20 family cells) | 0 fail. Effect cells pass. Null cells are inconclusive, as expected: under the complete null, FDR equals FWER, which BH at q 0.10 holds near 0.10. |
| Relative bias, P-effect | −5.3% to +0.5% (all within the 10% bound; most verdicts pass, some inconclusive) |
| Relative bias, P-confound (M1 adjusts for the measured confounders) | −9.0% and −6.6% at 120 days (inconclusive); −4.9% and −6.5% at 365 days (pass) |
| Power α 0.05, truth 0.3, 120 days, φ 0.3 | 0.785 and 0.774 (the confirmation target Q4 is ≥ 0.50) |
| Power, 60 days, φ 0.3 | 0.48 and 0.51 |
| Refusal, 120 and 365 days, no missingness | 0–0.5% |
| Refusal, 120 days, MCAR | 1–2.5% |
| Refusal, 60 days, MCAR | 46–52% (mostly fewer than 30 aligned days) |
| Refusal, 30-day history | 100%: at most 29 aligned days exist, because day 1 has no previous day |

- **Inconclusive verdicts.** 77% of Tier P verdicts are inconclusive. With 200 replications, a fail
  needs a large deviation (§10.6). The absence of a fail is not evidence of calibration. The pooled
  passes are the strongest positive result.
- **Residual bias in P-confound (inference, not tested).** The small negative bias that remains in
  P-confound is plausibly residual confounding from the rounded and clipped sleep log (30-minute
  steps, clipped to 3–11 hours). It is within the 10% bound.
- **M0 in P-confound** is biased by −41%, as designed: it does not adjust. M0's pooled coverage fail
  comes from those cells. The criteria apply to M1.

**Tier R, robustness.**

| Scenario | M1, null rejection α 0.05 (null domains) | M1, 95% coverage | Verdicts |
|---|---|---|---|
| R-correlated, 120 d | 0.058, 0.050 | 0.93–1.00 | no fail |
| R-feedback, 120 / 365 d | 0.033–0.100 | 0.88–0.97 | no fail |
| R-practice, 120 / 365 d | 0.033–0.050 | 0.93–0.97 | no fail |
| R-informative, 120 d | 0.067, 0.059 | 0.92–0.97 | no fail |
| R-ar2, 120 d | 0.075, 0.050 | 0.92–0.96 | no fail |
| R-t3, 120 d | 0.017, 0.026 | 0.96–0.98 | no fail |
| R-drift, 120 / 365 d | 0.033–0.075 | 0.92–0.97 | no fail |
| **R-hetero, 120 d** | **0.164**, 0.129 | 0.83–0.89 | **1 fail** (attention, null rejection) |
| **R-influential, 60 / 120 d** | **0.81–0.97 among accepted tests** | 0.03–0.19 | "insufficient data" (m < 100). See below. |

- **R-hetero.** The noise variance rises with the exposure. M1's mean model SE is 0.104, but the
  empirical SD of the estimate is 0.13–0.15, so the SE is about 30% too small. OLS behaves the same
  way (null rejection 0.175).
  - Mechanism (inference): the restricted parametric bootstrap draws homoskedastic normal
    innovations. Its null distribution is then narrower than the real one when the variance depends
    on the exposure.
- **R-influential.** One data-entry error is planted: a recorded 600 minutes followed by a floor
  score.
  - **Refusal.** The DFBETAS rule refuses 52–78% of tests.
  - **The tests it accepts almost always reject the null.** Bias is −0.15 per 30 min against a
    truth of 0.
  - **Unconditional false-alarm rate.** Counting a refusal as "no rejection", the rate is 0.34–0.42
    at 60 days and 0.18–0.28 at 120 days. Every Wilson lower bound is above 0.10.
  - **Why the verdict says "insufficient data".** The protocol counts refused tests as missing.
    A cell that is mostly refused therefore cannot fail S3. This is a gap in the protocol, found
    after seeing results. The unconditional figures above are a descriptive post-hoc observation,
    not a verdict. They do not change the conclusion, because S3 already fails.
  - The weakness was anticipated before the pilot (§12 item 3: extreme leverage masks DFBETAS).
    The pilot shows how large it is.

**Tier E, documented failure modes.** There are no verdicts here. Each result is compared with the
pre-registered expected direction.

| Scenario | Expected | Observed (bias per 30 min) | As expected? |
|---|---|---|---|
| E-unmeasured | all models biased upward | M0 +0.031 to +0.042; M1 +0.033 to +0.046; M2 similar; OLS +0.070 to +0.085 | yes |
| E-stress-confound | M0 and M1 biased downward; M2 adjusts | M0 −0.11 to −0.14; M1 −0.11 to −0.14; M2 −0.003 to −0.039 | yes |
| E-stress-mediator | M2 removes the mediated part (+0.18) | M2 +0.165 to +0.206; M0 and M1 +0.003 to +0.033 | yes |
| E-meas-error | attenuation | M1 −30% and −38% (relative) | yes |

- **Measurement error.** The attenuation matches a reliability of about 0.69 for an assumed 20-minute
  error SD against a 30-minute exposure SD (inference from the generator). Real self-report error
  is unknown.
- **Unmeasured confounding.** No model removes the bias, by design.

**OLS benchmark.**
- **Calibration.** OLS ignores the temporal dependence:
  - pooled Tier P null rejection 0.077 [0.072, 0.082], a fail;
  - pooled coverage 0.919, a fail;
  - FDR fails in 6 of 14 P-null cells.
- **Bias under feedback.** In R-feedback, OLS is biased by −17% to −21%, against −4.8% to +0.2% for
  M1.
- **Interpretation.** Under these generators, ignoring dependence costs calibration. The GLS
  quasi-differencing also absorbs part of the persistent feedback and confounding. The latter is an
  inference, not tested separately.

**Runtime.** Per dataset: 3 models × 4 domains, B = 499, plus leave-one-day-out. One core of this
container.

| History (days) | Median s | 90th percentile s |
|---|---|---|
| 60 | 2.50 | 3.52 |
| 90 | 3.99 | 6.18 |
| 120 | 4.52 | 5.41 |
| 365 | 13.03 | 17.75 |

- **Pilot cost.** 6,560 datasets took about 11.4 CPU-hours (2 h 51 min wall-clock on 4 cores).
  The projection was 11 CPU-hours and 2.8 hours.
- **Cost model.** Per-history medians reproduce the measured total: 11.38 against 11.39 CPU-hours.

### 2.3 Real-world validity: not established

- **The generators are assumptions.** Nothing here shows that real logs follow them.
  - The self-reports (video minutes, sleep) are unvalidated.
  - The ordering of stress and work within a day is unknown.
  - The causal diagram (§3 of the spec) is an assumption.
- **Plausible real-world features break the inference in simulation:**
  - noise that depends on the exposure (R-hetero);
  - a single entry error (R-influential);
  - unmeasured persistent states (E-unmeasured);
  - imprecise self-report (E-meas-error).
- **Every result concerns one simulated person.** Nothing generalises across people.
- **Conclusion.** With the current evidence, the data can support at most an exploratory,
  refusal-guarded description of a previous-day association. They cannot support calibrated
  inference. This is a negative result for the current M1, not a finding about video and
  performance.

## 3. What the numbers do not show

- The pilot used 120–200 replications. Most per-unit verdicts are inconclusive, and a fail needs a
  large deviation (about 0.11 at α 0.05).
- Bootstrap p-values use B = 499, so the MC SE of p near 0.05 is about 0.01.
- φ took only the values 0.3 and 0.6 in Tier P. Larger φ, AR(2) and ARMA are confirmation-only
  scenarios (C-a, C-b) and have not been run.
- The four domains are correlated (0.3). Pooled SEs are clustered by dataset, and per-unit verdicts
  are not independent.
- Repeated recalculation as data accumulate (§9) was not simulated. A user who looks every day has a
  higher chance of at least one false alarm than these per-analysis rates.
- The DAG roles, the 0.2 practical threshold and every refusal threshold are engineering assumptions.

## 4. Statistical, practical and scientific significance

The result type keeps three things separate:
- **statistical:** the bootstrap p and the BH-adjusted p;
- **practical:** the CI compared with a placeholder smallest effect of interest of 0.2 per 30
  minutes;
- **scientific evidence:** fixed at `exploratory_single_person_observational`.

The pilot gives no reason to upgrade the evidence level. Even where M1 is calibrated in simulation,
real-world validity is unestablished (Section 2.3).

## 5. Protocol gap found after seeing results (for the reviewer; not applied)

**Refusal-heavy cells escape S3.**
- §10.5 marks a unit "insufficient data" when fewer than 100 tests are evaluated, and refused tests
  are not evaluated.
- A cell where the refusal rule catches most bad datasets, but where the accepted ones almost always
  reject the null, is therefore never judged.
- **Proposal for a protocol v2:** judge Tier R null rejection also unconditionally, with refusal
  counted as no rejection and m = replications.
- This is recorded, not applied: changing a rule after seeing results would need a new protocol
  version.

## 6. Decisions for the reviewer and owner

Nothing below is implemented. Each option that changes the method is a protocol v2, with a new
development pilot on fresh seeds (for example `p3v2dev|…`), leaving `p3confirm|…` untouched.

1. **Stop here.** Mark M1 "not qualified" and keep the prototype unwired. Phase 2.1 C2 remains the
   unadjusted candidate under its own limits.
2. **Protocol v2, targeted** (my recommendation if the owner wants to continue), with three changes
   fixed before any run:
   - **(a) Heteroskedasticity.** Replace the parametric innovations with a wild bootstrap
     (Rademacher multipliers on the whitened residuals, re-estimating φ), studentized with an
     HC-type SE. Run R-hetero again and add a second heteroskedastic generator that is not tuned to
     it.
   - **(b) Entry errors.** Add a pre-specified exposure plausibility and leverage refusal before
     fitting. Examples: the hat value of the exposure in the whitened design above a bound, or a
     robust z of the exposure above a bound. Report the day and never drop it silently.
     R-influential is the test, with a second error pattern added (for example a 0-minute entry or a
     duplicated day).
   - **(c) Verdict rule.** Add the unconditional Tier R null-rejection rule from Section 5.
   - **What would change this recommendation:** if v2 still fails S3 on its own pilot, stop
     (option 1). Do not iterate methods against the same scenarios.
3. **Accept the limits and narrow the claim.** Keep M1 but add both scenarios to the "assumptions" in
   every result. This leaves the inflated error rate in place, so I do not recommend it.

## 7. Proposed confirmation scope and cost (only after an approved v2 passes its own pilot)

- **Replications.** 500 per cell for Tier P and R. The family measures come from the same datasets.
- **Cost basis.** The pilot's per-history medians, which reproduced the pilot's total exactly.

| Block | Cells | Days | CPU-hours |
|---|---|---|---|
| Tier P (the pilot grid) | 23 | 60 (6), 90, 120 (8), 365 (7), 30 | 20.3 |
| Tier R (the pilot grid) | 13 | 60, 120 (9), 365 (3) | 11.4 |
| C-a: φ 0.45 and 0.75 × null and effect | 8 | 120, 365 | 9.8 |
| C-b: AR(2) a₁ 0.5, a₂ 0.2; ARMA(1,1) φ 0.5, θ 0.4 | 4 | 120, 365 | 4.9 |
| C-c: battery 40% MCAR × null and effect | 4 | 120, 365 | 4.9 |
| C-d: P-confound, loading −0.8 | 2 | 120, 365 | 2.4 |
| C-e: truth 0.15 (power curve, descriptive) | 3 | 60, 120, 365 | 2.8 |
| C-f: weekday effect on Y only | 2 | 120, 365 | 2.4 |
| **Total** | **59** | | **≈ 59 CPU-hours ≈ 15 hours on 4 cores** |

- **Caveats.**
  - The C-a to C-f generators are not written yet. They are specified in §10.7 and need review
    before the run.
  - A wild-bootstrap v2 should cost about the same per dataset. Its own pilot is about 11–12
    CPU-hours (about 3 hours).
  - The 2-hour limit on background commands means shards must run detached and be resumable.
  - The 30-day P-null cell costs nothing: everything is refused.

## 8. Reproduction

```bash
O=<output dir>
for k in 0 1 2 3; do P3_STAGE=pilot P3_SHARD=$k/4 P3_OUT=$O npx jest tests/unit/scoring/multivariable-validation.test.ts & done; wait
P3_AGGREGATE=pilot P3_OUT=$O npx jest tests/unit/scoring/multivariable-validation.test.ts   # writes pilot-report.md and pilot-rows.json
```

- The per-unit rows, at every candidate minimum, are in `docs/validation/inference3-pilot-rows.json`.
- The full aggregated output follows below, unedited.

---

## Appendix: full pilot output (generated)

### Stage B: pilot results (seeds `p3dev|…`)

Shards: 4. Cells with missing replications: 0.

#### Runtime per dataset (3 models × 4 domains, 499 bootstrap replicates each, plus leave-one-day-out; this container, one core)

| Days | datasets | median s | 90th percentile s |
|---|---|---|---|
| 30 | 200 | 0.00 | 0.00 |
| 60 | 1320 | 2.50 | 3.52 |
| 90 | 200 | 3.99 | 6.18 |
| 120 | 3080 | 4.52 | 5.41 |
| 365 | 1760 | 13.03 | 17.75 |

#### Minimum-observation selection (§10.6, M1; provisional)

| Minimum | S1 calibration fails | S2 bias fails | S3 robustness fails | S4 assessable share (≥ 90 d) | meets S1–S4 |
|---|---|---|---|---|---|
| 30 | 0 | 0 | 1: R-hetero|d120|phi0.3|none·attention | 1.000 | no |
| 45 | 0 | 0 | 1: R-hetero|d120|phi0.3|none·attention | 1.000 | no |
| 60 | 0 | 0 | 1: R-hetero|d120|phi0.3|none·attention | 1.000 | no |
| 90 | 0 | 0 | 1: R-hetero|d120|phi0.3|none·attention | 0.813 | no |

**Provisional selection:** none (no candidate meets S1–S4).

Tables below apply minimum 30 (smallest candidate; nothing selected).

#### Pooled Tier P calibration (clustered by dataset)

| Method | null rejection α .05 [95% CI] | verdict | 95% coverage [95% CI] | verdict |
|---|---|---|---|---|
| M0 | 0.068 [0.063, 0.073] (12811 tests) | inconclusive | 0.912 [0.906, 0.918] | fail |
| M1 | 0.048 [0.044, 0.053] (12760 tests) | pass | 0.946 [0.942, 0.950] | pass |
| M2 | 0.049 [0.045, 0.053] (12726 tests) | pass | 0.945 [0.942, 0.949] | pass |
| OLS | 0.077 [0.072, 0.082] (12892 tests) | fail | 0.919 [0.915, 0.924] | fail |

#### Family (four domains, BH q < 0.10; SE from replicate FDP)

| Cell | Method | reps | FDR | SE | verdict | FWER | non-null found |
|---|---|---|---|---|---|---|---|
| P-null|d60|phi0.3|none | M0 | 200 | 0.105 | 0.022 | inconclusive | 0.105 | – |
| P-null|d60|phi0.3|mcar | M0 | 200 | 0.050 | 0.015 | pass | 0.050 | – |
| P-null|d60|phi0.6|none | M0 | 200 | 0.105 | 0.022 | inconclusive | 0.105 | – |
| P-null|d60|phi0.6|mcar | M0 | 200 | 0.055 | 0.016 | pass | 0.055 | – |
| P-null|d120|phi0.3|none | M0 | 200 | 0.105 | 0.022 | inconclusive | 0.105 | – |
| P-null|d120|phi0.3|mcar | M0 | 200 | 0.095 | 0.021 | inconclusive | 0.095 | – |
| P-null|d120|phi0.6|none | M0 | 200 | 0.120 | 0.023 | inconclusive | 0.120 | – |
| P-null|d120|phi0.6|mcar | M0 | 200 | 0.095 | 0.021 | inconclusive | 0.095 | – |
| P-null|d365|phi0.3|none | M0 | 200 | 0.105 | 0.022 | inconclusive | 0.105 | – |
| P-null|d365|phi0.3|mcar | M0 | 200 | 0.100 | 0.021 | inconclusive | 0.100 | – |
| P-null|d365|phi0.6|none | M0 | 200 | 0.095 | 0.021 | inconclusive | 0.095 | – |
| P-null|d365|phi0.6|mcar | M0 | 200 | 0.095 | 0.021 | inconclusive | 0.095 | – |
| P-null|d30|phi0.3|none | M0 | 200 | 0.000 | 0.000 | pass | 0.000 | – |
| P-null|d90|phi0.3|none | M0 | 200 | 0.060 | 0.017 | pass | 0.060 | – |
| P-effect|d60|phi0.3|none | M0 | 200 | 0.043 | 0.011 | pass | 0.090 | 0.515 |
| P-effect|d60|phi0.6|none | M0 | 200 | 0.035 | 0.008 | pass | 0.100 | 0.703 |
| P-effect|d120|phi0.3|none | M0 | 200 | 0.066 | 0.012 | pass | 0.150 | 0.797 |
| P-effect|d120|phi0.6|none | M0 | 200 | 0.042 | 0.008 | pass | 0.125 | 0.958 |
| P-effect|d365|phi0.3|none | M0 | 200 | 0.050 | 0.009 | pass | 0.145 | 1.000 |
| P-effect|d365|phi0.6|none | M0 | 200 | 0.041 | 0.008 | pass | 0.110 | 1.000 |
| P-null|d60|phi0.3|none | M1 | 200 | 0.100 | 0.021 | inconclusive | 0.100 | – |
| P-null|d60|phi0.3|mcar | M1 | 200 | 0.020 | 0.010 | pass | 0.020 | – |
| P-null|d60|phi0.6|none | M1 | 200 | 0.085 | 0.020 | inconclusive | 0.085 | – |
| P-null|d60|phi0.6|mcar | M1 | 200 | 0.055 | 0.016 | pass | 0.055 | – |
| P-null|d120|phi0.3|none | M1 | 200 | 0.120 | 0.023 | inconclusive | 0.120 | – |
| P-null|d120|phi0.3|mcar | M1 | 200 | 0.085 | 0.020 | inconclusive | 0.085 | – |
| P-null|d120|phi0.6|none | M1 | 200 | 0.135 | 0.024 | inconclusive | 0.135 | – |
| P-null|d120|phi0.6|mcar | M1 | 200 | 0.100 | 0.021 | inconclusive | 0.100 | – |
| P-null|d365|phi0.3|none | M1 | 200 | 0.130 | 0.024 | inconclusive | 0.130 | – |
| P-null|d365|phi0.3|mcar | M1 | 200 | 0.100 | 0.021 | inconclusive | 0.100 | – |
| P-null|d365|phi0.6|none | M1 | 200 | 0.095 | 0.021 | inconclusive | 0.095 | – |
| P-null|d365|phi0.6|mcar | M1 | 200 | 0.090 | 0.020 | inconclusive | 0.090 | – |
| P-null|d30|phi0.3|none | M1 | 200 | 0.000 | 0.000 | pass | 0.000 | – |
| P-null|d90|phi0.3|none | M1 | 200 | 0.100 | 0.021 | inconclusive | 0.100 | – |
| P-effect|d60|phi0.3|none | M1 | 200 | 0.041 | 0.010 | pass | 0.085 | 0.448 |
| P-effect|d60|phi0.6|none | M1 | 200 | 0.032 | 0.009 | pass | 0.075 | 0.632 |
| P-effect|d120|phi0.3|none | M1 | 200 | 0.063 | 0.013 | pass | 0.130 | 0.762 |
| P-effect|d120|phi0.6|none | M1 | 200 | 0.047 | 0.008 | pass | 0.135 | 0.925 |
| P-effect|d365|phi0.3|none | M1 | 200 | 0.042 | 0.008 | pass | 0.120 | 0.998 |
| P-effect|d365|phi0.6|none | M1 | 200 | 0.045 | 0.009 | pass | 0.125 | 1.000 |
| P-null|d60|phi0.3|none | M2 | 200 | 0.100 | 0.021 | inconclusive | 0.100 | – |
| P-null|d60|phi0.3|mcar | M2 | 200 | 0.035 | 0.013 | pass | 0.035 | – |
| P-null|d60|phi0.6|none | M2 | 200 | 0.070 | 0.018 | inconclusive | 0.070 | – |
| P-null|d60|phi0.6|mcar | M2 | 200 | 0.055 | 0.016 | pass | 0.055 | – |
| P-null|d120|phi0.3|none | M2 | 200 | 0.120 | 0.023 | inconclusive | 0.120 | – |
| P-null|d120|phi0.3|mcar | M2 | 200 | 0.075 | 0.019 | inconclusive | 0.075 | – |
| P-null|d120|phi0.6|none | M2 | 200 | 0.115 | 0.023 | inconclusive | 0.115 | – |
| P-null|d120|phi0.6|mcar | M2 | 200 | 0.075 | 0.019 | inconclusive | 0.075 | – |
| P-null|d365|phi0.3|none | M2 | 200 | 0.140 | 0.025 | inconclusive | 0.140 | – |
| P-null|d365|phi0.3|mcar | M2 | 200 | 0.100 | 0.021 | inconclusive | 0.100 | – |
| P-null|d365|phi0.6|none | M2 | 200 | 0.120 | 0.023 | inconclusive | 0.120 | – |
| P-null|d365|phi0.6|mcar | M2 | 200 | 0.085 | 0.020 | inconclusive | 0.085 | – |
| P-null|d30|phi0.3|none | M2 | 200 | 0.000 | 0.000 | pass | 0.000 | – |
| P-null|d90|phi0.3|none | M2 | 200 | 0.100 | 0.021 | inconclusive | 0.100 | – |
| P-effect|d60|phi0.3|none | M2 | 200 | 0.038 | 0.010 | pass | 0.080 | 0.420 |
| P-effect|d60|phi0.6|none | M2 | 200 | 0.032 | 0.009 | pass | 0.070 | 0.583 |
| P-effect|d120|phi0.3|none | M2 | 200 | 0.062 | 0.012 | pass | 0.135 | 0.748 |
| P-effect|d120|phi0.6|none | M2 | 200 | 0.044 | 0.008 | pass | 0.130 | 0.932 |
| P-effect|d365|phi0.3|none | M2 | 200 | 0.045 | 0.008 | pass | 0.130 | 0.998 |
| P-effect|d365|phi0.6|none | M2 | 200 | 0.043 | 0.008 | pass | 0.125 | 1.000 |
| P-null|d60|phi0.3|none | OLS | 200 | 0.165 | 0.026 | fail | 0.165 | – |
| P-null|d60|phi0.3|mcar | OLS | 200 | 0.030 | 0.012 | pass | 0.030 | – |
| P-null|d60|phi0.6|none | OLS | 200 | 0.135 | 0.024 | inconclusive | 0.135 | – |
| P-null|d60|phi0.6|mcar | OLS | 200 | 0.080 | 0.019 | inconclusive | 0.080 | – |
| P-null|d120|phi0.3|none | OLS | 200 | 0.185 | 0.028 | fail | 0.185 | – |
| P-null|d120|phi0.3|mcar | OLS | 200 | 0.115 | 0.023 | inconclusive | 0.115 | – |
| P-null|d120|phi0.6|none | OLS | 200 | 0.295 | 0.032 | fail | 0.295 | – |
| P-null|d120|phi0.6|mcar | OLS | 200 | 0.135 | 0.024 | inconclusive | 0.135 | – |
| P-null|d365|phi0.3|none | OLS | 200 | 0.200 | 0.028 | fail | 0.200 | – |
| P-null|d365|phi0.3|mcar | OLS | 200 | 0.120 | 0.023 | inconclusive | 0.120 | – |
| P-null|d365|phi0.6|none | OLS | 200 | 0.180 | 0.027 | fail | 0.180 | – |
| P-null|d365|phi0.6|mcar | OLS | 200 | 0.165 | 0.026 | fail | 0.165 | – |
| P-null|d30|phi0.3|none | OLS | 200 | 0.000 | 0.000 | pass | 0.000 | – |
| P-null|d90|phi0.3|none | OLS | 200 | 0.145 | 0.025 | inconclusive | 0.145 | – |
| P-effect|d60|phi0.3|none | OLS | 200 | 0.066 | 0.013 | pass | 0.140 | 0.472 |
| P-effect|d60|phi0.6|none | OLS | 200 | 0.075 | 0.014 | inconclusive | 0.145 | 0.477 |
| P-effect|d120|phi0.3|none | OLS | 200 | 0.069 | 0.013 | pass | 0.150 | 0.770 |
| P-effect|d120|phi0.6|none | OLS | 200 | 0.091 | 0.013 | inconclusive | 0.220 | 0.762 |
| P-effect|d365|phi0.3|none | OLS | 200 | 0.058 | 0.009 | pass | 0.170 | 0.998 |
| P-effect|d365|phi0.6|none | OLS | 200 | 0.073 | 0.010 | pass | 0.205 | 1.000 |

#### Tier P, every method and domain

| Cell | Method | Domain | truth | m/reps | refusal | rej .05 | rej .10 | power .05 | cov 95 | cov 90 | bias (MCSE) | rel. bias | std. bias | emp. SE | mean SE | RMSE | verdicts |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| P-null|d60|phi0.3|none | M0 | reaction | 0.00 | 198/200 | 0.010 | 0.056 | 0.131 | – | 0.929 | 0.864 | -0.001 (0.010) | – | -0.004 | 0.145 | 0.134 | 0.145 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | M0 | attention | 0.00 | 198/200 | 0.010 | 0.061 | 0.141 | – | 0.929 | 0.859 | 0.002 (0.010) | – | 0.012 | 0.145 | 0.133 | 0.144 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | M0 | working_memory | 0.00 | 193/200 | 0.035 | 0.073 | 0.119 | – | 0.917 | 0.881 | -0.002 (0.010) | – | -0.011 | 0.138 | 0.133 | 0.138 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | M0 | processing_speed | 0.00 | 196/200 | 0.020 | 0.031 | 0.117 | – | 0.964 | 0.883 | -0.001 (0.010) | – | -0.006 | 0.146 | 0.134 | 0.145 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | M1 | reaction | 0.00 | 198/200 | 0.010 | 0.045 | 0.121 | – | 0.949 | 0.869 | -0.003 (0.011) | – | -0.023 | 0.150 | 0.141 | 0.150 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | M1 | attention | 0.00 | 199/200 | 0.005 | 0.060 | 0.121 | – | 0.935 | 0.869 | 0.002 (0.010) | – | 0.011 | 0.147 | 0.139 | 0.146 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | M1 | working_memory | 0.00 | 196/200 | 0.020 | 0.051 | 0.122 | – | 0.949 | 0.872 | 0.001 (0.010) | – | 0.004 | 0.144 | 0.140 | 0.144 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | M1 | processing_speed | 0.00 | 199/200 | 0.005 | 0.030 | 0.085 | – | 0.965 | 0.915 | 0.002 (0.010) | – | 0.011 | 0.146 | 0.139 | 0.146 | rej05:pass rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | M2 | reaction | 0.00 | 196/200 | 0.020 | 0.041 | 0.107 | – | 0.954 | 0.888 | -0.009 (0.011) | – | -0.059 | 0.154 | 0.143 | 0.153 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | M2 | attention | 0.00 | 199/200 | 0.005 | 0.050 | 0.111 | – | 0.950 | 0.889 | 0.002 (0.011) | – | 0.015 | 0.148 | 0.141 | 0.148 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | M2 | working_memory | 0.00 | 195/200 | 0.025 | 0.062 | 0.123 | – | 0.928 | 0.877 | -0.003 (0.011) | – | -0.022 | 0.147 | 0.142 | 0.146 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | M2 | processing_speed | 0.00 | 199/200 | 0.005 | 0.030 | 0.085 | – | 0.970 | 0.915 | -0.002 (0.011) | – | -0.015 | 0.150 | 0.142 | 0.149 | rej05:pass rej10:inconclusive cov95:pass cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | OLS | reaction | 0.00 | 200/200 | 0.000 | 0.060 | 0.145 | – | 0.940 | 0.855 | 0.001 (0.011) | – | 0.009 | 0.158 | 0.142 | 0.157 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.095 | 0.140 | – | 0.905 | 0.860 | 0.007 (0.011) | – | 0.044 | 0.156 | 0.142 | 0.156 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | OLS | working_memory | 0.00 | 200/200 | 0.000 | 0.085 | 0.135 | – | 0.915 | 0.865 | 0.001 (0.011) | – | 0.006 | 0.155 | 0.142 | 0.155 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.085 | 0.135 | – | 0.915 | 0.865 | 0.004 (0.011) | – | 0.027 | 0.157 | 0.142 | 0.157 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|mcar | M0 | reaction | 0.00 | 109/200 | 0.455 | 0.046 | 0.092 | – | 0.945 | 0.908 | -0.000 (0.019) | – | -0.001 | 0.203 | 0.177 | 0.202 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.3|mcar | M0 | attention | 0.00 | 111/200 | 0.445 | 0.036 | 0.135 | – | 0.964 | 0.838 | -0.017 (0.019) | – | -0.085 | 0.199 | 0.175 | 0.199 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.3|mcar | M0 | working_memory | 0.00 | 112/200 | 0.440 | 0.045 | 0.134 | – | 0.955 | 0.866 | 0.009 (0.018) | – | 0.045 | 0.194 | 0.178 | 0.193 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.3|mcar | M0 | processing_speed | 0.00 | 113/200 | 0.435 | 0.044 | 0.071 | – | 0.956 | 0.920 | -0.025 (0.018) | – | -0.135 | 0.186 | 0.176 | 0.187 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.3|mcar | M1 | reaction | 0.00 | 105/200 | 0.475 | 0.019 | 0.076 | – | 0.981 | 0.924 | -0.011 (0.021) | – | -0.054 | 0.211 | 0.194 | 0.210 | rej05:inconclusive rej10:inconclusive cov95:pass cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.3|mcar | M1 | attention | 0.00 | 105/200 | 0.475 | 0.048 | 0.105 | – | 0.952 | 0.895 | -0.042 (0.021) | – | -0.196 | 0.216 | 0.190 | 0.220 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.3|mcar | M1 | working_memory | 0.00 | 107/200 | 0.465 | 0.037 | 0.093 | – | 0.963 | 0.907 | -0.016 (0.019) | – | -0.079 | 0.200 | 0.192 | 0.200 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.3|mcar | M1 | processing_speed | 0.00 | 105/200 | 0.475 | 0.010 | 0.057 | – | 0.981 | 0.943 | -0.035 (0.019) | – | -0.181 | 0.193 | 0.190 | 0.196 | rej05:pass rej10:pass cov95:pass cov90:pass bias:inconclusive |
| P-null|d60|phi0.3|mcar | M2 | reaction | 0.00 | 99/200 | 0.505 | 0.020 | 0.061 | – | 0.980 | 0.939 | -0.021 (0.021) | – | -0.105 | 0.204 | 0.199 | 0.204 | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d60|phi0.3|mcar | M2 | attention | 0.00 | 100/200 | 0.500 | 0.070 | 0.070 | – | 0.930 | 0.930 | -0.048 (0.023) | – | -0.207 | 0.231 | 0.196 | 0.235 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.3|mcar | M2 | working_memory | 0.00 | 104/200 | 0.480 | 0.058 | 0.115 | – | 0.933 | 0.875 | 0.002 (0.022) | – | 0.010 | 0.229 | 0.195 | 0.228 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.3|mcar | M2 | processing_speed | 0.00 | 102/200 | 0.490 | 0.029 | 0.069 | – | 0.971 | 0.931 | -0.023 (0.020) | – | -0.112 | 0.207 | 0.196 | 0.207 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.3|mcar | OLS | reaction | 0.00 | 115/200 | 0.425 | 0.078 | 0.157 | – | 0.922 | 0.843 | -0.017 (0.020) | – | -0.080 | 0.215 | 0.200 | 0.215 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.3|mcar | OLS | attention | 0.00 | 115/200 | 0.425 | 0.035 | 0.130 | – | 0.965 | 0.870 | -0.030 (0.020) | – | -0.142 | 0.211 | 0.198 | 0.212 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.3|mcar | OLS | working_memory | 0.00 | 115/200 | 0.425 | 0.061 | 0.139 | – | 0.939 | 0.861 | -0.005 (0.019) | – | -0.025 | 0.209 | 0.200 | 0.208 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.3|mcar | OLS | processing_speed | 0.00 | 115/200 | 0.425 | 0.009 | 0.043 | – | 0.991 | 0.957 | -0.029 (0.017) | – | -0.157 | 0.187 | 0.202 | 0.189 | rej05:pass rej10:pass cov95:pass cov90:pass bias:inconclusive |
| P-null|d60|phi0.6|none | M0 | reaction | 0.00 | 200/200 | 0.000 | 0.050 | 0.080 | – | 0.950 | 0.920 | 0.000 (0.008) | – | 0.003 | 0.108 | 0.110 | 0.108 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.6|none | M0 | attention | 0.00 | 197/200 | 0.015 | 0.036 | 0.071 | – | 0.959 | 0.929 | 0.000 (0.007) | – | 0.002 | 0.101 | 0.109 | 0.100 | rej05:inconclusive rej10:pass cov95:inconclusive cov90:pass bias:pass |
| P-null|d60|phi0.6|none | M0 | working_memory | 0.00 | 196/200 | 0.020 | 0.046 | 0.102 | – | 0.949 | 0.893 | -0.001 (0.008) | – | -0.008 | 0.114 | 0.110 | 0.114 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.6|none | M0 | processing_speed | 0.00 | 196/200 | 0.020 | 0.041 | 0.077 | – | 0.954 | 0.923 | 0.005 (0.008) | – | 0.046 | 0.107 | 0.109 | 0.107 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.6|none | M1 | reaction | 0.00 | 199/200 | 0.005 | 0.050 | 0.095 | – | 0.945 | 0.905 | 0.003 (0.008) | – | 0.023 | 0.116 | 0.116 | 0.116 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.6|none | M1 | attention | 0.00 | 193/200 | 0.035 | 0.036 | 0.062 | – | 0.964 | 0.933 | -0.005 (0.008) | – | -0.043 | 0.107 | 0.115 | 0.107 | rej05:inconclusive rej10:pass cov95:inconclusive cov90:pass bias:pass |
| P-null|d60|phi0.6|none | M1 | working_memory | 0.00 | 193/200 | 0.035 | 0.047 | 0.093 | – | 0.953 | 0.907 | 0.001 (0.009) | – | 0.011 | 0.121 | 0.116 | 0.121 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.6|none | M1 | processing_speed | 0.00 | 196/200 | 0.020 | 0.046 | 0.077 | – | 0.949 | 0.918 | 0.004 (0.008) | – | 0.032 | 0.115 | 0.115 | 0.115 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.6|none | M2 | reaction | 0.00 | 199/200 | 0.005 | 0.060 | 0.106 | – | 0.940 | 0.894 | 0.002 (0.009) | – | 0.015 | 0.120 | 0.118 | 0.120 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.6|none | M2 | attention | 0.00 | 193/200 | 0.035 | 0.041 | 0.083 | – | 0.959 | 0.917 | -0.003 (0.008) | – | -0.024 | 0.112 | 0.117 | 0.112 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.6|none | M2 | working_memory | 0.00 | 194/200 | 0.030 | 0.057 | 0.108 | – | 0.943 | 0.887 | 0.003 (0.009) | – | 0.024 | 0.123 | 0.118 | 0.123 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.6|none | M2 | processing_speed | 0.00 | 196/200 | 0.020 | 0.051 | 0.092 | – | 0.949 | 0.908 | 0.006 (0.008) | – | 0.050 | 0.117 | 0.118 | 0.117 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.6|none | OLS | reaction | 0.00 | 200/200 | 0.000 | 0.105 | 0.165 | – | 0.895 | 0.835 | 0.014 (0.012) | – | 0.079 | 0.171 | 0.142 | 0.171 | rej05:fail rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.6|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.060 | 0.125 | – | 0.940 | 0.875 | 0.001 (0.011) | – | 0.008 | 0.150 | 0.139 | 0.150 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.6|none | OLS | working_memory | 0.00 | 200/200 | 0.000 | 0.075 | 0.120 | – | 0.925 | 0.880 | 0.005 (0.011) | – | 0.033 | 0.156 | 0.140 | 0.156 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.6|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.080 | 0.165 | – | 0.920 | 0.835 | -0.001 (0.012) | – | -0.003 | 0.173 | 0.141 | 0.172 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d60|phi0.6|mcar | M0 | reaction | 0.00 | 105/200 | 0.475 | 0.057 | 0.105 | – | 0.943 | 0.876 | -0.017 (0.017) | – | -0.097 | 0.170 | 0.155 | 0.170 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.6|mcar | M0 | attention | 0.00 | 107/200 | 0.465 | 0.028 | 0.084 | – | 0.963 | 0.916 | 0.010 (0.016) | – | 0.060 | 0.168 | 0.161 | 0.168 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.6|mcar | M0 | working_memory | 0.00 | 104/200 | 0.480 | 0.077 | 0.115 | – | 0.923 | 0.875 | 0.034 (0.016) | – | 0.202 | 0.166 | 0.160 | 0.168 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.6|mcar | M0 | processing_speed | 0.00 | 106/200 | 0.470 | 0.019 | 0.085 | – | 0.972 | 0.915 | 0.020 (0.015) | – | 0.123 | 0.159 | 0.156 | 0.159 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.6|mcar | M1 | reaction | 0.00 | 101/200 | 0.495 | 0.059 | 0.119 | – | 0.941 | 0.881 | -0.030 (0.018) | – | -0.164 | 0.180 | 0.170 | 0.181 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.6|mcar | M1 | attention | 0.00 | 104/200 | 0.480 | 0.048 | 0.087 | – | 0.952 | 0.913 | 0.015 (0.020) | – | 0.074 | 0.205 | 0.174 | 0.205 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.6|mcar | M1 | working_memory | 0.00 | 102/200 | 0.490 | 0.059 | 0.118 | – | 0.931 | 0.882 | 0.019 (0.018) | – | 0.100 | 0.186 | 0.172 | 0.186 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.6|mcar | M1 | processing_speed | 0.00 | 97/200 | 0.515 | 0.052 | 0.093 | – | 0.948 | 0.907 | 0.010 (0.018) | – | 0.054 | 0.180 | 0.167 | 0.180 | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d60|phi0.6|mcar | M2 | reaction | 0.00 | 94/200 | 0.530 | 0.064 | 0.128 | – | 0.936 | 0.872 | -0.040 (0.022) | – | -0.191 | 0.211 | 0.174 | 0.214 | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d60|phi0.6|mcar | M2 | attention | 0.00 | 102/200 | 0.490 | 0.039 | 0.108 | – | 0.961 | 0.892 | 0.020 (0.022) | – | 0.089 | 0.222 | 0.177 | 0.222 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.6|mcar | M2 | working_memory | 0.00 | 97/200 | 0.515 | 0.041 | 0.124 | – | 0.948 | 0.876 | 0.009 (0.020) | – | 0.045 | 0.198 | 0.179 | 0.197 | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d60|phi0.6|mcar | M2 | processing_speed | 0.00 | 96/200 | 0.520 | 0.052 | 0.073 | – | 0.938 | 0.927 | 0.000 (0.019) | – | 0.003 | 0.187 | 0.173 | 0.186 | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d60|phi0.6|mcar | OLS | reaction | 0.00 | 108/200 | 0.460 | 0.074 | 0.130 | – | 0.926 | 0.870 | -0.024 (0.021) | – | -0.109 | 0.217 | 0.191 | 0.217 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.6|mcar | OLS | attention | 0.00 | 108/200 | 0.460 | 0.065 | 0.148 | – | 0.935 | 0.852 | 0.009 (0.022) | – | 0.041 | 0.224 | 0.196 | 0.224 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.6|mcar | OLS | working_memory | 0.00 | 108/200 | 0.460 | 0.056 | 0.176 | – | 0.944 | 0.824 | 0.018 (0.021) | – | 0.082 | 0.216 | 0.197 | 0.216 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d60|phi0.6|mcar | OLS | processing_speed | 0.00 | 108/200 | 0.460 | 0.065 | 0.157 | – | 0.935 | 0.843 | 0.008 (0.020) | – | 0.038 | 0.205 | 0.189 | 0.204 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.3|none | M0 | reaction | 0.00 | 200/200 | 0.000 | 0.045 | 0.090 | – | 0.950 | 0.910 | -0.004 (0.007) | – | -0.042 | 0.095 | 0.094 | 0.095 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|none | M0 | attention | 0.00 | 200/200 | 0.000 | 0.045 | 0.095 | – | 0.955 | 0.895 | -0.002 (0.007) | – | -0.015 | 0.099 | 0.094 | 0.098 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|none | M0 | working_memory | 0.00 | 199/200 | 0.005 | 0.070 | 0.121 | – | 0.930 | 0.879 | -0.010 (0.007) | – | -0.095 | 0.105 | 0.094 | 0.105 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.3|none | M0 | processing_speed | 0.00 | 200/200 | 0.000 | 0.055 | 0.110 | – | 0.945 | 0.890 | 0.004 (0.007) | – | 0.046 | 0.094 | 0.093 | 0.094 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|none | M1 | reaction | 0.00 | 200/200 | 0.000 | 0.060 | 0.090 | – | 0.940 | 0.905 | -0.002 (0.007) | – | -0.017 | 0.099 | 0.098 | 0.099 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|none | M1 | attention | 0.00 | 199/200 | 0.005 | 0.060 | 0.121 | – | 0.940 | 0.874 | -0.002 (0.007) | – | -0.022 | 0.105 | 0.097 | 0.105 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|none | M1 | working_memory | 0.00 | 199/200 | 0.005 | 0.070 | 0.126 | – | 0.930 | 0.869 | -0.010 (0.008) | – | -0.090 | 0.111 | 0.097 | 0.111 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.3|none | M1 | processing_speed | 0.00 | 200/200 | 0.000 | 0.045 | 0.115 | – | 0.950 | 0.880 | 0.003 (0.007) | – | 0.035 | 0.100 | 0.097 | 0.099 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|none | M2 | reaction | 0.00 | 200/200 | 0.000 | 0.065 | 0.100 | – | 0.935 | 0.895 | 0.000 (0.007) | – | 0.004 | 0.100 | 0.099 | 0.100 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|none | M2 | attention | 0.00 | 199/200 | 0.005 | 0.065 | 0.111 | – | 0.930 | 0.889 | -0.003 (0.008) | – | -0.024 | 0.107 | 0.098 | 0.107 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|none | M2 | working_memory | 0.00 | 199/200 | 0.005 | 0.060 | 0.131 | – | 0.925 | 0.864 | -0.009 (0.008) | – | -0.084 | 0.112 | 0.098 | 0.112 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.3|none | M2 | processing_speed | 0.00 | 200/200 | 0.000 | 0.060 | 0.100 | – | 0.940 | 0.895 | 0.003 (0.007) | – | 0.026 | 0.100 | 0.097 | 0.099 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|none | OLS | reaction | 0.00 | 200/200 | 0.000 | 0.075 | 0.115 | – | 0.925 | 0.885 | -0.005 (0.007) | – | -0.048 | 0.104 | 0.099 | 0.104 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.110 | 0.140 | – | 0.890 | 0.860 | -0.001 (0.008) | – | -0.012 | 0.112 | 0.098 | 0.112 | rej05:fail rej10:inconclusive cov95:fail cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|none | OLS | working_memory | 0.00 | 200/200 | 0.000 | 0.095 | 0.155 | – | 0.905 | 0.845 | -0.012 (0.008) | – | -0.101 | 0.115 | 0.098 | 0.115 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.3|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.070 | 0.130 | – | 0.930 | 0.870 | 0.002 (0.008) | – | 0.018 | 0.108 | 0.098 | 0.108 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|mcar | M0 | reaction | 0.00 | 199/200 | 0.005 | 0.050 | 0.116 | – | 0.950 | 0.884 | -0.000 (0.010) | – | -0.000 | 0.140 | 0.134 | 0.140 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|mcar | M0 | attention | 0.00 | 200/200 | 0.000 | 0.050 | 0.120 | – | 0.940 | 0.880 | -0.014 (0.010) | – | -0.099 | 0.139 | 0.133 | 0.140 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.3|mcar | M0 | working_memory | 0.00 | 198/200 | 0.010 | 0.045 | 0.116 | – | 0.944 | 0.874 | 0.002 (0.010) | – | 0.016 | 0.143 | 0.134 | 0.143 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|mcar | M0 | processing_speed | 0.00 | 195/200 | 0.025 | 0.056 | 0.138 | – | 0.933 | 0.862 | -0.010 (0.011) | – | -0.068 | 0.151 | 0.134 | 0.151 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.3|mcar | M1 | reaction | 0.00 | 197/200 | 0.015 | 0.036 | 0.102 | – | 0.964 | 0.893 | 0.007 (0.011) | – | 0.050 | 0.148 | 0.141 | 0.148 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|mcar | M1 | attention | 0.00 | 198/200 | 0.010 | 0.051 | 0.106 | – | 0.949 | 0.889 | -0.015 (0.011) | – | -0.103 | 0.150 | 0.139 | 0.150 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.3|mcar | M1 | working_memory | 0.00 | 197/200 | 0.015 | 0.041 | 0.122 | – | 0.954 | 0.878 | -0.002 (0.011) | – | -0.012 | 0.148 | 0.140 | 0.148 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|mcar | M1 | processing_speed | 0.00 | 197/200 | 0.015 | 0.056 | 0.127 | – | 0.944 | 0.868 | -0.008 (0.011) | – | -0.051 | 0.159 | 0.141 | 0.159 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|mcar | M2 | reaction | 0.00 | 196/200 | 0.020 | 0.041 | 0.077 | – | 0.959 | 0.923 | 0.007 (0.010) | – | 0.047 | 0.145 | 0.143 | 0.145 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|mcar | M2 | attention | 0.00 | 198/200 | 0.010 | 0.061 | 0.096 | – | 0.939 | 0.904 | -0.014 (0.011) | – | -0.091 | 0.153 | 0.142 | 0.154 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.3|mcar | M2 | working_memory | 0.00 | 198/200 | 0.010 | 0.030 | 0.106 | – | 0.965 | 0.894 | 0.000 (0.011) | – | 0.002 | 0.149 | 0.142 | 0.148 | rej05:pass rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|mcar | M2 | processing_speed | 0.00 | 197/200 | 0.015 | 0.056 | 0.107 | – | 0.939 | 0.888 | -0.011 (0.011) | – | -0.068 | 0.161 | 0.143 | 0.161 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.3|mcar | OLS | reaction | 0.00 | 200/200 | 0.000 | 0.060 | 0.115 | – | 0.940 | 0.885 | 0.007 (0.011) | – | 0.047 | 0.154 | 0.144 | 0.154 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|mcar | OLS | attention | 0.00 | 200/200 | 0.000 | 0.060 | 0.085 | – | 0.940 | 0.915 | -0.017 (0.011) | – | -0.114 | 0.150 | 0.143 | 0.150 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.3|mcar | OLS | working_memory | 0.00 | 200/200 | 0.000 | 0.050 | 0.115 | – | 0.950 | 0.885 | -0.007 (0.010) | – | -0.052 | 0.144 | 0.144 | 0.144 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.3|mcar | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.075 | 0.165 | – | 0.925 | 0.835 | -0.006 (0.011) | – | -0.036 | 0.163 | 0.144 | 0.162 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|none | M0 | reaction | 0.00 | 200/200 | 0.000 | 0.065 | 0.100 | – | 0.930 | 0.900 | 0.001 (0.006) | – | 0.015 | 0.078 | 0.075 | 0.078 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|none | M0 | attention | 0.00 | 199/200 | 0.005 | 0.055 | 0.111 | – | 0.940 | 0.879 | -0.004 (0.006) | – | -0.043 | 0.082 | 0.076 | 0.081 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|none | M0 | working_memory | 0.00 | 200/200 | 0.000 | 0.055 | 0.090 | – | 0.945 | 0.895 | -0.001 (0.006) | – | -0.007 | 0.083 | 0.075 | 0.083 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|none | M0 | processing_speed | 0.00 | 200/200 | 0.000 | 0.025 | 0.110 | – | 0.965 | 0.875 | -0.002 (0.006) | – | -0.021 | 0.081 | 0.075 | 0.081 | rej05:pass rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|none | M1 | reaction | 0.00 | 200/200 | 0.000 | 0.040 | 0.085 | – | 0.960 | 0.915 | -0.000 (0.006) | – | -0.005 | 0.080 | 0.078 | 0.080 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|none | M1 | attention | 0.00 | 199/200 | 0.005 | 0.075 | 0.126 | – | 0.920 | 0.874 | -0.004 (0.006) | – | -0.047 | 0.086 | 0.079 | 0.086 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|none | M1 | working_memory | 0.00 | 200/200 | 0.000 | 0.075 | 0.120 | – | 0.925 | 0.875 | 0.000 (0.006) | – | 0.005 | 0.086 | 0.078 | 0.086 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|none | M1 | processing_speed | 0.00 | 200/200 | 0.000 | 0.020 | 0.105 | – | 0.965 | 0.895 | -0.006 (0.006) | – | -0.070 | 0.083 | 0.078 | 0.083 | rej05:pass rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.6|none | M2 | reaction | 0.00 | 200/200 | 0.000 | 0.045 | 0.085 | – | 0.955 | 0.900 | -0.002 (0.006) | – | -0.021 | 0.081 | 0.079 | 0.081 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|none | M2 | attention | 0.00 | 199/200 | 0.005 | 0.070 | 0.146 | – | 0.925 | 0.854 | -0.004 (0.006) | – | -0.046 | 0.088 | 0.080 | 0.088 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|none | M2 | working_memory | 0.00 | 200/200 | 0.000 | 0.065 | 0.125 | – | 0.935 | 0.875 | 0.000 (0.006) | – | 0.005 | 0.086 | 0.079 | 0.086 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|none | M2 | processing_speed | 0.00 | 200/200 | 0.000 | 0.035 | 0.095 | – | 0.965 | 0.895 | -0.006 (0.006) | – | -0.069 | 0.084 | 0.079 | 0.084 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.6|none | OLS | reaction | 0.00 | 200/200 | 0.000 | 0.105 | 0.175 | – | 0.895 | 0.825 | 0.012 (0.008) | – | 0.101 | 0.118 | 0.096 | 0.118 | rej05:fail rej10:fail cov95:inconclusive cov90:fail bias:inconclusive |
| P-null|d120|phi0.6|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.120 | 0.170 | – | 0.880 | 0.830 | -0.005 (0.009) | – | -0.041 | 0.124 | 0.098 | 0.124 | rej05:fail rej10:fail cov95:fail cov90:fail bias:pass |
| P-null|d120|phi0.6|none | OLS | working_memory | 0.00 | 200/200 | 0.000 | 0.105 | 0.190 | – | 0.895 | 0.810 | 0.010 (0.008) | – | 0.084 | 0.119 | 0.097 | 0.119 | rej05:fail rej10:fail cov95:inconclusive cov90:fail bias:inconclusive |
| P-null|d120|phi0.6|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.125 | 0.190 | – | 0.875 | 0.810 | -0.006 (0.008) | – | -0.052 | 0.117 | 0.097 | 0.117 | rej05:fail rej10:fail cov95:fail cov90:fail bias:pass |
| P-null|d120|phi0.6|mcar | M0 | reaction | 0.00 | 197/200 | 0.015 | 0.046 | 0.117 | – | 0.949 | 0.873 | 0.000 (0.009) | – | 0.001 | 0.126 | 0.114 | 0.126 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|mcar | M0 | attention | 0.00 | 197/200 | 0.015 | 0.036 | 0.091 | – | 0.964 | 0.909 | -0.017 (0.008) | – | -0.152 | 0.115 | 0.115 | 0.116 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.6|mcar | M0 | working_memory | 0.00 | 197/200 | 0.015 | 0.056 | 0.091 | – | 0.944 | 0.909 | -0.008 (0.008) | – | -0.064 | 0.119 | 0.114 | 0.119 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.6|mcar | M0 | processing_speed | 0.00 | 196/200 | 0.020 | 0.046 | 0.082 | – | 0.949 | 0.913 | 0.016 (0.008) | – | 0.132 | 0.118 | 0.115 | 0.119 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.6|mcar | M1 | reaction | 0.00 | 195/200 | 0.025 | 0.067 | 0.123 | – | 0.933 | 0.877 | 0.001 (0.010) | – | 0.005 | 0.136 | 0.121 | 0.135 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|mcar | M1 | attention | 0.00 | 198/200 | 0.010 | 0.045 | 0.086 | – | 0.949 | 0.914 | -0.018 (0.009) | – | -0.142 | 0.124 | 0.120 | 0.124 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.6|mcar | M1 | working_memory | 0.00 | 195/200 | 0.025 | 0.051 | 0.108 | – | 0.933 | 0.892 | -0.009 (0.009) | – | -0.069 | 0.127 | 0.120 | 0.127 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.6|mcar | M1 | processing_speed | 0.00 | 196/200 | 0.020 | 0.051 | 0.087 | – | 0.944 | 0.913 | 0.014 (0.009) | – | 0.112 | 0.123 | 0.122 | 0.124 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.6|mcar | M2 | reaction | 0.00 | 196/200 | 0.020 | 0.051 | 0.107 | – | 0.949 | 0.878 | -0.001 (0.010) | – | -0.008 | 0.138 | 0.124 | 0.137 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|mcar | M2 | attention | 0.00 | 194/200 | 0.030 | 0.036 | 0.082 | – | 0.959 | 0.918 | -0.018 (0.009) | – | -0.147 | 0.122 | 0.123 | 0.123 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.6|mcar | M2 | working_memory | 0.00 | 198/200 | 0.010 | 0.051 | 0.096 | – | 0.949 | 0.904 | -0.012 (0.009) | – | -0.095 | 0.128 | 0.123 | 0.129 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.6|mcar | M2 | processing_speed | 0.00 | 197/200 | 0.015 | 0.046 | 0.081 | – | 0.954 | 0.914 | 0.019 (0.009) | – | 0.148 | 0.128 | 0.124 | 0.129 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.6|mcar | OLS | reaction | 0.00 | 200/200 | 0.000 | 0.060 | 0.135 | – | 0.940 | 0.865 | 0.007 (0.011) | – | 0.047 | 0.156 | 0.141 | 0.155 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|mcar | OLS | attention | 0.00 | 200/200 | 0.000 | 0.085 | 0.135 | – | 0.915 | 0.865 | -0.018 (0.011) | – | -0.117 | 0.153 | 0.140 | 0.153 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d120|phi0.6|mcar | OLS | working_memory | 0.00 | 200/200 | 0.000 | 0.075 | 0.105 | – | 0.925 | 0.895 | -0.000 (0.010) | – | -0.002 | 0.141 | 0.139 | 0.141 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d120|phi0.6|mcar | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.060 | 0.115 | – | 0.940 | 0.885 | 0.014 (0.011) | – | 0.096 | 0.149 | 0.139 | 0.149 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|none | M0 | reaction | 0.00 | 200/200 | 0.000 | 0.055 | 0.105 | – | 0.940 | 0.895 | -0.000 (0.004) | – | -0.001 | 0.056 | 0.054 | 0.055 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.3|none | M0 | attention | 0.00 | 200/200 | 0.000 | 0.035 | 0.085 | – | 0.965 | 0.910 | 0.006 (0.004) | – | 0.123 | 0.051 | 0.054 | 0.052 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|none | M0 | working_memory | 0.00 | 200/200 | 0.000 | 0.055 | 0.085 | – | 0.940 | 0.910 | 0.006 (0.004) | – | 0.113 | 0.054 | 0.054 | 0.054 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|none | M0 | processing_speed | 0.00 | 200/200 | 0.000 | 0.065 | 0.105 | – | 0.925 | 0.890 | 0.007 (0.004) | – | 0.123 | 0.057 | 0.054 | 0.057 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|none | M1 | reaction | 0.00 | 200/200 | 0.000 | 0.060 | 0.090 | – | 0.940 | 0.905 | 0.000 (0.004) | – | 0.000 | 0.057 | 0.055 | 0.057 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.3|none | M1 | attention | 0.00 | 200/200 | 0.000 | 0.045 | 0.100 | – | 0.955 | 0.890 | 0.007 (0.004) | – | 0.132 | 0.054 | 0.055 | 0.054 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|none | M1 | working_memory | 0.00 | 200/200 | 0.000 | 0.050 | 0.105 | – | 0.950 | 0.895 | 0.006 (0.004) | – | 0.104 | 0.055 | 0.055 | 0.055 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|none | M1 | processing_speed | 0.00 | 200/200 | 0.000 | 0.055 | 0.125 | – | 0.945 | 0.870 | 0.007 (0.004) | – | 0.117 | 0.059 | 0.055 | 0.059 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|none | M2 | reaction | 0.00 | 200/200 | 0.000 | 0.060 | 0.090 | – | 0.940 | 0.910 | 0.000 (0.004) | – | 0.008 | 0.057 | 0.055 | 0.057 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.3|none | M2 | attention | 0.00 | 200/200 | 0.000 | 0.050 | 0.095 | – | 0.940 | 0.905 | 0.007 (0.004) | – | 0.138 | 0.054 | 0.055 | 0.054 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|none | M2 | working_memory | 0.00 | 200/200 | 0.000 | 0.050 | 0.090 | – | 0.945 | 0.910 | 0.007 (0.004) | – | 0.119 | 0.055 | 0.055 | 0.055 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|none | M2 | processing_speed | 0.00 | 200/200 | 0.000 | 0.050 | 0.115 | – | 0.940 | 0.880 | 0.007 (0.004) | – | 0.122 | 0.059 | 0.055 | 0.059 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|none | OLS | reaction | 0.00 | 200/200 | 0.000 | 0.075 | 0.130 | – | 0.925 | 0.870 | 0.000 (0.005) | – | 0.003 | 0.064 | 0.055 | 0.064 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.3|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.095 | 0.150 | – | 0.905 | 0.850 | 0.007 (0.004) | – | 0.111 | 0.061 | 0.055 | 0.061 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|none | OLS | working_memory | 0.00 | 200/200 | 0.000 | 0.065 | 0.115 | – | 0.935 | 0.885 | 0.008 (0.004) | – | 0.139 | 0.060 | 0.056 | 0.060 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.110 | 0.165 | – | 0.890 | 0.835 | 0.007 (0.005) | – | 0.102 | 0.064 | 0.056 | 0.064 | rej05:fail rej10:inconclusive cov95:fail cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|mcar | M0 | reaction | 0.00 | 200/200 | 0.000 | 0.050 | 0.115 | – | 0.945 | 0.885 | -0.003 (0.005) | – | -0.039 | 0.077 | 0.075 | 0.077 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.3|mcar | M0 | attention | 0.00 | 200/200 | 0.000 | 0.050 | 0.095 | – | 0.950 | 0.905 | -0.002 (0.005) | – | -0.027 | 0.070 | 0.075 | 0.070 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.3|mcar | M0 | working_memory | 0.00 | 200/200 | 0.000 | 0.050 | 0.090 | – | 0.945 | 0.905 | 0.004 (0.005) | – | 0.047 | 0.077 | 0.074 | 0.077 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.3|mcar | M0 | processing_speed | 0.00 | 200/200 | 0.000 | 0.050 | 0.110 | – | 0.950 | 0.880 | 0.005 (0.006) | – | 0.064 | 0.079 | 0.075 | 0.079 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|mcar | M1 | reaction | 0.00 | 200/200 | 0.000 | 0.055 | 0.090 | – | 0.945 | 0.900 | -0.001 (0.006) | – | -0.017 | 0.078 | 0.078 | 0.078 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.3|mcar | M1 | attention | 0.00 | 200/200 | 0.000 | 0.040 | 0.085 | – | 0.950 | 0.915 | -0.000 (0.005) | – | -0.004 | 0.074 | 0.077 | 0.074 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.3|mcar | M1 | working_memory | 0.00 | 200/200 | 0.000 | 0.045 | 0.115 | – | 0.940 | 0.885 | 0.006 (0.006) | – | 0.073 | 0.080 | 0.077 | 0.080 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|mcar | M1 | processing_speed | 0.00 | 200/200 | 0.000 | 0.045 | 0.105 | – | 0.950 | 0.895 | 0.008 (0.006) | – | 0.096 | 0.080 | 0.078 | 0.080 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|mcar | M2 | reaction | 0.00 | 200/200 | 0.000 | 0.050 | 0.110 | – | 0.950 | 0.890 | -0.002 (0.006) | – | -0.021 | 0.078 | 0.078 | 0.078 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.3|mcar | M2 | attention | 0.00 | 200/200 | 0.000 | 0.045 | 0.090 | – | 0.950 | 0.900 | -0.000 (0.005) | – | -0.002 | 0.075 | 0.078 | 0.075 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.3|mcar | M2 | working_memory | 0.00 | 200/200 | 0.000 | 0.065 | 0.100 | – | 0.935 | 0.895 | 0.005 (0.006) | – | 0.064 | 0.082 | 0.077 | 0.082 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|mcar | M2 | processing_speed | 0.00 | 200/200 | 0.000 | 0.045 | 0.100 | – | 0.950 | 0.885 | 0.007 (0.006) | – | 0.090 | 0.081 | 0.078 | 0.082 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|mcar | OLS | reaction | 0.00 | 200/200 | 0.000 | 0.070 | 0.140 | – | 0.930 | 0.860 | -0.002 (0.006) | – | -0.019 | 0.086 | 0.078 | 0.085 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.3|mcar | OLS | attention | 0.00 | 200/200 | 0.000 | 0.050 | 0.125 | – | 0.950 | 0.875 | 0.001 (0.006) | – | 0.009 | 0.078 | 0.078 | 0.078 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.3|mcar | OLS | working_memory | 0.00 | 200/200 | 0.000 | 0.065 | 0.140 | – | 0.935 | 0.860 | 0.008 (0.006) | – | 0.092 | 0.084 | 0.077 | 0.084 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.3|mcar | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.060 | 0.115 | – | 0.940 | 0.885 | 0.006 (0.006) | – | 0.074 | 0.083 | 0.078 | 0.083 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.6|none | M0 | reaction | 0.00 | 200/200 | 0.000 | 0.045 | 0.090 | – | 0.950 | 0.910 | 0.000 (0.003) | – | 0.006 | 0.043 | 0.043 | 0.043 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|none | M0 | attention | 0.00 | 200/200 | 0.000 | 0.070 | 0.110 | – | 0.925 | 0.885 | -0.002 (0.003) | – | -0.042 | 0.045 | 0.043 | 0.045 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|none | M0 | working_memory | 0.00 | 200/200 | 0.000 | 0.045 | 0.075 | – | 0.950 | 0.910 | 0.001 (0.003) | – | 0.031 | 0.044 | 0.043 | 0.044 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|none | M0 | processing_speed | 0.00 | 200/200 | 0.000 | 0.060 | 0.105 | – | 0.940 | 0.885 | 0.001 (0.003) | – | 0.021 | 0.045 | 0.043 | 0.045 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|none | M1 | reaction | 0.00 | 200/200 | 0.000 | 0.045 | 0.110 | – | 0.945 | 0.885 | -0.000 (0.003) | – | -0.004 | 0.044 | 0.045 | 0.044 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|none | M1 | attention | 0.00 | 200/200 | 0.000 | 0.080 | 0.120 | – | 0.915 | 0.870 | -0.002 (0.003) | – | -0.041 | 0.048 | 0.044 | 0.048 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|none | M1 | working_memory | 0.00 | 200/200 | 0.000 | 0.055 | 0.085 | – | 0.945 | 0.915 | 0.001 (0.003) | – | 0.030 | 0.047 | 0.044 | 0.046 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|none | M1 | processing_speed | 0.00 | 200/200 | 0.000 | 0.060 | 0.110 | – | 0.940 | 0.880 | 0.002 (0.003) | – | 0.034 | 0.046 | 0.045 | 0.046 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|none | M2 | reaction | 0.00 | 200/200 | 0.000 | 0.045 | 0.115 | – | 0.945 | 0.880 | -0.000 (0.003) | – | -0.006 | 0.044 | 0.045 | 0.044 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|none | M2 | attention | 0.00 | 200/200 | 0.000 | 0.085 | 0.125 | – | 0.915 | 0.870 | -0.002 (0.003) | – | -0.044 | 0.049 | 0.044 | 0.049 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|none | M2 | working_memory | 0.00 | 200/200 | 0.000 | 0.055 | 0.100 | – | 0.945 | 0.895 | 0.001 (0.003) | – | 0.026 | 0.046 | 0.044 | 0.046 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|none | M2 | processing_speed | 0.00 | 200/200 | 0.000 | 0.060 | 0.110 | – | 0.940 | 0.880 | 0.001 (0.003) | – | 0.025 | 0.046 | 0.045 | 0.046 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|none | OLS | reaction | 0.00 | 200/200 | 0.000 | 0.105 | 0.180 | – | 0.895 | 0.820 | -0.003 (0.005) | – | -0.042 | 0.068 | 0.056 | 0.068 | rej05:fail rej10:fail cov95:inconclusive cov90:fail bias:pass |
| P-null|d365|phi0.6|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.085 | 0.160 | – | 0.915 | 0.840 | -0.005 (0.005) | – | -0.083 | 0.064 | 0.056 | 0.064 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.6|none | OLS | working_memory | 0.00 | 200/200 | 0.000 | 0.075 | 0.155 | – | 0.925 | 0.845 | 0.001 (0.005) | – | 0.010 | 0.068 | 0.055 | 0.068 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.135 | 0.200 | – | 0.865 | 0.800 | -0.004 (0.005) | – | -0.050 | 0.072 | 0.056 | 0.072 | rej05:fail rej10:fail cov95:fail cov90:fail bias:pass |
| P-null|d365|phi0.6|mcar | M0 | reaction | 0.00 | 200/200 | 0.000 | 0.035 | 0.070 | – | 0.965 | 0.915 | 0.002 (0.004) | – | 0.035 | 0.063 | 0.065 | 0.063 | rej05:inconclusive rej10:pass cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|mcar | M0 | attention | 0.00 | 200/200 | 0.000 | 0.030 | 0.095 | – | 0.960 | 0.905 | 0.006 (0.004) | – | 0.100 | 0.062 | 0.064 | 0.062 | rej05:pass rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.6|mcar | M0 | working_memory | 0.00 | 200/200 | 0.000 | 0.045 | 0.130 | – | 0.955 | 0.870 | 0.010 (0.005) | – | 0.155 | 0.066 | 0.064 | 0.067 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.6|mcar | M0 | processing_speed | 0.00 | 200/200 | 0.000 | 0.060 | 0.110 | – | 0.935 | 0.880 | -0.002 (0.005) | – | -0.025 | 0.068 | 0.064 | 0.068 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|mcar | M1 | reaction | 0.00 | 200/200 | 0.000 | 0.045 | 0.090 | – | 0.950 | 0.910 | 0.003 (0.005) | – | 0.052 | 0.067 | 0.067 | 0.067 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|mcar | M1 | attention | 0.00 | 200/200 | 0.000 | 0.050 | 0.100 | – | 0.945 | 0.900 | 0.006 (0.005) | – | 0.089 | 0.065 | 0.067 | 0.065 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.6|mcar | M1 | working_memory | 0.00 | 200/200 | 0.000 | 0.045 | 0.105 | – | 0.945 | 0.885 | 0.010 (0.005) | – | 0.143 | 0.067 | 0.067 | 0.067 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.6|mcar | M1 | processing_speed | 0.00 | 200/200 | 0.000 | 0.075 | 0.120 | – | 0.925 | 0.880 | 0.000 (0.005) | – | 0.002 | 0.072 | 0.066 | 0.072 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|mcar | M2 | reaction | 0.00 | 200/200 | 0.000 | 0.045 | 0.100 | – | 0.950 | 0.900 | 0.003 (0.005) | – | 0.045 | 0.067 | 0.067 | 0.067 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|mcar | M2 | attention | 0.00 | 200/200 | 0.000 | 0.040 | 0.080 | – | 0.960 | 0.915 | 0.005 (0.005) | – | 0.080 | 0.065 | 0.067 | 0.065 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.6|mcar | M2 | working_memory | 0.00 | 200/200 | 0.000 | 0.040 | 0.105 | – | 0.955 | 0.895 | 0.009 (0.005) | – | 0.139 | 0.067 | 0.067 | 0.068 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d365|phi0.6|mcar | M2 | processing_speed | 0.00 | 200/200 | 0.000 | 0.070 | 0.125 | – | 0.930 | 0.865 | -0.000 (0.005) | – | -0.002 | 0.072 | 0.067 | 0.072 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|mcar | OLS | reaction | 0.00 | 200/200 | 0.000 | 0.055 | 0.130 | – | 0.945 | 0.870 | -0.002 (0.006) | – | -0.023 | 0.084 | 0.078 | 0.083 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|mcar | OLS | attention | 0.00 | 200/200 | 0.000 | 0.080 | 0.160 | – | 0.920 | 0.840 | 0.003 (0.006) | – | 0.035 | 0.089 | 0.077 | 0.089 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|mcar | OLS | working_memory | 0.00 | 200/200 | 0.000 | 0.075 | 0.130 | – | 0.925 | 0.870 | 0.005 (0.006) | – | 0.054 | 0.085 | 0.077 | 0.085 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d365|phi0.6|mcar | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.120 | 0.185 | – | 0.880 | 0.815 | -0.001 (0.006) | – | -0.015 | 0.091 | 0.077 | 0.091 | rej05:fail rej10:fail cov95:fail cov90:fail bias:pass |
| P-null|d30|phi0.3|none | M0 | reaction | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | M0 | attention | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | M0 | working_memory | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | M0 | processing_speed | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | M1 | reaction | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | M1 | attention | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | M1 | working_memory | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | M1 | processing_speed | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | M2 | reaction | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | M2 | attention | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | M2 | working_memory | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | M2 | processing_speed | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | OLS | reaction | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | OLS | attention | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | OLS | working_memory | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d30|phi0.3|none | OLS | processing_speed | 0.00 | 0/200 | 1.000 | – | – | – | – | – | – (–) | – | – | – | – | – | rej05:insufficient data rej10:insufficient data cov95:insufficient data cov90:insufficient data bias:insufficient data |
| P-null|d90|phi0.3|none | M0 | reaction | 0.00 | 199/200 | 0.005 | 0.035 | 0.106 | – | 0.955 | 0.894 | -0.002 (0.008) | – | -0.014 | 0.106 | 0.108 | 0.106 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d90|phi0.3|none | M0 | attention | 0.00 | 200/200 | 0.000 | 0.035 | 0.110 | – | 0.955 | 0.885 | -0.006 (0.008) | – | -0.051 | 0.114 | 0.109 | 0.114 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d90|phi0.3|none | M0 | working_memory | 0.00 | 200/200 | 0.000 | 0.020 | 0.095 | – | 0.965 | 0.905 | -0.009 (0.008) | – | -0.081 | 0.115 | 0.108 | 0.115 | rej05:pass rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d90|phi0.3|none | M0 | processing_speed | 0.00 | 200/200 | 0.000 | 0.050 | 0.090 | – | 0.950 | 0.905 | -0.006 (0.008) | – | -0.051 | 0.110 | 0.108 | 0.109 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d90|phi0.3|none | M1 | reaction | 0.00 | 200/200 | 0.000 | 0.055 | 0.110 | – | 0.940 | 0.885 | 0.003 (0.008) | – | 0.023 | 0.112 | 0.113 | 0.112 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d90|phi0.3|none | M1 | attention | 0.00 | 200/200 | 0.000 | 0.060 | 0.105 | – | 0.940 | 0.895 | -0.009 (0.009) | – | -0.072 | 0.126 | 0.114 | 0.126 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d90|phi0.3|none | M1 | working_memory | 0.00 | 200/200 | 0.000 | 0.025 | 0.115 | – | 0.960 | 0.885 | -0.009 (0.009) | – | -0.073 | 0.123 | 0.113 | 0.123 | rej05:pass rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d90|phi0.3|none | M1 | processing_speed | 0.00 | 200/200 | 0.000 | 0.045 | 0.100 | – | 0.955 | 0.895 | -0.004 (0.008) | – | -0.030 | 0.118 | 0.113 | 0.118 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d90|phi0.3|none | M2 | reaction | 0.00 | 200/200 | 0.000 | 0.045 | 0.090 | – | 0.950 | 0.900 | 0.004 (0.008) | – | 0.036 | 0.112 | 0.115 | 0.112 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d90|phi0.3|none | M2 | attention | 0.00 | 200/200 | 0.000 | 0.060 | 0.105 | – | 0.940 | 0.895 | -0.007 (0.009) | – | -0.052 | 0.126 | 0.115 | 0.126 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d90|phi0.3|none | M2 | working_memory | 0.00 | 200/200 | 0.000 | 0.045 | 0.110 | – | 0.950 | 0.885 | -0.008 (0.009) | – | -0.063 | 0.125 | 0.114 | 0.125 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d90|phi0.3|none | M2 | processing_speed | 0.00 | 200/200 | 0.000 | 0.040 | 0.085 | – | 0.960 | 0.905 | -0.003 (0.008) | – | -0.026 | 0.117 | 0.115 | 0.117 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d90|phi0.3|none | OLS | reaction | 0.00 | 200/200 | 0.000 | 0.060 | 0.115 | – | 0.940 | 0.885 | 0.003 (0.009) | – | 0.023 | 0.122 | 0.115 | 0.122 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-null|d90|phi0.3|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.090 | 0.140 | – | 0.910 | 0.860 | -0.009 (0.009) | – | -0.067 | 0.133 | 0.116 | 0.133 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d90|phi0.3|none | OLS | working_memory | 0.00 | 200/200 | 0.000 | 0.055 | 0.150 | – | 0.945 | 0.850 | -0.008 (0.009) | – | -0.065 | 0.126 | 0.114 | 0.126 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-null|d90|phi0.3|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.045 | 0.120 | – | 0.955 | 0.880 | 0.002 (0.009) | – | 0.017 | 0.121 | 0.115 | 0.121 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d60|phi0.3|none | M0 | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.560 | 0.955 | 0.885 | -0.005 (0.010) | -0.018 | – | 0.145 | 0.136 | 0.144 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d60|phi0.3|none | M0 | attention | 0.00 | 197/200 | 0.015 | 0.061 | 0.096 | – | 0.939 | 0.898 | 0.001 (0.010) | – | 0.006 | 0.141 | 0.134 | 0.141 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d60|phi0.3|none | M0 | working_memory | 0.30 | 199/200 | 0.005 | – | – | 0.558 | 0.960 | 0.920 | -0.011 (0.009) | -0.035 | – | 0.133 | 0.134 | 0.134 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d60|phi0.3|none | M0 | processing_speed | 0.00 | 199/200 | 0.005 | 0.040 | 0.106 | – | 0.960 | 0.889 | -0.010 (0.010) | – | -0.069 | 0.141 | 0.133 | 0.141 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.3|none | M1 | reaction | 0.30 | 198/200 | 0.010 | – | – | 0.480 | 0.955 | 0.899 | -0.010 (0.011) | -0.033 | – | 0.151 | 0.142 | 0.151 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.3|none | M1 | attention | 0.00 | 198/200 | 0.010 | 0.056 | 0.116 | – | 0.944 | 0.874 | 0.000 (0.011) | – | 0.002 | 0.150 | 0.141 | 0.150 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d60|phi0.3|none | M1 | working_memory | 0.30 | 199/200 | 0.005 | – | – | 0.508 | 0.955 | 0.910 | -0.013 (0.010) | -0.042 | – | 0.146 | 0.141 | 0.147 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.3|none | M1 | processing_speed | 0.00 | 199/200 | 0.005 | 0.035 | 0.101 | – | 0.965 | 0.899 | -0.018 (0.011) | – | -0.122 | 0.151 | 0.138 | 0.152 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.3|none | M2 | reaction | 0.30 | 199/200 | 0.005 | – | – | 0.467 | 0.950 | 0.894 | -0.012 (0.011) | -0.039 | – | 0.151 | 0.145 | 0.151 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.3|none | M2 | attention | 0.00 | 198/200 | 0.010 | 0.045 | 0.111 | – | 0.949 | 0.884 | 0.004 (0.011) | – | 0.025 | 0.152 | 0.144 | 0.152 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d60|phi0.3|none | M2 | working_memory | 0.30 | 199/200 | 0.005 | – | – | 0.497 | 0.945 | 0.905 | -0.010 (0.011) | -0.033 | – | 0.149 | 0.144 | 0.149 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.3|none | M2 | processing_speed | 0.00 | 199/200 | 0.005 | 0.035 | 0.095 | – | 0.960 | 0.899 | -0.020 (0.011) | – | -0.136 | 0.150 | 0.141 | 0.151 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.3|none | OLS | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.480 | 0.915 | 0.845 | -0.015 (0.011) | -0.048 | – | 0.159 | 0.145 | 0.160 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.3|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.085 | 0.145 | – | 0.915 | 0.855 | 0.006 (0.012) | – | 0.037 | 0.164 | 0.144 | 0.163 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d60|phi0.3|none | OLS | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.555 | 0.925 | 0.880 | -0.006 (0.011) | -0.019 | – | 0.156 | 0.144 | 0.156 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d60|phi0.3|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.070 | 0.140 | – | 0.930 | 0.860 | -0.016 (0.011) | – | -0.098 | 0.161 | 0.142 | 0.161 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.6|none | M0 | reaction | 0.30 | 198/200 | 0.010 | – | – | 0.717 | 0.924 | 0.869 | -0.010 (0.009) | -0.033 | – | 0.120 | 0.110 | 0.120 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d60|phi0.6|none | M0 | attention | 0.00 | 198/200 | 0.010 | 0.025 | 0.056 | – | 0.970 | 0.944 | 0.005 (0.007) | – | 0.046 | 0.102 | 0.111 | 0.102 | rej05:pass rej10:pass cov95:pass cov90:pass bias:pass |
| P-effect|d60|phi0.6|none | M0 | working_memory | 0.30 | 197/200 | 0.015 | – | – | 0.751 | 0.949 | 0.924 | 0.002 (0.008) | 0.005 | – | 0.106 | 0.110 | 0.106 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d60|phi0.6|none | M0 | processing_speed | 0.00 | 200/200 | 0.000 | 0.040 | 0.090 | – | 0.955 | 0.905 | 0.012 (0.008) | – | 0.105 | 0.112 | 0.111 | 0.113 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.6|none | M1 | reaction | 0.30 | 197/200 | 0.015 | – | – | 0.650 | 0.939 | 0.868 | -0.012 (0.009) | -0.040 | – | 0.130 | 0.116 | 0.131 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.6|none | M1 | attention | 0.00 | 196/200 | 0.020 | 0.020 | 0.051 | – | 0.954 | 0.949 | 0.008 (0.008) | – | 0.072 | 0.106 | 0.117 | 0.106 | rej05:pass rej10:pass cov95:inconclusive cov90:pass bias:inconclusive |
| P-effect|d60|phi0.6|none | M1 | working_memory | 0.30 | 196/200 | 0.020 | – | – | 0.714 | 0.959 | 0.918 | 0.002 (0.008) | 0.005 | – | 0.115 | 0.116 | 0.115 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d60|phi0.6|none | M1 | processing_speed | 0.00 | 198/200 | 0.010 | 0.040 | 0.081 | – | 0.960 | 0.919 | 0.012 (0.008) | – | 0.101 | 0.118 | 0.117 | 0.118 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.6|none | M2 | reaction | 0.30 | 193/200 | 0.035 | – | – | 0.642 | 0.912 | 0.870 | -0.013 (0.010) | -0.042 | – | 0.134 | 0.118 | 0.134 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.6|none | M2 | attention | 0.00 | 196/200 | 0.020 | 0.036 | 0.056 | – | 0.959 | 0.944 | 0.008 (0.008) | – | 0.071 | 0.110 | 0.119 | 0.110 | rej05:inconclusive rej10:pass cov95:inconclusive cov90:pass bias:inconclusive |
| P-effect|d60|phi0.6|none | M2 | working_memory | 0.30 | 196/200 | 0.020 | – | – | 0.643 | 0.954 | 0.923 | -0.003 (0.008) | -0.011 | – | 0.117 | 0.118 | 0.116 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d60|phi0.6|none | M2 | processing_speed | 0.00 | 197/200 | 0.015 | 0.036 | 0.066 | – | 0.964 | 0.929 | 0.011 (0.009) | – | 0.089 | 0.120 | 0.119 | 0.120 | rej05:inconclusive rej10:pass cov95:inconclusive cov90:pass bias:inconclusive |
| P-effect|d60|phi0.6|none | OLS | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.485 | 0.910 | 0.845 | -0.015 (0.012) | -0.051 | – | 0.168 | 0.141 | 0.168 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.6|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.055 | 0.130 | – | 0.945 | 0.870 | 0.014 (0.011) | – | 0.091 | 0.155 | 0.143 | 0.156 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.6|none | OLS | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.550 | 0.910 | 0.850 | 0.010 (0.012) | 0.033 | – | 0.165 | 0.141 | 0.164 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d60|phi0.6|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.085 | 0.135 | – | 0.915 | 0.865 | 0.019 (0.012) | – | 0.119 | 0.164 | 0.142 | 0.165 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d120|phi0.3|none | M0 | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.825 | 0.940 | 0.910 | -0.010 (0.007) | -0.033 | – | 0.099 | 0.095 | 0.099 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | M0 | attention | 0.00 | 200/200 | 0.000 | 0.070 | 0.135 | – | 0.930 | 0.865 | 0.000 (0.007) | – | 0.003 | 0.101 | 0.094 | 0.101 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | M0 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.800 | 0.955 | 0.900 | -0.016 (0.007) | -0.054 | – | 0.096 | 0.095 | 0.097 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | M0 | processing_speed | 0.00 | 200/200 | 0.000 | 0.055 | 0.100 | – | 0.945 | 0.900 | -0.004 (0.007) | – | -0.038 | 0.098 | 0.094 | 0.098 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | M1 | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.785 | 0.930 | 0.885 | -0.013 (0.007) | -0.042 | – | 0.105 | 0.098 | 0.105 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | M1 | attention | 0.00 | 200/200 | 0.000 | 0.060 | 0.125 | – | 0.930 | 0.875 | -0.004 (0.008) | – | -0.037 | 0.108 | 0.098 | 0.107 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | M1 | working_memory | 0.30 | 199/200 | 0.005 | – | – | 0.774 | 0.940 | 0.884 | -0.015 (0.007) | -0.049 | – | 0.104 | 0.098 | 0.105 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | M1 | processing_speed | 0.00 | 200/200 | 0.000 | 0.055 | 0.110 | – | 0.930 | 0.890 | -0.004 (0.007) | – | -0.042 | 0.101 | 0.098 | 0.101 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | M2 | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.775 | 0.945 | 0.880 | -0.013 (0.007) | -0.042 | – | 0.106 | 0.099 | 0.106 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | M2 | attention | 0.00 | 200/200 | 0.000 | 0.070 | 0.120 | – | 0.925 | 0.875 | -0.003 (0.008) | – | -0.027 | 0.108 | 0.099 | 0.108 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | M2 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.770 | 0.935 | 0.875 | -0.015 (0.008) | -0.049 | – | 0.106 | 0.099 | 0.107 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | M2 | processing_speed | 0.00 | 200/200 | 0.000 | 0.045 | 0.095 | – | 0.955 | 0.900 | -0.004 (0.007) | – | -0.042 | 0.102 | 0.098 | 0.101 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | OLS | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.785 | 0.915 | 0.850 | -0.010 (0.008) | -0.033 | – | 0.114 | 0.100 | 0.114 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.090 | 0.140 | – | 0.910 | 0.860 | -0.003 (0.008) | – | -0.023 | 0.116 | 0.099 | 0.115 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | OLS | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.805 | 0.905 | 0.885 | -0.011 (0.008) | -0.036 | – | 0.113 | 0.099 | 0.113 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.3|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.055 | 0.115 | – | 0.945 | 0.885 | -0.001 (0.008) | – | -0.009 | 0.106 | 0.099 | 0.106 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.6|none | M0 | reaction | 0.30 | 199/200 | 0.005 | – | – | 0.950 | 0.935 | 0.899 | -0.012 (0.006) | -0.040 | – | 0.079 | 0.076 | 0.080 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.6|none | M0 | attention | 0.00 | 200/200 | 0.000 | 0.050 | 0.075 | – | 0.950 | 0.925 | -0.003 (0.005) | – | -0.045 | 0.072 | 0.075 | 0.072 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.6|none | M0 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.970 | 0.960 | 0.915 | -0.014 (0.005) | -0.045 | – | 0.074 | 0.076 | 0.075 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.6|none | M0 | processing_speed | 0.00 | 200/200 | 0.000 | 0.035 | 0.075 | – | 0.965 | 0.925 | 0.003 (0.005) | – | 0.036 | 0.071 | 0.076 | 0.071 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.6|none | M1 | reaction | 0.30 | 199/200 | 0.005 | – | – | 0.925 | 0.920 | 0.884 | -0.013 (0.006) | -0.043 | – | 0.082 | 0.079 | 0.083 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.6|none | M1 | attention | 0.00 | 200/200 | 0.000 | 0.060 | 0.085 | – | 0.935 | 0.910 | -0.004 (0.005) | – | -0.047 | 0.078 | 0.078 | 0.077 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.6|none | M1 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.955 | 0.945 | 0.885 | -0.016 (0.006) | -0.053 | – | 0.081 | 0.079 | 0.082 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.6|none | M1 | processing_speed | 0.00 | 200/200 | 0.000 | 0.025 | 0.070 | – | 0.975 | 0.930 | 0.005 (0.005) | – | 0.064 | 0.074 | 0.078 | 0.074 | rej05:pass rej10:pass cov95:pass cov90:pass bias:inconclusive |
| P-effect|d120|phi0.6|none | M2 | reaction | 0.30 | 199/200 | 0.005 | – | – | 0.925 | 0.935 | 0.869 | -0.012 (0.006) | -0.041 | – | 0.083 | 0.079 | 0.084 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.6|none | M2 | attention | 0.00 | 200/200 | 0.000 | 0.070 | 0.105 | – | 0.930 | 0.895 | -0.004 (0.006) | – | -0.045 | 0.079 | 0.079 | 0.078 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.6|none | M2 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.955 | 0.940 | 0.895 | -0.016 (0.006) | -0.053 | – | 0.081 | 0.080 | 0.082 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d120|phi0.6|none | M2 | processing_speed | 0.00 | 200/200 | 0.000 | 0.020 | 0.055 | – | 0.970 | 0.930 | 0.005 (0.005) | – | 0.074 | 0.073 | 0.079 | 0.073 | rej05:pass rej10:pass cov95:pass cov90:pass bias:inconclusive |
| P-effect|d120|phi0.6|none | OLS | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.760 | 0.890 | 0.805 | -0.022 (0.008) | -0.072 | – | 0.119 | 0.097 | 0.121 | rej05:n/a rej10:n/a cov95:fail cov90:fail bias:inconclusive |
| P-effect|d120|phi0.6|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.110 | 0.180 | – | 0.890 | 0.820 | -0.015 (0.008) | – | -0.124 | 0.119 | 0.097 | 0.119 | rej05:fail rej10:fail cov95:fail cov90:fail bias:inconclusive |
| P-effect|d120|phi0.6|none | OLS | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.795 | 0.890 | 0.865 | -0.020 (0.008) | -0.065 | – | 0.114 | 0.098 | 0.116 | rej05:n/a rej10:n/a cov95:fail cov90:inconclusive bias:inconclusive |
| P-effect|d120|phi0.6|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.085 | 0.125 | – | 0.915 | 0.875 | -0.001 (0.008) | – | -0.007 | 0.111 | 0.096 | 0.110 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | M0 | reaction | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.920 | 0.835 | -0.007 (0.004) | -0.023 | – | 0.059 | 0.054 | 0.060 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | M0 | attention | 0.00 | 200/200 | 0.000 | 0.050 | 0.115 | – | 0.935 | 0.885 | -0.000 (0.004) | – | -0.009 | 0.054 | 0.054 | 0.054 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | M0 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.945 | 0.895 | -0.006 (0.004) | -0.021 | – | 0.054 | 0.054 | 0.054 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | M0 | processing_speed | 0.00 | 200/200 | 0.000 | 0.035 | 0.060 | – | 0.960 | 0.925 | 0.002 (0.004) | – | 0.031 | 0.054 | 0.054 | 0.054 | rej05:inconclusive rej10:pass cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | M1 | reaction | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.925 | 0.860 | -0.007 (0.004) | -0.023 | – | 0.060 | 0.055 | 0.060 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | M1 | attention | 0.00 | 200/200 | 0.000 | 0.060 | 0.115 | – | 0.935 | 0.885 | -0.002 (0.004) | – | -0.030 | 0.056 | 0.055 | 0.055 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | M1 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.995 | 0.935 | 0.895 | -0.007 (0.004) | -0.024 | – | 0.057 | 0.055 | 0.057 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | M1 | processing_speed | 0.00 | 200/200 | 0.000 | 0.035 | 0.065 | – | 0.965 | 0.925 | -0.000 (0.004) | – | -0.005 | 0.056 | 0.055 | 0.056 | rej05:inconclusive rej10:pass cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | M2 | reaction | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.925 | 0.845 | -0.007 (0.004) | -0.023 | – | 0.060 | 0.055 | 0.061 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | M2 | attention | 0.00 | 200/200 | 0.000 | 0.050 | 0.115 | – | 0.935 | 0.885 | -0.002 (0.004) | – | -0.036 | 0.056 | 0.055 | 0.055 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | M2 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.995 | 0.950 | 0.890 | -0.008 (0.004) | -0.025 | – | 0.057 | 0.055 | 0.058 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | M2 | processing_speed | 0.00 | 200/200 | 0.000 | 0.040 | 0.070 | – | 0.960 | 0.925 | -0.000 (0.004) | – | -0.007 | 0.056 | 0.056 | 0.056 | rej05:inconclusive rej10:pass cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | OLS | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.995 | 0.895 | 0.840 | -0.004 (0.004) | -0.015 | – | 0.063 | 0.056 | 0.063 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.070 | 0.145 | – | 0.930 | 0.855 | -0.001 (0.004) | – | -0.012 | 0.061 | 0.056 | 0.061 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | OLS | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.995 | 0.920 | 0.845 | -0.005 (0.004) | -0.016 | – | 0.062 | 0.056 | 0.062 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.3|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.050 | 0.110 | – | 0.950 | 0.890 | 0.001 (0.004) | – | 0.013 | 0.060 | 0.056 | 0.060 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.6|none | M0 | reaction | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.950 | 0.865 | -0.014 (0.003) | -0.046 | – | 0.042 | 0.043 | 0.044 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.6|none | M0 | attention | 0.00 | 200/200 | 0.000 | 0.030 | 0.110 | – | 0.970 | 0.890 | -0.002 (0.003) | – | -0.055 | 0.042 | 0.043 | 0.042 | rej05:pass rej10:inconclusive cov95:pass cov90:inconclusive bias:pass |
| P-effect|d365|phi0.6|none | M0 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.935 | 0.895 | -0.004 (0.003) | -0.012 | – | 0.045 | 0.043 | 0.045 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.6|none | M0 | processing_speed | 0.00 | 200/200 | 0.000 | 0.030 | 0.075 | – | 0.965 | 0.915 | -0.006 (0.003) | – | -0.151 | 0.041 | 0.043 | 0.041 | rej05:pass rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d365|phi0.6|none | M1 | reaction | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.965 | 0.900 | -0.015 (0.003) | -0.051 | – | 0.041 | 0.044 | 0.044 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.6|none | M1 | attention | 0.00 | 200/200 | 0.000 | 0.030 | 0.105 | – | 0.970 | 0.895 | -0.003 (0.003) | – | -0.057 | 0.044 | 0.044 | 0.044 | rej05:pass rej10:inconclusive cov95:pass cov90:inconclusive bias:pass |
| P-effect|d365|phi0.6|none | M1 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.950 | 0.900 | -0.004 (0.003) | -0.012 | – | 0.047 | 0.044 | 0.047 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.6|none | M1 | processing_speed | 0.00 | 200/200 | 0.000 | 0.035 | 0.100 | – | 0.955 | 0.900 | -0.006 (0.003) | – | -0.146 | 0.042 | 0.044 | 0.042 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d365|phi0.6|none | M2 | reaction | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.955 | 0.910 | -0.015 (0.003) | -0.051 | – | 0.041 | 0.044 | 0.044 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.6|none | M2 | attention | 0.00 | 200/200 | 0.000 | 0.030 | 0.085 | – | 0.965 | 0.915 | -0.003 (0.003) | – | -0.062 | 0.044 | 0.044 | 0.044 | rej05:pass rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d365|phi0.6|none | M2 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.950 | 0.905 | -0.004 (0.003) | -0.012 | – | 0.047 | 0.045 | 0.047 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.6|none | M2 | processing_speed | 0.00 | 200/200 | 0.000 | 0.040 | 0.095 | – | 0.955 | 0.895 | -0.006 (0.003) | – | -0.153 | 0.042 | 0.044 | 0.042 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-effect|d365|phi0.6|none | OLS | reaction | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.895 | 0.835 | -0.012 (0.004) | -0.040 | – | 0.063 | 0.055 | 0.064 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.6|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.100 | 0.160 | – | 0.900 | 0.840 | -0.002 (0.004) | – | -0.025 | 0.063 | 0.055 | 0.063 | rej05:fail rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-effect|d365|phi0.6|none | OLS | working_memory | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.860 | 0.780 | 0.001 (0.005) | 0.002 | – | 0.072 | 0.055 | 0.072 | rej05:n/a rej10:n/a cov95:fail cov90:fail bias:pass |
| P-effect|d365|phi0.6|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.065 | 0.130 | – | 0.935 | 0.870 | -0.005 (0.004) | – | -0.084 | 0.061 | 0.055 | 0.061 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-confound|d120|phi0.3|none | M0 | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.425 | 0.755 | 0.635 | -0.122 (0.008) | -0.408 | – | 0.108 | 0.096 | 0.163 | rej05:n/a rej10:n/a cov95:fail cov90:fail bias:fail |
| P-confound|d120|phi0.3|none | M0 | attention | 0.00 | 200/200 | 0.000 | 0.265 | 0.390 | – | 0.725 | 0.605 | -0.119 (0.007) | – | -1.129 | 0.106 | 0.095 | 0.159 | rej05:fail rej10:fail cov95:fail cov90:fail bias:fail |
| P-confound|d120|phi0.3|none | M0 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.460 | 0.720 | 0.610 | -0.122 (0.008) | -0.406 | – | 0.110 | 0.095 | 0.164 | rej05:n/a rej10:n/a cov95:fail cov90:fail bias:fail |
| P-confound|d120|phi0.3|none | M0 | processing_speed | 0.00 | 200/200 | 0.000 | 0.240 | 0.345 | – | 0.740 | 0.635 | -0.121 (0.007) | – | -1.187 | 0.102 | 0.095 | 0.158 | rej05:fail rej10:fail cov95:fail cov90:fail bias:fail |
| P-confound|d120|phi0.3|none | M1 | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.710 | 0.910 | 0.885 | -0.027 (0.008) | -0.090 | – | 0.112 | 0.104 | 0.115 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-confound|d120|phi0.3|none | M1 | attention | 0.00 | 200/200 | 0.000 | 0.055 | 0.140 | – | 0.940 | 0.855 | -0.017 (0.008) | – | -0.153 | 0.113 | 0.103 | 0.114 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-confound|d120|phi0.3|none | M1 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.715 | 0.920 | 0.890 | -0.020 (0.008) | -0.066 | – | 0.115 | 0.103 | 0.116 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-confound|d120|phi0.3|none | M1 | processing_speed | 0.00 | 200/200 | 0.000 | 0.060 | 0.100 | – | 0.940 | 0.900 | -0.019 (0.007) | – | -0.184 | 0.104 | 0.104 | 0.106 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-confound|d120|phi0.3|none | M2 | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.705 | 0.910 | 0.885 | -0.026 (0.008) | -0.088 | – | 0.114 | 0.105 | 0.117 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-confound|d120|phi0.3|none | M2 | attention | 0.00 | 200/200 | 0.000 | 0.055 | 0.140 | – | 0.945 | 0.860 | -0.016 (0.008) | – | -0.140 | 0.114 | 0.104 | 0.115 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-confound|d120|phi0.3|none | M2 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.720 | 0.925 | 0.885 | -0.019 (0.008) | -0.064 | – | 0.115 | 0.104 | 0.117 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-confound|d120|phi0.3|none | M2 | processing_speed | 0.00 | 200/200 | 0.000 | 0.060 | 0.100 | – | 0.935 | 0.895 | -0.019 (0.007) | – | -0.178 | 0.105 | 0.105 | 0.106 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-confound|d120|phi0.3|none | OLS | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.695 | 0.920 | 0.870 | -0.032 (0.008) | -0.107 | – | 0.115 | 0.106 | 0.119 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-confound|d120|phi0.3|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.080 | 0.130 | – | 0.920 | 0.870 | -0.012 (0.008) | – | -0.103 | 0.117 | 0.105 | 0.118 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-confound|d120|phi0.3|none | OLS | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.700 | 0.925 | 0.830 | -0.022 (0.009) | -0.073 | – | 0.122 | 0.105 | 0.123 | rej05:n/a rej10:n/a cov95:inconclusive cov90:fail bias:inconclusive |
| P-confound|d120|phi0.3|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.065 | 0.150 | – | 0.935 | 0.850 | -0.018 (0.008) | – | -0.159 | 0.112 | 0.105 | 0.113 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-confound|d365|phi0.3|none | M0 | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.895 | 0.405 | 0.295 | -0.122 (0.004) | -0.407 | – | 0.056 | 0.055 | 0.134 | rej05:n/a rej10:n/a cov95:fail cov90:fail bias:fail |
| P-confound|d365|phi0.3|none | M0 | attention | 0.00 | 200/200 | 0.000 | 0.450 | 0.610 | – | 0.535 | 0.375 | -0.106 (0.003) | – | -2.185 | 0.049 | 0.055 | 0.116 | rej05:fail rej10:fail cov95:fail cov90:fail bias:fail |
| P-confound|d365|phi0.3|none | M0 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 0.905 | 0.355 | 0.225 | -0.124 (0.004) | -0.413 | – | 0.050 | 0.055 | 0.133 | rej05:n/a rej10:n/a cov95:fail cov90:fail bias:fail |
| P-confound|d365|phi0.3|none | M0 | processing_speed | 0.00 | 200/200 | 0.000 | 0.555 | 0.670 | – | 0.430 | 0.325 | -0.118 (0.004) | – | -2.153 | 0.055 | 0.054 | 0.130 | rej05:fail rej10:fail cov95:fail cov90:fail bias:fail |
| P-confound|d365|phi0.3|none | M1 | reaction | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.935 | 0.900 | -0.015 (0.004) | -0.049 | – | 0.059 | 0.059 | 0.061 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-confound|d365|phi0.3|none | M1 | attention | 0.00 | 200/200 | 0.000 | 0.030 | 0.075 | – | 0.970 | 0.925 | 0.003 (0.004) | – | 0.048 | 0.053 | 0.059 | 0.053 | rej05:pass rej10:inconclusive cov95:pass cov90:inconclusive bias:pass |
| P-confound|d365|phi0.3|none | M1 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.955 | 0.915 | -0.020 (0.004) | -0.065 | – | 0.054 | 0.059 | 0.057 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-confound|d365|phi0.3|none | M1 | processing_speed | 0.00 | 200/200 | 0.000 | 0.035 | 0.070 | – | 0.965 | 0.925 | -0.011 (0.004) | – | -0.197 | 0.056 | 0.059 | 0.056 | rej05:inconclusive rej10:pass cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-confound|d365|phi0.3|none | M2 | reaction | 0.30 | 200/200 | 0.000 | – | – | 0.995 | 0.945 | 0.910 | -0.015 (0.004) | -0.049 | – | 0.059 | 0.060 | 0.061 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-confound|d365|phi0.3|none | M2 | attention | 0.00 | 200/200 | 0.000 | 0.020 | 0.065 | – | 0.975 | 0.935 | 0.002 (0.004) | – | 0.044 | 0.053 | 0.059 | 0.053 | rej05:pass rej10:pass cov95:pass cov90:pass bias:pass |
| P-confound|d365|phi0.3|none | M2 | working_memory | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.950 | 0.895 | -0.020 (0.004) | -0.066 | – | 0.054 | 0.060 | 0.058 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-confound|d365|phi0.3|none | M2 | processing_speed | 0.00 | 200/200 | 0.000 | 0.035 | 0.070 | – | 0.965 | 0.915 | -0.010 (0.004) | – | -0.188 | 0.055 | 0.059 | 0.056 | rej05:inconclusive rej10:pass cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-confound|d365|phi0.3|none | OLS | reaction | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.935 | 0.860 | -0.012 (0.004) | -0.040 | – | 0.063 | 0.060 | 0.064 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-confound|d365|phi0.3|none | OLS | attention | 0.00 | 200/200 | 0.000 | 0.045 | 0.095 | – | 0.955 | 0.905 | 0.001 (0.004) | – | 0.010 | 0.059 | 0.060 | 0.059 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:pass |
| P-confound|d365|phi0.3|none | OLS | working_memory | 0.30 | 200/200 | 0.000 | – | – | 1.000 | 0.935 | 0.870 | -0.015 (0.004) | -0.051 | – | 0.061 | 0.060 | 0.063 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:pass |
| P-confound|d365|phi0.3|none | OLS | processing_speed | 0.00 | 200/200 | 0.000 | 0.080 | 0.140 | – | 0.920 | 0.860 | -0.011 (0.004) | – | -0.171 | 0.063 | 0.059 | 0.063 | rej05:inconclusive rej10:inconclusive cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | M0 | reaction | 0.16 | 199/200 | 0.005 | – | – | 0.286 | 0.940 | 0.889 | -0.016 (0.008) | -0.097 | – | 0.107 | 0.100 | 0.107 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | M0 | attention | -0.14 | 200/200 | 0.000 | – | – | 0.315 | 0.915 | 0.870 | -0.006 (0.008) | 0.041 | – | 0.113 | 0.099 | 0.113 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | M0 | working_memory | 0.16 | 200/200 | 0.000 | – | – | 0.260 | 0.935 | 0.900 | -0.024 (0.007) | -0.148 | – | 0.100 | 0.099 | 0.103 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | M0 | processing_speed | -0.14 | 200/200 | 0.000 | – | – | 0.305 | 0.920 | 0.880 | -0.017 (0.007) | 0.120 | – | 0.106 | 0.099 | 0.107 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | M1 | reaction | 0.16 | 199/200 | 0.005 | – | – | 0.307 | 0.955 | 0.905 | -0.013 (0.008) | -0.082 | – | 0.109 | 0.104 | 0.110 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | M1 | attention | -0.14 | 200/200 | 0.000 | – | – | 0.295 | 0.920 | 0.850 | -0.006 (0.008) | 0.041 | – | 0.118 | 0.103 | 0.118 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | M1 | working_memory | 0.16 | 200/200 | 0.000 | – | – | 0.230 | 0.940 | 0.880 | -0.021 (0.007) | -0.131 | – | 0.105 | 0.103 | 0.106 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | M1 | processing_speed | -0.14 | 200/200 | 0.000 | – | – | 0.240 | 0.945 | 0.895 | -0.013 (0.007) | 0.092 | – | 0.106 | 0.103 | 0.106 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | M2 | reaction | 0.16 | 199/200 | 0.005 | – | – | 0.317 | 0.935 | 0.884 | -0.012 (0.008) | -0.072 | – | 0.111 | 0.105 | 0.111 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | M2 | attention | -0.14 | 200/200 | 0.000 | – | – | 0.300 | 0.920 | 0.860 | -0.005 (0.009) | 0.035 | – | 0.120 | 0.104 | 0.120 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | M2 | working_memory | 0.16 | 200/200 | 0.000 | – | – | 0.250 | 0.940 | 0.885 | -0.021 (0.007) | -0.134 | – | 0.105 | 0.104 | 0.107 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | M2 | processing_speed | -0.14 | 200/200 | 0.000 | – | – | 0.235 | 0.940 | 0.870 | -0.012 (0.008) | 0.088 | – | 0.108 | 0.104 | 0.108 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | OLS | reaction | 0.16 | 200/200 | 0.000 | – | – | 0.370 | 0.900 | 0.845 | 0.000 (0.008) | 0.001 | – | 0.120 | 0.105 | 0.119 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | OLS | attention | -0.14 | 200/200 | 0.000 | – | – | 0.295 | 0.900 | 0.825 | 0.004 (0.009) | -0.030 | – | 0.122 | 0.104 | 0.122 | rej05:n/a rej10:n/a cov95:inconclusive cov90:fail bias:inconclusive |
| P-mediator|d120|phi0.3|none | OLS | working_memory | 0.16 | 200/200 | 0.000 | – | – | 0.315 | 0.925 | 0.870 | -0.007 (0.008) | -0.042 | – | 0.110 | 0.105 | 0.110 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |
| P-mediator|d120|phi0.3|none | OLS | processing_speed | -0.14 | 200/200 | 0.000 | – | – | 0.235 | 0.900 | 0.835 | -0.002 (0.008) | 0.012 | – | 0.115 | 0.104 | 0.115 | rej05:n/a rej10:n/a cov95:inconclusive cov90:inconclusive bias:inconclusive |

#### Tier R, every method and domain

| Cell | Method | Domain | truth | m/reps | refusal | rej .05 | rej .10 | power .05 | cov 95 | cov 90 | bias (MCSE) | rel. bias | std. bias | emp. SE | mean SE | RMSE | verdicts |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| R-correlated|d120|phi0.3|none | M0 | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.617 | 0.917 | 0.875 | -0.077 (0.007) | -0.258 | – | 0.081 | 0.097 | 0.112 | robustRej05:n/a robustCov95:pass |
| R-correlated|d120|phi0.3|none | M0 | attention | 0.00 | 120/120 | 0.000 | 0.142 | 0.167 | – | 0.858 | 0.833 | -0.079 (0.009) | – | -0.764 | 0.103 | 0.097 | 0.130 | robustRej05:inconclusive robustCov95:inconclusive |
| R-correlated|d120|phi0.3|none | M0 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.642 | 0.850 | 0.783 | -0.072 (0.009) | -0.239 | – | 0.100 | 0.096 | 0.122 | robustRej05:n/a robustCov95:inconclusive |
| R-correlated|d120|phi0.3|none | M0 | processing_speed | 0.00 | 120/120 | 0.000 | 0.092 | 0.167 | – | 0.900 | 0.833 | -0.066 (0.009) | – | -0.651 | 0.101 | 0.097 | 0.120 | robustRej05:inconclusive robustCov95:inconclusive |
| R-correlated|d120|phi0.3|none | M1 | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.833 | 1.000 | 0.958 | -0.001 (0.008) | -0.004 | – | 0.087 | 0.102 | 0.087 | robustRej05:n/a robustCov95:pass |
| R-correlated|d120|phi0.3|none | M1 | attention | 0.00 | 120/120 | 0.000 | 0.058 | 0.075 | – | 0.942 | 0.917 | -0.002 (0.010) | – | -0.020 | 0.107 | 0.102 | 0.107 | robustRej05:inconclusive robustCov95:pass |
| R-correlated|d120|phi0.3|none | M1 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.783 | 0.967 | 0.867 | 0.003 (0.009) | 0.008 | – | 0.103 | 0.101 | 0.103 | robustRej05:n/a robustCov95:pass |
| R-correlated|d120|phi0.3|none | M1 | processing_speed | 0.00 | 120/120 | 0.000 | 0.050 | 0.133 | – | 0.933 | 0.867 | 0.017 (0.010) | – | 0.152 | 0.109 | 0.102 | 0.110 | robustRej05:inconclusive robustCov95:pass |
| R-correlated|d120|phi0.3|none | M2 | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.833 | 0.992 | 0.958 | -0.002 (0.008) | -0.006 | – | 0.090 | 0.105 | 0.090 | robustRej05:n/a robustCov95:pass |
| R-correlated|d120|phi0.3|none | M2 | attention | 0.00 | 120/120 | 0.000 | 0.058 | 0.092 | – | 0.933 | 0.908 | -0.004 (0.010) | – | -0.032 | 0.109 | 0.105 | 0.109 | robustRej05:inconclusive robustCov95:pass |
| R-correlated|d120|phi0.3|none | M2 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.792 | 0.950 | 0.875 | 0.005 (0.010) | 0.015 | – | 0.106 | 0.104 | 0.106 | robustRej05:n/a robustCov95:pass |
| R-correlated|d120|phi0.3|none | M2 | processing_speed | 0.00 | 120/120 | 0.000 | 0.050 | 0.117 | – | 0.950 | 0.883 | 0.018 (0.010) | – | 0.158 | 0.114 | 0.105 | 0.115 | robustRej05:inconclusive robustCov95:pass |
| R-correlated|d120|phi0.3|none | OLS | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.808 | 0.967 | 0.908 | -0.002 (0.009) | -0.006 | – | 0.101 | 0.102 | 0.100 | robustRej05:n/a robustCov95:pass |
| R-correlated|d120|phi0.3|none | OLS | attention | 0.00 | 120/120 | 0.000 | 0.067 | 0.117 | – | 0.933 | 0.883 | -0.008 (0.010) | – | -0.067 | 0.112 | 0.102 | 0.112 | robustRej05:inconclusive robustCov95:pass |
| R-correlated|d120|phi0.3|none | OLS | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.792 | 0.958 | 0.892 | -0.001 (0.010) | -0.002 | – | 0.107 | 0.102 | 0.106 | robustRej05:n/a robustCov95:pass |
| R-correlated|d120|phi0.3|none | OLS | processing_speed | 0.00 | 120/120 | 0.000 | 0.092 | 0.100 | – | 0.908 | 0.900 | 0.020 (0.010) | – | 0.175 | 0.112 | 0.102 | 0.114 | robustRej05:inconclusive robustCov95:inconclusive |
| R-feedback|d120|phi0.3|none | M0 | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.858 | 0.967 | 0.900 | -0.016 (0.008) | -0.052 | – | 0.091 | 0.091 | 0.092 | robustRej05:n/a robustCov95:pass |
| R-feedback|d120|phi0.3|none | M0 | attention | 0.00 | 120/120 | 0.000 | 0.042 | 0.083 | – | 0.958 | 0.917 | 0.015 (0.008) | – | 0.170 | 0.086 | 0.092 | 0.087 | robustRej05:pass robustCov95:pass |
| R-feedback|d120|phi0.3|none | M0 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.842 | 0.917 | 0.875 | -0.017 (0.009) | -0.056 | – | 0.098 | 0.092 | 0.100 | robustRej05:n/a robustCov95:pass |
| R-feedback|d120|phi0.3|none | M0 | processing_speed | 0.00 | 120/120 | 0.000 | 0.058 | 0.125 | – | 0.942 | 0.875 | -0.014 (0.009) | – | -0.150 | 0.094 | 0.091 | 0.094 | robustRej05:inconclusive robustCov95:pass |
| R-feedback|d120|phi0.3|none | M1 | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.858 | 0.967 | 0.917 | -0.012 (0.008) | -0.041 | – | 0.092 | 0.095 | 0.092 | robustRej05:n/a robustCov95:pass |
| R-feedback|d120|phi0.3|none | M1 | attention | 0.00 | 120/120 | 0.000 | 0.033 | 0.050 | – | 0.967 | 0.950 | 0.012 (0.008) | – | 0.139 | 0.085 | 0.095 | 0.085 | robustRej05:pass robustCov95:pass |
| R-feedback|d120|phi0.3|none | M1 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.817 | 0.917 | 0.858 | -0.014 (0.009) | -0.048 | – | 0.100 | 0.095 | 0.100 | robustRej05:n/a robustCov95:pass |
| R-feedback|d120|phi0.3|none | M1 | processing_speed | 0.00 | 120/120 | 0.000 | 0.100 | 0.142 | – | 0.883 | 0.858 | -0.012 (0.009) | – | -0.120 | 0.103 | 0.094 | 0.103 | robustRej05:inconclusive robustCov95:inconclusive |
| R-feedback|d120|phi0.3|none | M2 | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.858 | 0.967 | 0.917 | -0.011 (0.009) | -0.036 | – | 0.093 | 0.095 | 0.093 | robustRej05:n/a robustCov95:pass |
| R-feedback|d120|phi0.3|none | M2 | attention | 0.00 | 120/120 | 0.000 | 0.033 | 0.050 | – | 0.967 | 0.950 | 0.012 (0.008) | – | 0.144 | 0.087 | 0.096 | 0.087 | robustRej05:pass robustCov95:pass |
| R-feedback|d120|phi0.3|none | M2 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.825 | 0.917 | 0.900 | -0.016 (0.009) | -0.053 | – | 0.101 | 0.096 | 0.102 | robustRej05:n/a robustCov95:pass |
| R-feedback|d120|phi0.3|none | M2 | processing_speed | 0.00 | 119/120 | 0.008 | 0.092 | 0.151 | – | 0.899 | 0.849 | -0.014 (0.009) | – | -0.140 | 0.103 | 0.095 | 0.103 | robustRej05:inconclusive robustCov95:inconclusive |
| R-feedback|d120|phi0.3|none | OLS | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.675 | 0.900 | 0.833 | -0.062 (0.008) | -0.207 | – | 0.093 | 0.096 | 0.112 | robustRej05:n/a robustCov95:inconclusive |
| R-feedback|d120|phi0.3|none | OLS | attention | 0.00 | 120/120 | 0.000 | 0.058 | 0.100 | – | 0.942 | 0.900 | -0.040 (0.008) | – | -0.448 | 0.089 | 0.097 | 0.097 | robustRej05:inconclusive robustCov95:pass |
| R-feedback|d120|phi0.3|none | OLS | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.675 | 0.858 | 0.817 | -0.060 (0.010) | -0.200 | – | 0.110 | 0.097 | 0.125 | robustRej05:n/a robustCov95:inconclusive |
| R-feedback|d120|phi0.3|none | OLS | processing_speed | 0.00 | 120/120 | 0.000 | 0.125 | 0.192 | – | 0.875 | 0.808 | -0.065 (0.010) | – | -0.621 | 0.105 | 0.095 | 0.123 | robustRej05:inconclusive robustCov95:inconclusive |
| R-practice|d120|phi0.3|none | M0 | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.808 | 0.933 | 0.900 | -0.025 (0.009) | -0.082 | – | 0.095 | 0.095 | 0.098 | robustRej05:n/a robustCov95:pass |
| R-practice|d120|phi0.3|none | M0 | attention | 0.00 | 120/120 | 0.000 | 0.033 | 0.092 | – | 0.967 | 0.900 | -0.005 (0.008) | – | -0.056 | 0.091 | 0.095 | 0.091 | robustRej05:pass robustCov95:pass |
| R-practice|d120|phi0.3|none | M0 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.850 | 0.950 | 0.917 | -0.011 (0.008) | -0.037 | – | 0.089 | 0.095 | 0.089 | robustRej05:n/a robustCov95:pass |
| R-practice|d120|phi0.3|none | M0 | processing_speed | 0.00 | 119/120 | 0.008 | 0.050 | 0.109 | – | 0.933 | 0.882 | 0.008 (0.009) | – | 0.084 | 0.101 | 0.094 | 0.101 | robustRej05:inconclusive robustCov95:pass |
| R-practice|d120|phi0.3|none | M1 | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.767 | 0.933 | 0.875 | -0.025 (0.009) | -0.084 | – | 0.104 | 0.099 | 0.107 | robustRej05:n/a robustCov95:pass |
| R-practice|d120|phi0.3|none | M1 | attention | 0.00 | 120/120 | 0.000 | 0.042 | 0.092 | – | 0.958 | 0.900 | -0.003 (0.009) | – | -0.034 | 0.094 | 0.098 | 0.094 | robustRej05:pass robustCov95:pass |
| R-practice|d120|phi0.3|none | M1 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.783 | 0.950 | 0.908 | -0.011 (0.009) | -0.036 | – | 0.096 | 0.099 | 0.096 | robustRej05:n/a robustCov95:pass |
| R-practice|d120|phi0.3|none | M1 | processing_speed | 0.00 | 119/120 | 0.008 | 0.050 | 0.092 | – | 0.950 | 0.899 | 0.007 (0.010) | – | 0.069 | 0.107 | 0.097 | 0.106 | robustRej05:inconclusive robustCov95:pass |
| R-practice|d120|phi0.3|none | M2 | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.775 | 0.917 | 0.867 | -0.025 (0.010) | -0.083 | – | 0.107 | 0.100 | 0.110 | robustRej05:n/a robustCov95:pass |
| R-practice|d120|phi0.3|none | M2 | attention | 0.00 | 120/120 | 0.000 | 0.050 | 0.100 | – | 0.950 | 0.900 | -0.004 (0.009) | – | -0.040 | 0.095 | 0.099 | 0.095 | robustRej05:inconclusive robustCov95:pass |
| R-practice|d120|phi0.3|none | M2 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.800 | 0.950 | 0.917 | -0.011 (0.009) | -0.038 | – | 0.098 | 0.100 | 0.098 | robustRej05:n/a robustCov95:pass |
| R-practice|d120|phi0.3|none | M2 | processing_speed | 0.00 | 119/120 | 0.008 | 0.050 | 0.109 | – | 0.950 | 0.891 | 0.007 (0.010) | – | 0.061 | 0.109 | 0.098 | 0.109 | robustRej05:inconclusive robustCov95:pass |
| R-practice|d120|phi0.3|none | OLS | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.742 | 0.925 | 0.850 | -0.023 (0.010) | -0.078 | – | 0.110 | 0.100 | 0.112 | robustRej05:n/a robustCov95:pass |
| R-practice|d120|phi0.3|none | OLS | attention | 0.00 | 120/120 | 0.000 | 0.050 | 0.108 | – | 0.950 | 0.892 | -0.006 (0.009) | – | -0.060 | 0.101 | 0.099 | 0.101 | robustRej05:inconclusive robustCov95:pass |
| R-practice|d120|phi0.3|none | OLS | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.775 | 0.942 | 0.900 | -0.015 (0.010) | -0.050 | – | 0.104 | 0.101 | 0.105 | robustRej05:n/a robustCov95:pass |
| R-practice|d120|phi0.3|none | OLS | processing_speed | 0.00 | 120/120 | 0.000 | 0.075 | 0.158 | – | 0.925 | 0.842 | 0.001 (0.010) | – | 0.010 | 0.114 | 0.099 | 0.114 | robustRej05:inconclusive robustCov95:pass |
| R-informative|d120|phi0.3|informative | M0 | reaction | 0.30 | 118/120 | 0.017 | – | – | 0.610 | 0.975 | 0.949 | 0.017 (0.012) | 0.057 | – | 0.131 | 0.132 | 0.132 | robustRej05:n/a robustCov95:pass |
| R-informative|d120|phi0.3|informative | M0 | attention | 0.00 | 119/120 | 0.008 | 0.059 | 0.101 | – | 0.941 | 0.899 | 0.008 (0.013) | – | 0.056 | 0.140 | 0.132 | 0.140 | robustRej05:inconclusive robustCov95:pass |
| R-informative|d120|phi0.3|informative | M0 | working_memory | 0.30 | 119/120 | 0.008 | – | – | 0.681 | 0.950 | 0.899 | 0.024 (0.012) | 0.080 | – | 0.134 | 0.131 | 0.135 | robustRej05:n/a robustCov95:pass |
| R-informative|d120|phi0.3|informative | M0 | processing_speed | 0.00 | 119/120 | 0.008 | 0.059 | 0.092 | – | 0.941 | 0.908 | 0.028 (0.012) | – | 0.206 | 0.135 | 0.131 | 0.138 | robustRej05:inconclusive robustCov95:pass |
| R-informative|d120|phi0.3|informative | M1 | reaction | 0.30 | 117/120 | 0.025 | – | – | 0.590 | 0.966 | 0.949 | 0.017 (0.013) | 0.058 | – | 0.137 | 0.138 | 0.138 | robustRej05:n/a robustCov95:pass |
| R-informative|d120|phi0.3|informative | M1 | attention | 0.00 | 119/120 | 0.008 | 0.067 | 0.126 | – | 0.933 | 0.874 | 0.002 (0.013) | – | 0.016 | 0.146 | 0.139 | 0.146 | robustRej05:inconclusive robustCov95:pass |
| R-informative|d120|phi0.3|informative | M1 | working_memory | 0.30 | 119/120 | 0.008 | – | – | 0.588 | 0.924 | 0.882 | 0.025 (0.014) | 0.083 | – | 0.150 | 0.137 | 0.151 | robustRej05:n/a robustCov95:pass |
| R-informative|d120|phi0.3|informative | M1 | processing_speed | 0.00 | 119/120 | 0.008 | 0.059 | 0.084 | – | 0.924 | 0.908 | 0.029 (0.013) | – | 0.202 | 0.142 | 0.136 | 0.144 | robustRej05:inconclusive robustCov95:pass |
| R-informative|d120|phi0.3|informative | M2 | reaction | 0.30 | 115/120 | 0.042 | – | – | 0.583 | 0.983 | 0.948 | 0.019 (0.013) | 0.065 | – | 0.144 | 0.140 | 0.145 | robustRej05:n/a robustCov95:pass |
| R-informative|d120|phi0.3|informative | M2 | attention | 0.00 | 119/120 | 0.008 | 0.067 | 0.118 | – | 0.933 | 0.882 | 0.001 (0.014) | – | 0.009 | 0.150 | 0.141 | 0.149 | robustRej05:inconclusive robustCov95:pass |
| R-informative|d120|phi0.3|informative | M2 | working_memory | 0.30 | 119/120 | 0.008 | – | – | 0.571 | 0.916 | 0.882 | 0.024 (0.014) | 0.080 | – | 0.151 | 0.139 | 0.152 | robustRej05:n/a robustCov95:pass |
| R-informative|d120|phi0.3|informative | M2 | processing_speed | 0.00 | 119/120 | 0.008 | 0.084 | 0.092 | – | 0.916 | 0.899 | 0.034 (0.014) | – | 0.226 | 0.148 | 0.138 | 0.152 | robustRej05:inconclusive robustCov95:pass |
| R-informative|d120|phi0.3|informative | OLS | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.617 | 0.967 | 0.942 | 0.021 (0.013) | 0.071 | – | 0.140 | 0.142 | 0.141 | robustRej05:n/a robustCov95:pass |
| R-informative|d120|phi0.3|informative | OLS | attention | 0.00 | 120/120 | 0.000 | 0.075 | 0.133 | – | 0.925 | 0.867 | 0.008 (0.014) | – | 0.053 | 0.152 | 0.143 | 0.152 | robustRej05:inconclusive robustCov95:pass |
| R-informative|d120|phi0.3|informative | OLS | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.658 | 0.908 | 0.850 | 0.033 (0.014) | 0.109 | – | 0.155 | 0.141 | 0.158 | robustRej05:n/a robustCov95:inconclusive |
| R-informative|d120|phi0.3|informative | OLS | processing_speed | 0.00 | 120/120 | 0.000 | 0.058 | 0.108 | – | 0.942 | 0.892 | 0.034 (0.013) | – | 0.233 | 0.144 | 0.141 | 0.147 | robustRej05:inconclusive robustCov95:pass |
| R-ar2|d120|phi0.3|none | M0 | reaction | 0.30 | 119/120 | 0.008 | – | – | 0.882 | 0.958 | 0.916 | -0.001 (0.008) | -0.002 | – | 0.091 | 0.087 | 0.091 | robustRej05:n/a robustCov95:pass |
| R-ar2|d120|phi0.3|none | M0 | attention | 0.00 | 120/120 | 0.000 | 0.050 | 0.100 | – | 0.942 | 0.900 | 0.007 (0.008) | – | 0.077 | 0.090 | 0.087 | 0.090 | robustRej05:inconclusive robustCov95:pass |
| R-ar2|d120|phi0.3|none | M0 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.883 | 0.925 | 0.875 | -0.011 (0.009) | -0.038 | – | 0.095 | 0.088 | 0.095 | robustRej05:n/a robustCov95:pass |
| R-ar2|d120|phi0.3|none | M0 | processing_speed | 0.00 | 120/120 | 0.000 | 0.033 | 0.083 | – | 0.967 | 0.908 | 0.001 (0.008) | – | 0.007 | 0.088 | 0.088 | 0.088 | robustRej05:pass robustCov95:pass |
| R-ar2|d120|phi0.3|none | M1 | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.867 | 0.958 | 0.942 | 0.000 (0.008) | 0.000 | – | 0.092 | 0.091 | 0.092 | robustRej05:n/a robustCov95:pass |
| R-ar2|d120|phi0.3|none | M1 | attention | 0.00 | 120/120 | 0.000 | 0.075 | 0.117 | – | 0.925 | 0.883 | 0.009 (0.009) | – | 0.091 | 0.096 | 0.090 | 0.096 | robustRej05:inconclusive robustCov95:pass |
| R-ar2|d120|phi0.3|none | M1 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.867 | 0.950 | 0.867 | -0.010 (0.009) | -0.033 | – | 0.100 | 0.091 | 0.100 | robustRej05:n/a robustCov95:pass |
| R-ar2|d120|phi0.3|none | M1 | processing_speed | 0.00 | 120/120 | 0.000 | 0.050 | 0.092 | – | 0.942 | 0.908 | 0.002 (0.009) | – | 0.017 | 0.095 | 0.091 | 0.094 | robustRej05:inconclusive robustCov95:pass |
| R-ar2|d120|phi0.3|none | M2 | reaction | 0.30 | 119/120 | 0.008 | – | – | 0.874 | 0.966 | 0.941 | -0.000 (0.009) | -0.000 | – | 0.094 | 0.092 | 0.093 | robustRej05:n/a robustCov95:pass |
| R-ar2|d120|phi0.3|none | M2 | attention | 0.00 | 120/120 | 0.000 | 0.092 | 0.108 | – | 0.908 | 0.875 | 0.009 (0.009) | – | 0.093 | 0.098 | 0.091 | 0.098 | robustRej05:inconclusive robustCov95:inconclusive |
| R-ar2|d120|phi0.3|none | M2 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.867 | 0.950 | 0.883 | -0.010 (0.009) | -0.032 | – | 0.100 | 0.092 | 0.100 | robustRej05:n/a robustCov95:pass |
| R-ar2|d120|phi0.3|none | M2 | processing_speed | 0.00 | 120/120 | 0.000 | 0.050 | 0.108 | – | 0.942 | 0.883 | 0.001 (0.009) | – | 0.013 | 0.098 | 0.092 | 0.098 | robustRej05:inconclusive robustCov95:pass |
| R-ar2|d120|phi0.3|none | OLS | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.850 | 0.950 | 0.908 | -0.004 (0.009) | -0.013 | – | 0.104 | 0.096 | 0.103 | robustRej05:n/a robustCov95:pass |
| R-ar2|d120|phi0.3|none | OLS | attention | 0.00 | 120/120 | 0.000 | 0.125 | 0.158 | – | 0.875 | 0.842 | 0.011 (0.011) | – | 0.090 | 0.119 | 0.094 | 0.119 | robustRej05:inconclusive robustCov95:inconclusive |
| R-ar2|d120|phi0.3|none | OLS | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.817 | 0.867 | 0.808 | -0.003 (0.011) | -0.009 | – | 0.118 | 0.095 | 0.118 | robustRej05:n/a robustCov95:inconclusive |
| R-ar2|d120|phi0.3|none | OLS | processing_speed | 0.00 | 120/120 | 0.000 | 0.133 | 0.217 | – | 0.867 | 0.783 | 0.002 (0.011) | – | 0.017 | 0.123 | 0.096 | 0.123 | robustRej05:inconclusive robustCov95:inconclusive |
| R-t3|d120|phi0.3|none | M0 | reaction | 0.30 | 118/120 | 0.017 | – | – | 0.805 | 0.949 | 0.932 | -0.015 (0.009) | -0.050 | – | 0.094 | 0.099 | 0.095 | robustRej05:n/a robustCov95:pass |
| R-t3|d120|phi0.3|none | M0 | attention | 0.00 | 120/120 | 0.000 | 0.017 | 0.058 | – | 0.983 | 0.942 | 0.008 (0.007) | – | 0.098 | 0.081 | 0.098 | 0.081 | robustRej05:pass robustCov95:pass |
| R-t3|d120|phi0.3|none | M0 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.800 | 0.950 | 0.925 | -0.015 (0.009) | -0.051 | – | 0.093 | 0.098 | 0.094 | robustRej05:n/a robustCov95:pass |
| R-t3|d120|phi0.3|none | M0 | processing_speed | 0.00 | 117/120 | 0.025 | 0.017 | 0.077 | – | 0.966 | 0.923 | -0.004 (0.008) | – | -0.042 | 0.086 | 0.097 | 0.086 | robustRej05:pass robustCov95:pass |
| R-t3|d120|phi0.3|none | M1 | reaction | 0.30 | 117/120 | 0.025 | – | – | 0.795 | 0.957 | 0.932 | -0.012 (0.009) | -0.041 | – | 0.098 | 0.104 | 0.098 | robustRej05:n/a robustCov95:pass |
| R-t3|d120|phi0.3|none | M1 | attention | 0.00 | 117/120 | 0.025 | 0.017 | 0.051 | – | 0.983 | 0.940 | 0.017 (0.008) | – | 0.199 | 0.088 | 0.103 | 0.089 | robustRej05:pass robustCov95:pass |
| R-t3|d120|phi0.3|none | M1 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.767 | 0.967 | 0.958 | -0.006 (0.009) | -0.020 | – | 0.098 | 0.103 | 0.098 | robustRej05:n/a robustCov95:pass |
| R-t3|d120|phi0.3|none | M1 | processing_speed | 0.00 | 117/120 | 0.025 | 0.026 | 0.060 | – | 0.966 | 0.940 | 0.000 (0.008) | – | 0.005 | 0.091 | 0.102 | 0.090 | robustRej05:pass robustCov95:pass |
| R-t3|d120|phi0.3|none | M2 | reaction | 0.30 | 118/120 | 0.017 | – | – | 0.780 | 0.958 | 0.949 | -0.014 (0.009) | -0.046 | – | 0.099 | 0.105 | 0.100 | robustRej05:n/a robustCov95:pass |
| R-t3|d120|phi0.3|none | M2 | attention | 0.00 | 118/120 | 0.017 | 0.017 | 0.042 | – | 0.975 | 0.949 | 0.017 (0.008) | – | 0.193 | 0.089 | 0.104 | 0.090 | robustRej05:pass robustCov95:pass |
| R-t3|d120|phi0.3|none | M2 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.750 | 0.975 | 0.942 | -0.007 (0.009) | -0.023 | – | 0.099 | 0.103 | 0.099 | robustRej05:n/a robustCov95:pass |
| R-t3|d120|phi0.3|none | M2 | processing_speed | 0.00 | 117/120 | 0.025 | 0.026 | 0.051 | – | 0.974 | 0.940 | 0.000 (0.008) | – | 0.004 | 0.092 | 0.102 | 0.091 | robustRej05:pass robustCov95:pass |
| R-t3|d120|phi0.3|none | OLS | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.800 | 0.950 | 0.925 | -0.008 (0.010) | -0.027 | – | 0.105 | 0.105 | 0.105 | robustRej05:n/a robustCov95:pass |
| R-t3|d120|phi0.3|none | OLS | attention | 0.00 | 120/120 | 0.000 | 0.050 | 0.083 | – | 0.950 | 0.917 | 0.015 (0.009) | – | 0.157 | 0.096 | 0.104 | 0.096 | robustRej05:inconclusive robustCov95:pass |
| R-t3|d120|phi0.3|none | OLS | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.758 | 0.950 | 0.900 | -0.007 (0.010) | -0.024 | – | 0.106 | 0.104 | 0.105 | robustRej05:n/a robustCov95:pass |
| R-t3|d120|phi0.3|none | OLS | processing_speed | 0.00 | 120/120 | 0.000 | 0.058 | 0.117 | – | 0.942 | 0.883 | 0.003 (0.009) | – | 0.025 | 0.104 | 0.103 | 0.104 | robustRej05:inconclusive robustCov95:pass |
| R-hetero|d120|phi0.3|none | M0 | reaction | 0.30 | 109/120 | 0.092 | – | – | 0.734 | 0.881 | 0.789 | -0.019 (0.013) | -0.064 | – | 0.134 | 0.100 | 0.135 | robustRej05:n/a robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | M0 | attention | 0.00 | 115/120 | 0.042 | 0.209 | 0.278 | – | 0.791 | 0.713 | -0.010 (0.014) | – | -0.066 | 0.152 | 0.100 | 0.152 | robustRej05:fail robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | M0 | working_memory | 0.30 | 111/120 | 0.075 | – | – | 0.712 | 0.874 | 0.757 | -0.007 (0.013) | -0.022 | – | 0.136 | 0.100 | 0.136 | robustRej05:n/a robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | M0 | processing_speed | 0.00 | 113/120 | 0.058 | 0.124 | 0.212 | – | 0.876 | 0.788 | -0.001 (0.013) | – | -0.009 | 0.137 | 0.099 | 0.136 | robustRej05:inconclusive robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | M1 | reaction | 0.30 | 110/120 | 0.083 | – | – | 0.709 | 0.891 | 0.818 | -0.021 (0.013) | -0.070 | – | 0.132 | 0.104 | 0.133 | robustRej05:n/a robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | M1 | attention | 0.00 | 116/120 | 0.033 | 0.164 | 0.233 | – | 0.828 | 0.767 | -0.013 (0.014) | – | -0.084 | 0.150 | 0.104 | 0.150 | robustRej05:fail robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | M1 | working_memory | 0.30 | 112/120 | 0.067 | – | – | 0.705 | 0.830 | 0.732 | -0.006 (0.013) | -0.019 | – | 0.142 | 0.104 | 0.142 | robustRej05:n/a robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | M1 | processing_speed | 0.00 | 116/120 | 0.033 | 0.129 | 0.216 | – | 0.871 | 0.784 | -0.004 (0.013) | – | -0.029 | 0.135 | 0.104 | 0.135 | robustRej05:inconclusive robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | M2 | reaction | 0.30 | 110/120 | 0.083 | – | – | 0.718 | 0.891 | 0.818 | -0.022 (0.013) | -0.074 | – | 0.136 | 0.105 | 0.137 | robustRej05:n/a robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | M2 | attention | 0.00 | 116/120 | 0.033 | 0.147 | 0.241 | – | 0.845 | 0.759 | -0.009 (0.014) | – | -0.060 | 0.150 | 0.106 | 0.150 | robustRej05:inconclusive robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | M2 | working_memory | 0.30 | 112/120 | 0.067 | – | – | 0.696 | 0.866 | 0.732 | -0.004 (0.014) | -0.012 | – | 0.144 | 0.105 | 0.143 | robustRej05:n/a robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | M2 | processing_speed | 0.00 | 115/120 | 0.042 | 0.122 | 0.217 | – | 0.878 | 0.783 | -0.003 (0.013) | – | -0.022 | 0.138 | 0.105 | 0.138 | robustRej05:inconclusive robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | OLS | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.700 | 0.833 | 0.767 | -0.018 (0.014) | -0.060 | – | 0.149 | 0.104 | 0.149 | robustRej05:n/a robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | OLS | attention | 0.00 | 120/120 | 0.000 | 0.175 | 0.258 | – | 0.825 | 0.742 | -0.010 (0.014) | – | -0.068 | 0.153 | 0.104 | 0.153 | robustRej05:fail robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | OLS | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.675 | 0.792 | 0.733 | -0.012 (0.014) | -0.039 | – | 0.154 | 0.104 | 0.153 | robustRej05:n/a robustCov95:inconclusive |
| R-hetero|d120|phi0.3|none | OLS | processing_speed | 0.00 | 120/120 | 0.000 | 0.175 | 0.242 | – | 0.825 | 0.758 | -0.004 (0.013) | – | -0.030 | 0.144 | 0.104 | 0.144 | robustRej05:fail robustCov95:inconclusive |
| R-drift|d120|phi0.3|none | M0 | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.883 | 0.967 | 0.933 | -0.001 (0.008) | -0.004 | – | 0.092 | 0.095 | 0.092 | robustRej05:n/a robustCov95:pass |
| R-drift|d120|phi0.3|none | M0 | attention | 0.00 | 120/120 | 0.000 | 0.042 | 0.083 | – | 0.958 | 0.908 | -0.004 (0.009) | – | -0.038 | 0.096 | 0.094 | 0.096 | robustRej05:pass robustCov95:pass |
| R-drift|d120|phi0.3|none | M0 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.867 | 0.958 | 0.892 | 0.007 (0.009) | 0.024 | – | 0.094 | 0.095 | 0.093 | robustRej05:n/a robustCov95:pass |
| R-drift|d120|phi0.3|none | M0 | processing_speed | 0.00 | 120/120 | 0.000 | 0.058 | 0.100 | – | 0.942 | 0.883 | 0.003 (0.009) | – | 0.029 | 0.096 | 0.095 | 0.096 | robustRej05:inconclusive robustCov95:pass |
| R-drift|d120|phi0.3|none | M1 | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.858 | 0.958 | 0.917 | -0.001 (0.009) | -0.004 | – | 0.093 | 0.099 | 0.093 | robustRej05:n/a robustCov95:pass |
| R-drift|d120|phi0.3|none | M1 | attention | 0.00 | 120/120 | 0.000 | 0.058 | 0.067 | – | 0.942 | 0.933 | -0.003 (0.009) | – | -0.035 | 0.098 | 0.098 | 0.098 | robustRej05:inconclusive robustCov95:pass |
| R-drift|d120|phi0.3|none | M1 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.858 | 0.942 | 0.883 | 0.010 (0.009) | 0.032 | – | 0.098 | 0.099 | 0.098 | robustRej05:n/a robustCov95:pass |
| R-drift|d120|phi0.3|none | M1 | processing_speed | 0.00 | 120/120 | 0.000 | 0.058 | 0.100 | – | 0.942 | 0.900 | 0.006 (0.009) | – | 0.062 | 0.100 | 0.099 | 0.100 | robustRej05:inconclusive robustCov95:pass |
| R-drift|d120|phi0.3|none | M2 | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.875 | 0.967 | 0.917 | -0.001 (0.009) | -0.003 | – | 0.094 | 0.100 | 0.093 | robustRej05:n/a robustCov95:pass |
| R-drift|d120|phi0.3|none | M2 | attention | 0.00 | 120/120 | 0.000 | 0.050 | 0.075 | – | 0.950 | 0.925 | -0.005 (0.009) | – | -0.047 | 0.102 | 0.099 | 0.101 | robustRej05:inconclusive robustCov95:pass |
| R-drift|d120|phi0.3|none | M2 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.858 | 0.958 | 0.892 | 0.010 (0.009) | 0.032 | – | 0.098 | 0.100 | 0.098 | robustRej05:n/a robustCov95:pass |
| R-drift|d120|phi0.3|none | M2 | processing_speed | 0.00 | 120/120 | 0.000 | 0.067 | 0.117 | – | 0.933 | 0.883 | 0.005 (0.009) | – | 0.052 | 0.102 | 0.100 | 0.102 | robustRej05:inconclusive robustCov95:pass |
| R-drift|d120|phi0.3|none | OLS | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.833 | 0.933 | 0.858 | 0.001 (0.010) | 0.002 | – | 0.110 | 0.102 | 0.109 | robustRej05:n/a robustCov95:pass |
| R-drift|d120|phi0.3|none | OLS | attention | 0.00 | 120/120 | 0.000 | 0.075 | 0.117 | – | 0.925 | 0.883 | 0.003 (0.010) | – | 0.030 | 0.106 | 0.100 | 0.105 | robustRej05:inconclusive robustCov95:pass |
| R-drift|d120|phi0.3|none | OLS | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.858 | 0.933 | 0.867 | 0.012 (0.010) | 0.041 | – | 0.111 | 0.102 | 0.111 | robustRej05:n/a robustCov95:pass |
| R-drift|d120|phi0.3|none | OLS | processing_speed | 0.00 | 120/120 | 0.000 | 0.075 | 0.158 | – | 0.925 | 0.842 | 0.005 (0.010) | – | 0.045 | 0.112 | 0.101 | 0.111 | robustRej05:inconclusive robustCov95:pass |
| R-feedback|d365|phi0.3|none | M0 | reaction | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.958 | 0.925 | -0.003 (0.004) | -0.008 | – | 0.048 | 0.052 | 0.047 | robustRej05:n/a robustCov95:pass |
| R-feedback|d365|phi0.3|none | M0 | attention | 0.00 | 120/120 | 0.000 | 0.042 | 0.092 | – | 0.950 | 0.900 | 0.003 (0.005) | – | 0.057 | 0.052 | 0.052 | 0.052 | robustRej05:pass robustCov95:pass |
| R-feedback|d365|phi0.3|none | M0 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.967 | 0.875 | 0.002 (0.005) | 0.005 | – | 0.053 | 0.052 | 0.053 | robustRej05:n/a robustCov95:pass |
| R-feedback|d365|phi0.3|none | M0 | processing_speed | 0.00 | 120/120 | 0.000 | 0.017 | 0.083 | – | 0.975 | 0.900 | 0.000 (0.005) | – | 0.003 | 0.051 | 0.052 | 0.050 | robustRej05:pass robustCov95:pass |
| R-feedback|d365|phi0.3|none | M1 | reaction | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.958 | 0.908 | -0.001 (0.005) | -0.005 | – | 0.051 | 0.054 | 0.051 | robustRej05:n/a robustCov95:pass |
| R-feedback|d365|phi0.3|none | M1 | attention | 0.00 | 120/120 | 0.000 | 0.058 | 0.100 | – | 0.942 | 0.900 | 0.003 (0.005) | – | 0.064 | 0.054 | 0.054 | 0.054 | robustRej05:inconclusive robustCov95:pass |
| R-feedback|d365|phi0.3|none | M1 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.967 | 0.883 | 0.001 (0.005) | 0.002 | – | 0.055 | 0.054 | 0.055 | robustRej05:n/a robustCov95:pass |
| R-feedback|d365|phi0.3|none | M1 | processing_speed | 0.00 | 120/120 | 0.000 | 0.042 | 0.117 | – | 0.950 | 0.883 | 0.000 (0.005) | – | 0.008 | 0.053 | 0.054 | 0.053 | robustRej05:pass robustCov95:pass |
| R-feedback|d365|phi0.3|none | M2 | reaction | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.950 | 0.900 | -0.001 (0.005) | -0.004 | – | 0.051 | 0.054 | 0.051 | robustRej05:n/a robustCov95:pass |
| R-feedback|d365|phi0.3|none | M2 | attention | 0.00 | 120/120 | 0.000 | 0.058 | 0.092 | – | 0.942 | 0.908 | 0.003 (0.005) | – | 0.047 | 0.054 | 0.054 | 0.054 | robustRej05:inconclusive robustCov95:pass |
| R-feedback|d365|phi0.3|none | M2 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.942 | 0.875 | 0.001 (0.005) | 0.002 | – | 0.055 | 0.054 | 0.055 | robustRej05:n/a robustCov95:pass |
| R-feedback|d365|phi0.3|none | M2 | processing_speed | 0.00 | 120/120 | 0.000 | 0.042 | 0.083 | – | 0.950 | 0.908 | -0.000 (0.005) | – | -0.004 | 0.053 | 0.054 | 0.053 | robustRej05:pass robustCov95:pass |
| R-feedback|d365|phi0.3|none | OLS | reaction | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.867 | 0.783 | -0.052 (0.005) | -0.173 | – | 0.053 | 0.054 | 0.074 | robustRej05:n/a robustCov95:inconclusive |
| R-feedback|d365|phi0.3|none | OLS | attention | 0.00 | 120/120 | 0.000 | 0.167 | 0.258 | – | 0.833 | 0.742 | -0.048 (0.006) | – | -0.792 | 0.061 | 0.054 | 0.077 | robustRej05:fail robustCov95:inconclusive |
| R-feedback|d365|phi0.3|none | OLS | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.983 | 0.833 | 0.733 | -0.055 (0.005) | -0.182 | – | 0.058 | 0.054 | 0.080 | robustRej05:n/a robustCov95:inconclusive |
| R-feedback|d365|phi0.3|none | OLS | processing_speed | 0.00 | 120/120 | 0.000 | 0.125 | 0.225 | – | 0.875 | 0.775 | -0.050 (0.005) | – | -0.908 | 0.055 | 0.054 | 0.074 | robustRej05:inconclusive robustCov95:inconclusive |
| R-practice|d365|phi0.3|none | M0 | reaction | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.950 | 0.917 | -0.013 (0.005) | -0.043 | – | 0.050 | 0.054 | 0.051 | robustRej05:n/a robustCov95:pass |
| R-practice|d365|phi0.3|none | M0 | attention | 0.00 | 120/120 | 0.000 | 0.017 | 0.058 | – | 0.983 | 0.942 | -0.001 (0.004) | – | -0.026 | 0.046 | 0.054 | 0.046 | robustRej05:pass robustCov95:pass |
| R-practice|d365|phi0.3|none | M0 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.958 | 0.925 | -0.011 (0.004) | -0.036 | – | 0.049 | 0.054 | 0.050 | robustRej05:n/a robustCov95:pass |
| R-practice|d365|phi0.3|none | M0 | processing_speed | 0.00 | 120/120 | 0.000 | 0.050 | 0.100 | – | 0.942 | 0.900 | -0.000 (0.005) | – | -0.009 | 0.055 | 0.054 | 0.054 | robustRej05:inconclusive robustCov95:pass |
| R-practice|d365|phi0.3|none | M1 | reaction | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.950 | 0.908 | -0.012 (0.005) | -0.040 | – | 0.052 | 0.055 | 0.054 | robustRej05:n/a robustCov95:pass |
| R-practice|d365|phi0.3|none | M1 | attention | 0.00 | 120/120 | 0.000 | 0.033 | 0.058 | – | 0.967 | 0.933 | -0.002 (0.005) | – | -0.036 | 0.051 | 0.055 | 0.051 | robustRej05:pass robustCov95:pass |
| R-practice|d365|phi0.3|none | M1 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.958 | 0.900 | -0.012 (0.005) | -0.039 | – | 0.053 | 0.055 | 0.054 | robustRej05:n/a robustCov95:pass |
| R-practice|d365|phi0.3|none | M1 | processing_speed | 0.00 | 120/120 | 0.000 | 0.050 | 0.092 | – | 0.950 | 0.908 | 0.000 (0.005) | – | 0.005 | 0.055 | 0.056 | 0.055 | robustRej05:inconclusive robustCov95:pass |
| R-practice|d365|phi0.3|none | M2 | reaction | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.950 | 0.917 | -0.011 (0.005) | -0.038 | – | 0.052 | 0.056 | 0.053 | robustRej05:n/a robustCov95:pass |
| R-practice|d365|phi0.3|none | M2 | attention | 0.00 | 120/120 | 0.000 | 0.033 | 0.058 | – | 0.967 | 0.942 | -0.002 (0.005) | – | -0.030 | 0.051 | 0.055 | 0.051 | robustRej05:pass robustCov95:pass |
| R-practice|d365|phi0.3|none | M2 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.958 | 0.900 | -0.011 (0.005) | -0.037 | – | 0.053 | 0.056 | 0.054 | robustRej05:n/a robustCov95:pass |
| R-practice|d365|phi0.3|none | M2 | processing_speed | 0.00 | 120/120 | 0.000 | 0.050 | 0.092 | – | 0.942 | 0.908 | 0.001 (0.005) | – | 0.015 | 0.055 | 0.056 | 0.055 | robustRej05:inconclusive robustCov95:pass |
| R-practice|d365|phi0.3|none | OLS | reaction | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.942 | 0.900 | -0.012 (0.005) | -0.041 | – | 0.056 | 0.056 | 0.057 | robustRej05:n/a robustCov95:pass |
| R-practice|d365|phi0.3|none | OLS | attention | 0.00 | 120/120 | 0.000 | 0.025 | 0.067 | – | 0.975 | 0.933 | 0.001 (0.005) | – | 0.009 | 0.054 | 0.056 | 0.054 | robustRej05:pass robustCov95:pass |
| R-practice|d365|phi0.3|none | OLS | working_memory | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.950 | 0.867 | -0.011 (0.005) | -0.035 | – | 0.057 | 0.056 | 0.058 | robustRej05:n/a robustCov95:pass |
| R-practice|d365|phi0.3|none | OLS | processing_speed | 0.00 | 120/120 | 0.000 | 0.067 | 0.108 | – | 0.933 | 0.892 | 0.001 (0.005) | – | 0.023 | 0.060 | 0.056 | 0.059 | robustRej05:inconclusive robustCov95:pass |
| R-drift|d365|phi0.3|none | M0 | reaction | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.908 | 0.875 | -0.017 (0.005) | -0.056 | – | 0.057 | 0.055 | 0.059 | robustRej05:n/a robustCov95:inconclusive |
| R-drift|d365|phi0.3|none | M0 | attention | 0.00 | 120/120 | 0.000 | 0.075 | 0.117 | – | 0.917 | 0.875 | 0.008 (0.005) | – | 0.130 | 0.060 | 0.055 | 0.060 | robustRej05:inconclusive robustCov95:pass |
| R-drift|d365|phi0.3|none | M0 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.950 | 0.892 | -0.018 (0.005) | -0.061 | – | 0.051 | 0.054 | 0.054 | robustRej05:n/a robustCov95:pass |
| R-drift|d365|phi0.3|none | M0 | processing_speed | 0.00 | 120/120 | 0.000 | 0.017 | 0.067 | – | 0.983 | 0.925 | -0.001 (0.005) | – | -0.017 | 0.051 | 0.055 | 0.050 | robustRej05:pass robustCov95:pass |
| R-drift|d365|phi0.3|none | M1 | reaction | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.917 | 0.875 | -0.017 (0.005) | -0.056 | – | 0.059 | 0.056 | 0.061 | robustRej05:n/a robustCov95:pass |
| R-drift|d365|phi0.3|none | M1 | attention | 0.00 | 120/120 | 0.000 | 0.075 | 0.108 | – | 0.925 | 0.875 | 0.007 (0.006) | – | 0.115 | 0.062 | 0.056 | 0.062 | robustRej05:inconclusive robustCov95:pass |
| R-drift|d365|phi0.3|none | M1 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.925 | 0.875 | -0.020 (0.005) | -0.066 | – | 0.053 | 0.056 | 0.056 | robustRej05:n/a robustCov95:pass |
| R-drift|d365|phi0.3|none | M1 | processing_speed | 0.00 | 120/120 | 0.000 | 0.033 | 0.075 | – | 0.967 | 0.925 | -0.002 (0.005) | – | -0.032 | 0.053 | 0.057 | 0.052 | robustRej05:pass robustCov95:pass |
| R-drift|d365|phi0.3|none | M2 | reaction | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.917 | 0.900 | -0.016 (0.005) | -0.055 | – | 0.059 | 0.056 | 0.061 | robustRej05:n/a robustCov95:pass |
| R-drift|d365|phi0.3|none | M2 | attention | 0.00 | 120/120 | 0.000 | 0.083 | 0.117 | – | 0.917 | 0.875 | 0.008 (0.006) | – | 0.124 | 0.062 | 0.056 | 0.063 | robustRej05:inconclusive robustCov95:pass |
| R-drift|d365|phi0.3|none | M2 | working_memory | 0.30 | 120/120 | 0.000 | – | – | 1.000 | 0.933 | 0.867 | -0.020 (0.005) | -0.065 | – | 0.053 | 0.056 | 0.056 | robustRej05:n/a robustCov95:pass |
| R-drift|d365|phi0.3|none | M2 | processing_speed | 0.00 | 120/120 | 0.000 | 0.033 | 0.075 | – | 0.958 | 0.925 | -0.001 (0.005) | – | -0.023 | 0.053 | 0.057 | 0.053 | robustRej05:pass robustCov95:pass |
| R-drift|d365|phi0.3|none | OLS | reaction | 0.30 | 120/120 | 0.000 | – | – | 0.992 | 0.908 | 0.875 | -0.013 (0.006) | -0.044 | – | 0.067 | 0.059 | 0.068 | robustRej05:n/a robustCov95:inconclusive |
| R-drift|d365|phi0.3|none | OLS | attention | 0.00 | 120/120 | 0.000 | 0.125 | 0.150 | – | 0.875 | 0.850 | 0.010 (0.007) | – | 0.137 | 0.073 | 0.059 | 0.073 | robustRej05:inconclusive robustCov95:inconclusive |
| R-drift|d365|phi0.3|none | OLS | working_memory | 0.30 | 120/120 | 0.000 | – | – | 0.992 | 0.900 | 0.825 | -0.021 (0.006) | -0.069 | – | 0.069 | 0.059 | 0.071 | robustRej05:n/a robustCov95:inconclusive |
| R-drift|d365|phi0.3|none | OLS | processing_speed | 0.00 | 120/120 | 0.000 | 0.067 | 0.142 | – | 0.933 | 0.858 | -0.004 (0.006) | – | -0.055 | 0.065 | 0.059 | 0.065 | robustRej05:inconclusive robustCov95:pass |
| R-influential|d60|phi0.3|none | M0 | reaction | 0.00 | 56/120 | 0.533 | 0.857 | 0.964 | – | 0.143 | 0.036 | -0.155 (0.007) | – | -3.078 | 0.050 | 0.048 | 0.163 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d60|phi0.3|none | M0 | attention | 0.00 | 46/120 | 0.617 | 0.848 | 0.913 | – | 0.152 | 0.087 | -0.163 (0.007) | – | -3.297 | 0.049 | 0.046 | 0.170 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d60|phi0.3|none | M0 | working_memory | 0.00 | 48/120 | 0.600 | 0.854 | 0.917 | – | 0.146 | 0.083 | -0.153 (0.007) | – | -3.353 | 0.046 | 0.046 | 0.159 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d60|phi0.3|none | M0 | processing_speed | 0.00 | 50/120 | 0.583 | 0.880 | 0.940 | – | 0.120 | 0.060 | -0.152 (0.006) | – | -3.471 | 0.044 | 0.047 | 0.158 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d60|phi0.3|none | M1 | reaction | 0.00 | 54/120 | 0.550 | 0.889 | 0.944 | – | 0.093 | 0.037 | -0.163 (0.007) | – | -3.186 | 0.051 | 0.049 | 0.171 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d60|phi0.3|none | M1 | attention | 0.00 | 48/120 | 0.600 | 0.854 | 0.896 | – | 0.146 | 0.083 | -0.158 (0.007) | – | -3.063 | 0.052 | 0.048 | 0.166 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d60|phi0.3|none | M1 | working_memory | 0.00 | 54/120 | 0.550 | 0.870 | 0.907 | – | 0.130 | 0.093 | -0.155 (0.007) | – | -3.159 | 0.049 | 0.048 | 0.163 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d60|phi0.3|none | M1 | processing_speed | 0.00 | 57/120 | 0.525 | 0.877 | 0.895 | – | 0.123 | 0.105 | -0.153 (0.006) | – | -3.363 | 0.045 | 0.048 | 0.159 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d60|phi0.3|none | M2 | reaction | 0.00 | 54/120 | 0.550 | 0.852 | 0.944 | – | 0.148 | 0.037 | -0.163 (0.007) | – | -3.108 | 0.053 | 0.049 | 0.172 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d60|phi0.3|none | M2 | attention | 0.00 | 50/120 | 0.583 | 0.820 | 0.900 | – | 0.180 | 0.100 | -0.160 (0.007) | – | -3.080 | 0.052 | 0.048 | 0.168 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d60|phi0.3|none | M2 | working_memory | 0.00 | 55/120 | 0.542 | 0.836 | 0.909 | – | 0.164 | 0.091 | -0.155 (0.006) | – | -3.254 | 0.048 | 0.049 | 0.162 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d60|phi0.3|none | M2 | processing_speed | 0.00 | 54/120 | 0.550 | 0.815 | 0.907 | – | 0.185 | 0.093 | -0.155 (0.007) | – | -3.231 | 0.048 | 0.049 | 0.162 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d60|phi0.3|none | OLS | reaction | 0.00 | 120/120 | 0.000 | 0.808 | 0.908 | – | 0.192 | 0.092 | -0.152 (0.004) | – | -3.340 | 0.045 | 0.053 | 0.159 | robustRej05:fail robustCov95:fail |
| R-influential|d60|phi0.3|none | OLS | attention | 0.00 | 120/120 | 0.000 | 0.867 | 0.925 | – | 0.133 | 0.075 | -0.158 (0.004) | – | -3.646 | 0.043 | 0.053 | 0.164 | robustRej05:fail robustCov95:fail |
| R-influential|d60|phi0.3|none | OLS | working_memory | 0.00 | 120/120 | 0.000 | 0.783 | 0.883 | – | 0.217 | 0.117 | -0.156 (0.004) | – | -3.314 | 0.047 | 0.053 | 0.163 | robustRej05:fail robustCov95:fail |
| R-influential|d60|phi0.3|none | OLS | processing_speed | 0.00 | 120/120 | 0.000 | 0.792 | 0.883 | – | 0.208 | 0.117 | -0.150 (0.004) | – | -3.250 | 0.046 | 0.053 | 0.156 | robustRej05:fail robustCov95:fail |
| R-influential|d120|phi0.3|none | M0 | reaction | 0.00 | 31/120 | 0.742 | 0.935 | 0.968 | – | 0.065 | 0.032 | -0.151 (0.007) | – | -3.887 | 0.039 | 0.045 | 0.156 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d120|phi0.3|none | M0 | attention | 0.00 | 38/120 | 0.683 | 0.974 | 1.000 | – | 0.026 | 0.000 | -0.157 (0.007) | – | -3.886 | 0.040 | 0.044 | 0.162 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d120|phi0.3|none | M0 | working_memory | 0.00 | 27/120 | 0.775 | 0.963 | 0.963 | – | 0.037 | 0.037 | -0.144 (0.007) | – | -4.008 | 0.036 | 0.043 | 0.148 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d120|phi0.3|none | M0 | processing_speed | 0.00 | 26/120 | 0.783 | 0.885 | 0.962 | – | 0.115 | 0.038 | -0.149 (0.008) | – | -3.450 | 0.043 | 0.044 | 0.155 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d120|phi0.3|none | M1 | reaction | 0.00 | 35/120 | 0.708 | 0.971 | 0.971 | – | 0.029 | 0.029 | -0.152 (0.006) | – | -4.003 | 0.038 | 0.046 | 0.156 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d120|phi0.3|none | M1 | attention | 0.00 | 36/120 | 0.700 | 0.917 | 0.972 | – | 0.083 | 0.000 | -0.159 (0.007) | – | -3.883 | 0.041 | 0.045 | 0.164 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d120|phi0.3|none | M1 | working_memory | 0.00 | 30/120 | 0.750 | 0.967 | 0.967 | – | 0.033 | 0.033 | -0.144 (0.007) | – | -3.948 | 0.036 | 0.044 | 0.148 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d120|phi0.3|none | M1 | processing_speed | 0.00 | 26/120 | 0.783 | 0.808 | 0.885 | – | 0.192 | 0.115 | -0.147 (0.010) | – | -2.967 | 0.049 | 0.044 | 0.154 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d120|phi0.3|none | M2 | reaction | 0.00 | 39/120 | 0.675 | 0.923 | 0.974 | – | 0.077 | 0.026 | -0.148 (0.006) | – | -3.871 | 0.038 | 0.046 | 0.153 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d120|phi0.3|none | M2 | attention | 0.00 | 34/120 | 0.717 | 0.912 | 0.971 | – | 0.088 | 0.029 | -0.158 (0.007) | – | -3.929 | 0.040 | 0.045 | 0.163 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d120|phi0.3|none | M2 | working_memory | 0.00 | 31/120 | 0.742 | 0.935 | 0.935 | – | 0.065 | 0.065 | -0.141 (0.007) | – | -3.599 | 0.039 | 0.045 | 0.147 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d120|phi0.3|none | M2 | processing_speed | 0.00 | 28/120 | 0.767 | 0.786 | 0.893 | – | 0.179 | 0.107 | -0.149 (0.009) | – | -2.969 | 0.050 | 0.045 | 0.157 | robustRej05:insufficient data robustCov95:insufficient data |
| R-influential|d120|phi0.3|none | OLS | reaction | 0.00 | 120/120 | 0.000 | 0.858 | 0.900 | – | 0.142 | 0.100 | -0.139 (0.004) | – | -3.160 | 0.044 | 0.048 | 0.146 | robustRej05:fail robustCov95:fail |
| R-influential|d120|phi0.3|none | OLS | attention | 0.00 | 120/120 | 0.000 | 0.858 | 0.900 | – | 0.142 | 0.100 | -0.143 (0.004) | – | -3.439 | 0.041 | 0.048 | 0.148 | robustRej05:fail robustCov95:fail |
| R-influential|d120|phi0.3|none | OLS | working_memory | 0.00 | 120/120 | 0.000 | 0.842 | 0.867 | – | 0.158 | 0.133 | -0.133 (0.004) | – | -3.122 | 0.042 | 0.049 | 0.139 | robustRej05:fail robustCov95:fail |
| R-influential|d120|phi0.3|none | OLS | processing_speed | 0.00 | 120/120 | 0.000 | 0.792 | 0.883 | – | 0.208 | 0.117 | -0.140 (0.004) | – | -3.206 | 0.044 | 0.048 | 0.146 | robustRej05:fail robustCov95:fail |

#### Tier E, every method and domain

| Cell | Method | Domain | truth | m/reps | refusal | rej .05 | rej .10 | power .05 | cov 95 | cov 90 | bias (MCSE) | rel. bias | std. bias | emp. SE | mean SE | RMSE | verdicts |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| E-unmeasured|d120|phi0.3|none | M0 | reaction | 0.30 | 100/100 | 0.000 | – | – | 0.910 | 0.890 | 0.860 | 0.032 (0.010) | 0.108 | – | 0.100 | 0.092 | 0.104 | – |
| E-unmeasured|d120|phi0.3|none | M0 | attention | 0.00 | 100/100 | 0.000 | 0.110 | 0.200 | – | 0.890 | 0.800 | 0.041 (0.010) | – | 0.413 | 0.100 | 0.092 | 0.107 | – |
| E-unmeasured|d120|phi0.3|none | M0 | working_memory | 0.30 | 100/100 | 0.000 | – | – | 0.920 | 0.890 | 0.810 | 0.042 (0.011) | 0.139 | – | 0.110 | 0.092 | 0.117 | – |
| E-unmeasured|d120|phi0.3|none | M0 | processing_speed | 0.00 | 100/100 | 0.000 | 0.070 | 0.130 | – | 0.930 | 0.870 | 0.031 (0.010) | – | 0.310 | 0.098 | 0.094 | 0.102 | – |
| E-unmeasured|d120|phi0.3|none | M1 | reaction | 0.30 | 100/100 | 0.000 | – | – | 0.890 | 0.900 | 0.840 | 0.035 (0.010) | 0.117 | – | 0.103 | 0.095 | 0.108 | – |
| E-unmeasured|d120|phi0.3|none | M1 | attention | 0.00 | 100/100 | 0.000 | 0.100 | 0.160 | – | 0.890 | 0.840 | 0.040 (0.011) | – | 0.372 | 0.106 | 0.095 | 0.113 | – |
| E-unmeasured|d120|phi0.3|none | M1 | working_memory | 0.30 | 100/100 | 0.000 | – | – | 0.870 | 0.890 | 0.770 | 0.046 (0.011) | 0.152 | – | 0.114 | 0.095 | 0.122 | – |
| E-unmeasured|d120|phi0.3|none | M1 | processing_speed | 0.00 | 100/100 | 0.000 | 0.070 | 0.140 | – | 0.930 | 0.860 | 0.033 (0.010) | – | 0.318 | 0.104 | 0.097 | 0.109 | – |
| E-unmeasured|d120|phi0.3|none | M2 | reaction | 0.30 | 100/100 | 0.000 | – | – | 0.890 | 0.900 | 0.840 | 0.034 (0.010) | 0.113 | – | 0.103 | 0.096 | 0.108 | – |
| E-unmeasured|d120|phi0.3|none | M2 | attention | 0.00 | 100/100 | 0.000 | 0.090 | 0.180 | – | 0.900 | 0.820 | 0.042 (0.011) | – | 0.391 | 0.106 | 0.095 | 0.114 | – |
| E-unmeasured|d120|phi0.3|none | M2 | working_memory | 0.30 | 100/100 | 0.000 | – | – | 0.870 | 0.860 | 0.790 | 0.046 (0.012) | 0.155 | – | 0.116 | 0.095 | 0.124 | – |
| E-unmeasured|d120|phi0.3|none | M2 | processing_speed | 0.00 | 100/100 | 0.000 | 0.070 | 0.130 | – | 0.920 | 0.870 | 0.035 (0.010) | – | 0.336 | 0.104 | 0.098 | 0.109 | – |
| E-unmeasured|d120|phi0.3|none | OLS | reaction | 0.30 | 100/100 | 0.000 | – | – | 0.910 | 0.820 | 0.750 | 0.070 (0.012) | 0.233 | – | 0.117 | 0.095 | 0.136 | – |
| E-unmeasured|d120|phi0.3|none | OLS | attention | 0.00 | 100/100 | 0.000 | 0.240 | 0.320 | – | 0.760 | 0.680 | 0.085 (0.013) | – | 0.669 | 0.127 | 0.095 | 0.153 | – |
| E-unmeasured|d120|phi0.3|none | OLS | working_memory | 0.30 | 100/100 | 0.000 | – | – | 0.930 | 0.760 | 0.700 | 0.077 (0.012) | 0.255 | – | 0.120 | 0.094 | 0.141 | – |
| E-unmeasured|d120|phi0.3|none | OLS | processing_speed | 0.00 | 100/100 | 0.000 | 0.160 | 0.250 | – | 0.840 | 0.750 | 0.076 (0.011) | – | 0.688 | 0.111 | 0.096 | 0.134 | – |
| E-stress-confound|d120|phi0.3|none | M0 | reaction | 0.30 | 100/100 | 0.000 | – | – | 0.420 | 0.710 | 0.610 | -0.133 (0.010) | -0.444 | – | 0.102 | 0.094 | 0.167 | – |
| E-stress-confound|d120|phi0.3|none | M0 | attention | 0.00 | 100/100 | 0.000 | 0.260 | 0.420 | – | 0.720 | 0.580 | -0.126 (0.010) | – | -1.264 | 0.100 | 0.093 | 0.160 | – |
| E-stress-confound|d120|phi0.3|none | M0 | working_memory | 0.30 | 100/100 | 0.000 | – | – | 0.470 | 0.750 | 0.610 | -0.135 (0.010) | -0.449 | – | 0.095 | 0.093 | 0.165 | – |
| E-stress-confound|d120|phi0.3|none | M0 | processing_speed | 0.00 | 100/100 | 0.000 | 0.160 | 0.250 | – | 0.830 | 0.750 | -0.109 (0.010) | – | -1.044 | 0.105 | 0.092 | 0.151 | – |
| E-stress-confound|d120|phi0.3|none | M1 | reaction | 0.30 | 100/100 | 0.000 | – | – | 0.370 | 0.730 | 0.570 | -0.139 (0.010) | -0.464 | – | 0.104 | 0.097 | 0.174 | – |
| E-stress-confound|d120|phi0.3|none | M1 | attention | 0.00 | 100/100 | 0.000 | 0.290 | 0.380 | – | 0.680 | 0.620 | -0.128 (0.010) | – | -1.237 | 0.104 | 0.096 | 0.165 | – |
| E-stress-confound|d120|phi0.3|none | M1 | working_memory | 0.30 | 100/100 | 0.000 | – | – | 0.370 | 0.740 | 0.600 | -0.140 (0.010) | -0.466 | – | 0.100 | 0.097 | 0.172 | – |
| E-stress-confound|d120|phi0.3|none | M1 | processing_speed | 0.00 | 100/100 | 0.000 | 0.190 | 0.280 | – | 0.810 | 0.720 | -0.114 (0.011) | – | -1.070 | 0.106 | 0.095 | 0.155 | – |
| E-stress-confound|d120|phi0.3|none | M2 | reaction | 0.30 | 100/100 | 0.000 | – | – | 0.670 | 0.950 | 0.910 | -0.039 (0.010) | -0.129 | – | 0.101 | 0.102 | 0.108 | – |
| E-stress-confound|d120|phi0.3|none | M2 | attention | 0.00 | 100/100 | 0.000 | 0.060 | 0.110 | – | 0.940 | 0.870 | -0.026 (0.010) | – | -0.256 | 0.102 | 0.101 | 0.105 | – |
| E-stress-confound|d120|phi0.3|none | M2 | working_memory | 0.30 | 100/100 | 0.000 | – | – | 0.710 | 0.940 | 0.880 | -0.039 (0.010) | -0.131 | – | 0.102 | 0.102 | 0.109 | – |
| E-stress-confound|d120|phi0.3|none | M2 | processing_speed | 0.00 | 100/100 | 0.000 | 0.050 | 0.140 | – | 0.950 | 0.860 | -0.003 (0.011) | – | -0.027 | 0.112 | 0.100 | 0.111 | – |
| E-stress-confound|d120|phi0.3|none | OLS | reaction | 0.30 | 100/100 | 0.000 | – | – | 0.240 | 0.520 | 0.380 | -0.188 (0.012) | -0.628 | – | 0.118 | 0.099 | 0.222 | – |
| E-stress-confound|d120|phi0.3|none | OLS | attention | 0.00 | 100/100 | 0.000 | 0.430 | 0.580 | – | 0.570 | 0.420 | -0.180 (0.011) | – | -1.593 | 0.113 | 0.098 | 0.212 | – |
| E-stress-confound|d120|phi0.3|none | OLS | working_memory | 0.30 | 100/100 | 0.000 | – | – | 0.240 | 0.570 | 0.430 | -0.189 (0.011) | -0.629 | – | 0.107 | 0.099 | 0.217 | – |
| E-stress-confound|d120|phi0.3|none | OLS | processing_speed | 0.00 | 100/100 | 0.000 | 0.320 | 0.520 | – | 0.680 | 0.480 | -0.160 (0.011) | – | -1.439 | 0.111 | 0.098 | 0.195 | – |
| E-stress-mediator|d120|phi0.3|none | M0 | reaction | 0.12 | 100/100 | 0.000 | – | – | 0.260 | 0.940 | 0.870 | 0.003 (0.010) | 0.022 | – | 0.100 | 0.096 | 0.099 | – |
| E-stress-mediator|d120|phi0.3|none | M0 | attention | -0.18 | 100/100 | 0.000 | – | – | 0.350 | 0.950 | 0.890 | 0.013 (0.010) | -0.074 | – | 0.104 | 0.098 | 0.104 | – |
| E-stress-mediator|d120|phi0.3|none | M0 | working_memory | 0.12 | 100/100 | 0.000 | – | – | 0.230 | 0.920 | 0.890 | 0.007 (0.010) | 0.059 | – | 0.096 | 0.097 | 0.096 | – |
| E-stress-mediator|d120|phi0.3|none | M0 | processing_speed | -0.18 | 100/100 | 0.000 | – | – | 0.330 | 0.900 | 0.830 | 0.030 (0.011) | -0.169 | – | 0.112 | 0.097 | 0.115 | – |
| E-stress-mediator|d120|phi0.3|none | M1 | reaction | 0.12 | 100/100 | 0.000 | – | – | 0.200 | 0.940 | 0.880 | 0.003 (0.010) | 0.024 | – | 0.103 | 0.100 | 0.102 | – |
| E-stress-mediator|d120|phi0.3|none | M1 | attention | -0.18 | 100/100 | 0.000 | – | – | 0.370 | 0.900 | 0.830 | 0.015 (0.011) | -0.082 | – | 0.114 | 0.102 | 0.114 | – |
| E-stress-mediator|d120|phi0.3|none | M1 | working_memory | 0.12 | 100/100 | 0.000 | – | – | 0.220 | 0.950 | 0.910 | 0.008 (0.010) | 0.063 | – | 0.097 | 0.100 | 0.097 | – |
| E-stress-mediator|d120|phi0.3|none | M1 | processing_speed | -0.18 | 100/100 | 0.000 | – | – | 0.300 | 0.890 | 0.850 | 0.033 (0.012) | -0.185 | – | 0.116 | 0.101 | 0.120 | – |
| E-stress-mediator|d120|phi0.3|none | M2 | reaction | 0.12 | 100/100 | 0.000 | – | – | 0.680 | 0.720 | 0.550 | 0.165 (0.012) | 1.371 | – | 0.116 | 0.113 | 0.201 | – |
| E-stress-mediator|d120|phi0.3|none | M2 | attention | -0.18 | 100/100 | 0.000 | – | – | 0.050 | 0.600 | 0.510 | 0.188 (0.012) | -1.047 | – | 0.125 | 0.115 | 0.226 | – |
| E-stress-mediator|d120|phi0.3|none | M2 | working_memory | 0.12 | 100/100 | 0.000 | – | – | 0.680 | 0.690 | 0.630 | 0.170 (0.012) | 1.416 | – | 0.115 | 0.114 | 0.205 | – |
| E-stress-mediator|d120|phi0.3|none | M2 | processing_speed | -0.18 | 100/100 | 0.000 | – | – | 0.060 | 0.530 | 0.430 | 0.206 (0.012) | -1.147 | – | 0.123 | 0.114 | 0.240 | – |
| E-stress-mediator|d120|phi0.3|none | OLS | reaction | 0.12 | 100/100 | 0.000 | – | – | 0.230 | 0.920 | 0.900 | 0.005 (0.011) | 0.044 | – | 0.105 | 0.102 | 0.105 | – |
| E-stress-mediator|d120|phi0.3|none | OLS | attention | -0.18 | 100/100 | 0.000 | – | – | 0.400 | 0.880 | 0.820 | 0.012 (0.012) | -0.065 | – | 0.117 | 0.104 | 0.117 | – |
| E-stress-mediator|d120|phi0.3|none | OLS | working_memory | 0.12 | 100/100 | 0.000 | – | – | 0.220 | 0.960 | 0.930 | 0.003 (0.010) | 0.027 | – | 0.102 | 0.103 | 0.102 | – |
| E-stress-mediator|d120|phi0.3|none | OLS | processing_speed | -0.18 | 100/100 | 0.000 | – | – | 0.320 | 0.850 | 0.750 | 0.031 (0.013) | -0.171 | – | 0.128 | 0.103 | 0.131 | – |
| E-meas-error|d120|phi0.3|none | M0 | reaction | 0.30 | 100/100 | 0.000 | – | – | 0.740 | 0.850 | 0.690 | -0.087 (0.008) | -0.290 | – | 0.084 | 0.082 | 0.121 | – |
| E-meas-error|d120|phi0.3|none | M0 | attention | 0.00 | 100/100 | 0.000 | 0.040 | 0.050 | – | 0.960 | 0.950 | -0.012 (0.008) | – | -0.160 | 0.077 | 0.081 | 0.078 | – |
| E-meas-error|d120|phi0.3|none | M0 | working_memory | 0.30 | 100/100 | 0.000 | – | – | 0.650 | 0.710 | 0.620 | -0.109 (0.009) | -0.363 | – | 0.088 | 0.081 | 0.140 | – |
| E-meas-error|d120|phi0.3|none | M0 | processing_speed | 0.00 | 100/100 | 0.000 | 0.080 | 0.100 | – | 0.920 | 0.900 | -0.004 (0.009) | – | -0.049 | 0.089 | 0.079 | 0.089 | – |
| E-meas-error|d120|phi0.3|none | M1 | reaction | 0.30 | 100/100 | 0.000 | – | – | 0.670 | 0.790 | 0.740 | -0.091 (0.009) | -0.303 | – | 0.085 | 0.084 | 0.125 | – |
| E-meas-error|d120|phi0.3|none | M1 | attention | 0.00 | 100/100 | 0.000 | 0.030 | 0.070 | – | 0.960 | 0.930 | -0.014 (0.008) | – | -0.179 | 0.077 | 0.083 | 0.078 | – |
| E-meas-error|d120|phi0.3|none | M1 | working_memory | 0.30 | 100/100 | 0.000 | – | – | 0.610 | 0.710 | 0.620 | -0.113 (0.009) | -0.375 | – | 0.091 | 0.084 | 0.144 | – |
| E-meas-error|d120|phi0.3|none | M1 | processing_speed | 0.00 | 100/100 | 0.000 | 0.060 | 0.100 | – | 0.940 | 0.900 | -0.004 (0.009) | – | -0.041 | 0.090 | 0.082 | 0.089 | – |
| E-meas-error|d120|phi0.3|none | M2 | reaction | 0.30 | 100/100 | 0.000 | – | – | 0.620 | 0.810 | 0.730 | -0.091 (0.008) | -0.304 | – | 0.085 | 0.085 | 0.124 | – |
| E-meas-error|d120|phi0.3|none | M2 | attention | 0.00 | 99/100 | 0.010 | 0.030 | 0.061 | – | 0.960 | 0.939 | -0.017 (0.008) | – | -0.214 | 0.077 | 0.084 | 0.079 | – |
| E-meas-error|d120|phi0.3|none | M2 | working_memory | 0.30 | 99/100 | 0.010 | – | – | 0.566 | 0.707 | 0.636 | -0.114 (0.009) | -0.382 | – | 0.092 | 0.085 | 0.147 | – |
| E-meas-error|d120|phi0.3|none | M2 | processing_speed | 0.00 | 100/100 | 0.000 | 0.050 | 0.120 | – | 0.940 | 0.870 | -0.005 (0.009) | – | -0.058 | 0.092 | 0.083 | 0.091 | – |
| E-meas-error|d120|phi0.3|none | OLS | reaction | 0.30 | 100/100 | 0.000 | – | – | 0.710 | 0.870 | 0.800 | -0.070 (0.009) | -0.235 | – | 0.090 | 0.087 | 0.114 | – |
| E-meas-error|d120|phi0.3|none | OLS | attention | 0.00 | 100/100 | 0.000 | 0.050 | 0.110 | – | 0.950 | 0.890 | -0.012 (0.009) | – | -0.137 | 0.088 | 0.086 | 0.088 | – |
| E-meas-error|d120|phi0.3|none | OLS | working_memory | 0.30 | 100/100 | 0.000 | – | – | 0.640 | 0.780 | 0.720 | -0.097 (0.010) | -0.323 | – | 0.096 | 0.087 | 0.136 | – |
| E-meas-error|d120|phi0.3|none | OLS | processing_speed | 0.00 | 100/100 | 0.000 | 0.060 | 0.100 | – | 0.940 | 0.900 | -0.002 (0.009) | – | -0.026 | 0.093 | 0.085 | 0.092 | – |

#### Refusal reasons (minimum applied)

| Cell | Method | reasons |
|---|---|---|
| P-null|d60|phi0.3|none | M0 | excessive_influence 2 |
| P-null|d60|phi0.3|none | M1 | excessive_influence 2 |
| P-null|d60|phi0.3|none | M2 | excessive_influence 4 |
| P-null|d60|phi0.3|mcar | M0 | insufficient_aligned_observations 85, excessive_influence 6 |
| P-null|d60|phi0.3|mcar | M1 | insufficient_aligned_observations 85, excessive_influence 9, near_zero_variance 1 |
| P-null|d60|phi0.3|mcar | M2 | insufficient_aligned_observations 85, excessive_influence 14, unstable_ar_estimate 1, near_zero_variance 1 |
| P-null|d60|phi0.3|mcar | OLS | insufficient_aligned_observations 85 |
| P-null|d60|phi0.6|none | M1 | excessive_influence 1 |
| P-null|d60|phi0.6|none | M2 | excessive_influence 1 |
| P-null|d60|phi0.6|mcar | M0 | insufficient_aligned_observations 92, excessive_influence 3 |
| P-null|d60|phi0.6|mcar | M1 | insufficient_aligned_observations 92, excessive_influence 5, near_zero_variance 2 |
| P-null|d60|phi0.6|mcar | M2 | insufficient_aligned_observations 92, excessive_influence 12, near_zero_variance 2 |
| P-null|d60|phi0.6|mcar | OLS | insufficient_aligned_observations 92 |
| P-null|d120|phi0.3|mcar | M0 | excessive_influence 1 |
| P-null|d120|phi0.3|mcar | M1 | excessive_influence 3 |
| P-null|d120|phi0.3|mcar | M2 | excessive_influence 4 |
| P-null|d120|phi0.6|mcar | M0 | excessive_influence 3 |
| P-null|d120|phi0.6|mcar | M1 | excessive_influence 5 |
| P-null|d120|phi0.6|mcar | M2 | excessive_influence 4 |
| P-null|d30|phi0.3|none | M0 | insufficient_aligned_observations 200 |
| P-null|d30|phi0.3|none | M1 | insufficient_aligned_observations 200 |
| P-null|d30|phi0.3|none | M2 | insufficient_aligned_observations 200 |
| P-null|d30|phi0.3|none | OLS | insufficient_aligned_observations 200 |
| P-null|d90|phi0.3|none | M0 | excessive_influence 1 |
| P-effect|d60|phi0.3|none | M1 | excessive_influence 2 |
| P-effect|d60|phi0.3|none | M2 | excessive_influence 1 |
| P-effect|d60|phi0.6|none | M0 | excessive_influence 2 |
| P-effect|d60|phi0.6|none | M1 | excessive_influence 3 |
| P-effect|d60|phi0.6|none | M2 | excessive_influence 7 |
| P-effect|d120|phi0.6|none | M0 | excessive_influence 1 |
| P-effect|d120|phi0.6|none | M1 | excessive_influence 1 |
| P-effect|d120|phi0.6|none | M2 | excessive_influence 1 |
| P-mediator|d120|phi0.3|none | M0 | excessive_influence 1 |
| P-mediator|d120|phi0.3|none | M1 | excessive_influence 1 |
| P-mediator|d120|phi0.3|none | M2 | excessive_influence 1 |
| R-informative|d120|phi0.3|informative | M0 | excessive_influence 2 |
| R-informative|d120|phi0.3|informative | M1 | excessive_influence 3 |
| R-informative|d120|phi0.3|informative | M2 | excessive_influence 5 |
| R-ar2|d120|phi0.3|none | M0 | excessive_influence 1 |
| R-ar2|d120|phi0.3|none | M2 | excessive_influence 1 |
| R-t3|d120|phi0.3|none | M0 | excessive_influence 2 |
| R-t3|d120|phi0.3|none | M1 | excessive_influence 3 |
| R-t3|d120|phi0.3|none | M2 | excessive_influence 2 |
| R-hetero|d120|phi0.3|none | M0 | excessive_influence 11 |
| R-hetero|d120|phi0.3|none | M1 | excessive_influence 10 |
| R-hetero|d120|phi0.3|none | M2 | excessive_influence 10 |
| R-influential|d60|phi0.3|none | M0 | excessive_influence 64 |
| R-influential|d60|phi0.3|none | M1 | excessive_influence 66 |
| R-influential|d60|phi0.3|none | M2 | excessive_influence 66 |
| R-influential|d120|phi0.3|none | M0 | excessive_influence 89 |
| R-influential|d120|phi0.3|none | M1 | excessive_influence 85 |
| R-influential|d120|phi0.3|none | M2 | excessive_influence 81 |

