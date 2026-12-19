# Statistical engine, Phase 3.1: protocol v2 (pre-registered before any v2 simulation)

**Status.**
- **Origin.** Owner-requested, after the independent review of PR #15. Branch
  `improve/statistical-engine-phase-3-1`, stacked on PR #15.
- **Prototype only.** Nothing is wired. Production is unchanged: associations (SCORING_SPEC §9.2),
  scoring, `SCORING_VERSION`, schema, assessment timing, demo coefficients and screens.
- **Protocol v1 is preserved unchanged.** That covers `docs/STATISTICAL_ENGINE_PHASE3.md`,
  implementation `multivariable-0.1.0`, the Stage B pilot (`docs/STATISTICAL_INFERENCE_VALIDATION_3.md`,
  `docs/validation/inference3-pilot-rows.json`) and its seeds (`p3dev|…`). Nothing here re-scores or
  rewrites those results.
- **What this document fixes before any v2 run.**
  - the candidate method (W) and its interval construction;
  - the leverage and entry-validity rules;
  - the corrected estimands, the generators and the measures;
  - the verdicts, the selection and stop rules;
  - the seeds and the budget.
- **Changes after commit.** A change made after this document is committed and before the first v2
  pilot run is listed in §13 with its reason. A change after any v2 pilot result is a protocol v3.
  That is excluded by the stop rule (§12) unless the owner decides otherwise after review.
- **What the results describe.** Every threshold is an engineering assumption unless a source is
  given. Simulation results describe the simulation, not people.

## 0. What the review established and what v2 must answer

- **Stage A accepted.** The review accepted the Stage A implementation and the negative Stage B/C
  result. M1 with the C2 parametric bootstrap is not qualified.
- **v1 failure 1 (R-hetero).** With exposure-dependent noise variance, the null was rejected at
  0.164 [0.107, 0.242], against a robustness bound of 0.10.
- **v1 failure 2 (R-influential).** A single entry error escaped the DFBETAS rule in 22–48% of
  datasets. Accepted tests then rejected 81–97% of the time.
- **Blocking finding: wrong estimand.** The v1 simulator compared estimates with structural total
  effects (`truthOf`). The estimator targets a conditional observational GLS coefficient, which is
  not the same quantity under clipping, rounding, confounding, selection, feedback or
  misspecification.
- **Protocol gap.** Refusal-heavy cells could not fail.

v2 asks one bounded question:

> Does a calendar-aware wild bootstrap with HC3 studentization (candidate W), together with an
> outcome-independent entry and leverage screen, keep M1's inference within the unchanged v1
> tolerances?

The checks are made against the coefficient each model actually targets, with refusal-aware
measures, under the v1 scenarios and new heteroskedastic, high-exposure and contamination
scenarios.

## 1. Estimand (unchanged in substance; samples clarified)

**Question.** For one person, is short-form video on calendar day d − 1 associated with domain
performance on day d? The association is adjusted for pre-specified covariates and calendar AR(1)
error dependence. It is an observational, conditional association, not a causal effect.

**Covariate roles (provisionally accepted by the review, with its clarifications):**
- **Pre-exposure timing does not prove confounding.** Sleep logged on d − 1 is adjusted because it
  precedes the exposure and plausibly affects both exposure and performance. That is an assumption.
- **Outcome-day sleep is a possible mediator, not an established one.** It is not adjusted.
- **Total screen time is excluded.** Adjusting for it would target a different, substitution
  estimand: video replacing other screen use at fixed total screen time.
- **Exposure-day stress and work are sensitivity-only (M2).** Their ordering relative to the
  exposure is unknown.
- **AR(1) errors model persistence only.** They do not establish control of feedback or reverse
  causation.

**Samples (changed from v1, §4.3 there).** v1 fitted M0, M1 and M2 on the union-complete sample.
That made the primary M1 sample depend on M2's covariates, an unnecessary restriction. v2 uses:
- **Primary result:** M1 on the **M1-complete** sample. Each outcome day d needs a finite score, the
  exposure on d − 1, and sleep logged on d − 1. Weekend indicators come from the calendar and are
  always available.
- **Comparison block** (labelled `comparison_common_sample`): M0, M1 and M2 on the **common-complete**
  sample. This is the v1 union rule, so attenuation between models is not confounded by changing
  samples.
  - When the two samples coincide, the comparison M1 equals the primary M1 and is not refitted.
  - Differences between M0, M1 and M2 are never interpreted as mediation or confounding.
- **Validation covers both.** Criteria in §10 apply to the primary M1. Comparison-block measures are
  reported, and Tier E uses them.

**Conflicting duplicate dates (new; handled deterministically and independent of order).** The v1
rule was "first row of a duplicated date wins", which depends on order. v2 applies, per date and
per field:
- if every non-null value is equal, that value is used;
- if values conflict, the field is treated as missing on that date and the date and field are
  listed in `sample.conflicts`;
- a null never conflicts with a value.

This applies to each domain score and to each log field separately.

## 2. Candidate W: calendar-aware wild bootstrap with HC3 studentization

### 2.1 Notation

- **Days.** Sorted outcome days t_1 < … < t_n (integers), with gaps Δ_i = t_i − t_{i−1}.
- **Whitening.** For φ ∈ (−1, 1), with a_i = φ^{Δ_i}:
  - z_1 = w_1;
  - z_i = (w_i − a_i·w_{i−1}) / √(1 − a_i²).

  This is the exact Prais–Winsten transform with calendar gaps used by C2. Under a stationary AR(1)
  with marginal variance σ², the z_i are uncorrelated with variance σ². Write P_φ for this linear
  map.
- **Inverse transform (reconstruction).**
  - w_1 = z_1;
  - w_i = a_i·w_{i−1} + √(1 − a_i²)·z_i.

  It uses the actual calendar gaps.
- **Designs.** Full design X has columns intercept, trend, exposure and covariates; each column
  except the intercept is standardized as in v1. The restricted (null) design X₀ is X without the
  exposure column.
- **Fitted quantities.** φ̂ (full) and φ̃ (restricted) are profile-ML estimates on the v1 grid
  [−0.80, 0.97], step 0.01. Write Z = P_φ̂ X and z_y = P_φ̂ y.
  - β̂ = (Z'Z)⁻¹Z'z_y;
  - residuals ê = z_y − Zβ̂;
  - leverages h_i = Z_i(Z'Z)⁻¹Z_i'.

### 2.2 Statistic

**HC3 covariance in the whitened space** (MacKinnon & White, 1985; Long & Ervin, 2000):

  V̂ = (Z'Z)⁻¹ [Σ_i Z_i'Z_i · ê_i² / (1 − h_i)²] (Z'Z)⁻¹

- **Observed statistic:** t = β̂_X / √V̂_XX.
- **Undefined leverage.** If max h_i ≥ 1 − 10⁻⁸, HC3 is undefined. The test is refused
  (`hc3_undefined_leverage`).

### 2.3 Test: restricted wild bootstrap (imposes H₀: β_X = 0)

The restricted bootstrap is the recommended form for tests (Davidson & MacKinnon, 1999; Davidson &
Flachaire, 2008).
1. Fit the restricted model. This gives φ̃, γ̃, the whitened restricted residuals
   ẽ = P_φ̃(y − X₀γ̃), and the restricted leverages h̃_i from P_φ̃X₀.
2. For b = 1 … B (B = 499):
   - draw independent Rademacher multipliers v_i ∈ {−1, +1} (Liu, 1988; Mammen, 1993; Davidson &
     Flachaire, 2008);
   - form z*_i = v_i · ẽ_i / √(1 − h̃_i);
   - reconstruct w* = P_φ̃⁻¹ z* with the actual gaps;
   - set y* = X₀γ̃ + w*.
3. Refit the full model to y*: re-estimate φ on the same grid, then compute β̂*_X and the HC3
   statistic t* exactly as in §2.2.
4. **p-value:** p = (1 + #{b : |t*_b| ≥ |t|}) / (1 + B_ok), where B_ok counts the successful
   replicates.
   - **Bootstrap failure.** A replicate fails if the fit fails, the HC3 variance is not positive, or
     a value is non-finite. More than 5% failures refuses the test (`bootstrap_failure`), as in v1.

### 2.4 Confidence interval: unrestricted wild bootstrap-t (a separate construction)

- **Why a separate construction.** A null-imposed bootstrap reproduces the distribution of t only
  under β_X = 0. It does not guarantee calibrated intervals when β_X ≠ 0. v2 therefore builds
  intervals from a separate, **unrestricted** wild bootstrap-t (Davison & Hinkley, 1997, ch. 5;
  Davidson & MacKinnon, 2010).
1. Use the full fit: φ̂, β̂, whitened residuals ê and leverages h.
2. For b = 1 … B (B = 499):
   - z*_i = v_i · ê_i / √(1 − h_i), with fresh multipliers (a separate seed stream);
   - w* = P_φ̂⁻¹ z*;
   - y* = Xβ̂ + w*;
   - refit with φ re-estimated;
   - t*_u = (β̂*_X − β̂_X) / √V̂*_XX.
3. **Intervals** (symmetric percentile-t): β̂_X ± c_{1−α}·√V̂_XX, where c_{1−α} is the (1 − α)
   quantile of |t*_u|. Both 90% and 95% are reported.
4. **Possible disagreement.** The test and the interval come from different bootstrap data-generating
   processes, so they can disagree (for example p < 0.05 while the 95% interval covers 0). The result
   reports `testIntervalAgreement`. The p-value is the test, and the interval is reported as computed.
   Neither overrides the other.
5. **Failures.** The same failure rule as §2.3 applies. Interval failure refuses the interval only:
   the estimate is kept with `ci95 = null` and reason `interval_bootstrap_failure`.

### 2.5 Serial dependence and heteroskedasticity, stated separately

| Assumption | What W assumes | What it does not cover |
|---|---|---|
| **Serial dependence** (S) | The errors follow a stationary calendar AR(1). After whitening at the estimated φ, the innovations are serially **uncorrelated** with conditional mean zero (a martingale-difference condition). | Dependence that whitening leaves behind: AR(2), ARMA, long memory, drift. Independent multipliers then destroy that dependence, and the bootstrap no longer reproduces it. A dependent wild bootstrap (Shao, 2010) is not adopted; scenario R-ar2 and the confirmation-only C-b test the consequences. The lag-1 correlation of whitened residuals is reported as a flag, not a refusal. |
| **Heteroskedasticity** (H) | The whitened innovations may have a variance that depends on the regressors, on time, or on the exposure. HC3 and the wild multipliers preserve the variance of each observation (Wu, 1986; Gonçalves & Kilian, 2004, for autoregressions with conditional heteroskedasticity). | Heteroskedasticity that also induces serial dependence in the whitened innovations. For example, scaling an AR(1) process output by a time-varying factor (R-hetero) gives innovations that are heteroskedastic and mildly dependent. R-hetero (output scaling) and R-hetero-ar (innovation scaling, the case W assumes) are both run, so the two are distinguished empirically. |

- φ is re-estimated in every replicate, so the uncertainty in φ is propagated. The AR(1) form is
  imposed, not estimated nonparametrically.

### 2.6 C2 is kept as a benchmark

The C2 path (`multivariable-0.1.0`, parametric bootstrap with Gaussian homoskedastic innovations)
is run unchanged on the same primary M1 samples, with its own refusal rules including DFBETAS. The
OLS benchmark (independence t, v1 §10.3) is also kept.

## 3. Entry validity and leverage (outcome-independent, pre-specified)

### 3.1 Invalid entries: the app's own plausibility rules (D-041)

- **The rules already exist.** The log's input rules (`src/core/lifestyle/durationLimits.ts`, D-041)
  define a plausible exposure day:
  - video ≤ the 12-hour ceiling;
  - video ≤ screen time when screen time is recorded (short-form video is part of screen time);
  - video ≤ 24 h − last night's sleep from the same log.
- **They apply to new input only.** Stored values that violate them are never rewritten, so old
  records, imports or later edits can violate them.
- **v2 rule.** If the exposure value of any day that would enter the sample violates one of these
  inequalities, judged with exact minutes and no step rounding, the analysis is refused
  (`invalid_exposure_entry`). The result lists the dates and the violated rule. The day is never
  deleted silently. The user can correct the entry.
- **Not arbitrary.** No cutoff is introduced for this protocol. The bounds are the app's existing
  definitions.
- **Not a full defence.** An erroneous value that satisfies them (for example 600 minutes with 660
  minutes of screen time) is not detected here. §3.2 and HC3 must handle it.

### 3.2 Unusual but potentially legitimate days: partial leverage of the exposure

- **Definition.** Residualize the raw exposure column on the nuisance design of the same model
  (intercept, trend, covariates) by OLS on the analysis days. With residual r, the partial leverage
  of day i is λ_i = r_i² / Σ_j r_j².
  - It depends only on the exposure and the design, never on the outcome or on φ̂.
  - λ_i is the share of the adjusted exposure variation that day i carries.
- **Reported.** max λ, its date, the number of days with λ_i > 2/n (twice the average), and
  N_λ = 1/Σλ_i² (an inverse-Herfindahl count of informative days).
- **Refusal rule** (`exposure_leverage_concentrated`): max λ > 0.5. One day then carries more than
  half of the adjusted exposure information. The slope becomes essentially a one-day contrast, and
  HC-type variance estimates are unreliable at such leverage (Chesher & Jewitt, 1987).
  - The bound is scale-free: it does not depend on minutes and is not tuned to 600 minutes.
  - Below the bound, an unusual day stays in the analysis and HC3 down-weights its residual
    information.
- **Legitimate high-exposure days are expected to pass.** Unless they dominate, they are not refused:
  scenario R-highexp checks that W stays calibrated and assessable.

### 3.3 Leave-one-day-out (retained, report-only for W)

- **Computed as in v1.** DFBETAS for the exposure at fixed φ̂, the range of leave-one-out estimates,
  sign changes and significance changes.
- **Reported as diagnostics and flags, not used as a refusal for W.** A refusal that depends on the
  outcome selects datasets by their outcome and can distort the size of the test that remains. The
  unconditional measures (§9) show whether W needs such a rule.
- C2 keeps its v1 DFBETAS refusal (§2.6).

## 4. Other refusal rules for W (as v1 unless stated)

Stages, in order:
1. **Sample:** the minimum number of observations (§11), and invalid entries (§3.1).
2. **Design:** zero or near-zero variance, residual df ≥ 20, VIF of the exposure ≤ 5, κ ≤ 30, and
   κ ≤ 10⁶ before the design is treated as singular. Plus exposure leverage (§3.2).
3. **Fit and φ:** fit failure; φ̂ or φ̃ ≥ 0.95, or at the lower bound; HC3 undefined.
4. **Test bootstrap.**
5. **Finiteness.**

As in v1, all failing reasons of the first failing stage are returned. Interval failure (§2.4) does
not refuse the test.

## 5. Result contract v2 (`multivariable-0.2.0`)

**Computational success and inferential qualification are separate fields.** Changes from v1:

| Field | Meaning |
|---|---|
| `computation` | `completed` or `refused`. Replaces v1 `status: ok`. "Completed" means only that the computation ran and passed its checks. |
| `inference` | `{ method: 'calendar_wild_bootstrap_hc3', qualification: 'not_qualified', validation: 'protocol_v2_development_only' }`. `not_qualified` is fixed in this version; only a passed confirmation with owner approval could change it, in a new version. |
| `prototype` | `true` |
| `role`, `sampleDefinition` | `primary` with `model_complete`; or `comparison` with `common_complete` |
| `estimate` | Per minute, per 30 min, standardized; HC3 SE; `ci90` and `ci95` from the unrestricted wild bootstrap (null if the interval failed); restricted-bootstrap `p` and its MC SE; `pAdjustedBH`; `pAdjustedBY` (conservative benchmark) |
| `uncertainty` | Names the test and interval constructions, B, and the failure counts |
| `practical` | `{ threshold: 0.2, unit: 'per_30_min', status: 'experimental_placeholder', classification }`. No criterion uses it. |
| `diagnostics.descriptiveEffectiveN` | `{ value: n(1 − φ̂)/(1 + φ̂), note: 'ar1_approximation_not_a_validated_sample_size' }` |
| `diagnostics.leverage` | max λ, its date, count above 2/n, N_λ |
| `diagnostics.influence` | Leave-one-day-out summary (report-only) |
| `diagnostics.testIntervalAgreement` | Boolean |
| `assumptions` | Separate codes for serial dependence (`ar1_calendar_errors`, `whitened_innovations_uncorrelated`) and variance (`heteroskedasticity_allowed_hc3`), plus linearity, timing, weekend, ignorable missing days and no unmeasured confounding |
| `limitations` | As v1, plus `prototype_not_qualified` |
| `prohibitedInterpretations` | `['causal', 'clinical', 'diagnostic', 'population_norm']` |
| `evidence` | `exploratory_single_person_observational` (unchanged) |

## 6. Estimands for validation (corrects the blocking finding)

Every unit (scenario × history × φ × missingness × model × sample definition × domain) has three
distinct quantities:

1. **Structural truth** τ_S. The total effect of +30 minutes of true exposure on d − 1 on Y_{k,d} in
   the generator, including mediated paths. This is v1's `truthOf`, kept and renamed
   `structuralTruth`.
2. **Observational target** τ_O. The probability limit of the model's GLS coefficient under the
   generator, for the same history length, missingness rule, recording (clipping, rounding),
   columns, sample definition and φ-estimation rule. Calibration (coverage, null rejection, bias) is
   judged against τ_O.
3. **Clean-data target** τ_C, for contamination scenarios only. τ_O of the same generator with the
   contamination switched off, using the same seeds. Contaminated results are judged as recovery of
   τ_C. Rejections in domains with τ_C = 0 are **spurious findings**.

The difference τ_O − τ_S is the **identification gap**. It is reported, never judged as estimator
error.

### 6.1 Analytic targets

τ_O = 0 holds exactly when two conditions both hold:
- the domain's conditional mean, given the whole observed design history, is a linear combination of
  the model's nuisance columns that does not involve the exposure;
- the noise is mean-independent of the exposure process.

The GLS estimator is then conditionally unbiased for 0 at every φ. The analytic-zero units are fixed
now:

| Scenario | Domains with τ_O = 0 (all models and samples) |
|---|---|
| P-null, P-null-c6 | all four |
| P-effect, P-effect-c6, R-correlated, R-ar2, R-t3, R-drift, R-hetero, R-hetero2, R-hetero-ar, R-highexp | attention, processing_speed |
| R-influential, R-influential-inconsistent (τ_C) | all four |
| R-error-slip, R-error-multi (τ_C) | attention, processing_speed |

- **The heteroskedastic scenarios belong here.** They scale mean-zero noise by a function of the
  exposure, so E[noise | design] = 0 still holds.
- **The other domains are numeric (§6.2).** That covers P-confound, P-mediator, R-feedback,
  R-practice, R-informative, every E scenario and every non-null domain. Even the plain β = 0.3
  domains have targets that differ from 0.3: the exposure is recorded in 15-minute steps (about 2%
  attenuation, from rounding variance 15²/12 against a 30-minute SD), clipped at 0, and scores are
  clamped at ±4.

### 6.2 Numerical reference targets

**Definition.** A pooled pseudo-true fit with common coefficients across R independent series of
the cell's design:
- Each series is generated with seed `p3v2target|<cell>|g<group>|s<series>`.
- The series are stacked with calendar gaps of 10,000 days between them. Then φ^gap = 0 to machine
  precision, and the first day of each series receives the stationary treatment.
- Columns: intercept; within-series day; exposure in units of 30 minutes; and the model's raw
  covariates.
- φ is estimated by the same profile-ML grid.

As R → ∞, the pooled estimator converges to the probability limit for length-D designs. It
reproduces the design-specific misspecification (for example the practice curve over the first D
days) without the single-series finite-sample bias, which is what the estimator's bias is measured
against.

**Size.**
- G = 10 independent groups per cell.
- Each group has R = ⌈60,000 / D⌉ series.
- τ_O is the mean over groups, with SE = SD / √G.
- Every model, sample definition and domain is computed from the same series.
- The OLS benchmark target is the same pooled fit with φ fixed at 0.

**Precision requirement** (checked and reported): target SE ≤ 0.10 × the empirical SE of the
estimator in that unit.
- A unit that fails it gets the verdict `target imprecise` for coverage and bias. That counts as
  inconclusive, never as a pass.
- Bias verdicts combine the MC SE of the bias and the target SE in quadrature.

**Clean-data targets.** Computed the same way, with contamination off.

## 7. Data-generating mechanisms (generator version 2)

- **v1 generator unchanged.** The v1 generator (v1 §10.2) is kept byte-for-byte for every v1
  scenario under `generatorVersion: 1`. A pinned output hash, committed before any change, guards
  it.
- **What version 2 adds:**

**(a) App-consistent screen time.** The app's input rule makes recorded screen time at least the
recorded video. Version 2 records screen as max(ceil30(video), round30(video + extra)), so clean
simulated logs never violate D-041 through rounding.

- No new random draws are added for v1 scenarios.
- Exception: R-influential-inconsistent deliberately violates the rule (below).

**(b) New scenarios.** "Terms" are added to Y, "loadings" to x̃, and β = (0.3, 0, 0.3, 0) unless
stated. x̃ has variance v_x = 1 + 0.25·(2/7)(5/7) ≈ 1.051.

| Id | Tier | Mechanism | Why |
|---|---|---|---|
| P-null-c6 | P | P-null with cross-domain noise correlation 0.6 (ε_k = √0.6·c + √0.4·e_k) | Family error under stronger dependence between domains |
| P-effect-c6 | P | P-effect with cross-domain correlation 0.6 | As above, with a partial null |
| R-hetero2 | R | ε × √(0.5 + 0.5·x̃²_{d−1}/v_x). The variance has mean 1 and is U-shaped in the exposure. | A second heteroskedastic form, symmetric in the exposure: the classical case for HC estimators. Not tuned. |
| R-hetero-ar | R | c and e_k are AR(1) with innovations scaled by exp(0.4·x̃_{d−1} − 0.08) | Heteroskedastic AR innovations: the case W assumes (§2.5). The scale matches R-hetero. |
| R-highexp | R | Each day, with probability 0.03, true minutes rise by 30·B, B ~ U(4, 10) (+120 to +300 minutes). The outcome responds through β; screen time is consistent. | Legitimate unusual days must not be refused wholesale or break calibration |
| R-influential-inconsistent | R | As v1 R-influential (recorded 600 minutes on day j and Y_{j+1} − 3.5 in every domain), but screen time is generated from the **true** minutes, so the record violates D-041 | A legacy or import error that §3.1 should catch |
| R-error-slip | R | One decimal slip on a random day j in the second half: recorded video = min(720, 10 × recorded). Screen time is consistent; the outcome is not perturbed. | An isolated recording error that passes D-041 |
| R-error-multi | R | Three such slips on distinct random days over the whole history | Several contaminated days |

- **v1 R-influential is kept unchanged.** Its screen time follows the erroneous video, so the record
  satisfies D-041: §3.1 cannot catch it, and only §3.2 and HC3 can help.
- **Truths.** Structural truths follow v1's definition for every scenario. For the contamination
  scenarios, the structural truth is that of the clean generator.

## 8. Methods run in the v2 pilot

| Block | W | C2 (benchmark) | OLS (benchmark) |
|---|---|---|---|
| Tier P | primary M1; comparison M0, M1 (only if its sample differs), M2 | primary M1 | primary M1 |
| Tier R | primary M1 | primary M1 | primary M1 |
| Tier E | primary M1; comparison M0, M1 (if different), M2 | primary M1 | primary M1 |

- Tier R runs the primary model only. Its question is the robustness of the primary inference, and
  the comparison block would double the cost.
- C1 is not run (v1 §10.3 reasons).

## 9. Performance measures (refusal-aware)

For each unit with R attempted replications:

| Measure | Definition |
|---|---|
| Assessable share | a = m / R, where m is the number of tests computed (not refused). Wilson interval. |
| Refusal | 1 − a, by reason |
| Conditional null rejection, α 0.05 / 0.10 | Rejections / m, in units with τ_O = 0 (or τ_C = 0) |
| **Unconditional false alarm**, α 0.05 | Rejections / R, in the same units. A refusal counts as no rejection. |
| Conditional coverage 95% / 90% | Share of computed intervals that contain τ_O (τ_C for contamination). Interval failures count as non-coverage. |
| Conditional / unconditional power, α 0.05 | Rejections / m and rejections / R, in units with τ_O ≠ 0 |
| Bias | Mean(β̂ − τ_O) with MC SE ⊕ target SE. Relative bias when \|τ_O\| ≥ 0.05; otherwise standardized bias = bias / SD(β̂). |
| Identification gap | τ_O − τ_S (reported only) |
| Empirical SE, mean HC3 SE, RMSE | Over computed tests |
| Test–interval disagreement | Share of computed tests where the p-value and the 95% interval disagree about 0 |
| Spurious findings (contamination) | Unconditional false alarm against τ_C = 0 |
| Runtime | Per dataset, median and 90th percentile |

**Family measures.** Per method × model family (four domains):
- BH at q = 0.10 and BY at q = 0.10. Refused tests count as p = 1.
- **FDR.** Mean false discovery proportion, where a false discovery is a rejection in a domain with
  τ_O = 0 (or τ_C = 0).
- **FWER.** P(at least one false discovery).
- Share of non-null domains found.

**Dependence assumptions.**
- **BH** controls FDR under independence or positive regression dependence (PRDS) (Benjamini &
  Hochberg, 1995; Benjamini & Yekutieli, 2001). Two-sided tests of positively correlated statistics
  are not guaranteed to be PRDS, so BH control here is an empirical question.
- **BY** controls FDR under arbitrary dependence. It multiplies the thresholds by 1/Σ_{i≤4} 1/i =
  1/2.083, and is reported as the conservative benchmark.

**Monte Carlo intervals.**
- **Proportions:** Wilson 95% (Wilson, 1927). That includes rejection, false alarm, coverage,
  assessability and power. It is never a zero-width normal interval.
- **Complete-null families** (all four τ = 0): FDR = FWER = the share of replications with at least
  one rejection, with a Wilson interval.
- **Partial-null families:**
  - mean FDP ± 1.96·SE (SE from the replicate FDP);
  - when no false discovery occurs, the interval is [0, Wilson upper bound of P(V ≥ 1)].
- **Pooled Tier P calibration:** per-unit rates pooled over the τ_O = 0 units, with SE clustered by
  dataset, as in v1.

## 10. Verdicts (tolerances unchanged from v1)

There are four states: pass, fail, inconclusive, and insufficient data. Conditional measures need
m ≥ 100; unconditional measures use R and are always assessable at R ≥ 100. The absence of a fail
is not evidence of calibration.

| Measure | Applies to | Requirement | Fail | Pass |
|---|---|---|---|---|
| Conditional null rejection α .05 / .10 | Tier P, τ_O = 0 | 0.065 / 0.12 | L > T | U ≤ T |
| Unconditional false alarm α .05 | Tier P, τ_O = 0 | 0.065 | L > T | U ≤ T |
| Coverage 95% / 90% | Tier P | 0.93 / 0.88 | U < T | L ≥ T |
| Bias | Tier P | \|rel\| ≤ 0.10 (\|τ_O\| ≥ 0.05), otherwise \|std\| ≤ 0.20 | interval wholly beyond the bound | interval wholly within it |
| Conditional null rejection α .05 | Tier R, τ = 0 | 0.10 | L > 0.10 | U ≤ 0.10 |
| Unconditional false alarm / spurious findings α .05 | Tier R, τ = 0 | 0.10 | L > 0.10 | U ≤ 0.10 |
| Coverage 95% | Tier R (of τ_O or τ_C) | 0.85 | U < 0.85 | L ≥ 0.85 |
| FDR, BH q 0.10 | Tier P and Tier R families | 0.10 | L > 0.10 | U ≤ 0.10 |
| Pooled conditional rejection / unconditional false alarm α .05 | Tier P, τ_O = 0 | 0.065 | L > 0.065 | U ≤ 0.065 |
| Pooled coverage 95% | Tier P | 0.93 | U < 0.93 | L ≥ 0.93 |

**Assessability requirements** (fixed now; fail if the Wilson U < requirement, pass if L ≥
requirement):
- (a) Tier P, history ≥ 120 days, no missingness: a ≥ 0.90.
- (b) Tier P, history ≥ 120 days, MCAR: a ≥ 0.50.
- (c) Tier R scenarios without contamination (R-correlated, R-feedback, R-practice, R-informative,
  R-ar2, R-t3, R-hetero, R-hetero2, R-hetero-ar, R-drift, R-highexp), history ≥ 120 days: a ≥ 0.70.
- (d) Contamination scenarios (R-influential, R-influential-inconsistent, R-error-slip,
  R-error-multi) have no assessability requirement, because refusing them is a correct action.
  Their spurious-finding rule is unconditional, so refusing cannot hide a failure among the
  datasets that are accepted.
- Histories below 120 days have no requirement and are reported.

**Tier E** has no verdicts. It reports τ_S, τ_O, the identification gap and the estimator bias
against τ_O, compared with the pre-registered expected directions (v1 §10.2).

## 11. Minimum number of observations (selection rule)

- **Candidates and order.** 30, 45, 60, 90, applied afterwards to the same datasets, in ascending
  order.
- **Selection.** The first candidate for which **all** of the following hold for W, primary M1:
  - **S1:** no fail in Tier P on conditional null rejection, unconditional false alarm or coverage;
    and no fail on the pooled Tier P measures.
  - **S2:** no Tier P bias fail.
  - **S3:** no Tier R fail on conditional null rejection, unconditional false alarm or spurious
    findings, coverage, or assessability (c).
  - **S4:** no Tier P assessability fail under (a) and (b); and at least 50% of Tier P units with
    history ≥ 90 days have m ≥ 100.
  - **S5:** no BH FDR fail in the Tier P and Tier R families.
- **Benchmarks.** C2 and OLS are evaluated with the same measures, for comparison only.

## 12. Stop rule, seeds, stages and budget

**Stop rule.**
- If no candidate minimum meets S1–S5, v2 is reported as a negative result and **method development
  stops**. There is no v3 and no tuning against these scenarios.
- If one does, the method, minimum, estimands and qualification rules are frozen, and confirmation
  is **proposed** only. It needs separate owner approval, untouched seeds (`p3v2confirm|…`, never
  used before) and the confirmation-only scenarios (v1 §10.7: C-a to C-f, generators to be written
  and reviewed first).
- The v1 seeds `p3confirm|…` stay untouched.

**Seeds.**

| Stage | Seed label |
|---|---|
| Smoke | `p3v2smoke|<cell>|<rep>` |
| Targets | `p3v2target|<cell>|g<group>|s<series>` |
| Pilot | `p3v2dev|<cell>|<rep>` |
| Confirmation (not in this cycle) | `p3v2confirm|…` |

Bootstrap seeds are derived from the data and the method version, as in v1.

**Pilot grid** (history in days; φ is the AR coefficient of the noise; "none" means no missingness).
- **Tier P, 200 replications:**
  - P-null: {60, 120, 365} × φ {0.3, 0.6} × {none, mcar}, plus 90 × 0.3 × none (13 cells);
  - P-effect: {60, 120, 365} × φ {0.3, 0.6} × none (6);
  - P-confound: {120, 365} × 0.3 (2);
  - P-mediator: 120 × 0.3 (1);
  - P-null-c6 and P-effect-c6: 120 × 0.3 (2).
  - Total: 24 cells. The v1 30-day cell is dropped: at minimum 30 it is refused by construction
    (at most 29 aligned days).
- **Tier R, 150 replications**, all at φ 0.3 with no missingness except R-informative:
  - at 120 days: R-correlated, R-feedback, R-practice, R-informative, R-ar2, R-t3, R-hetero,
    R-hetero2, R-hetero-ar, R-drift, R-highexp, R-influential, R-influential-inconsistent,
    R-error-slip, R-error-multi;
  - at 365 days: R-feedback, R-practice, R-drift, R-hetero, R-hetero-ar, R-highexp, R-influential;
  - at 60 days: R-influential.
  - Total: 23 cells.
- **Tier E, 100 replications:** E-unmeasured, E-stress-confound, E-stress-mediator and
  E-meas-error at 120 days (4).

**Stages.**
1. **Commit this protocol.**
2. **Implement and test** W, the v2 engine, the generator version 2 (v1 output pinned), the target
   calculator, and the resumable runner.
3. **Smoke run** on `p3v2smoke` seeds, 2 replications per cell. It is used only for plumbing,
   integrity and runtime, and its numbers are not reported as results.
4. **Review** checkpointing, seed manifests and aggregation integrity. Commit the targets
   (`p3v2target`).
5. **One pilot** on `p3v2dev` seeds.
6. **Report and pause** for independent review.

**Budget.**
- The cost is projected from the smoke runtimes.
- If the projected pilot exceeds **12 hours wall-clock on 4 cores**, the pilot is not launched. The
  owner is told the projection instead.
- Replications, B and the grid are never reduced to fit a limit.

**Resumability.**
- Each shard appends one JSON line per completed dataset to its own checkpoint file. The line holds
  the job id, seed, protocol version, method version, commit and records.
- A manifest lists every job.
- On restart, a shard keeps its valid lines, discards a truncated last line, verifies that the
  protocol and method versions and the commit match, and continues with the pending jobs only.
- The aggregator refuses to report unless every manifest job appears exactly once, with matching
  versions.

## 13. Changes after this commit (before any v2 pilot run)

Recorded before the pilot was launched. The smoke run (`p3v2smoke`) was used only for plumbing,
integrity and runtime. None of these points changes a threshold, a scenario, a replication count, B
or the grid. Each one fixes how a rule of this protocol is implemented.

1. **Comparison M1 (§8).** "Only if its sample differs" is applied per cell. Without missingness
   the M1-complete and common-complete samples are identical by construction, so the comparison M1
   unit is reported only for cells with missingness. The engine reuses the primary fit whenever
   the two samples hold the same days.
2. **Pooled Tier P coverage (§9, §10).** Pooled over the Tier P units whose target meets the
   precision requirement. Units marked `target imprecise` are excluded from the pooled coverage, as
   they are from the per-unit coverage verdict. Pooled rejection and false alarm use the analytic
   zeros, whose target SE is 0.
3. **OLS benchmark (§8).** As in v1: M1's raw columns, φ fixed at 0, independence t intervals (df
   n − k), on the primary (M1-complete) sample.
4. **Leave-one-day-out flags for W (§3.3).** A significance change uses W's 95% interval critical
   value with the full-data HC3 SE, the analogue of v1's rule. Flags only.
5. **Commit check (§12).** The runner pins the code commit in `run.json` at the first start. A
   resume is refused if `src/`, `tests/`, `scripts/` or the package files differ from that commit.
   Commits of documents and checkpoint snapshots do not block a resume.
6. **Checkpoint durability.** Checkpoints live in `validation-runs/p3v2/<stage>/` and are committed
   and pushed periodically (`scripts/validation/p3v2-snapshot.sh`), so a lost container can resume
   from git.
7. **Targets of the contaminated generators.** τ_O is computed for the observed (contaminated)
   generator as well, and reported. Contamination units are judged against τ_C as §6 states.
8. **Analytic-zero check.** At units fixed to 0 by §6.1, the numerical target is computed anyway and
   reported with its SE as a check of the analytic argument. It is never used as the target.
9. **Runtime projection (§12 budget).** From the smoke run with four concurrent shards: about 19
   CPU-hours, or about 5 hours of wall-clock time on 4 cores. This is below the 12-hour limit.
10. **Aggregation fixes from the smoke review (stage 4).** Three defects in the aggregation code were
    fixed before the pilot. None affects how a dataset is generated or analysed.
    - A family FDR verdict now needs R ≥ 100, like every other unconditional measure.
    - The pooled Tier P measures of the comparison M1 unit cover only the cells where that unit is
      reported (item 1).
    - For contamination units, the identification gap is τ_C − τ_S. The τ_O of the contaminated
      generator is shown beside it.
11. **Targets committed** (`docs/validation/p3v2-targets.json`, seeds `p3v2target|…`, 570 group fits).
    At the 438 analytic-zero units, the numerical targets agree with 0: the SD of z is 1.10, close to
    the t₉ value of about 1.13 for 10 groups, with 5.9% of |z| above 1.96. The largest target SE is
    0.003.

## References (verified in Crossref on 2026-12-19, except books without DOI)

- Benjamini, Y., & Hochberg, Y. (1995). Controlling the false discovery rate: a practical and powerful approach to multiple testing. *JRSS B*, 57(1), 289–300. https://doi.org/10.1111/j.2517-6161.1995.tb02031.x
- Benjamini, Y., & Yekutieli, D. (2001). The control of the false discovery rate in multiple testing under dependency. *Annals of Statistics*, 29(4), 1165–1188. https://doi.org/10.1214/aos/1013699998
- Chesher, A., & Jewitt, I. (1987). The bias of a heteroskedasticity consistent covariance matrix estimator. *Econometrica*, 55(5), 1217 (start page; Crossref lists no end page). https://doi.org/10.2307/1911269
- Davidson, R., & Flachaire, E. (2008). The wild bootstrap, tamed at last. *Journal of Econometrics*, 146(1), 162–169. https://doi.org/10.1016/j.jeconom.2008.08.003
- Davidson, R., & MacKinnon, J. G. (1999). The size distortion of bootstrap tests. *Econometric Theory*, 15(3), 361–376. https://doi.org/10.1017/S0266466699153040
- Davidson, R., & MacKinnon, J. G. (2010). Wild bootstrap tests for IV regression. *Journal of Business & Economic Statistics*, 28(1), 128–144. https://doi.org/10.1198/jbes.2009.07221
- Davison, A. C., & Hinkley, D. V. (1997). *Bootstrap Methods and their Application*. Cambridge University Press. https://doi.org/10.1017/CBO9780511802843
- Gonçalves, S., & Kilian, L. (2004). Bootstrapping autoregressions with conditional heteroskedasticity of unknown form. *Journal of Econometrics*, 123(1), 89–120. https://doi.org/10.1016/j.jeconom.2003.10.030
- Liu, R. Y. (1988). Bootstrap procedures under some non-i.i.d. models. *Annals of Statistics*, 16(4), 1696–1708. https://doi.org/10.1214/aos/1176351062
- Long, J. S., & Ervin, L. H. (2000). Using heteroscedasticity consistent standard errors in the linear regression model. *The American Statistician*, 54(3), 217–224. https://doi.org/10.1080/00031305.2000.10474549
- MacKinnon, J. G., & White, H. (1985). Some heteroskedasticity-consistent covariance matrix estimators with improved finite sample properties. *Journal of Econometrics*, 29(3), 305–325. https://doi.org/10.1016/0304-4076(85)90158-7
- Mammen, E. (1993). Bootstrap and wild bootstrap for high dimensional linear models. *Annals of Statistics*, 21(1), 255–285. https://doi.org/10.1214/aos/1176349025
- Shao, X. (2010). The dependent wild bootstrap. *JASA*, 105(489), 218–235. https://doi.org/10.1198/jasa.2009.tm08744
- Wilson, E. B. (1927). Probable inference, the law of succession, and statistical inference. *JASA*, 22(158), 209–212. https://doi.org/10.1080/01621459.1927.10502953
- Wu, C. F. J. (1986). Jackknife, bootstrap and other resampling methods in regression analysis. *Annals of Statistics*, 14(4), 1261–1295. https://doi.org/10.1214/aos/1176350142
- The v1 references (Morris et al., 2019; Beach & MacKinnon, 1978; and others) are in `docs/STATISTICAL_ENGINE_PHASE3.md`.
