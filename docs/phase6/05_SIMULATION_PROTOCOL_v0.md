# Phase 6 simulation protocol, version 0 (DRAFT, NOT FROZEN)

**Status.** Draft for independent review (session 2, 2026-12-21).
- Not frozen. No formal or confirmatory run is authorised. Only the exploratory checks in §9 have
  been run, on development seeds.
- Everything below may change until version 1 is frozen after review.
- Once version 1 is frozen, any change is a recorded deviation, and no threshold may move after
  results are seen.

**Structure.** ADEMP: aims, data-generating mechanisms, estimands, methods, performance measures
[L: Morris et al. 2019].

## 1. Aims

| Aim | Question |
|---|---|
| A-1 | Which passive method, with which abstention rules, states adjusted associations (θ_E3) that are rarely wrong in the user-facing wording, and still says something useful often enough? |
| A-2 | Under which data conditions must the system abstain (T, missingness, reliability, persistence, entry errors)? |
| A-3 | Does an exposure add one-day-ahead predictive value (axis B), and how often is that claim wrong? |
| A-4 | Operating characteristics of randomized personal experiment designs: ITT test size and power, carryover, missing outcomes, adherence. This is a design simulation only: no human research. |

The study compares methods. It does not validate anything on real users, and its results are not
psychometric or clinical evidence.

## 2. Estimands and the truth used for scoring

Definitions are in `04_METHOD_COMPARISON.md` §1.

| Estimand | Use | How the true value is obtained per cell, window T and look |
|---|---|---|
| θ_E3 (OLS metric, fixed pre-exposure conditioning set, fixed trend basis (log(1 + t), t)) | **Primary.** Truth for every association statement | Population projection computed from a large target run: OLS on R_target = 20,000 datasets per cell and window, `p6target|` seeds. Pooled moment matrices, so the Monte Carlo error of the target is small against method error |
| θ_dyn (adds Y_{t−1}) | Secondary association statement (feedback diagnostic) | As above |
| β (structural, known to the generator) | **Diagnostic only.** An accurate association statement whose sign differs from β is counted as "accurate but discordant", never as a false statement (review item 5) | Generator parameter |
| ITT effect of the assignment | Truth for causal statements, only in A-4 | Generator parameter under the randomization design |
| Forecast gain (expected log-score difference) | Truth for axis-B statements | Large target run |

**Wording table.** Each analysis ends in exactly one displayed statement per domain. Each statement
is scored against its own estimand.

| Displayed statement | Shown when | False if |
|---|---|---|
| Abstain ("not enough reliable data yet to say") | Any refusal rule, or the precision gate fails | Never false. Counted as abstention |
| "No clear association in this period" | The interval lies inside (−SESOI, +SESOI) | \|θ_E3\| ≥ SESOI |
| "Higher (or lower) [domain] scores followed days with more [exposure]" | The interval excludes 0 and passes the precision gate | sign(θ_E3) ≠ the stated sign, or θ_E3 = 0 |
| Magnitude band (small, moderate), if shown | Directional statement plus a band rule | The band does not contain θ_E3 |
| Causal statement (A-4 only) | Randomization test at the pre-set α | ITT effect = 0, or opposite in sign |

SESOI is an owner decision; the default proposal is 0.10 SD of the domain z per 30 minutes. If the
interval straddles 0 but is not inside (−SESOI, SESOI), the result is an abstention.

## 3. Data-generating mechanisms (generator v3, to be built)

**Base.** The model class of formulation §2. The new default is session measurement error
(σ_m² > 0). Generator v2 of Phase 3.1 is the special case σ_m² = 0. Generator v3 must reproduce the
v2 targets in that case before any other use (a continuity check on `p6dev|` seeds).

**Core grid (tier P: the estimand's assumptions hold, i.e. strict exogeneity). 24 cells, T up to
365 with looks:**

| Factor | Levels |
|---|---|
| Reliability r = Var(s)/(Var(s) + σ_m²) | 0.5, 0.8 |
| State persistence ψ | 0.3, 0.8 |
| Exposure persistence ρ_x (habit) | 0.3, 0.9 |
| Effect β (SD of domain z per 30 min) | 0, 0.10, 0.20 |
| Fixed | MCAR 20% of days; reporting error ratio 0.2; practice curve as v2; weekday effects |

**Stress cells (tiers R and E), one at a time from the reference cell (r 0.8, ψ 0.8, ρ_x 0.9),
each at β ∈ {0, 0.10}. 20 cells:**

| Stress | Levels |
|---|---|
| Persistent unmeasured confounding U (drives exposure and performance) | weak, strong |
| Lag-1 feedback (exposure responds to yesterday's performance) | 1 |
| MNAR observation (days skipped when performance or exposure is extreme) | 1 |
| Entry slips (decimal or unit errors) | 1 |
| Practice level shift (device change) | 1 |
| Reporting error | ratio 0.5, plus distributed under-recording when the log is saved early |
| Heteroskedastic session noise (by hour) | 1 |
| t(5) innovations | 1 |

**Looks.** Each dataset is analysed at T ∈ {30, 60, 90, 120, 180, 270, 365}. Path-wise metrics
(§6) use all looks; the cost reduction in §10 limits W to three looks.

## 4. Methods

From `04_METHOD_COMPARISON.md` §4. Parameters are fixed before the development stage and frozen at
version 1.

| ID | Method | Fixed parameters (proposed) | Refusal rules |
|---|---|---|---|
| P0 | Descriptive comparison (`compare-1.0.0`) | as on `claude/phase5-w1` | its own |
| P1 | Production Spearman + BH (historical baseline) | as on `main` | its own |
| P2 | OLS + fixed-b HAC (Bartlett, b = 0.75, amplitude-modulated calendar kernel), critical values from 499 fixed-date i.i.d. bootstrap replicates | b and B as Phase 2.1 C1 | n < 30, singular or ill-conditioned design, max partial leverage > 0.5 |
| P3 | OLS + parametric sandwich from an ARMA(1,1) (state + noise) fit to the OLS residuals | grid ψ ∈ [−0.8, 0.97] step 0.01, r ∈ {0.1, …, 1.0} | as P2, plus boundary estimates (r̂ = 1 or ψ̂ at the grid edge flagged; refusal if the profile is flat within 2 log-likelihood units over the whole r grid) |
| P5 | W (benchmark) | `RUN_V2` of Phase 3.1, unchanged | as Phase 3.1 |
| P6 | C2 (optional) | Phase 3.1 | as Phase 3.1 |
| P7 | State-space regression (latent AR(1) + session noise), Kalman ML, Wald interval from the observed information | grid as P3, then local refinement | as P3 |
| P8 | ARDL for θ_dyn, inference as P2 | — | as P2, plus a missing Y_{t−1} drops the day |
| S1–S4 | Layers on P2, P3, P5, P7 | precision gate: half-width ≤ SESOI; looks with α-spending (Pocock-type, total α 0.05 across the seven looks) | — |
| B1 | Prequential one-day-ahead comparison | minimum 60 forecast days | fewer than 60 forecast days |
| R1, R2 | Randomized design: weekly blocks, stored seed, Fisher test; IV dose | designs of the Phase 4 audit §5.B | adherence below a pre-set level, for R2 |

## 5. Scoring a displayed statement

- Association statements are scored against θ_E3 (or θ_dyn), never against β.
- The structural discordance rate (accurate statement, sign opposite to β, or β = 0 while
  θ_E3 ≠ 0) is reported separately for every method and cell. It is the measure of how often an
  accurately worded association would mislead a person who acted on it.
- **Open question for review [H].** Readers may not separate "associated with" from causal wording
  [L: Adams et al. 2017, title-level; claim-level reading pending]. If so, the discordance rate is
  the product-relevant risk even though it is not a false claim. I report it, and I do not gate on
  it.

## 6. Performance measures (review item 8)

For each method, cell, look and domain, with Monte Carlo SEs [L: Morris et al. 2019]:

| Measure | Definition |
|---|---|
| U-WA, unconditional wrong-assertion rate | false displayed statements / all analyses, abstentions included |
| C-WA, conditional error among displayed | false directional or "no clear association" statements / all such displayed statements |
| Abstention rate | abstentions / all analyses |
| Usefulness | correct directional statements / analyses with \|θ_E3\| ≥ SESOI; correct "no clear association" / analyses with \|θ_E3\| < SESOI/2 |
| Type S and Type M among displayed | sign error; exaggeration ratio \|θ̂\| / \|θ_E3\| |
| Calibration | size at θ_E3 = 0; coverage of θ_E3 by the 95% interval; median width |
| Path-wise | P(a person ever sees a false statement across the seven looks); P(ever sees a discordant statement) |
| Structural discordance | §5 |
| Cost | ms per analysis |

**Usefulness is reported with safety, never instead of it.** A method that always abstains has
U-WA = 0 and usefulness 0. Such a method passes the safety gates and fails the usefulness floor
(§7).

## 7. Gates: three zones (review item 1)

**Rule.** For each rate-type property:
- **p0** is the nominal or target rate, **a** the tolerance and **u** the unacceptable rate.
- Decisions are one-sided and exact (Clopper–Pearson) at level g = 0.05.
- Outcomes:
  - **PASS:** U < u and L ≤ a;
  - **MARGINAL:** U < u and L > a, which does not count as passing a primary safety gate;
  - **FAIL:** U ≥ u and L > a;
  - **INCONCLUSIVE:** otherwise.
- The rule caps P(PASS | p ≥ u) ≤ 0.05 and P(FAIL | p ≤ a) ≤ 0.05 by construction.
- R is chosen so that P(PASS | p0) ≥ 0.90.
- Calculations: `docs/validation/phase6-calcs/gate_design.out`.

| Gate | p0 | a | u | R for P(PASS \| p0) ≥ 0.90 | Where it applies |
|---|---|---|---|---|---|
| G1 size of the 0.05 test at θ_E3 = 0 | 0.05 | 0.06 | 0.075 (Bradley's liberal bound, 1.5α [L: Bradley 1978]) | 860 pooled | pooled over the null cells of a family, per domain |
| G2 non-coverage of θ_E3 by the 95% interval | 0.05 | 0.06 | 0.075 | 860 pooled | pooled over all cells of a family |
| G3 family-wise false statement over the four domains at θ_E3 = 0 | 0.10 | 0.11 | 0.15 | 410 pooled | per family |
| G4 U-WA (any false displayed statement) | method-specific | owner sets | owner sets (example: a 0.02, u 0.05) | 190 at p0 = 0.01 | every cell |
| G5 C-WA among displayed statements | — | owner sets | owner sets (example: a 0.05, u 0.10) | depends on the number displayed | every cell with ≥ 100 displayed statements |
| U1 usefulness floor (not a safety gate) | — | — | owner sets (example: ≥ 0.5 correct directional statements at T = 365, β = 0.2) | — | core cells |

- **Per-cell screen.** In addition to the pooled gates, any cell FAILs if its exact one-sided
  lower bound at level 0.05/K exceeds a. Bonferroni over the K cells of a family gives
  P(any false FAIL) ≤ 0.05 for a calibrated method (≤ 0.004 computed, `gate_design.out` C).
- **R per cell.** With R = 400 per null cell the screen flags a cell whose true size is 1.5u
  (0.1125) with probability 0.81–0.88 (K = 12 to 24). At u itself the flag rate is low
  (0.04–0.08): a single moderately bad cell can stay inconclusive. That is the price of the budget
  and is stated, not hidden.
- **Why not the Phase 3.1 rule.** A two-sided Wilson interval against a ceiling at R = 200 passed a
  calibrated method with probability 0.124. Where the ceiling equalled the nominal rate (the FDR
  gate) it could never pass with high probability.

## 8. Seeds, stages and freezing

| Stage | Seeds | Purpose | May change methods? |
|---|---|---|---|
| Smoke | `p6smoke|` | Plumbing, two replicates per cell | yes |
| Development | `p6dev|` | Tuning, bug fixing, exploratory results | yes, all changes logged |
| Targets | `p6target|` | True θ_E3, θ_dyn and forecast gain per cell, window and look | no method involved |
| Freeze v1 | — | After independent review of v0 and the development results. Commit pinned; runner refuses any other commit | — |
| Confirmation | `p6confirm|` (sealed) | One run of the frozen v1 | no |

The exploratory runner (`tests/helpers/p6Explore.ts`) already refuses every namespace except
`p6dev|` and `p6smoke|`. The confirmation runner will accept `p6confirm|` only with a frozen
protocol file and a matching commit.

## 9. Exploratory results of session 2 (development seeds; not confirmatory)

Plan and expectations committed before the runs: `EXPLORATORY_S2_PLAN.md` (`a9147b3`).

Records: `validation-runs/phase6/s2/`, code commit `a9147b3`.
Aggregation: `docs/validation/phase6-calcs/aggregate_s2.out`.
Cost: 59.6 CPU-minutes (H-1 26.7, S5 32.9). That is above the ≈ 45 planned, because the four shards
and my own work shared four cores. An interim aggregation was run once, to test the script; nothing
was changed after it.

**E-1. Proposition 5 (`prop5_check.out`) [E].**
- The variance ratio from spectral integration equals the time-domain sum to four decimals in all
  five conditions.
- At fixed φ* with T = 2,000, the empirical ratio matches in four of five conditions. In the fifth
  (ψ 0.6, r 0.5, ρ_x 0.9: 1.13 against 1.21) it lies just outside its approximate 95% band.
- With φ estimated by profile ML on the repository grid, the GLS model-based and HC3 tests reject
  at:
  - 0.114 and 0.115 (T = 120) and 0.101 and 0.104 (T = 365) in the worst case, against 0.109
    predicted;
  - 0.048 to 0.062 in the controls.
- In ψ 0.8, r 0.7, ρ_x 0.9 the finite-sample excess is larger than predicted: 0.109 at T = 120
  against 0.081.

**E-2. H-1, candidate W itself [E].** Restricted wild bootstrap test at 0.05; R = 300 per condition.

| Condition | T | Rejection (Wilson 95%) | Non-coverage of β = 0 | Reading (pre-written rule) |
|---|---|---|---|---|
| C1: ψ 0.8, r 0.5, ρ_x 0.9 | 120 | 0.097 [0.068, 0.135] | 0.103 | **supported** |
| C1 | 365 | 0.133 [0.099, 0.176] | 0.143 | **supported** |
| C2: r = 1 (AR(1) holds) | 120 | 0.060 [0.038, 0.093] | 0.070 | no excess |
| C2 | 365 | 0.050 [0.031, 0.081] | 0.050 | no excess |
| C3: ρ_x 0.3 | 120 | 0.050 [0.031, 0.081] | 0.053 | no excess |
| C3 | 365 | 0.090 [0.063, 0.128] | 0.087 | no excess by the rule (lower bound 0.063 < 0.065) |

**Reading.**
- H-1 is supported. W does not repair the dependence that AR(1) whitening leaves when the outcome
  carries session error and the exposure is habitual.
- C2 shows the excess comes from the session error, not from W's machinery.
- **Not predicted.** C3 at T = 365 rejects at 0.090, while Proposition 5 predicts 0.051 and the
  GLS/HC3 tests gave 0.054. P(X ≥ 27 | 300, 0.05) = 0.0026, or 0.015 after a six-condition
  Bonferroni.
- C1 at T = 365 (0.133) is also above the GLS/HC3 finite-sample value (0.10). That difference is
  within Monte Carlo error (P(X ≥ 40 | 300, 0.1035) = 0.059).
- Recorded as a new hypothesis, **H-2:** W's bootstrap adds over-rejection beyond the
  whitening-variance ratio at long T under session error. Unresolved; a targeted development check
  is proposed for session 3 (§10).

**E-3. S5 replication [E].** P-null|d365|phi0.3|mcar, primary unit W:M1:model_complete, R = 400.
- BH any-rejection at q = 0.10: 25/400 = **0.0625** [0.043, 0.091]. Both tie conventions give the
  same count.
- Reading: **not replicated.** The pilot's 0.145–0.150 is not reproduced. The new rate is below
  the nominal 0.10 (P(X ≤ 25 | 400, 0.10) = 0.005) and consistent with the pooled pilot rate over
  the 13 P-null cells (0.097).
- Method equivalence: primary-only analysis reproduced eight of eight pilot domain results exactly
  (two pilot datasets, p and estimate to seven digits). This was checked with a temporary test that
  was not committed.
- Conclusion: the pilot's S5 failure is best explained as a chance excess in one cell, combined
  with a validation rule that a calibrated method could hardly pass (failure analysis §3.4–3.5).
  This is development-seed evidence for Phase 6 design only. **D-050 and the Phase 3.1 verdict
  stand unchanged.**

**Consequence for the design [J].**
- Session error must be in the default generator (§3).
- W stays a benchmark, as review item 2 says. Its error model is the one these checks show to be
  incomplete.
- H-2 is checked before W is used as a benchmark in confirmation.

## 10. Computational budget (estimate for review; not authorised to run)

**Measured on this container (one core each, four cores; figures from the records).**

| Item | ms per analysis | Source |
|---|---|---|
| W, simple design (y on 1, x), T = 120 / 365 | 420–590 / 920 | session 2 records (lower value without load) |
| W, full v2 model, all four units, four domains, T = 120 / 365 | 4,600 / 12,400 | Phase 3.1 pilot records |
| W, primary unit only, four domains, T = 365 | 3,800–4,050 | session 2 S5 records |
| C2, four domains, T = 120 / 365 | 1,470 / 4,150 | pilot records |

**Estimated, not measured [J]:**
- P2 with 499 bootstrap refits: about 0.1–0.3 s for four domains;
- P3: about 0.1–0.2 s;
- P7 with Wald intervals: about 0.3–1.5 s;
- P8: about 0.1–0.3 s;
- B1: about 0.1 s;
- P0 and P1: negligible.

**Design size.**
- 44 cells: 24 core and 20 stress.
- Null cells: R = 400. That is 18 cells and 7,200 datasets, enough for the pooled gates (≥ 860)
  and the per-cell screen.
- Effect cells: R = 200. That is 26 cells and 5,200 datasets; usefulness needs less precision.
- Each dataset is analysed at seven looks. W runs at three of them (60, 120 and 365) to save cost.

**Estimated cost.**

| Stage | Datasets | CPU-hours (estimate) | Wall time on four cores |
|---|---|---|---|
| Targets (OLS only, 20,000 per cell and window) | 880,000 analyses of about 1 ms | ≈ 0.3–1 | < 1 h |
| Development (about 30% of the confirmation size) | ≈ 3,700 | ≈ 15 | ≈ 4 h |
| Confirmation (frozen v1) | 12,400 | ≈ 45–55 (≈ 14 s per dataset across all looks and methods) | ≈ 12–14 h |
| **Total** | | **≈ 60–70** | **≈ 17–19 h, resumable shards across sessions** |

**Session 3 development checks proposed (each ≤ 30 CPU-minutes, development seeds):**
- H-2: W at ψ 0.8, r 0.5, ρ_x 0.3, T = 365, R = 1,000, about 22 CPU-minutes;
- the generator v3 continuity check against v2 targets, about 5 CPU-minutes;
- measured costs of P2, P3 and P7 on 50 datasets each, about 5 CPU-minutes.

**Cheaper variants for the reviewer to choose from:**
- drop P6, as already assumed;
- W at two looks (120 and 365): −15%;
- core grid without ψ = 0.3: −25%;
- R = 300 for null cells: pooled gates still met (≥ 860 pooled), per-cell screen power at 1.5u
  drops to about 0.7.

No paid service is needed. The container can be reclaimed, so shards must commit their checkpoint
files at intervals. The runner design of Phase 3.1 (`p3v2-run.sh`) is the template.

## 11. Deviations and reporting

- Every change after the freeze is logged with date, reason and expected effect, before the
  affected results are read.
- Results report every gate outcome, including INCONCLUSIVE and MARGINAL, every abstention rate and
  every Monte Carlo SE.
- No method is called validated on development data.

## 12. Decisions needed before version 1

| # | Decision | Owner or reviewer | Proposal |
|---|---|---|---|
| 1 | SESOI | owner | 0.10 SD per 30 min |
| 2 | u and a for G4 (U-WA) and G5 (C-WA); usefulness floor U1 | owner | examples in §7 |
| 3 | Look schedule of the product | owner | monthly after day 30 |
| 4 | Primary estimand θ_E3 (OLS metric) or θ_dyn | reviewer | θ_E3 |
| 5 | P7 interval: Wald, profile or bootstrap | reviewer | Wald in v0, compared with profile on development seeds |
| 6 | Budget (§10) and variant | owner | full design, ≈ 60–70 CPU-hours over several sessions |
| 7 | Generator v3 parameter ranges (reliability, persistence) | reviewer | §3 |

## References

- Adams et al. (2017), 10.1037/xap0000100 (new, Crossref 2026-12-21)
- Bradley (1978), 10.1111/j.2044-8317.1978.tb00581.x (new, Crossref 2026-12-21)
- Morris, White & Crowther (2019), 10.1002/sim.8086
- Others as in `04_METHOD_COMPARISON.md`.
