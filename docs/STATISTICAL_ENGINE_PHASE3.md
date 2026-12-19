# Statistical engine, Phase 3: multivariable longitudinal associations (specification and pre-registered protocol)

**Status.** Owner-requested research prototype on branch `improve/statistical-engine-phase-3`,
stacked on Phase 2.1 (PR #14, open, not merged).
- **Not wired.** No screen, feature or service imports it.
- **Production unchanged.** That covers production associations (SCORING_SPEC §9.2), scores,
  calibration, assessment timing, the schema, demo coefficients and `SCORING_VERSION`.
- **Written before any Phase 3 simulation.** Sections 1–9 are the design. Section 10 is the
  validation protocol: it fixes the generators, estimands, configurations, seeds, criteria,
  selection rules and computational budget.
- **Changes after commit.** A change made after this document is committed and before the first
  pilot run is listed in §12 with its reason. A change after any pilot result is a new protocol
  version.
- **Pilot outcome (Stage B, `docs/STATISTICAL_INFERENCE_VALIDATION_3.md`).** No minimum is
  selected: S3 fails (R-hetero). Confirmation is paused for independent review and owner approval.
  Sections 1–12 are unchanged by the results. Any change to them is a protocol v2.
- **Thresholds.** Every threshold here is an engineering assumption unless a source is given.
  Simulation results describe the simulation, not people.

**What Phase 2.1 does and does not establish.**
- C2 (GLS with calendar AR(1) errors and a restricted parametric bootstrap) had no failing verdict
  on the confirmation seeds. 73 of its 108 primary verdicts were inconclusive.
- The primary generator was C2's own model.
- C2 is therefore the most promising candidate, not a calibrated method. Phase 3 builds on it and
  must re-validate it under generators it does not assume (§10).

## 1. Research question and estimand

> Is previous-day short-form video consumption associated with next-day performance in each of
> the four task domains, after accounting for eligible measured covariates and temporal
> dependence?

This is an **observational, within-person association**. It is not a causal effect, a diagnosis
or a recommendation.

| Symbol | Definition |
|---|---|
| d | Outcome day: calendar day number (`localDateToDayNumber`), d ≤ `today`. |
| Y_{k,d} | `domainZ[k]` on day d: the first eligible session of the day, relative to the frozen personal baseline, sign-adjusted so + is better. It is clamped to [−4, 4] and rounded to 2 dp (SCORING_SPEC §7.1). 1 unit is one robust baseline scale (about one typical day-to-day swing). k ∈ {reaction, attention, working_memory, processing_speed}. |
| X_{d−1} | `shortVideoMin` logged for day d − 1 (`eligibleValue`; 0 is data, null is missing). Recorded in 15-minute steps by the log control. |
| C | Covariates of the model (§4), each with an explicit day offset. |

**Target parameter.** For model M and domain k, β_{M,k} is the coefficient of X_{d−1} in

  Y_{k,d} = α + γ·(d − d̄)/span + β·X_{d−1} + δᵀC_d + e_d,  Corr(e_i, e_j) = φ^{|d_i − d_j|},

fitted on the complete-case sample P_C (§4.3).

**Reported units.**
- **Per 30 minutes:** 30·β̂, in baseline-scale units per 30 extra minutes of previous-day video.
- **Standardized:** β̂·s_X/s_Y, with s_X and s_Y the sample SDs on P_C. It is a within-person
  partial standardized slope, comparable across domains. It is not a population effect size.
- **Per minute:** β̂, for reference.

**Interpretation.**
- M1's β equals the total effect of an extra 30 minutes of previous-day video only under the
  structural assumptions of §3: no unmeasured common cause, correct timing, linearity, and correct
  roles. The prototype never states those assumptions as facts.
- The output describes an association "after accounting for <covariates>". Coefficient
  attenuation between M0, M1 and M2 is **not** evidence of confounding or mediation (§4.4).
  Covariate coefficients are not reported as effects (Westreich & Greenland, 2013).

## 2. Measurement-timing audit (from the code, 2026-12-19)

| Fact | Source |
|---|---|
| The log screen writes only the current local date. There is no backfill UI. Rows for other dates arrive only from a backup restore. | `src/app/lifestyle.tsx` (`useState(todayLocal)`) |
| A log row has one `updatedAtUtc` (the last save). There are no per-field timestamps, so the order in which fields were entered within a day is unknown. | `src/types/lifestyle.ts` |
| "Sleep last night" (`sleepHours`) on the log for day d is the night that ends on the morning of d. | i18n `sleepHours: 'Sleep last night'` |
| `shortVideoMin`, `screenTimeMin`, `workHours`, `stress` on the log for d describe day d. The evening reminder asks "How did today go?". A row saved before the day ends can under-record that day's later activity. | i18n, `reminders.ts` |
| `screenTimeMin` is "Total screen time" and includes short-form video (the log hints that video is part of screen time). | i18n `screenMin` |
| Mood, energy, focus, fatigue and sleep quality on d are day-d ratings. They may be entered after that day's test. | log groups |
| The battery on day d can run at any time of day. Y_d uses the first eligible session. | SCORING_SPEC §6 |
| Control steps: video 15 min (0–12 h), sleep 30 min, work 30 min, screen 30 min, ratings integers 0–10. | `logGroups.ts`, `logControls.ts` |

**Consequences for a test of X_{d−1} → Y_d.**

| Variable (day offset) | Event time relative to the exposure (day d − 1) and the outcome (day d) | Ordering |
|---|---|---|
| Sleep logged on d − 1 (night ending the morning of d − 1) | Before the exposure day | **Established pre-exposure** |
| Sleep logged on d (night d − 1 → d) | After the exposure, before the outcome | **Post-exposure** (possible mediator) |
| Stress on d − 1, study/work on d − 1 | Same day as the exposure; within-day order unknown | **Ambiguous** |
| Stress and work on d − 2 | Before the exposure day | Pre-exposure, only a proxy for a persistent state |
| Screen time on d − 1 | Same day; contains the exposure | Not a separate variable (§3.3) |
| Performance on d − 1 | Before the exposure ends; may influence video on d − 1 | Ambiguous (feedback) |
| Ratings on d | Possibly after the test | Possible descendant of the outcome |
| Weekday of d − 1 and of d | Fixed by the calendar | **Exogenous** |

Recall bias cannot be ruled out. Sleep for d − 1 is recalled on d − 1, possibly in the evening,
after the video. The *event* precedes the exposure, but its *report* may not.

## 3. Causal diagram (assumptions, not findings)

```mermaid
flowchart LR
  U[["Unmeasured: illness, workload, mood state,<br/>caffeine, test time, device"]]
  WK["Weekday of d−1 and d<br/>(calendar)"]
  S1["Sleep, night before d−1<br/>(log d−1)"]
  ST["Stress d−1"]
  WO["Study/work d−1"]
  X["Short-form video d−1<br/>(exposure)"]
  SC["Total screen time d−1<br/>(contains X)"]
  S2["Sleep, night d−1→d<br/>(log d)"]
  YP["Performance d−1"]
  PR["Practice / time<br/>(calendar trend)"]
  Y["Performance d<br/>(outcome)"]
  R["Ratings on d<br/>(focus, fatigue, mood)"]
  OBS{{"Day observed<br/>(log saved and test taken)"}}

  WK --> X
  WK --> Y
  S1 --> X
  S1 --> S2
  S1 --> Y
  ST -.-|order unknown| X
  WO -.-|order unknown| X
  ST --> Y
  WO --> Y
  X --> SC
  X --> S2
  S2 --> Y
  X --> Y
  PR --> Y
  PR -.-> X
  YP --> X
  YP -.->|persistence via AR errors| Y
  U --> X
  U --> Y
  U --> ST
  U --> S1
  X --> R
  Y --> R
  X --> OBS
  Y --> OBS
```

### 3.1 Roles

| Role | Variables | Handling |
|---|---|---|
| **Confounder, established timing** | Weekday of d − 1 and of d; sleep the night before d − 1 | **M1** |
| **Confounder or mediator, timing ambiguous** | Stress d − 1, study/work d − 1 | **M2 only**, labelled exploratory sensitivity, never valid confounder control |
| **Potential mediator** (hypothesis-dependent) | Sleep night d − 1 → d | Not in M0–M2. A sleep-adjusted model would estimate a different (direct-type) quantity. It is a possible later labelled sensitivity analysis, not built now |
| **Collider / selection** | "Day observed" (log saved and battery taken), which may depend on X and on Y | Complete-case analysis conditions on it. It is tested by informative missingness (§10.2) and cannot be removed by adjustment |
| **Descendants of the outcome** | Focus, fatigue, mood and energy ratings on d | Never adjusted |
| **Contains the exposure** | Total screen time | Excluded (§3.3) |
| **Persistence / feedback** | Performance d − 1 | Not a regressor. Persistence is in the AR(1) errors. Feedback is tested in §10.2 |
| **Time** | Practice and drift | Linear calendar trend in every model. A non-linear practice curve is a misspecification scenario |
| **Unmeasured** | Illness, workload, caffeine, test time, device, mood state | Not adjustable. Every result carries this limitation |

Sources for the principles: confounder selection by pre-exposure common causes (VanderWeele,
2019; Hernán & Robins, 2020), over-adjustment for mediators and descendants (Schisterman, Cole &
Platt, 2009), and good and bad controls including colliders (Cinelli, Forney & Pearl, 2024).

### 3.2 Why not adjust for everything

- Adjusting for a mediator removes part of the association it is meant to describe.
- Adjusting for a collider or a descendant of the outcome can create an association.
- Same-day stress and work may be either kind of variable. With no within-day timestamps, the data
  cannot say which.

### 3.3 Total screen time

- Screen = X + other screen use. Adding screen time with X changes the estimand into a
  **substitution estimand**: the association of replacing other screen use by short-form video at
  fixed total screen time.
- Adding "other screen use" (screen − X) instead estimates video at fixed other screen use, which
  is a different question again.
- Neither is the research question, so screen time is excluded from M0–M2. A substitution model
  needs its own estimand and review.

## 4. Models

### 4.1 Columns

| Model | Columns (besides intercept and trend (d − d̄)/span) | Role |
|---|---|---|
| **M0** | X_{d−1} | Unadjusted temporal association (Phase 2.1 C2 on P_C) |
| **M1** | X_{d−1}, sleep logged d − 1, weekend(d − 1), weekend(d) | **Primary adjusted model** |
| **M2** | M1 + stress d − 1 + study/work d − 1 | Secondary, exploratory sensitivity (ambiguous ordering) |

- weekend(day) = 1 when the local date is a Saturday or Sunday. This assumes a Monday–Friday week,
  which does not fit shift workers (a limitation).
- No model is chosen by data: there is no stepwise selection and no picking of the smallest p.
  The three models are fixed here.

### 4.2 Estimation (shared with Phase 2.1 C2)

- **Exact GLS for AR(1) errors on the calendar.** The Prais–Winsten transform generalized to
  gaps (Δ = elapsed days), with the exact likelihood (Beach & MacKinnon, 1978).
  - φ is estimated by profile ML on a fixed grid of step 0.01 over [−0.80, 0.97], the same as C2.
- **Column scaling.** Every non-intercept column is centered and scaled to unit SD before fitting.
  Coefficients are transformed back. This is for numerical stability only.
- **Model-based SE:** s² = RSS/(n − k).

### 4.3 Same complete-case sample

- P_C(k) = {d ≤ today : Y_{k,d}, X_{d−1}, sleep_{d−1}, stress_{d−1} and work_{d−1} are all
  observed}. That is the union of the covariates of M0, M1 and M2.
- M0, M1 and M2 for domain k use exactly P_C(k). The output reports n, the calendar span, and the
  days lost to each variable.
- **Cost:** a user who never logs stress gets no M1 either. This is the price of comparable
  models, and the output shows it.

### 4.4 Comparing models

- The output lists the M0, M1 and M2 coefficients side by side, on the same days.
- Differences are not tested and not interpreted. A smaller adjusted coefficient can arise from
  confounding, from over-adjustment for a mediator, from collider bias, or from noise.

## 5. Inference

- **Restricted parametric bootstrap, as in C2.**
  1. Fit the null model (M without X) to get φ̂₀, σ̂₀ and the fitted values.
  2. Simulate B = 499 outcome series, fitted + AR(1) errors on the observed days, holding X and C
     fixed.
  3. Refit M to each series, re-estimating φ, and record t* = β̂*/se*.
- **p-value:** p = (1 + #{|t*| ≥ |t|})/(B + 1). The Monte Carlo SE of p is reported.
- **Intervals:** β̂ ± c_{1−α}·se, with c the (1 − α) quantile of |t*|, for α = 0.10 and 0.05.
- **Multiplicity:** BH across the four domains within each model, at q = 0.10. The family is fixed
  at four tests: a refused test counts with p = 1. M1 is the primary family. M0 and M2 report their
  own adjusted values, labelled.
- **Seeds:** each bootstrap is seeded from a hash of the input data, the model id and the domain.
  The same input always gives the same output.
- **Bootstrap limitations.**
  - The bootstrap is conditional on X and C, and assumes AR(1) Gaussian errors under the null.
  - Under feedback (Y_d → X_d) the regressor is predetermined, not strictly exogenous. GLS with the
    true φ stays consistent, because the transformed error at d is an innovation independent of
    X_{d−1} and X_{d−2}. The bootstrap null holding X fixed is then an approximation. This is
    tested, not assumed (§10.2, R-feedback).

## 6. Refusal rules and diagnostics

**Sample-level refusals** apply to the domain: none of M0–M2 is fitted.

| Reason | Rule |
|---|---|
| `insufficient_aligned_observations` | n(P_C) < `minObservations`. Candidates are 30, 45, 60 and 90, chosen by §10.6. The provisional default is 90, the most conservative, until a selection is made. |
| `zero_variance` | SD of X or Y on P_C ≤ 1e-9·(1 + \|mean\|) |
| `near_zero_variance` | X or Y has fewer than 5 distinct values, or one value covers > 90% of days |

**Model-level refusals** apply to one model; the others are still reported.

| Reason | Rule |
|---|---|
| `insufficient_residual_df` | n − k − 1 < 20 (k columns incl. intercept, plus φ) |
| `zero_variance` / `near_zero_variance` | A covariate column fails the sample-level rule. For a binary column, the minority level has fewer than 5 days. |
| `singular_design` | The standardized design is rank-deficient (Cholesky fails at every φ, or κ > 1e6) |
| `ill_conditioned_design` | Standardized condition number κ > 30 (Belsley, Kuh & Welsch, 1980) |
| `excessive_multicollinearity` | VIF of the exposure column > 5. VIFs of other columns are reported, not refused: their collinearity does not bias β_X. |
| `unstable_ar_estimate` | φ̂ ≥ 0.95 or φ̂ = −0.80 (lower bound), in the full or the null model |
| `fit_failed` | The likelihood cannot be evaluated at any grid point |
| `bootstrap_failure` | More than 5% of replicates fail |
| `excessive_influence` | max_i \|DFBETAS_X,i\| > 1: dropping one day moves β̂ by more than one standard error |
| `non_finite_result` | Any non-finite coefficient, SE, statistic or bound |

All failing reasons are listed. The first, in the table order, is the primary reason.

**Diagnostics reported with every fitted model.**
- **VIF_j:** diagonal of the inverse correlation matrix of the non-intercept columns of the
  untransformed design (OLS diagnostic).
- **κ:** √(λ_max/λ_min) of that correlation matrix (Jacobi eigenvalues).
- **φ̂ and φ̂₀**, and whether either is at a bound.
- **Residual autocorrelation:** the lag-1 correlation of the standardized GLS innovations over
  pairs of consecutive days (Δ = 1), with m pairs. It is flagged when \|r\| > 2/√m.
- **Effective sample size (descriptive only, field `effectiveN`):** n·(1 − φ̂)/(1 + φ̂).
- **Leave-one-day-out**, at fixed φ̂: the range of β̂_(−i), whether the sign changes, whether
  significance changes (using the bootstrap critical value), the count of \|DFBETAS\| > 2/√n
  (flag), and the maximum \|DFBETAS\| (refusal above). DFBETAS_i = (β̂ − β̂_(−i))/se_(−i)
  (Belsley et al., 1980). Holding φ fixed is an approximation that keeps the cost at O(n²k²).
- **Bootstrap:** failure share, the number of replicates, and the Monte Carlo SE of p.

## 7. Result type

```ts
interface MultivariableResult {
  version: 'multivariable-0.1.0';
  analysisDate: string;            // `today`; every result is one look at accumulating data
  exposure: { id: 'shortVideoMin'; window: 'prev_day' };
  outcome: DomainId;
  model: { id: 'M0' | 'M1' | 'M2'; role: 'unadjusted' | 'primary' | 'sensitivity'; covariates: CovariateSpec[] };
  sample: { n: number; firstDay: string; lastDay: string; spanDays: number; lost: Record<string, number> };
  status: 'ok' | 'insufficient_for_inference';
  reasons: InsufficientReason[];   // empty when ok
  estimate?: {
    perMinute: number; per30Min: number; standardized: number;
    se: number; ci90: [number, number]; ci95: [number, number];   // per 30 min
    p: number; pMcSe: number; pAdjusted: number;                  // BH within the model's 4-test family
  };
  practical?: 'within_negligible_range' | 'exceeds_negligible_range' | 'undetermined';
  diagnostics?: Diagnostics;       // §6
  flags: string[];                 // non-refusing warnings
  assumptions: AssumptionCode[];   // linear, AR(1), no unmeasured confounding, timing, …
  limitations: LimitationCode[];   // observational, self-report, repeated looks, …
  evidence: 'exploratory_single_person_observational';   // fixed; never "effect"
}
```

**Three distinctions the output keeps apart.**
- **Statistical significance:** p, the adjusted p and the CI.
- **Practical significance:** the 95% CI per 30 minutes against a smallest effect of interest.
  The default is 0.2 baseline units per 30 minutes. It is an **engineering placeholder that needs
  an owner or expert decision**, and no criterion uses it.
- **Scientific evidence:** always "exploratory, single person, observational". It is never
  promoted.

## 8. Wording and prohibited outputs

- Allowed: "After accounting for sleep the night before and the weekday, days after more
  short-form video tended to be followed by …".
- Never "caused", "because of", "effect of", "improves", "damages", or advice to change behaviour
  based on one person's association.
- No per-user recommendation is generated. The LLM layer never sees or writes the numbers.

## 9. Repeated looks

- Each new day changes P_C and the analysis is re-run. Looking repeatedly without sequential
  control inflates the chance that some look is "significant".
- The result carries `analysisDate`. Any future display must not alert on crossings and must not
  show a "now significant" change.
- An alpha-spending or always-valid method is out of scope and listed as unresolved.

## 10. Validation protocol (pre-registered)

The design follows the ADEMP structure (Morris, White & Crowther, 2019). MC SEs are reported for
every performance measure.

### 10.1 Aims

1. Check whether M1's bootstrap inference keeps the Phase 2.1 calibration targets when its
   assumptions hold.
2. Measure bias, coverage, power and refusal when the assumptions fail.
3. Choose a minimum number of aligned observations.
4. Estimate runtime.

### 10.2 Data-generating mechanisms (`tests/helpers/multivariableSim.ts`)

**Daily latent processes.** Each is a stationary unit-variance AR(1) unless stated, with 60 days of
burn-in discarded:
- U (unmeasured state), ρ 0.7;
- sleep s, ρ 0.4. Logged on day d as the night before d: hours = 7 + 0.9·s, clipped to [3, 11],
  30-min steps;
- stress r, ρ 0.5. Value = round(4 + 1.8·r), clipped to [0, 10];
- work w, ρ 0.3. Hours = 5 + 2·w, clipped to [0, 16], 30-min steps;
- the exposure innovation ν, ρ 0.3.

**Exposure.**
- x̃_d = 0.5·(weekend_d − 2/7) + Σ loadings + ν_d.
- True minutes X_d = max(0, 45 + 30·x̃_d). Recorded in 15-minute steps.
- Screen time = X + max(0, 150 + 60·N(0,1)), in 30-min steps. It is present in the data and unused
  by the models.

**Outcome.**
- Y_{k,d} = τ(d) + β_k·(X_{d−1} − 45)/30 + scenario terms + ε_{k,d}.
- τ(d) = 0.3·d/D (a linear practice drift).
- ε_k = √0.3·c + √0.7·e_k, where c and e_k are AR(1) with coefficient φ. This gives a
  cross-domain correlation of 0.3.
- Y is clamped to [−4, 4] and rounded to 2 dp, like `relativeScore`.
- **Truth:** the structural total effect of +30 minutes of X_{d−1} on Y_{k,d}, including mediated
  paths.

**Scenarios.** "Loadings" are added to x̃. "Terms" are added to Y. β = (β_reaction, β_attention,
β_wm, β_ps).

| Id | Tier | Mechanism | Truth per 30 min |
|---|---|---|---|
| P-null | P | No loadings and no terms; β = 0 | 0 |
| P-effect | P | β = (0.3, 0, 0.3, 0) | β |
| P-confound | P | Sleep and calendar confounding, measured. Loading −0.5·s_d. Terms 0.35·s_d + 0.3·s_{d−1} + 0.3·weekend_d. β = (0.3, 0, 0.3, 0). | β (M1 adjusts for the confounders; M0 does not) |
| P-mediator | P | Sleep mediation. s_d += −0.4·x̃_{d−1}; term 0.35·s_d. β = (0.3, 0, 0.3, 0). | β − 0.14 (total) |
| R-correlated | R | Correlated covariates. w = 0.7·r + √0.51·w′, s = −0.5·r + √0.75·s′. Loadings −0.3·s + 0.3·r − 0.3·w. Terms 0.35·s_d + 0.3·s_{d−1}. β = (0.3, 0, 0.3, 0). | β |
| R-feedback | R | Reverse direction. x̃_d += −0.4·ȳ_d, where ȳ_d is the mean over domains of (Y_{k,d} − τ(d) − β_k·…) generated earlier that day. β = (0.3, 0, 0.3, 0). | β |
| R-practice | R | Non-linear practice. τ(d) = 1.2·(1 − e^{−d/25}); x̃_d += 0.8·d/D − 0.4. β = (0.3, 0, 0.3, 0). | β |
| R-informative | R | Informative missingness. The battery is missing with probability expit(−1.2 + 0.7·x̃_{d−1} − 0.6·ȳ_d); the log is missing with probability expit(−1.5 + 0.6·x̃_d). β = (0.3, 0, 0.3, 0). | β |
| R-ar2 | R | c and e_k are AR(2) (a₁ 0.2, a₂ 0.5, unit variance). β = (0.3, 0, 0.3, 0). | β |
| R-t3 | R | All innovations are t(3), scaled to unit variance. β = (0.3, 0, 0.3, 0). | β |
| R-hetero | R | ε_{k,d} × exp(0.4·x̃_{d−1} − 0.08): variance depends on the exposure. β = (0.3, 0, 0.3, 0). | β |
| R-drift | R | ε += a random walk with step SD 0.08 (non-stationary). β = (0.3, 0, 0.3, 0). | β |
| R-influential | R | One data-entry error: recorded X = 600 on a random day j in the second half, and Y_{k,j+1} −= 3.5 for all k. β = 0. | 0 |
| E-unmeasured | E | Loading 0.5·U_d, term 0.3·U_d. β = (0.3, 0, 0.3, 0). | β (all models biased upward, by design) |
| E-stress-confound | E | Loading 0.5·r_d; terms −0.3·r_{d−1} − 0.2·r_d. β = (0.3, 0, 0.3, 0). | β (M0 and M1 biased downward; M2 adjusts) |
| E-stress-mediator | E | r_d += 0.6·x̃_d; term −0.3·r_{d−1}. β = (0.3, 0, 0.3, 0). | β − 0.18 (total). M2 removes the mediated part: expected bias +0.18 |
| E-meas-error | E | Recorded X = max(0, X + N(0, 20²)), in 15-min steps. β = (0.3, 0, 0.3, 0). | β (attenuation expected) |

**Missingness**, combined with the scenarios above:
- **none:** everything is observed.
- **mcar:** each day the battery is missing with probability 0.25 (all domains) and the log with
  probability 0.20 (all fields). Sleep, stress and work are each additionally missing with
  probability 0.05.
- R-informative uses its own rule.

The generator is not C2's model. It adds clipped and rounded exposure, clamped and rounded
outcomes, weekly rhythm, persistent covariates and the R/E mechanisms. P-null and P-effect, with
AR(1) noise, are the closest to C2's assumptions.

### 10.3 Methods compared

| Method | Role |
|---|---|
| M0, M1, M2 with the C2 bootstrap (§5) | Evaluated. Criteria apply to M1. |
| OLS with M1's columns and an independence t (df n − k) | Benchmark: shows the cost of ignoring dependence |

- **C1 is not run.** Its estimand is a rank correlation of detrended series, and there is no
  adjusted version with the same estimand. Comparing it with an adjusted slope would treat
  different quantities as interchangeable. Its Phase 2.1 results stand for the unadjusted
  question only.
- The double bootstrap, block bootstrap, the shift test and windows longer than one day are not
  run.

### 10.4 Performance measures (per cell × model × domain)

- **Refusal rate**, by reason.
- **m:** the number of datasets evaluated.
- **Null rejection** at α = 0.05 and 0.10, in domains whose truth is exactly 0.
- **Power** at α = 0.05, in domains whose truth is not 0.
- **Coverage** of the 90% and 95% intervals.
- **Bias** with its MC SE, and the relative bias (β ≠ 0).
- **Empirical SE**, the mean model SE, and the RMSE.
- **Family measures** per model: FDR and FWER across the four domains with BH at q = 0.10, with
  the SE of FDR from the empirical variance of replicate FDP; the share of non-null domains found.
- **Runtime** per dataset (all 12 tests), median and 90th percentile, in this container.

### 10.5 Verdicts

Four states: **pass**, **fail**, **inconclusive**, and **insufficient data** (m < 100).
Absence of a fail is not evidence of calibration.

| Measure | Target T | Interval | Fail | Pass |
|---|---|---|---|---|
| Null rejection α .05 / .10 (Tier P) | 0.065 / 0.12 | Wilson 95% [L, U] | L > T | U ≤ T |
| Coverage 95% / 90% (Tier P) | 0.93 / 0.88 | Wilson 95% | U < T | L ≥ T |
| Relative bias (truth ≠ 0, Tier P) | \|b\| ≤ 0.10 | b ± 1.96·MCSE | \|b\| − 1.96·MCSE > 0.10 | \|b\| + 1.96·MCSE ≤ 0.10 |
| Standardized bias (truth = 0, Tier P) | \|mean β̂\|/SD(β̂) ≤ 0.20 | ± 1.96/√m | lower > 0.20 | upper ≤ 0.20 |
| Robust null rejection α .05 (Tier R, truth 0) | 0.10 | Wilson 95% | L > 0.10 | U ≤ 0.10 |
| Robust coverage 95% (Tier R) | 0.85 | Wilson 95% | U < 0.85 | L ≥ 0.85 |
| FDR, BH q 0.10 (Tier P null/effect) | 0.10 | FDR ± 1.96·SE | lower > 0.10 | upper ≤ 0.10 |
| Pooled null rejection α .05 (Tier P, truth 0; all units pooled) | 0.065 | rate ± 1.96·SE, with SE clustered by dataset | lower > 0.065 | upper ≤ 0.065 |
| Pooled coverage 95% (Tier P) | 0.93 | as above | upper < 0.93 | lower ≥ 0.93 |

- The bias bound 0.20 SD for null domains is chosen because a shift of 0.2 SD in t raises a
  two-sided 5% test to about 5.6%.
- The 10% relative bias bound is the conventional engineering tolerance.
- Tier R bounds are looser than Tier P bounds. They ask "does it break badly", not "is it
  calibrated".
- **Tier E has no verdicts.** It reports bias against the pre-registered expected direction
  (table above), to document known failure modes.

### 10.6 Choosing the minimum number of observations (applied to pilot results; provisional)

- **Candidates:** 30, 45, 60, 90. Each is applied afterwards to the same datasets: a test with
  n(P_C) below the minimum is refused.
- **Order:** ascending. The first minimum for which **all** of the following hold for M1 is
  selected:
  - **S1:** no failing verdict on null rejection or coverage in Tier P;
  - **S2:** no failing bias verdict in Tier P;
  - **S3:** no failing robustness verdict in Tier R;
  - **S4:** at least 50% of the Tier P cell × domain units with ≥ 90 days are assessable
    (m ≥ 100).
- If none qualifies, no minimum is selected, the result is reported, and confirmation for M1 is not
  proposed without review.
- **Limits of the pilot.** With 120–200 replications a fail needs a large deviation, about 0.11 at
  α = 0.05. The selection is therefore provisional. It is re-checked by the confirmation criteria
  below.

### 10.7 Qualification criteria for a later confirmation run (fixed now; not run in this phase)

M1 qualifies only if all of the following hold on the confirmation run:

| Criterion | Requirement |
|---|---|
| Q1 | No failing per-unit calibration verdict (Tier P) |
| Q1p | **Pass** on pooled null rejection and pooled 95% coverage (Tier P). A positive verdict is required, not only the absence of a fail. |
| Q2 | No failing bias verdict (Tier P) |
| Q3 | Refusal ≤ 10% at 120 and 365 days with no missingness; ≤ 50% at 120 days MCAR (Tier P) |
| Q4 | Power ≥ 0.50 at 120 days, φ 0.3, no missingness, truth 0.3 |
| Q5 | No failing Tier R verdict |
| Q6 | No failing FDR verdict |

**Confirmation design.**
- Fresh seeds `p3confirm|…`.
- 500 replications for Tier P and R cells. 300 for the family measures, which come from the same
  datasets.
- **Confirmation-only scenarios**, never run in development:
  - C-a: φ ∈ {0.45, 0.75};
  - C-b: AR(2) with a₁ 0.5, a₂ 0.2, and ARMA(1,1) with φ 0.5, θ 0.4;
  - C-c: battery missing at 40% MCAR;
  - C-d: P-confound with loading −0.8;
  - C-e: truth 0.15 (power curve, descriptive);
  - C-f: weekday effect on Y only.
- Their Tier is P for C-a, C-c, C-d and C-e, and R for C-b and C-f.
- **Stop rule.** If M1 does not qualify, report the negative result. No new method without a new
  review.

### 10.8 Seeds, stages and computational budget

**Seeds.**
- Development and pilot: `p3dev|<cell>|<rep>`.
- Confirmation: `p3confirm|<cell>|<rep>`.
- Unit tests use their own literal seeds.

**Stage A: implementation and correctness tests.** No simulation grid.

**Stage B: pilot**, on `p3dev` seeds, with the grid below. φ is that of the AR(1) noise.

| Block | Cells | Replications |
|---|---|---|
| P-null | days {60, 120, 365} × φ {0.3, 0.6} × {none, mcar}, plus days {30, 90} × φ 0.3 × none (14) | 200 |
| P-effect | days {60, 120, 365} × φ {0.3, 0.6} × none (6) | 200 |
| P-confound | days {120, 365} × φ 0.3 × none (2) | 200 |
| P-mediator | days 120 × φ 0.3 × none (1) | 200 |
| R (each R scenario) | days 120 × φ 0.3 × none. Plus 365 days for R-feedback, R-practice and R-drift. R-influential at 60 and 120 days (12) | 120 |
| E (each E scenario) | days 120 × φ 0.3 × none (4) | 100 |

- **Measured cost before the protocol:** the Phase 2.1 fitter with 499 replicates takes about
  0.3–0.4 s per test at n = 120 and 0.8–1.0 s at n = 365. One dataset runs 12 tests.
- **Budget:** about 11 CPU-hours, or about 3 hours on the 4 cores of this container.
- **Fallback, fixed now:** if the measured rate in the first shard projects more than 5 hours,
  365-day cells drop to 100 replications.

**Stage C: report and pause.**
- The report gives the pilot results, the provisional minimum, the runtime and a proposed
  confirmation scope with its cost.
- The confirmation run waits for independent review and owner approval.

## 11. Unresolved assumptions and known limits (before any run)

1. **The self-reports are unvalidated.** The video log is a self-estimate, which may under-record
   evening use when the log is saved early.
2. **Ordering is unknown within a day.** Same-day stress and work cannot be classified as
   confounder or mediator.
3. **Weekend definition.** Saturday and Sunday are assumed to be the free days.
4. **Linearity** in X and in the trend.
5. **Persistence model.** AR(1) on calendar days, with a stationary φ.
6. **Selection.** Complete-case analysis conditions on observed days (a collider).
7. **Smallest effect of interest.** The practical threshold is a placeholder.
8. **Repeated looks** have no sequential control.
9. **Domain scores** are clamped at ±4 and rounded. The baseline scale differs between domains.
10. **Generalisation.** Results are for one person. Nothing generalises to other people.

## 12. Changes after the protocol commit (all made before any pilot run; no result seen)

1. **Staged refusal evaluation (clarification of §6).** Checks run in stages: design, then fit and
   φ, then influence, then bootstrap, then finiteness. The result lists every failing reason of
   the first failing stage; later stages are not evaluated. The influence check runs before the
   bootstrap, so a refused fit does not spend 499 refits. The reason table order is unchanged.
2. **Field name.** The descriptive effective sample size is reported as `effectiveN`, because the
   Phase 2 isolation guard matches the name `effectiveSampleSize`.
3. **Observation from a unit test, rule unchanged.** A single extreme exposure, such as 720 minutes
   (about 22 SD) paired with a floor score, has so much leverage that the fitted line passes
   through it: DFBETAS was 0.70, below the refusal bound of 1. A moderately extreme one (120–360
   minutes) gave DFBETAS 1.3–2.0 and is refused. R-influential (600 minutes) may therefore not be
   caught by the rule. This was known before the pilot, and the threshold was not changed.
4. **Cell count.** The R block in §10.8 lists 13 cells (9 at 120 days, 3 at 365, R-influential at
   60), not the 12 written in the table: an arithmetic slip. The runner uses the 13 cells
   described.
5. **Runtime projection** (§10.8 fallback). It came from a plumbing smoke run on separate
   `p3smoke|…` seeds (2 replications per cell), not from the first pilot shard, so that the
   fallback could be decided before any pilot number exists.
   - Median per dataset: 2.5 s at 60 days, 4.2 s at 120, 5.3 s at 90 and 12.5 s at 365.
   - Projection: about 11 CPU-hours, or 2.8 hours on 4 cores. That is under 5 hours, so the
     fallback is not used.
   - The smoke numbers are not reported as results.
6. **Benchmark detail.** The OLS benchmark centres the calendar trend, for numerical conditioning.
   It uses the same days and columns as M1, has no refusal rule other than the minimum, and uses
   t quantiles for its intervals.

## References (verified in Crossref on 2026-12-19, except books without DOI)

Works already listed in `docs/STATISTICAL_ENGINE_SPEC.md` §6 (Belsley et al., 1980; Benjamini &
Hochberg, 1995; Hernán & Robins, 2020; Schisterman et al., 2009; VanderWeele, 2019; Wilson, 1927)
are not repeated.

- Beach, C. M., & MacKinnon, J. G. (1978). A maximum likelihood procedure for regression with
  autocorrelated errors. *Econometrica, 46*(1), 51–58. https://doi.org/10.2307/1913644
- Cinelli, C., Forney, A., & Pearl, J. (2024). A crash course in good and bad controls.
  *Sociological Methods & Research, 53*(3), 1071–1104. https://doi.org/10.1177/00491241221099552
- Cochrane, D., & Orcutt, G. H. (1949). Application of least squares regression to relationships
  containing auto-correlated error terms. *JASA, 44*(245), 32–61.
  https://doi.org/10.1080/01621459.1949.10483290
- Davison, A. C., & Hinkley, D. V. (1997). *Bootstrap methods and their application.* Cambridge
  University Press. https://doi.org/10.1017/CBO9780511802843
- Morris, T. P., White, I. R., & Crowther, M. J. (2019). Using simulation studies to evaluate
  statistical methods. *Statistics in Medicine, 38*(11), 2074–2102.
  https://doi.org/10.1002/sim.8086
- Westreich, D., & Greenland, S. (2013). The Table 2 fallacy: Presenting and interpreting
  confounder and modifier coefficients. *American Journal of Epidemiology, 177*(4), 292–298.
  https://doi.org/10.1093/aje/kws412
- Carroll, R. J., Ruppert, D., Stefanski, L. A., & Crainiceanu, C. M. (2006). *Measurement error in
  nonlinear models* (2nd ed.). Chapman & Hall/CRC. https://doi.org/10.1201/9781420010138 (cited
  for regression dilution under classical measurement error, scenario E-meas-error).
