# Statistical engine: specification and plan (exploratory, within-person)

**Status (2026-12-19).** Owner-approved work, branch `improve/statistical-engine`.
- Phase 1 (temporal associations) is implemented as a prototype in
  `src/core/scoring-engine/temporal-associations.ts`. No screen uses it.
- Phases 2 and 3 are proposals only. Nothing in them is built, and they wait for methodology review.
- The production association pipeline (`analytics.ts`, SCORING_SPEC §9.2) is unchanged.
- Performance scores, calibration, assessment timing and the database schema are unchanged.
- `SCORING_VERSION` is not bumped, because no stored or displayed output changes.

Every threshold below is an engineering assumption, as in SCORING_SPEC. Simulation results are
properties of the simulation, not evidence about people.

## 0. Data model and notation

| Symbol | Meaning |
|---|---|
| d | Calendar day number (`localDateToDayNumber`, days since 1970-01-01 on the local date label; DST-safe). |
| Y_d | Domain z on day d: the first usable eligible session, sign-adjusted so that + means better (SCORING_SPEC §7.1). It exists only after the task is calibrated. |
| X_d | Short-form video minutes recorded in the log for day d (`eligibleValue`; 0 is a value, null is missing). |
| O_X, O_Y | Days on which X and Y are observed. |
| T | `today`, passed in. Rows with d > T are ignored. |

**Timing of the log fields.**
- Sleep hours in the log for day d is the night before d ("Sleep last night").
- Video and screen minutes describe day d itself.
- The battery on day d can run at any time of day.

The same-day pair (X_d, Y_d) therefore has no known order: the video may come before or after the
test. Production §9.2 pairs same-day values. The temporal analysis uses only days before d.

## 1. Review of the current pipeline (§9.2)

Per pair, §9.2 does the following:
1. Complete pairs on the same calendar day.
2. OLS detrending of both series on d.
3. Spearman ρ on the residuals.
4. p from the t approximation with n − 2 degrees of freedom.
5. BH across the pairs tested in the call.
6. Reportable if n ≥ 14, q < 0.10 and |ρ| ≥ 0.30.

Findings, none of them changed here:

1. **Temporal ambiguity.** Same-day pairing cannot separate "video before the test" from "video
   after it" (§0).
2. **Independence assumption.** Daily series are serially dependent. §2.6 shows that the t
   approximation keeps its level only when days are independent. With AR(1) φ = 0.5 it rejects a
   true null 2–4 times as often as nominal.
3. **Degrees of freedom.** Detrending estimates a slope for each series. A partial correlation
   adjusted for one variable has n − 3 df; §9.2 uses n − 2, which is slightly anti-conservative.
   Spearman on OLS residuals is a pragmatic hybrid, not a standard partial rank correlation.
4. **Data-dependent family.** The BH family is the set of pairs that could be tested in that call,
   so m changes with the data. Untested pairs do not count towards m.
5. **Dependence between tests.** BH is proven under independence or positive regression dependence
   (PRDS). Two-sided tests on correlated statistics need not be PRDS. Benjamini–Yekutieli (BY)
   holds under any dependence.
6. **Repeated looks.** The analysis is re-run as data accumulate, with no sequential control.

Items 1 and 4 are addressed in Phase 1 for the temporal analysis. Items 2, 3 and 5 are Phase 2.
Item 6 is out of scope here and listed as a limitation.

## 2. Phase 1: temporal associations (implemented, prototype)

### 2.1 Windows

A window is W(a, b) = {d − b, …, d − a}, with integers 1 ≤ a ≤ b ≤ 366, so the outcome day and
later days are never exposure.

The predefined windows were fixed before looking at any data (`SHORT_VIDEO_WINDOWS`):

| id | a | b | Days |
|---|---|---|---|
| `prev_day` | 1 | 1 | d − 1 |
| `prior_3_days` | 1 | 3 | d − 3 … d − 1 |
| `prior_7_days` | 1 | 7 | d − 7 … d − 1 |

### 2.2 Exposure summary and pairs

- The window mean is X̄_d^W = (1/|W|) Σ_{j ∈ W(d)} X_j. It is defined **only if W(d) ⊆ O_X**: every
  day of the window is recorded.
- A partial window is not averaged and a missing day is not filled in. A mean over the recorded
  days would assume the missing days resemble the recorded ones, which is a form of imputation.
- The pair set is P^W = {d ∈ O_Y : d ≤ T and W(d) ⊆ O_X}, and n = |P^W|. Alignment is by day number,
  never by array position, so a gap stays a gap.
- Each result also reports `outcomeDays` = |O_Y ∩ (−∞, T]| and
  `incompleteWindows` = outcomeDays − n.
- Duplicate dates keep the first row after a stable sort, and invalid dates are dropped (as in
  §9.2).

### 2.3 Statistic

These steps match §9.2, so the two analyses differ only in alignment:
- Detrend X̄^W and Y over P^W by OLS on d, using calendar distance.
- A series that is constant or perfectly linear in d is `no_variation`.
- ρ̂ = Spearman of the residuals.
- p is the two-sided t approximation, df = n − 2, assuming independent days. The result says so
  in `inference: 'independence_t_approximation'`.

Detrending uses the whole retrospective sample, so the trend estimate also uses later days. That
is a full-sample adjustment of both series. It is not exposure from the future: each pair's
exposure still lies strictly before its outcome day.

### 2.4 Multiple testing

- The predefined family is F = {short-form video} × {3 windows} × {4 domains}, so m = 12
  (`TEMPORAL_FAMILY`).
- m is fixed. A member that cannot be tested counts as p = 1, which is more conservative than §9.2.
- BH q is computed over F. BY q (`qBY`, `benjaminiYekutieli`) is reported alongside it as a
  dependence-robust sensitivity value, because the nested windows make the tests positively
  dependent.
- `meetsExploratoryCriteria` uses the production rule (n ≥ 14, q < 0.10, rounded |ρ| ≥ 0.30). It
  is not displayed.

### 2.5 Insufficient states and diagnostics

- `insufficient_pairs` (n < 14), `no_variation`, and `invalid_today` (invalid T or an invalid
  window). Untested rows keep n, outcomeDays and incompleteWindows.
- Diagnostics: the calendar-exact lag-1 autocorrelation of each residual series. It is a Pearson r
  over pairs of days d and d + 1 that are both present, with at least 5 such pairs. It is reported
  for review and corrects nothing.

### 2.6 What the tests guarantee (`tests/unit/scoring/temporal-associations.test.ts`)

- **Alignment:** exact calendar alignment across gaps, input order and DST. A gap is never bridged
  to an older day.
- **No future data:** a property test (fixed fast-check seed) changes every exposure on or after a
  cut day and every outcome after it. The pairs up to the cut day stay identical.
- **Complete windows:** every pair's window is complete and its mean is correct (property).
  Rows after T, invalid dates, ineligible values and duplicate dates are ignored as specified.
- **Family:** all 12 members are always reported. q and qBY equal BH and BY over the family, with
  untested members counted as p = 1.
- **Insufficient states:** each one is returned where it applies. Output is deterministic, and
  `analyzeAssociations` output is unchanged.
- **Mutation checks:** a window that includes the outcome day fails 10 tests; averaging partial
  windows fails 8.

**Calibration, measured.** Reproduce the full table with
`TEMPORAL_SIM=1 npx jest tests/unit/scoring/temporal-sim-report.test.ts`. The data come from
`tests/helpers/temporalSim.ts`:
- Exposure is AR(1) with unit variance, scaled to minutes as 60 + 20·x.
- Outcome = β × (window mean, standardised for independent exposure) + AR(1) noise.
- Missing days are independent.
- 1,000 replications per cell, fixed seeds. Values are the rejection rate at nominal α = 0.05.

| Window | Days | AR(1) φ | Missing | β = 0 (null) | β = 0.3 |
|---|---|---|---|---|---|
| prev_day | 30 | 0 | 0 | 0.056 | 0.284 |
| prev_day | 60 | 0 | 0 | 0.045 | 0.573 |
| prev_day | 60 | 0 | 25% | 0.050 | 0.350 |
| prev_day | 30 | 0.5 | 0 | 0.130 | 0.329 |
| prev_day | 60 | 0.5 | 0 | 0.106 | 0.554 |
| prev_day | 60 | 0.8 | 0 | 0.317 | 0.550 |
| prior_7_days | 60 | 0 | 0 | 0.053 | 0.406 |
| prior_7_days | 60 | 0.5 | 0 | 0.197 | 0.676 |
| prior_7_days | 60 | 0.8 | 0 | 0.423 | 0.767 |

Monte Carlo SE at 0.05 is about 0.007.

- With independent days the t approximation holds its level.
- With serial dependence it is anti-conservative, worst for the 7-day window: overlapping window
  means are themselves autocorrelated, with lag-k correlation (7 − k)/7 for independent X.
- At 25% independent missingness a 7-day window is complete with probability 0.75⁷ ≈ 0.13. In 60
  days the 7-day test reached 14 pairs in only 46 of 1,000 runs.

The CI suite pins three deterministic versions of these facts:
- The null rejection rate at φ = 0 lies within 3.3 binomial SE of 0.05 (400 fixed seeds).
- A known effect is detected more often than that.
- At φ = 0.5 the 7-day null rejection rate exceeds 0.10. This known limitation must change when
  Phase 2 is adopted.

**Demo data (fictional, illustration only).** The demo generator assumes that the previous day's
video lowers the next morning's state (D-044). The prototype on the shipped demo seed gives:
- `prev_day`, n = 27: ρ = −0.29 (reaction), −0.41 (attention), −0.04 (working memory) and −0.47
  (processing speed). The smallest BH q is 0.16, so no test meets the criteria.
- `prior_3_days`, n = 16: nothing near the criteria.
- `prior_7_days`: insufficient, with 7 complete windows.

Demo coefficients were not changed.

### 2.7 Limitations and open decisions for review

- **p-values are not decision-grade under serial dependence** (§2.6). The prototype must not be
  wired to a screen before Phase 2 is reviewed.
- **Strict completeness makes the 7-day window rarely testable** with realistic logging. The
  options are:
  - (a) keep it strict and accept that 7-day results are rare;
  - (b) require k of 7 recorded days and average those, which assumes the missing days are like
    the recorded ones;
  - (c) drop the 7-day window.
  The prototype uses (a). This needs a decision.
- **Detrending df:** n − 2 df ignores the estimated trend (§1, item 3).
- **Spearman on a window mean** of self-reported minutes: recall error and rounding to 15 minutes.
- Reverse direction (the previous day's performance can shape video use), shared causes (stress,
  workload, illness), and confounding by weekday are not addressed. See Phase 3.
- No control for repeated looks over time.

## 3. Phase 2: inference for serially dependent days (proposal, not built)

**Goal.** p-values and uncertainty intervals that stay approximately valid with serial dependence
and calendar gaps at n = 14–60. Where that cannot be achieved, return a typed
`insufficient_for_inference` result instead of a number.

### 3.1 Candidates

**A. Calendar-kernel HAC slope test.**
- Let u, v be the rank-transformed, detrended exposure and outcome residuals, standardised.
- Slope: β̂ = Σ u_i v_i / Σ u_i². Residuals: e_i = v_i − β̂ u_i.
- Variance: V̂ = Σ_i Σ_j k(|d_i − d_j| / L) u_i e_i u_j e_j / (Σ u_i²)², with the Bartlett kernel
  k(h) = max(0, 1 − h) evaluated on **calendar distance**, not index distance (Newey & West, 1987;
  distance-based kernels as in Conley, 1999).
- A gap therefore lowers the weight of a pair exactly as the elapsed days warrant.
- The triangular kernel is positive definite on the real line (its Fourier transform is
  non-negative), so the kernel matrix is positive semi-definite for any set of days.
- The bandwidth L, in days, is fixed before any data by a stated rule (for example
  L = ⌈0.75 n^{1/3}⌉); the choice must be justified in review.
- HAC tests over-reject in small samples with strong persistence (Andrews, 1991; Kiefer &
  Vogelsang, 2005). Fixed-b critical values (Kiefer & Vogelsang, 2005) are the candidate remedy
  and must be checked at n ≤ 30.

**B. Calendar block bootstrap for intervals.**
- Resample blocks of b consecutive *calendar* days, carrying missing days as missing so the gap
  structure is kept (moving blocks: Künsch, 1989; stationary bootstrap: Politis & Romano, 1994;
  Lahiri, 2003).
- Recompute detrending and ρ̂ on each replicate and take percentile intervals.
- b follows a fixed rule of order n^{1/3} (Hall, Horowitz & Jing, 1995).
- B = 2,000 replicates. The seed is derived from the data (`hashStringToSeed` of the sorted
  pairs), so results are deterministic.
- Concern: at n ≈ 30 there are only 8–10 blocks and the intervals may be unstable. The simulation
  must show the coverage.

**C. Calendar shift test for p-values.**
- Compare the observed |ρ̂| with |ρ̂| after shifting the exposure series by s days relative to the
  outcome, with circular wrap over the calendar span, for every admissible s (|s| ≥ the window
  length + 1).
- A shift keeps each series' own autocorrelation and breaks the alignment.
- Concerns: the p-value resolution is 1/(number of shifts + 1), about 0.03 at 30 days; the
  wrap-around point and detrending break exact stationarity.

An effective-sample-size correction for correlations under autocorrelation (reviewed in
Pyper & Peterman, 1998) is a simpler baseline to compare against.

### 3.2 Validation plan

Run with the same generator as §2.6, extended, with fixed seeds. The full grid is opt-in; CI runs
a small fixed subset.

- **Factors:**
  - n ∈ {14, 21, 30, 45, 60}
  - φ ∈ {0, 0.3, 0.6, 0.8}
  - missingness: none, independent 15% and 30%, and bursty (two-state Markov)
  - windows: the three predefined ones
  - effect β ∈ {0, 0.2, 0.4}
  - 2,000 replications per cell
- **Metrics,** each with its Monte Carlo SE:
  - null rejection rate at α = 0.05 and 0.10
  - interval coverage and median width
  - power
  - share of `insufficient_for_inference`
  - family-wise FDR over the 12 tests, with BH and BY
- **Acceptance criteria are not set here.** A candidate rule for the reviewer is: null rejection
  ≤ 1.5 × nominal and 90% intervals covering ≥ 85% at n ≥ 30 and φ ≤ 0.6, with a higher minimum n
  or a refusal elsewhere. These figures are proposals, not validation claims.
- **Decision rule:** adopt the simplest method that meets the reviewed criteria. If none does at
  small n, raise the minimum n for inference and say so.

### 3.3 Also proposed

- n − 3 df when one trend is removed (or the correct df for the chosen method).
- BY as the primary adjustment if the reviewer judges PRDS doubtful.
- Typed results: `insufficient_pairs`, `no_variation`, `insufficient_for_inference` (for example
  fewer than 10 bootstrap blocks).

## 4. Phase 3: adjusted associations (proposal, not built)

### 4.1 Model

y_d = β₀ + β₁ X̄_d^W + β₂ (d − d̄) + γᵀ C_d + ε_d, fitted by OLS (Householder QR in pure TypeScript;
no new dependency).

- Inference uses the Phase 2 method. A rank-based version is a sensitivity analysis.
- **Same sample:** the unadjusted model (γ = 0) and the adjusted model are fitted on the same
  complete-case set P_C = {d ∈ P^W : every C_d observed}. Both report n(P_C) and the days lost to
  each covariate.

### 4.2 Covariates from explicit temporal and causal assumptions

Selection follows VanderWeele (2019) and Hernán & Robins (2020): adjust for plausible common
causes of exposure and outcome, and not for mediators or descendants of the outcome
(over-adjustment: Schisterman, Cole & Platt, 2009). The exposure is video on the day(s) before d;
the outcome is performance on d.

| Candidate | Assumed role | Proposal |
|---|---|---|
| Calendar trend (d − d̄) | Practice and drift affect performance and may track behaviour | Include (matches detrending) |
| Stress, day d − 1 | Common cause: stress may raise video use and lower next-day performance | **Primary adjustment** |
| Study/work hours, day d − 1 | Common cause: competes with video time, may relate to next-day fatigue | Secondary model |
| Sleep hours in the log for d (night before d) | Mediator: video → later or shorter sleep → performance | **Do not adjust** for the total association. A separately labelled "not through sleep" sensitivity analysis only. |
| Ratings logged on d (fatigue, focus, energy, mood, sleep quality) | Possibly reported after the test: mediators or descendants of the outcome | Exclude |
| Total screen time, d − 1 | Contains video (screen ≥ video), so adjusting changes the question to video versus other screen use | Exclude from the primary model |
| Performance on d − 1 | Persistent state, and may also shape video use on d − 1 | Sensitivity only (adds missingness) |
| Weekend indicator | Weekday rhythm in video use and test timing | Sensitivity only (one parameter) |

The primary model is {trend, stress d − 1}; the secondary adds work hours d − 1. They are fixed in
advance to avoid choosing models after seeing the data.

### 4.3 Refusal rules and diagnostics

All of these are engineering assumptions that need review:
- **Sample size:** residual df ≥ 10 and n ≥ 10 per estimated coefficient. This is conservative;
  Austin & Steyerberg (2015) found far fewer subjects per variable suffice for unbiased linear
  regression coefficients.
- **Zero or near-zero variance** in any column, or a rank-deficient design: refuse.
- **Multicollinearity:** VIF_j = 1/(1 − R_j²) > 5 flags; a condition number of the scaled design
  > 30 refuses (Belsley, Kuh & Welsch, 1980).
- **Unstable estimates:** leave-one-day-out refits. Flag if β₁ changes sign, or any
  |DFBETAS| > 2/√n (Belsley et al., 1980).
- **Reporting:** the unadjusted β₁ and the adjusted β₁ with intervals, side by side, on P_C, with
  every flag.

### 4.4 Wording

"After accounting for stress the day before, the association was …". Never "caused", "because of"
or "the effect of". Adjustment removes only the measured confounding that was assumed. Unmeasured
confounding, error in self-reports, and mis-specified roles remain, and the screen must say so.

## 5. Implementation plan

| Step | Content | Status |
|---|---|---|
| 1 | This specification | Done (this PR) |
| 2 | Phase 1 module, BY adjustment, tests, opt-in calibration report | Done (this PR), not wired |
| 3 | Independent review of §1–§4 (GPT, then a qualified statistician for Phase 2/3 acceptance criteria) | Pending |
| 4 | Phase 2: candidates A–C behind one interface, simulation grid, decision per §3.2 | After review |
| 5 | Phase 3: QR solver, diagnostics, two pre-specified models | After Phase 2 |
| 6 | UI wiring (non-causal copy via i18n), a `SCORING_VERSION` bump because displayed output would change, CHANGELOG | Separate owner approval |

Versioning: `TEMPORAL_ANALYSIS_VERSION = 'temporal-0.1.0'` versions the prototype's method. Any
change to the windows, the family, the thresholds or the inference is a method change and bumps it.

## 6. References

These bibliographic details were written from the author's knowledge and **were not checked online
in this session** (doi.org cannot be reached from this environment). Verify them before citing
outside this repository.

- Andrews, D. W. K. (1991). Heteroskedasticity and autocorrelation consistent covariance matrix
  estimation. *Econometrica, 59*(3), 817–858.
- Austin, P. C., & Steyerberg, E. W. (2015). The number of subjects per variable required in linear
  regression analyses. *Journal of Clinical Epidemiology, 68*(6), 627–636.
- Belsley, D. A., Kuh, E., & Welsch, R. E. (1980). *Regression diagnostics: Identifying influential
  data and sources of collinearity.* Wiley.
- Benjamini, Y., & Hochberg, Y. (1995). Controlling the false discovery rate: A practical and
  powerful approach to multiple testing. *JRSS B, 57*(1), 289–300.
- Benjamini, Y., & Yekutieli, D. (2001). The control of the false discovery rate in multiple
  testing under dependency. *Annals of Statistics, 29*(4), 1165–1188.
- Conley, T. G. (1999). GMM estimation with cross sectional dependence. *Journal of Econometrics,
  92*(1), 1–45.
- Hall, P., Horowitz, J. L., & Jing, B.-Y. (1995). On blocking rules for the bootstrap with
  dependent data. *Biometrika, 82*(3), 561–574.
- Hernán, M. A., & Robins, J. M. (2020). *Causal inference: What if.* Chapman & Hall/CRC.
- Kiefer, N. M., & Vogelsang, T. J. (2005). A new asymptotic theory for
  heteroskedasticity-autocorrelation robust tests. *Econometric Theory, 21*(6), 1130–1164.
- Künsch, H. R. (1989). The jackknife and the bootstrap for general stationary observations.
  *Annals of Statistics, 17*(3), 1217–1241.
- Lahiri, S. N. (2003). *Resampling methods for dependent data.* Springer.
- Newey, W. K., & West, K. D. (1987). A simple, positive semi-definite, heteroskedasticity and
  autocorrelation consistent covariance matrix. *Econometrica, 55*(3), 703–708.
- Politis, D. N., & Romano, J. P. (1994). The stationary bootstrap. *JASA, 89*(428), 1303–1313.
- Pyper, B. J., & Peterman, R. M. (1998). Comparison of methods to account for autocorrelation in
  correlation analyses of fish data. *Canadian Journal of Fisheries and Aquatic Sciences, 55*(9),
  2127–2140.
- Schisterman, E. F., Cole, S. R., & Platt, R. W. (2009). Overadjustment bias and unnecessary
  adjustment in epidemiologic studies. *Epidemiology, 20*(4), 488–495.
- VanderWeele, T. J. (2019). Principles of confounder selection. *European Journal of
  Epidemiology, 34*(3), 211–219.
