# Statistical engine: specification and plan (exploratory, within-person)

**Status (2026-12-19).** Owner-approved work, branch `improve/statistical-engine`. GPT reviewed
ea1b29f and approved it conditionally as an internal, unwired prototype. The fixes it asked for are
in this revision.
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

| id | a | b | Days | Role |
|---|---|---|---|---|
| `prev_day` | 1 | 1 | d − 1 | **Primary analysis** |
| `prior_3_days` | 1 | 3 | d − 3 … d − 1 | Supplementary |
| `prior_7_days` | 1 | 7 | d − 7 … d − 1 | Supplementary |

All three windows keep strict completeness (review decision). Every row carries its `role`.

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
- BH q is computed over F, with BY q (`qBY`, `benjaminiYekutieli`) reported alongside.
  - The tests share days and overlapping windows, so their dependence structure is unknown. This
    spec does not claim that they are positively dependent or that BH's PRDS condition holds.
  - BY controls the false discovery rate under arbitrary dependence only if each marginal p-value
    is valid. It cannot repair p-values that are miscalibrated, such as the independence t
    approximation under autocorrelation (§2.6).
  - Both q values are therefore exploratory until Phase 2 supplies valid p-values.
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
- **Reference comparison:** a property test (150 fixed-seed cases) compares the *whole* pair set
  (day, exposure mean, outcome), outcomeDays and incompleteWindows for all three windows against
  an independently written reference.
  - The reference works on date strings and Date.UTC, filters and de-duplicates rows in input
    order, and looks windows up by date label.
  - The cases mix a dense run of consecutive days with shuffled duplicates, future dates,
    impossible dates and ineligible values.
  - A count guard keeps it from passing vacuously: more than 1,000, 400 and 100 pairs for the
    three windows (measured 1,641, 739 and 174).
- **Isolation guard:** a test scans `src/` and fails if any file outside the module and the engine
  index refers to the prototype.
- **Family:** all 12 members are always reported. q and qBY equal BH and BY over the family, with
  untested members counted as p = 1.
- **Insufficient states:** each one is returned where it applies. Output is deterministic, and
  `analyzeAssociations` output is unchanged.
- **Mutation checks:** a window that includes the outcome day fails 10 tests; averaging partial
  windows fails 8. Keeping the last duplicate, or accepting rows dated tomorrow, fails the
  reference property and one example test each.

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

## 3. Phase 2: inference for serially dependent days (prototype, PR on improve/statistical-inference)

**Review outcome (GPT, 2026-12-19).**
- Primary candidates: calendar-aware HAC and the calendar block bootstrap.
- Benchmarks: the calendar shift test and an effective-sample-size correction.
- Bandwidth, fixed-b critical values, block length and the estimand must each be justified.
- The reviewer set the acceptance targets (§3.4); they are not tuned after results.

**Code.**
- `src/core/statistics/dependent.ts`: the mathematics.
- `src/core/statistics/fixed-b-table.ts`: simulated critical values.
- `src/core/scoring-engine/temporal-inference.ts`: one call that runs every method.

No screen uses any of it. The production association pipeline is unchanged.

**Status (2026-12-19).** The protocol below was committed (e8e2fb8) before any run. The
development run selected fixedB 0.5, blockConstant 3 and a minimum of 60 pairs by the fallback
rules, frozen in b787132. The single validation run found that **neither primary method meets the
targets in the primary regime** (§3.5).

### 3.1 Target estimand

θ = Spearman's rank correlation between the calendar-detrended exposure summary X̄^W and the
calendar-detrended outcome Y, over days d ∈ P^W (§2.2). The estimator is ρ̂ = (1/n) Σ u_i v_i,
where u and v are the residual ranks centred and scaled to Σu² = Σv² = n.

Why this estimand:
- It is the quantity Phase 1 and production already report, so methods are compared on the same
  number.
- Ranks are robust to the skew of self-reported minutes.
- With standardized ranks ρ̂ equals the slope of v on u, so a regression HAC applies directly.

For coverage, the true θ of a stationary Gaussian scenario is (6/π)·asin(r/2), with
r = β/√(β² + 1) (§3.4).

Not part of θ:
- Effects that work through a nonlinear trend.
- Associations that exist only on a subset of days chosen by informative missingness. Both are
  stress tests (§3.4).

### 3.2 Methods

**A. Calendar HAC with fixed-b critical values (primary).**
- Slope and scores: β̂ = Σuv / Σu², e = v − β̂u, s_i = u_i e_i.
- Variance: V̂ = Σ_i Σ_j k(|d_i − d_j| / L) s_i s_j, with Bartlett weights k(h) = max(0, 1 − h) on
  calendar distance; se = √V̂ / Σu²; t = β̂ / se.
- Positive semi-definite: the triangular kernel is a positive definite function on ℝ, so V̂ ≥ 0
  for any set of days.
- Bandwidth: L = b × span, where span is the number of calendar days from the first to the last
  pair. b is chosen on development seeds from {0.1, 0.2, 0.3, 0.5} (§3.4).
- **Why fixed-b.** Kiefer & Vogelsang (2005) treat b as fixed, so the null distribution of t
  accounts for the randomness of V̂; normal critical values ignore it and over-reject in small,
  dependent samples. A larger b gives better size and less power.
- **Critical values.** They are simulated for exactly this statistic: detrending, then
  standardized ranks, then the Bartlett calendar HAC, on 200 equally spaced independent Gaussian
  days, 20,000 replications, seed 20261219 (`tests/unit/statistics/fixed-b-generate.test.ts`,
  table in `fixed-b-table.ts`).
  - p-values interpolate the |t| quantiles in b and in |t|. Above the 0.999 quantile they are
    reported as ≤ 0.001.
  - The Monte Carlo error is small in the centre and large at 0.999 (about 20 exceedances).
  - Fixed-b theory assumes equal spacing. With calendar gaps the table is an approximation, so the
    missingness scenarios evaluate it.
  - **The table is an empirical approximation.** It comes from 200 equally spaced independent
    Gaussian observations. For shorter, gapped or autocorrelated series it is not the exact
    finite-sample null distribution (see the validation report's limitations).
- **Intervals:** Wald, β̂ ± c_b(α)·se, with c_b(α) from the same table.

**A′. Conventional HAC (benchmark).**
- L = ⌈0.75 n^{1/3}⌉ days with normal critical values: a common rule of thumb, not attributed to a
  source here.
- It shows what the fixed-b correction changes.

**B. Calendar moving-block bootstrap (primary).**
- Blocks are runs of ℓ consecutive *calendar* days, starting anywhere in the span. A missing day
  inside a block stays missing, so the gap pattern is kept.
- Blocks are laid end to end until the resample covers the span. Detrending and ρ̂ are recomputed
  on each resample, and equal-tailed percentile intervals are taken.
- **Block length:** ℓ = ⌈c · span^{1/4}⌉. Equal-tailed percentile intervals rest on one-sided
  distribution functions, for which Hall, Horowitz & Jing (1995) give the optimal order n^{1/4};
  n^{1/3} would target variance estimation. c is chosen on development seeds from {1, 2, 3}.
- **Replicates:** B = 499 (the running cost is in §3.4).
- **Seed:** derived from the data (version, days and values), so a result is deterministic.
- **Test:** reject at level α when 0 lies outside the (1 − α) interval.

**C. Benchmarks.**
- The independence t approximation (production's p-value).
- The calendar shift test: shifts of 7 days up to the span minus 7 days, circular, each with at
  least 10 aligned pairs; at least 19 shifts are required.
- The effective-sample-size correction n_eff = n / (1 + 2 Σ_{j ≤ n/5} r_u(j) r_v(j)), using
  calendar-lag autocorrelations of the residual ranks. This is the basic form; the refinements of
  Pyper & Peterman (1998) and its erratum are not implemented.

### 3.3 `insufficient_for_inference`

Every method returns a typed refusal instead of a number when:
- n < `minPairsForInference`, chosen on development seeds from {20, 30, 45, 60}
  (`too_few_pairs`);
- there is no variation after detrending (`no_variation`);
- V̂ = 0 (`degenerate_variance`);
- the bootstrap has fewer than 10 blocks (`too_few_blocks`) or more than 5% failed resamples
  (`unstable_resamples`);
- the shift test has fewer than 19 usable shifts (`too_few_shifts`).

`skipped` marks a method the caller chose not to run (fast checks); it says nothing about the data.

Phase 1's `insufficient_pairs` (n < 14) applies first.

### 3.4 Validation protocol (written before any development or validation run)

**Generator** (`tests/helpers/inferenceSim.ts`):
- Exposure: AR(1) with coefficient φ, unit variance; minutes = 60 + 20·x.
- Four domain outcomes: y_k = β_k·Z + e_k, where Z is the standardized mean of x over the effect
  window and e_k are AR(1) noise series with cross-domain correlation 0.5.
- Missingness:
  - none;
  - MCAR, 20% of logs and 20% of assessments;
  - informative: high-video days logged less often, worse days assessed less often (logistic,
    about 20% on average).
- Nonlinear trend: a saturating practice curve in the outcomes and an accelerating drift in the
  exposure.
- The analysed outcome is the reaction domain; the analysed window equals the effect window.

**Seeds.**
- Development seeds are `hash("dev|<cell>|<rep>")`; final validation seeds are
  `hash("val|<cell>|<rep>")`. The two never overlap.
- The validation seeds are run once, after the chosen parameters are committed.

**Development grid.**
- Previous-day window; days {30, 60, 120}; φ {0, 0.3, 0.6, 0.8}; missingness {none, MCAR};
  β {0, 0.3}.
- 300 replications per cell.
- Every candidate b, c and minimum n is evaluated on the same datasets.

**Selection rules,** fixed now. The *regime* is the cells with φ ≤ 0.6 and at least 60 days.

1. **b:** the smallest b for which every regime cell with β = 0 has a conditional null rejection
   ≤ 0.065 at α = 0.05 and ≤ 0.12 at α = 0.10. If no b qualifies, take the b with the smallest
   worst-case excess over those targets. Smaller b means more power.
2. **c:** the smallest c for which every regime cell has 95% coverage ≥ 0.93 and 90% coverage
   ≥ 0.88. If no c qualifies, take the c with the largest worst-case margin. Smaller c means more
   blocks and fewer refusals.
3. **minimum n:** with b and c fixed, the smallest candidate for which every development cell
   with φ ≤ 0.6 (any length), restricted to datasets with n at or above the candidate, meets both
   targets for both primary methods. If none does, take 60.

**Validation grid.**
- Windows {previous day, prior 3 days, prior 7 days}; days {30, 60, 90, 120}; φ {0, 0.3, 0.6, 0.8};
  missingness {none, MCAR, informative}; β {0, 0.3}.
- Nonlinear-trend stress cells: β = 0, no missingness, all windows, days and φ.
- 400 replications per cell.
- Family cells for FDR: days {60, 120}, φ {0.3, 0.6}, missingness {none, MCAR}; β = 0.4 on the
  reaction domain only; all 12 tests; BH at q = 0.10; 300 replications.

**Acceptance targets (reviewer's, fixed):**
- null rejection ≤ 0.065 at α = 0.05 and ≤ 0.12 at α = 0.10;
- 95% interval coverage ≥ 0.93 and 90% coverage ≥ 0.88.

**How cells are judged.**
- Targets are applied per cell to *conditional* rates (among datasets the method tested).
  Unconditional rates, with refusals counted as non-rejection, are reported beside them.
- A cell is **pass**, **fail**, or **inconclusive** when the target lies within 2 Monte Carlo SE
  of the estimate.
- A method meets the targets in a regime only if no cell in it fails.
- **Regimes:**
  - primary: φ ≤ 0.6, no trend, missingness none or MCAR;
  - stress: φ = 0.8, nonlinear trend, informative missingness (reported, not part of the
    primary pass criterion).

**Reported per cell and method:**
- conditional and unconditional rejection at α = 0.05 and 0.10, with Monte Carlo SE;
- coverage of 90% and 95% intervals (HAC Wald and bootstrap);
- power at β = 0.3;
- refusal rate by reason;
- in family cells, FDR and the share of true associations found.

**Production check.** Same-day pairs with the independence t approximation (production §9.2) and
with the fixed-b HAC are evaluated on the same datasets.

**Runner.** `tests/unit/scoring/temporal-inference-validation.test.ts`, skipped unless
`INFERENCE_VALIDATION=dev|val` is set; shards run in parallel and an aggregate step writes the
report. The aggregate step applies the selection rules above in code, so the choice of b, c and
minimum n is mechanical. A smoke run with fewer replications (`INFERENCE_REPS`) is allowed on
development seeds only, to check the plumbing; the runner refuses it for validation seeds.

**After validation.**
- The results are reported as they are, including failures.
- Nothing is wired to a screen.
- A changed refusal rule or parameter after validation is a new method version. It needs a fresh
  seed set (`"confirm|…"`) before any claim.

### 3.5 Results (summary; full output in `docs/STATISTICAL_INFERENCE_VALIDATION.md`)

- **Primary regime.** Fixed-b HAC and block bootstrap each fail in 7 of 144 cells.
  - Failures are mainly at φ = 0.6, and for the 3- and 7-day windows also at lower φ.
  - Worst null rejection at α = 0.05 is 0.107 (HAC) and 0.105 (bootstrap); worst 95% coverage is
    0.892 and 0.895.
- **Benchmarks.**
  - Conventional HAC fails in 23 cells, the independence approximation in 14.
  - The shift test and the ESS correction fail in none, but give no interval and have less power.
- **Refusals.** With a minimum of 60 pairs, 30- and 60-day histories are always refused, and the
  bootstrap needs a span of about 91 days.
- **Stress.** φ = 0.8, a nonlinear trend and informative missingness push the primary methods to
  0.12–0.19.
- **Production check.** Same-day independence p-values reach 0.195 at φ = 0.6 (series with at
  least 60 pairs).
- **Family cells.** With the independence approximation, FDR reaches 0.32 at φ = 0.6. With the
  fixed-b HAC it is 0.12, and with the ESS correction 0.06.

Nothing is wired. A next method version needs review and fresh `confirm|…` seeds.

### 3.6 Phase 2.1: bounded follow-up (pre-registered; written before any Phase 2.1 run)

**Status (after the confirmation run).** Both candidates meet Q1–Q4 on fresh `confirm21|…`
seeds, with no robustness flag. Neither is approved for production. Results are in §3.6.6. The
subsections up to §3.6.5 are the protocol as committed before any run, and are unchanged.

**Review outcome (GPT, review of PR #13).**
- Phase 2 is conditionally approved as a research prototype with a negative result. Neither primary
  method is approved for production.
- Phase 2.1 tests **two candidates only**, on the **previous-day window only**.
- ESS stays a benchmark. The double bootstrap is deferred. The circular shift test is not promoted.
- The acceptance targets are unchanged.
- If neither candidate qualifies, the work stops and the negative result is reported. No open-ended
  search for more complex methods.

**Code (prototype, unwired).**
- `src/core/statistics/calendar-ar1.ts`: GLS with calendar AR(1) errors.
- `src/core/scoring-engine/temporal-inference-v2.ts`: both candidates; `INFERENCE_V2_VERSION` is
  'inference-0.2.0'.

#### 3.6.1 Candidates

**C1. Fixed-b calendar HAC with critical values from a fixed-dates i.i.d. bootstrap.**
- Statistic: as in §3.2 A (detrend, standardized ranks, Bartlett calendar HAC with L = b × span);
  estimand θ of §3.1.
- Critical values come from B = 499 bootstrap replicates instead of the asymptotic table:
  - each replicate draws n pairs with replacement and places them on the *observed* days;
  - it repeats the full statistic and records t* = (ρ̂* − ρ̂)/se*;
  - p = (1 + #{|t*| ≥ |t|})/(1 + replicates);
  - the interval is ρ̂ ± c·se, with c the 90% or 95% quantile of |t*|.
- Source: Rho & Vogelsang (2019).
  - The calendar-distance kernel is their *amplitude modulated* form: missing days keep their
    calendar position and contribute nothing.
  - For that form, the fixed-b limit depends on where the gaps are but is otherwise pivotal.
  - They find the naive i.i.d. bootstrap with the missing dates held fixed an effective way to
    obtain the critical values.
  - Their results do not cover ranks, detrending or n below about 100; that is what is validated
    here.
- **Known risk:** the replicates are independent, so the finite-sample effect of serial
  dependence (the Phase 2 failure at φ = 0.6) is not reproduced, only that of n and the gaps.
- Settings compared on development seeds:
  - b ∈ {0.3, 0.5, 0.75, 1.0}. A larger b gives better size and less power. b = 1 was outside the
    Phase 2 table; the bootstrap needs no table.
  - Minimum pairs ∈ {30, 45, 60}.

**C2. GLS regression with calendar AR(1) errors and a parametric bootstrap.**
- Model: y_i = α + γ·(t_i − t̄)/span + β_X·x_i + e_i.
  - x is the exposure window mean (minutes).
  - Corr(e_i, e_j) = φ^|t_i − t_j| on integer days, so gaps are elapsed time.
- **Estimand:** β_X, the trend-adjusted slope of the outcome on the exposure, per minute. It
  differs from θ, but the null hypothesis of no association is the same. In the generator
  (previous day, linear exposure), β_X = β/20.
- Estimation:
  - Exact GLS transform for gapped days (Prais–Winsten with gaps).
  - φ is maximized by profile Gaussian likelihood over a fixed grid of step 0.01 on
    [−0.80, 0.97].
  - se is model based, with s² = RSS/(n − 3); t = β̂_X / se.
- Inference: a restricted parametric bootstrap.
  - Fit the null model (intercept and trend only) to get φ̂₀ and σ̂₀.
  - Simulate B = 499 outcome series from it on the observed days, keeping x fixed.
  - Refit the full model to each, **φ included**, and record t*. Re-estimating φ in every
    replicate accounts for the estimated nuisance parameter.
  - p and the interval are formed from |t*| as in C1.
- Refusals:
  - `near_unit_root` when φ̂ ≥ 0.95 in the full or the null model;
  - `fit_failed`;
  - `unstable_resamples` when more than 5% of replicates fail;
  - `too_few_pairs`.
- Settings compared: minimum pairs ∈ {30, 45, 60}.

**Benchmarks.** The independence t (production's p-value) and the ESS correction, at each
minimum.

**Not run.** Double bootstrap, block bootstrap, shift test, and windows longer than one day. Longer
windows are considered only if a candidate qualifies, and then in a separately reviewed step.

#### 3.6.2 Scenarios (generator of §3.4 plus misspecification options)

- **Primary cells:** previous-day window × days {30, 60, 90, 120} × φ {0, 0.3, 0.6} ×
  missingness {none, MCAR} × β {0, 0.3}. The 30-day cells are reported; with a minimum of at
  least 30 pairs they are always refused.
- **Stress cells** (reported; they set only the robustness flag below):
  - φ = 0.8: days {90, 120} × {none, MCAR} × β {0, 0.3};
  - informative missingness: days {90, 120} × φ {0.3, 0.6}, β = 0;
  - nonlinear trend: days {90, 120} × φ {0.3, 0.6}, β = 0;
  - misspecification: days {90, 120} × φ {0.3, 0.6}, β = 0, for each of:
    - AR(2) outcome noise (a₁ = 0.2, a₂ = 0.5);
    - Student t(3) innovations in exposure and noise;
    - log-normal exposure (minutes = 60·exp(0.5x)).
- **Family cells** (confirmation only): 120 days × φ {0.3, 0.6} × {none, MCAR}, with β = 0.4 on
  the reaction domain only. The family is the four previous-day tests, adjusted with BH at
  q = 0.10.
  - Reported: FDR, with an SE from the empirical variance of replicate-level FDP; FWER; and the
    share of true associations found.
- **Truth for coverage:**
  - C1: θ = (6/π)·asin(r/2) with r = β/√(β² + 1).
  - C2: β/20 per minute.
  - In every β = 0 cell (including informative missingness and misspecification) the truth is 0
    for both. Nonlinear-trend cells get no coverage.

#### 3.6.3 Verdicts (revised at review)

- m is the number of datasets the method evaluated in a cell. A verdict needs m ≥ 100; below that
  the cell is **not assessable**.
- Each rate gets a Wilson (1927) 95% interval [L, U]. The rates are null rejection at α = 0.05
  and 0.10 (β = 0 cells) and 90% and 95% coverage (where a truth is defined).
  - Upper target T: **fail** if L > T, **pass** if U ≤ T, otherwise **inconclusive**.
  - Lower target T: **fail** if U < T, **pass** if L ≥ T, otherwise **inconclusive**.
- **Targets (unchanged):** null rejection ≤ 0.065 at α = 0.05 and ≤ 0.12 at α = 0.10; 95%
  coverage ≥ 0.93; 90% coverage ≥ 0.88.

#### 3.6.4 Qualification criteria (all four must hold)

- **Q1 calibration:** no failing verdict in any assessable primary cell with at least 60 days.
- **Q2 assessability:** at least 50% of the primary cells with at least 60 days are assessable.
  A method cannot qualify by refusing.
- **Q3 availability:** refusal ≤ 10% in every primary cell with 90 or 120 days and no
  missingness, and ≤ 50% in every primary cell with 120 days and MCAR.
- **Q4 power:** rejection at α = 0.05 ≥ 0.50 in the primary cells with 120 days, no missingness,
  β = 0.3 and φ ∈ {0, 0.3}.
- The Q3 and Q4 floors were set after seeing the Phase 2 power and refusal levels, and before any
  Phase 2.1 run.
- **Robustness flag** (not a criterion): a qualifying method whose null rejection at α = 0.05
  exceeds 0.10 (point estimate) in any assessable stress cell is reported as **qualified with a
  robustness warning**.

#### 3.6.5 Stages and seeds

1. **Stage A, screening.** Seeds `dev21|…`, replications 0–199, primary cells.
   - Every setting is run: C1 with each b, and C2. Each minimum is applied afterwards to the same
     datasets.
   - A setting is **dropped** when, at every minimum, some assessable primary cell with at least
     60 days has a failing verdict on null rejection at α = 0.05 or on 95% coverage.
   - If every setting of both candidates is dropped, the work stops and is reported.
2. **Stage B, development.** Seeds `dev21|…`.
   - Primary cells get replications 200–599, added to Stage A's for 600 per cell. Stress cells get
     replications 0–399.
   - For each candidate, settings are tried in order of the minimum (30, 45, 60) and then b,
     ascending (C2 has no b). The first setting that survived Stage A and meets Q1–Q4 on the
     development results is **selected**.
   - If none does, the candidate stops and is not confirmed.
3. **Stage C, confirmation.** Seeds `confirm21|…`.
   - Replications 0–499 for primary and stress cells, 0–299 for family cells.
   - Run **once**, with only the selected settings, frozen in code (`V2_SELECTED`) before the
     run. Benchmarks run alongside.
   - A candidate **qualifies** if Q1–Q4 hold on the confirmation results.
4. **Stop rule.** If no candidate qualifies, or none reaches confirmation, the negative result is
   reported. No further method is tried without a new review.

**No changes after confirmation.** No threshold, criterion or setting changes after the
confirmation run; a change is a new version with new seeds. Any code fix made between stages is
documented with whether it changed results.

**Runner:** `tests/unit/scoring/temporal-inference-v2-validation.test.ts`, opt-in with
`INFERENCE21_STAGE`; the aggregate step applies the rules above in code.

#### 3.6.6 Results (summary; full output in `docs/STATISTICAL_INFERENCE_VALIDATION_2_1.md`)

- **Stage A** kept all five settings. **Stage B** selected C1 with b = 0.75 and a minimum of 30
  pairs, and C2 with a minimum of 30. They were frozen in `V2_SELECTED` (298fba1). C1 with
  b ≤ 0.5 failed Q1 at a minimum of 30 or 45.
- **Stage C** ran once, with 500 replications per primary and stress cell and 300 per family
  cell. **Both candidates qualify, with no robustness flag.**
- **Qualified means no failing verdict.** Of the 108 primary rates per candidate, 35 pass and 73
  are inconclusive.
  - Point estimates miss a target in 7 rates for C1 and 4 for C2, all within Monte Carlo error.
    They are mainly at φ = 0.6.
  - Worst values: C1 has null rejection 0.066 and 90% coverage 0.870; C2 has null rejection
    0.064 and 90% coverage 0.860.
- **Power** at α = 0.05, 120 days, β = 0.3, for φ = 0 / 0.3 / 0.6:

  | Method | φ = 0 | φ = 0.3 | φ = 0.6 |
  |---|---|---|---|
  | C1 | 0.63 | 0.61 | 0.41 |
  | C2 | 0.86 | 0.86 | 0.89 |
  | ESS benchmark | 0.84 | 0.79 | 0.56 |

- **Stress:** the worst null rejection is 0.086 for C1 and 0.078 for C2.
- **Family FDR** at q = 0.10 is 0.056–0.079 for C1 and 0.044–0.069 for C2, with an empirical
  SE of about 0.01. For the independence t it is 0.088–0.228.
- **Limits.**
  - The primary generator is C2's own model (AR(1) noise, linear effect), so the simulation
    favours C2. Misspecification was tested under the null only.
  - C2 estimates a slope in minutes, not θ.
  - Previous-day window only.
- **Next.** Independent review. Any activation, longer window or changed setting is a separate,
  reviewed step with new seeds. Phase 3 stays pending.

## 4. Phase 3: adjusted associations (superseded by `docs/STATISTICAL_ENGINE_PHASE3.md`)

**Status (2026-12-19).** The Phase 3 specification, measurement-timing audit, causal diagram and
pre-registered validation protocol are in `docs/STATISTICAL_ENGINE_PHASE3.md`. Where it differs
from the proposal below, it governs. For example, sleep logged on d − 1 is pre-exposure and is in
the primary model, and same-day stress and work form the M2 sensitivity model. The text below is
kept as the original proposal.


### 4.1 Model

y_d = β₀ + β₁ X̄_d^W + β₂ (d − d̄) + γᵀ C_d + ε_d, fitted by OLS (Householder QR in pure TypeScript;
no new dependency).

- Inference uses the Phase 2 method. A rank-based version is a sensitivity analysis.
- **Same sample:** the unadjusted model (γ = 0) and the adjusted model are fitted on the same
  complete-case set P_C = {d ∈ P^W : every C_d observed}. Both report n(P_C) and the days lost to
  each covariate.

### 4.2 Covariates from explicit temporal and causal assumptions

Selection follows VanderWeele (2019) and Hernán & Robins (2020): adjust for plausible common
causes of exposure and outcome that are measured *before* the exposure, and not for variables that
may be affected by the exposure, such as mediators or descendants of the outcome
(over-adjustment: Schisterman, Cole & Platt, 2009). The exposure is video on the day(s) before d;
the outcome is performance on d.

**Timing caveat (review).** A covariate counts as pre-exposure only if its timing is established.
- Stress for day d − 1 is rated on the same day as the video it would adjust for, so it may be a
  consequence of that video rather than a cause. Without established ordering it is a
  **sensitivity covariate**, not a confounder in the primary model.
- Timing must be set separately for each window. For the 3- and 7-day windows, covariates from
  days inside the window are contemporaneous with the exposure. Only covariates from before the
  window starts (day d − b − 1 or earlier) are candidate pre-exposure variables.

| Candidate | Assumed role | Proposal |
|---|---|---|
| Calendar trend (d − d̄) | Practice and drift affect performance and may track behaviour | Include (matches detrending) |
| Stress, same day as the exposure | Possibly a common cause, possibly a consequence of the video (ordering not established) | **Sensitivity covariate** |
| Stress, the day before the window starts | Candidate pre-exposure common cause | Candidate for the adjusted model, if recorded often enough |
| Study/work hours, same day as the exposure | Competes with video time; same ordering problem as stress | Sensitivity covariate |
| Sleep hours in the log for d (night before d) | Measured after the exposure; may lie on a path from video to performance | **Kept out of the primary model.** A separately labelled sleep-adjusted sensitivity analysis only. |
| Ratings logged on d (fatigue, focus, energy, mood, sleep quality) | Possibly reported after the test: mediators or descendants of the outcome | Exclude |
| Total screen time, d − 1 | Contains video (screen ≥ video), so adjusting changes the question to video versus other screen use | Exclude from the primary model |
| Performance on d − 1 | Persistent state, and may also shape video use on d − 1 | Sensitivity only (adds missingness) |
| Weekend indicator | Weekday rhythm in video use and test timing | Sensitivity only (one parameter) |

The primary adjusted model is {trend} plus pre-exposure covariates whose timing is established;
same-day stress and work hours enter only as sensitivity models. Models are fixed in advance to
avoid choosing them after seeing the data. None of these models estimates a direct or a total
causal effect. They describe associations under stated assumptions.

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

"After accounting for <covariates>, the association was …". Never "caused", "because of", "the
effect of", "direct effect" or "total effect". Adjustment removes only the measured confounding
that was assumed. Unmeasured confounding, error in self-reports, and mis-specified roles remain,
and the screen must say so.

## 5. Implementation plan

| Step | Content | Status |
|---|---|---|
| 1 | This specification | Done (this PR) |
| 2 | Phase 1 module, BY adjustment, tests, opt-in calibration report | Done (this PR), not wired |
| 3 | Independent review of §1–§4 (GPT, then a qualified statistician for Phase 2/3 acceptance criteria) | Pending |
| 4 | Phase 2: candidates A–C behind one interface, pre-registered simulation grid, development and validation runs (§3.4–§3.5) | Done (PR on improve/statistical-inference); targets not met; not wired |
| 5 | Phase 3: QR solver, diagnostics, two pre-specified models | After Phase 2 |
| 6 | UI wiring (non-causal copy via i18n), a `SCORING_VERSION` bump because displayed output would change, CHANGELOG | Separate owner approval |

Versioning: `TEMPORAL_ANALYSIS_VERSION = 'temporal-0.1.0'` versions the prototype's method. Any
change to the windows, the family, the thresholds or the inference is a method change and bumps it.

## 6. References

**Verification (2026-12-19).**
- Each DOI below was fetched from Crossref (`api.crossref.org/works/<DOI>`), and authors, year,
  title, journal, volume, issue and pages were compared with the citation.
- Corrections were searched for in Crossref (update relations and a title search) and in the
  PubMed record where one exists.
- The reviewer located all 16 works independently.
- Abstracts were not re-read for this list. Claims attributed to a source here are the author's
  reading.

- Andrews, D. W. K. (1991). Heteroskedasticity and autocorrelation consistent covariance matrix
  estimation. *Econometrica, 59*(3), 817–858. https://doi.org/10.2307/2938229
- Austin, P. C., & Steyerberg, E. W. (2015). The number of subjects per variable required in linear
  regression analyses. *Journal of Clinical Epidemiology, 68*(6), 627–636.
  https://doi.org/10.1016/j.jclinepi.2014.12.014
- Belsley, D. A., Kuh, E., & Welsch, R. E. (1980). *Regression diagnostics: Identifying influential
  data and sources of collinearity.* Wiley. https://doi.org/10.1002/0471725153
- Benjamini, Y., & Hochberg, Y. (1995). Controlling the false discovery rate: A practical and
  powerful approach to multiple testing. *JRSS B, 57*(1), 289–300.
  https://doi.org/10.1111/j.2517-6161.1995.tb02031.x
- Benjamini, Y., & Yekutieli, D. (2001). The control of the false discovery rate in multiple
  testing under dependency. *Annals of Statistics, 29*(4), 1165–1188.
  https://doi.org/10.1214/aos/1013699998
- Conley, T. G. (1999). GMM estimation with cross sectional dependence. *Journal of Econometrics,
  92*(1), 1–45. https://doi.org/10.1016/S0304-4076(98)00084-0
- Hall, P., Horowitz, J. L., & Jing, B.-Y. (1995). On blocking rules for the bootstrap with
  dependent data. *Biometrika, 82*(3), 561–574. https://doi.org/10.1093/biomet/82.3.561
  - The optimal block length depends on the target: of order n^{1/3} to estimate bias or variance,
    n^{1/4} for a one-sided distribution function, and n^{1/5} for a two-sided one. Only the rates
    are given; constants are data-dependent. This comes from the abstract and secondary sources,
    because the full text was not available here.
  - §3.1 B's "order n^{1/3}" applies only to variance estimation. The Phase 2 PR must choose the
    rate that matches its target.
- Hernán, M. A., & Robins, J. M. (2020). *Causal inference: What if.* Chapman & Hall/CRC.
  No DOI was found in Crossref.
- Kiefer, N. M., & Vogelsang, T. J. (2005). A new asymptotic theory for
  heteroskedasticity-autocorrelation robust tests. *Econometric Theory, 21*(6), 1130–1164.
  https://doi.org/10.1017/S0266466605050565
- Künsch, H. R. (1989). The jackknife and the bootstrap for general stationary observations.
  *Annals of Statistics, 17*(3), 1217–1241. https://doi.org/10.1214/aos/1176347265
  (DOI found by a Crossref search; the direct lookup returned no data once.)
- Lahiri, S. N. (2003). *Resampling methods for dependent data.* Springer.
  https://doi.org/10.1007/978-1-4757-3803-2
- Newey, W. K., & West, K. D. (1987). A simple, positive semi-definite, heteroskedasticity and
  autocorrelation consistent covariance matrix. *Econometrica, 55*(3), 703–708.
  https://doi.org/10.2307/1913610
- Politis, D. N., & Romano, J. P. (1994). The stationary bootstrap. *JASA, 89*(428), 1303–1313.
  https://doi.org/10.1080/01621459.1994.10476870
- Pyper, B. J., & Peterman, R. M. (1998). Comparison of methods to account for autocorrelation in
  correlation analyses of fish data. *Canadian Journal of Fisheries and Aquatic Sciences, 55*(9),
  2127–2140. https://doi.org/10.1139/f98-104
  - **Erratum:** *CJFAS, 55*(12), 2710 (1998). https://doi.org/10.1139/f98-201 (Crossref also lists
    10.1139/cjfas-55-12-2710 for the same erratum).
  - The erratum's content was not read here. Read it before relying on the paper's formulas in
    Phase 2.
- Rho, S.-H., & Vogelsang, T. J. (2019). Heteroskedasticity autocorrelation robust inference in time
  series regressions with missing data. *Econometric Theory, 35*(3), 601–629.
  https://doi.org/10.1017/S0266466618000117 (Crossref checked 2026-12-19; claims above are from
  its abstract).
- Schisterman, E. F., Cole, S. R., & Platt, R. W. (2009). Overadjustment bias and unnecessary
  adjustment in epidemiologic studies. *Epidemiology, 20*(4), 488–495.
  https://doi.org/10.1097/EDE.0b013e3181a819a1
- VanderWeele, T. J. (2019). Principles of confounder selection. *European Journal of
  Epidemiology, 34*(3), 211–219. https://doi.org/10.1007/s10654-019-00494-6 (PMID 30840181)
  - **Correction status:** none was found. Crossref lists no update relation, a title search found
    no correction notice, and the PubMed record lists only two commentaries
    (10.1007/s10654-019-00495-5 and 10.1007/s10654-019-00501-w).
  - The reviewer mentioned a correction. If it exists, its DOI should be added here.
- Wilson, E. B. (1927). Probable inference, the law of succession, and statistical inference.
  *Journal of the American Statistical Association, 22*(158), 209–212.
  https://doi.org/10.1080/01621459.1927.10502953 (Crossref checked 2026-12-19).