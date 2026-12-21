# Phase 6 simulation protocol, version 0.1 (DRAFT, NOT FROZEN)

**Status.** Revised draft for independent review (session 3, 2026-12-21).
- It answers review S2 (`reviews/S2-review.md`, conditional approval for session 3).
- Not frozen. No formal or confirmatory run is authorised. Only the exploratory checks of
  `EXPLORATORY_S3_PLAN.md` were run, on development and smoke seeds, each under 30 CPU-minutes.
- Version 0 (`05_SIMULATION_PROTOCOL_v0.md`) is kept unchanged as the historical record. Its
  errors are corrected here (§13), not there.
- Once version 1 is frozen, any change is a recorded deviation, and no threshold may move after
  results are seen.

**Evidence labels:**
- [F] fact from the repository record;
- [L] verified source;
- [M] mathematical implication;
- [D] my derivation;
- [E] exploratory result on development seeds;
- [P] planning approximation, not a result;
- [S] smoke-seed observation: a by-product of a cost run on `p6smoke|` seeds. Not a result; it is
  re-measured on development or target seeds before it is used as evidence (§9, deviation note);
- [H] hypothesis;
- [J] engineering judgment;
- [U] unknown.

**Structure.** ADEMP [L: Morris et al. 2019], as in v0.

## 0. Where each review S2 item is answered

| Review S2 item | Answer | Section |
|---|---|---|
| 1. Pooled exact-binomial guarantees with heterogeneous cells; correlated domains and looks | Pooled gates bound the average rate only. A per-cell screen is required. Domains and looks are never pooled as independent replicates: gates are per domain and reference look, or on dataset-level indicators | §8.1–8.2 |
| 2. Monthly looks; multiplicity across time, domains and exposures | Looks at days 30, 60, …, 360. Constant (Pocock-type) boundary over the analysed looks, Bonferroni across domains × exposures. Constants checked by exact integration | §4 |
| 3. Usefulness floor in the reportable estimand | Defined on θ_E3 and reported as surfaces over reliability, look, missingness and precision. A planning projection is given now | §7.2, §11.4 |
| 4. Few displayed statements | INCONCLUSIVE, counted as not passing. Minimum N for a possible PASS: 59 (G4) and 29 (G5) | §8.3 |
| 5. Target MC error | MCSE ≤ 0.005 per target. A 3·MCSE sign rule. A design-null rule, checked on the target run | §2.2 |
| 6. Directional versus equivalence wording | Mutually exclusive statements with a fixed precedence. Equivalence needs a positive demonstration, so a non-significant result can never be shown as equivalence | §3 |
| 7. S5 non-replication | Restated as exploratory evidence. Not a retrospective validation of Phase 3.1 | §11.1, §13 |
| 8. H-2 | Targeted check run. Unresolved for W by its pre-written rule; material excess excluded for the analytic HC3 test | §11.2 |
| 9. Measured costs | Benchmarked: every method at every look, the targets, prediction (B1) and the randomized-design test (R1). v0's 60–70 CPU-hours was an underestimate | §10 |

## 1. Aims

Unchanged from v0 §1 (A-1 to A-4). The study compares methods. It does not validate anything on
real users, and its results are not psychometric or clinical evidence.

## 2. Estimands and the truth used for scoring

### 2.1 Estimands

| Estimand | Status (review S2) | Definition |
|---|---|---|
| θ_E3 | **Primary passive estimand**, accepted | OLS projection coefficient of X_{t−1} in Y_t on z_t = (1, log(1 + d), d/100, X_{t−1}, C_t), d = days from the start of the history, complete cases, window = all days up to the look |
| θ_dyn | Secondary, separately labelled | As θ_E3 with Y_{t−1} added |
| β | Diagnostic only | Generator parameter. Accurate statements discordant with β are counted as structural discordance, never as false |
| ITT effect | A-4 only | Generator parameter under the randomized design |
| Forecast gain | Axis B | Expected one-day-ahead log-score difference |

**Conditioning set C_t: proposed change, needs reviewer approval.**
- v0 set: sleep_{t−1}, weekend_{t−1}, weekend_t, stress_{t−2}, work_{t−2}.
- m1 set: the first three only.
- Under MCAR the v0 set keeps 142 complete rows at look 360, against 201 for m1 (−29%) [S,
  Check 2a; a row count, which depends only on the missingness scheme]. Stress and work at t − 2 confound nothing in the generator's tier-P cells, because the
  exposure does not depend on them there.
- Proposal: **m1 primary, v0 set as a pre-specified sensitivity analysis.**
- This changes the primary estimand's definition. It is not adopted until the reviewer accepts it.
  Both target sets are computed either way, so the choice costs nothing in the target run.

### 2.2 True values and their Monte Carlo error (review item 5)

- **Target run.** Pooled-moment OLS over M datasets per cell, `p6target|` seeds. Every look is a
  prefix of the same rows. MCSE by batch means over 20 batches.
- **Size.** M is chosen per cell so that MCSE ≤ 0.005 at every analysed look. That needs about
  2,000 datasets without missingness and 4,600 under MCAR with the v0 set [E, Check 2a,
  extrapolated as 1/√M from 400]. Cost is about 14 ms per dataset for all looks and domains, so
  under one CPU-minute per cell.
- **Design-null rule [D].** θ_E3 = 0 exactly when the domain's β = 0, the stress is not
  confounding or feedback, and missingness is none or MCAR.
  - Derivation: in those cells the outcome process is independent of the exposure process given
    the calendar. The exposure's mean given the calendar is linear in (1, weekend_{t−1}), and both
    are in z_t. So the population residual of X_{t−1} has conditional mean zero given the
    calendar, and its covariance with Y_t is zero.
  - Code: `isDesignNull` in `tests/helpers/p6/target.ts`.
  - **Check, not assumption:** the target run tests every design-null target for
    |θ̂| < 4·MCSE. A violation reclassifies the cell as non-design-null and is reported as an
    error in the rule.
- **Sign rule.** A non-design target has a decided sign only if |θ̂| ≥ 3·MCSE. Otherwise it is
  *indeterminate*.
  - Directional statements on indeterminate targets are not scored as correct or false. They are
    counted as *unscored*, and the unscored share is reported for every cell × look × domain.
  - If the true value is exactly 0, a sign is wrongly decided with probability ≈ 0.0027 per
    target [M, normal approximation].
- **Equivalence truth.** |θ_E3| < SESOI is decided only if θ̂ ± 3·MCSE lies entirely inside
  (−SESOI, SESOI), and |θ_E3| ≥ SESOI only if it lies entirely outside. Otherwise the equivalence
  statement is unscored.
- **Attenuation [S, one cell].** With reporting-error ratio 0.2, the cost run's target estimates at
  look 360 were 0.286–0.292 for β = 0.3 (factor ≈ 0.96). If the factor
  carries over, β = 0.10 gives θ_E3 ≈ 0.096 < SESOI. The β = 0.10 cells then test safety and
  sign accuracy, not the usefulness floor (§7.2). The factor depends on the cell, and the target
  run reports it for every cell.

## 3. Displayed statements and wording (review item 6)

At each analysed look and for each domain, the analysis shows exactly one statement. Rules are
applied in this order; the first that holds is shown:

| Order | Statement (product wording later) | Shown when | False if |
|---|---|---|---|
| 1 | **Equivalence:** "No association larger than [SESOI] in this period" | The equivalence repeated confidence interval (RCI, §4) lies inside (−SESOI, SESOI) | \|θ_E3\| ≥ SESOI |
| 2 | **Directional:** "Higher (or lower) [domain] scores followed days with more [exposure]" | The directional RCI excludes 0 | sign(θ_E3) ≠ stated sign, or θ_E3 = 0 |
| 3 | **Abstain:** "Not enough reliable data yet to say" | Otherwise, or any refusal rule | Never false |

- **Exclusivity.** Exactly one row applies. When both 1 and 2 hold (a precise estimate of a
  small, non-zero association), the equivalence statement is shown. It is the claim the user
  can act on, and it is true whenever |θ_E3| < SESOI.
- **Non-significance is never equivalence.** Row 1 needs the whole interval inside the margin,
  i.e. a two one-sided tests demonstration [L: Schuirmann 1987]. An interval that merely
  contains 0 leads to row 3.
- **v0's "No clear association" wording is withdrawn.** It read as equivalence while v0 showed
  it for any interval inside ±SESOI, without saying so in the wording.
- **Magnitude bands are dropped** from v0.1. At the measured precision (§11.4) no band narrower
  than about 0.4 SD per 30 minutes could be shown honestly before day 360.
- **Precision gate: proposed removal, needs review.**
  - v0 required a 95% half-width ≤ SESOI before a directional statement.
  - Measured P7 half-widths at look 360 are ≥ 0.198 even without multiplicity adjustment [E]. The
    gate would never open, so usefulness would be zero by construction [M].
  - Its purpose was to prevent exaggerated magnitudes (Type M). v0.1 shows no magnitudes, so
    Type M is reported as a measure (§7) instead of gating.
- Abstention also follows every refusal rule of the method (§6).

## 4. Looks and multiplicity (review item 2)

**Looks [F].**
- The schedule follows the product's monthly looks: days 30, 60, …, 360 (12 looks).
- With MCAR and the m1 set, look 30 has a median of 17 complete rows. Even without missingness it
  has 29, below the 30-row minimum [S, Check 2a; row counts]. So the first analysed look is 60, and there are
  11 analysed looks.

**Within one hypothesis path (one domain × one exposure).**
- A constant boundary c over the analysed looks applies to z = θ̂ / SE (Pocock-type
  [L: Pocock 1977]).
- Equivalently, the statements use repeated confidence intervals θ̂ ± c·SE [L: Jennison &
  Turnbull 1989].
- c is computed for row-based information times (rows ∝ day under MCAR) and fixed before any
  run.
- Path-wise error at the design null is measured by gate G3 in the simulation; it is not assumed.

**Across domains (D) and exposures (E).** Bonferroni: per-path level α / (D·E). The simulation
has D = 4 domains and E = 1 exposure. The product's E is an owner decision.

| Configuration | Per-path two-sided level | c, directional | c, equivalence (TOST at the same family α) |
|---|---|---|---|
| Unadjusted (reference only) | 0.05 per look | 1.960 | 1.645 |
| Per path, all looks | 0.05 | 2.535 | 2.247 |
| **Primary [J]: D = 4, E = 1** | 0.0125 | **3.03** | **2.79** |
| Product variant: D = 4, E = 3 | 0.0042 | 3.37 | 3.16 |

- Sources: Monte Carlo with 400,000 Brownian paths (`gate_design_v01.out` C) and exact recursive
  integration [L: Armitage, McPherson & Rowe 1969] (`boundary_check_v01.out`). They agree within
  0.006. The integration reproduces 1.96 at K = 1 within its discretisation error of ±0.005.
- Twelve equally spaced looks would give 2.588 instead of 2.535. The constant is not sensitive to
  the exact information times.
- Unadjusted repeated testing at 1.96 over 12 looks has a path-wise error of 0.208 [M,
  `gate_design_v01.out` C]. Monthly looks without adjustment are therefore excluded.
- **Equivalence across looks.** Each side of the TOST uses the one-sided crossing probability of
  the two-sided constant. That is half the two-sided level, up to the negligible probability of
  crossing both boundaries on one path.
- **Why the primary configuration.**
  - It is the configuration in which "the system rarely says something false" holds for the user
    as a whole: at most 0.05 over all domains and looks when every association is null.
  - It is also the only configuration compatible with the review's G4 values: per-path control at
    0.05 puts the per-domain path-wise false-statement rate at the design null at 0.05 = u, so G4
    could not pass there (§8.3).
- **Cost of the primary configuration.** It is the main finding of this revision [P]: §11.4.
  Usefulness at plausible effect sizes is low unless reliability is high.
- Holm's step-down procedure is not proposed. Combining it with repeated looks needs a
  closed-testing argument I have not checked. The citation is also unverified (Crossref 404).
- **All configurations come from the same fits.** Thresholds are applied to stored θ̂ and SE, so
  every row of the table is evaluated at no extra cost, except for P2, whose bootstrap critical
  values cannot reach these levels (§6, §10).

## 5. Data-generating mechanisms

**Generator v3 [F].** `tests/helpers/p6/generatorV3.ts` (`p6-generator-3.0`).
- It adds session measurement error, slips, level shifts, t(5) innovations and a randomized
  assignment, each on its own random stream.
- With σ_m² = 0 it reproduces Phase 3.1 generator 2 bit for bit. That was tested on five
  scenarios × T ∈ {60, 365} × φ ∈ {0.3, 0.6} × three missingness modes × three seeds
  (`tests/research/phase6/p6-generator.test.ts`, 69 tests).
- It accepts only `p6dev|`, `p6smoke|` and `p6target|` seeds.

**Core grid (tier P), 24 cells, unchanged from v0 (review S2: keep the full reliability and
persistence grid):**
- r ∈ {0.5, 0.8};
- ψ ∈ {0.3, 0.8};
- ρ_x ∈ {0.3, 0.9};
- β ∈ {0, 0.10, 0.20}.

Fixed: T = 365, MCAR, reporting-error ratio 0.2, practice curve and weekday effects as generator 2.
- **Correction:** MCAR is generator 2's scheme: test missing 25% of days, lifestyle log missing
  20%, single fields 5%. v0 described it as "20% of days", which was wrong (§13).

**Stress cells (tiers R and E), from the reference cell (r 0.8, ψ 0.8, ρ_x 0.9), β ∈ {0, 0.10}:
16 cells.**
- Implemented: weak and strong persistent confounding, lag-1 feedback, MNAR observation, entry
  slips, practice level shift, reporting-error ratio 0.5, t(5) innovations.
- **Removed from v0's list because they are not implemented:** heteroskedastic session noise by
  hour, and under-recording when the log is saved early. Either can be implemented and
  continuity-tested before the freeze if the reviewer asks for it.

**Randomized-design cells (A-4), 8 cells [J].**
- Assignment A_t ~ Bernoulli(0.5). An assigned day reduces the exposure by shiftMin minutes.
- shiftMin ∈ {0, 30, 60} × r ∈ {0.5, 0.8} at ψ 0.8, plus shiftMin 30 at ψ 0.3 × r ∈ {0.5, 0.8}.
- MCAR outcomes. Fixed-duration designs of 60 and 120 days, each analysed once (no repeated looks).
- **Not implemented, stated as gaps:** partial adherence and carryover beyond lag 1. Until they
  are, A-4 measures size and power under perfect adherence only.

**Cell count.**
- 40 passive cells (24 core + 16 stress), plus 8 randomized-design cells.
- Null cells: R = 400 (8 core + 8 stress = 6,400 datasets).
- Effect cells: R = 200 (24 cells = 4,800 datasets).

## 6. Methods

| ID | Method | v0.1 role and fixed parameters | Refusal rules |
|---|---|---|---|
| P1 | Production Spearman + BH (historical baseline) | Baseline. **Not yet wired** into the Phase 6 harness; cost negligible. Wired before the freeze or dropped by the reviewer | its own |
| P2 | OLS + fixed-b calendar HAC (Bartlett, b = 0.75 × span), fixed-date i.i.d. bootstrap, B = 499 | **Comparator only, at looks 120 and 360, unadjusted 95%.** Its bootstrap cannot resolve the adjusted tails (≈ 0.0025 per look needs B ≈ 8,000, about 200 extra CPU-hours, §10). The cost run also showed it with the widest intervals [S] (§11.3) | n < 30, singular design, max partial leverage > 0.5 |
| P3 | OLS + parametric sandwich from a state + noise fit to the OLS residuals | Primary candidate. Fine ψ grid (step 0.01) + pattern search: the coarse grid failed its pre-written rule (§11.3). t(n − k) for unadjusted intervals; boundary c on z | as P2, plus boundary flags; refusal if the q profile is flat within 2 log-likelihood units |
| P7 | State-space regression (latent AR(1) + session noise), Kalman ML | Primary candidate. Fine grid. **Wald interval in the pilot, and the profile-likelihood interval at looks 120 and 360 in every null cell:** the Wald-versus-profile comparison was unresolved (§11.3) | as P3 |
| P5 | W (Phase 3.1 `RUN_V2`, unchanged) | Historical benchmark at looks 120 and 360, its own rule. Not a preferred estimator (review S2) | as Phase 3.1 |
| P8 | θ_dyn: OLS with Y_{t−1}, P3-type sandwich | Secondary, separately labelled. **Changed** from v0's "inference as P2", for cost | as P3, plus a missing Y_{t−1} drops the day |
| B1 | Prequential one-day-ahead comparison, expanding OLS, Gaussian log score, HAC test of the mean score difference | Axis B. First statement after 60 forecast days (look 90). Boundary over its looks as in §4 | fewer than 60 forecast days |
| R1, R2 | ITT randomization test (9,999 redraws of A); IV ratio | A-4 design simulation only | R2: adherence below a pre-set level (not reachable until adherence is implemented) |

- **Dropped from v0:** P0 (descriptive; it lives on the Phase 5 branch, not on this base) and P6
  (C2, as v0 already assumed).
- **Known P7 weakness [E].** With about 70 rows, the plug-in ML Wald and profile intervals both
  failed to cover θ_E3 = 0 in 0.08–0.11 of cases (§11.3).
  - Candidate remedies are development work under the 30-CPU-minute rule: REML, a
    t(n − k) reference, a parametric bootstrap, or a Kenward–Roger-type adjustment
    [L: Kenward & Roger 1997].
  - None is adopted yet. The choice must be frozen before confirmation.
- Code: `tests/helpers/p6/estimators.ts` (`p6-estimators-0.1`), checked against dense-matrix
  oracles in 23 unit tests (`tests/research/phase6/p6-estimators.test.ts`).

## 7. Performance measures

### 7.1 Units

- **Datasets are the only independent replicates.** Domains within a dataset share the exposure
  and the missingness. Looks within a dataset share rows.
- Per-analysis rates (one cell × look × domain) use R independent datasets.
- Path-wise and family-wise rates use one indicator per dataset: "any false displayed statement
  over the analysed looks", on one domain or on any domain.

### 7.2 Measures, with Monte Carlo SEs

| Measure | Definition |
|---|---|
| U-WA | False displayed statements / analyses, abstentions included. Per analysis, and path-wise per domain |
| C-WA | False displayed statements / displayed statements. Per cell (reported), and on the gate's domain (§8.3) |
| Abstention, unscored share | Abstentions / analyses; unscored / displayed (§2.2) |
| **Usefulness (review item 3)** | U_dir = correct directional statements / analyses whose θ_E3 has a decided sign and \|θ_E3\| ≥ SESOI. U_eq = equivalence statements / analyses with decided \|θ_E3\| ≤ SESOI / 2. Both per look, plus the path-wise "correct directional statement shown by look L". Analyses with SESOI / 2 < \|θ_E3\| < SESOI are reported separately (grey zone) |
| Usefulness surfaces | U_dir and U_eq against reliability r, look (rows), missingness and the median RCI half-width, for each method and multiplicity configuration |
| Type S, Type M among displayed | Wrong sign; \|θ̂\| / \|θ_E3\| |
| Calibration (unadjusted) | Size at θ_E3 = 0, coverage of θ_E3 by the 95% interval, median width, at looks 120 and 360 |
| Reversal | Datasets whose displayed direction changes sign across looks |
| Structural discordance | As v0 §5, not gating |
| Cost | ms per analysis |

**Usefulness floor U1: owner decision, not a safety gate.**
- U1 is stated on θ_E3, e.g. "U_dir ≥ x by look 360 in core cells with |θ_E3| ≥ y".
- v0's example (≥ 0.5 at T = 365 for β = 0.2) is projected to be **unattainable at r = 0.5** under
  the primary multiplicity configuration (projection 0.12–0.15), and attainable at high
  reliability (0.82 at r = 1) [P, §11.4].
- The owner sets x and y after seeing the projection, and before the pilot results.

## 8. Gates (review items 1 and 4)

The three-zone rule of v0 §7 is unchanged:
- one-sided exact Clopper–Pearson bounds at g = 0.05;
- PASS if U < u and L ≤ a, FAIL if U ≥ u and L > a, otherwise MARGINAL or INCONCLUSIVE;
- MARGINAL and INCONCLUSIVE count as not passing.

### 8.1 Heterogeneous cells [L][M]

`gate_design_v01.out` A:
- With independent datasets, the pooled count over heterogeneous cells is Poisson-binomial.
- Its tail beyond the mean is no heavier than the binomial with the same mean [L: Hoeffding 1956,
  Theorem 4]. Checked numerically: at mean u, P(PASS) is 0.0064 against 0.0066 binomial. So a
  pooled gate bounds P(PASS | **average** rate ≥ u) ≤ 0.05.
- **It guarantees nothing about one cell.** Eleven cells at 0.05 and one at 0.15 pass the pooled
  gate with probability 0.985.
- The per-cell screen therefore stays mandatory. A cell FAILs if its exact lower bound at
  0.05 / K exceeds a. With R = 400 and K = 12, it flags a cell at 0.15 with probability 1.000, at
  0.1125 with 0.884 and at 0.10 with 0.655. A calibrated cell is falsely flagged with probability
  0.0017 (any of 12).

### 8.2 Correlated domains and repeated looks [M]

`gate_design_v01.out` B:
- With four domains per dataset at latent correlation ρ, counting 4n domain results as
  independent breaks the guarantee: P(PASS | p = u) = 0.069 at ρ 0.3 and 0.091 at ρ 0.6.
- Per domain it holds: 0.039–0.046.
- Repeated looks on one dataset are correlated in the same way. v0.1 therefore never pools
  domains or looks as replicates:
  - G1 and G2 are per domain and per reference look (120, 360);
  - G3–G5 use dataset-level indicators.

### 8.3 Gate table

| Gate | Unit and pooling | p0 | a | u | Replicates available |
|---|---|---|---|---|---|
| G1 size, unadjusted 0.05 test at θ_E3 = 0 | Per domain × reference look; pooled over the design-null cells of a family; per-cell screen | 0.05 | 0.06 | 0.075 | core: 8 × 400 = 3,200 per domain × look (PASS at p0 needs about 860) |
| G2 non-coverage of θ_E3, unadjusted 95% | Per domain × reference look; pooled over the cells of a family with decided targets; per-cell screen | 0.05 | 0.06 | 0.075 | core: 6,400 |
| G3 path-wise family-wise false directional statement at the design null | Dataset indicator over all domains and analysed looks, at the configured boundary | ≤ 0.05 | 0.06 | 0.075 | core: 3,200 |
| G4 U-WA | Dataset indicator per domain (any false statement over the looks), every cell | — | **0.02** | **0.05** | 200–400 per cell |
| G5 C-WA | See below | — | **0.05** | **0.10** | see below |

- **G4 and G5 values are the review's.**
- **G4's unit is my definition: please confirm.** Per domain and path-wise, so that one dataset
  contributes one indicator per domain.
  - With N ≥ 200 a PASS is possible; it is impossible below N = 59 (`gate_design_v01.out` D).
  - Under the primary configuration, the design-null rate is ≤ 0.0125 per domain, compatible with
    a = 0.02.
  - Under per-path control it would be up to 0.05 = u.
- **G5: proposed definition, needs review. C-WA among displayed is not a property of the method
  alone.**
  - By Bayes' identity [M], C-WA = π₀a_s / (π₀a_s + (1 − π₀)w). Here π₀ is the share of null
    analyses, a_s the null display rate and w the correct display rate.
  - v0's design puts π₀ at 2/3 of domain analyses (0.75 weighted by datasets). With a_s = 0.0125
    and w = 0.15, C-WA is 0.20 at π₀ = 0.75. With w = 0.5 it is 0.07 (`usefulness_projection_s3.out`).
  - A per-domain G5 would always fail in the null domains: every directional statement there is
    false. A per-cell G5 would fail in every null cell for the same reason.
  - So G5 as a method gate is defined on the analyses with a decided non-zero θ_E3 (sign errors,
    and false equivalence where |θ_E3| ≥ SESOI): dataset indicator "any false statement among
    those shown in effect domains", among datasets that showed at least one, pooled over the
    effect cells of a family.
  - Datasets are i.i.d., so given the number that showed a statement, the indicators are i.i.d.
    and the exact binomial bound is valid conditionally [M].
  - Few displays give INCONCLUSIVE, counted as not passing (review item 4). PASS is impossible
    below N = 29.
  - The mixture C-WA (all analyses) is reported for π₀ ∈ {0.25, 0.50, 0.75, 0.90}, without
    gating. It is the number that would matter for a real user, and π₀ for real users is [U].
- The per-cell G5 is reported with its N and labelled INCONCLUSIVE where N is too small.

**Method verdict.**
- A method passes a family only if every gate passes.
- Requiring all gates is an intersection-union test, so the pass claim needs no multiplicity
  adjustment: P(declared passing | at least one property bad) ≤ 0.05 [L: Berger 1982].
- The converse cost: with many gates, a good method fails some gate by chance more often. This is
  reported as computed from the gates' operating characteristics, not hidden.

## 9. Seeds, stages and freezing

As v0 §8, with these additions:
- `p6target|` is used only for the target run, never for method tuning.
- Session 3 used `p6dev|` (H-2 Checks 1 and 1b, Check 2b) and `p6smoke|` (Check 2a cost runs,
  whose estimates are never reported as results).
- Registry: `SEED_REGISTRY.md`.
- **Deviation (session 3).** The registry says smoke-seed output is never reported as a result.
  The Check 2a cost run's by-products are cited in this protocol for design observations only:
  - row counts;
  - one attenuation factor;
  - P2's SE against the spread of its estimates.
  Each is labelled [S], none supports a method verdict, and each is re-measured on `p6dev|` or
  `p6target|` seeds before it is used as evidence. The P2 demotion rests on its measured cost,
  not on the [S] observation.

| Stage | Seeds | Size | Needs approval |
|---|---|---|---|
| Development pilot | `p6dev|` | 30% of confirmation (3,360 datasets), all methods, all configurations | yes (§10) |
| Targets | `p6target|` | ≈ 2,000–4,600 per cell | yes; under 1 CPU-hour |
| Freeze v1 | — | After review of v0.1 and the pilot. Commit pinned; the runner refuses any other commit | review |
| Confirmation | `p6confirm|` (sealed) | One run | yes |

## 10. Computational budget (measured; review item 9)

**Measurements [E].**
- Check 2a, B-mcar-m1 cell, 8 datasets, every method at every look and domain. Wall time of
  single-threaded jobs, 4 jobs on 4 cores. Script `budget_v01.py`, output `budget_v01.out`.
- Seconds per 365-day dataset, all 12 looks × 4 domains:
  - P2 (B = 499) 4.34;
  - P3 3.07;
  - P7 5.06;
  - B1 0.13;
  - R1 (999 redraws) 4.00.
- Targets: 14 ms per dataset.
- The no-missingness cell costs 1.3–1.8× more per method (more rows); B-mcar-v0 costs less.

| Variant | Content | s/dataset | Confirmation | Pilot | Targets | R1 grid | Profile subset | **Total CPU-h** | Wall h (4 cores) |
|---|---|---|---|---|---|---|---|---|---|
| V1 full | P3, P7, B1, P8 at 12 looks; P2 at 12 looks (unadjusted only); W at 120, 360 | 21.0 | 65.3 | 19.6 | 0.7 | 6.9 | 12.0 | **104** | 26 |
| **V2 (recommended) [J]** | P3, P7, B1, P8 at 12 looks; P2 and W at 120, 360 | 17.6 | 54.7 | 16.4 | 0.7 | 6.9 | 12.0 | **91** | 23 |
| V3 minimal | P3, P7, B1 at 12 looks; P2 at 120, 360; no P8, no W | 9.2 | 28.6 | 8.6 | 0.7 | 6.9 | 12.0 | **57** | 14 |

**Assumptions [J]:**
- W's per-look cost comes from the session 2 records;
- P8 costs as P3;
- R1 costs as at look 360 with 9,999 redraws, an upper bound for the 60- and 120-day designs;
- profile intervals cost 5× a Wald fit, at looks 120 and 360, in null cells only.

- **Not affordable:** P2 with bootstrap critical values at the adjusted levels (+65 s per dataset,
  about 200 CPU-hours for confirmation alone).
- **v0's estimate (60–70 CPU-hours) was an underestimate.** It assumed 7 looks and about 14 s per
  dataset for all methods. Monthly looks, measured costs and the profile subset raise V1 to
  104 CPU-hours. Even V3 needs 57.
- **Approval structure (proposal).** Each stage is a separate approval:
  1. targets (under 1 CPU-hour);
  2. the pilot (V2: about 16 CPU-hours plus 2.8 for its profile share);
  3. confirmation (V2: about 71, including the R1 grid and the profile subset).
- No paid service. Shards commit their checkpoint files at intervals, because the container can be
  reclaimed.

## 11. Exploratory evidence (development and smoke seeds; not confirmatory)

### 11.1 S5 replication of session 2, restated (review item 7)

- On 400 new development datasets in the cell P-null|d365|phi0.3|mcar, the primary unit
  (W:M1:model_complete) had BH any-rejection 25/400 = 0.0625 [0.043, 0.091] at q = 0.10. The
  Phase 3.1 pilot had 0.145–0.150 in that cell.
- This is exploratory evidence that the pilot's excess did not recur in one new sample.
- It is not a retrospective validation of Phase 3.1, W or W:M1.
- It does not establish why the pilot exceeded. v0's "best explained as a chance excess" went
  beyond the evidence.
- The Phase 3.1 verdict and D-050 stand as recorded.

### 11.2 H-2 (review item 8)

- **Check 1 (W itself), R = 1,000:** 61/1,000 = 0.061 [0.048, 0.078]. **Unresolved** by its
  pre-written rule.
- **Check 1b (W's fit with the analytic HC3 test), R = 20,000:** 0.0534 [0.0504, 0.0566].
  **Material excess excluded** for that test. The GLS model test gave 0.0528.
- **Status:**
  - H-2 stays **unresolved for W**, as the review asks.
  - The exclusion for W rests on the paired agreement of W and HC3 in 998 of 1,000 datasets in
    Check 1. That is an inference, not a measurement.
  - Session 2's 0.090 now looks like a chance excess [E], but that is not proved.
- Records: `EXPLORATORY_S3_PLAN.md`.

### 11.3 Check 2 (`EXPLORATORY_S3_PLAN.md`, `aggregate_s3_check2.out`)

- **Grid:** the coarse ψ grid failed its rule (P7's |Δθ̂| / SE up to 0.039), so the fine grid
  stays.
- **P7 Wald versus profile at the design null** (90 datasets per cell):
  - Look 120 (≈ 69 rows): non-coverage of 0 was 0.086–0.111 (Wald) and 0.078–0.100 (profile).
  - Look 360 (≈ 204 rows): 0.050–0.053 and 0.044–0.047 when r = 0.5; 0.083 and 0.081 in the
    boundary cell r = 1.
  - The profile interval was never worse than the Wald interval in a paired comparison. No
    difference reached McNemar p < 0.05.
  - Reading rule: unresolved. Both go into the pilot.
- **Post hoc, descriptive, smoke seeds [S]** (16 null-domain estimates per cell × look, too few to
  judge; to be measured on development seeds in the pilot):
  - P2's HAC SE was far below the spread of the OLS estimates (0.061 against 0.134 at look 360,
    MCAR, m1), and its bootstrap critical value of about 4.3 compensated.
  - P7's SE matched its spread (0.101 against 0.103), and its estimates varied less than OLS.

### 11.4 Usefulness projection (review item 3) [P]

`usefulness_projection_s3.out`:
- normal approximation P(correct directional) ≈ Φ(|θ| / SE − c), single look;
- P7's median SE from Check 2b (MCAR, m1, ψ 0.8);
- P7's anti-conservatism at 70 rows makes this optimistic.

| r | Look (rows) | P7 SE | Unadjusted (1.96), θ 0.1 / 0.2 / 0.3 | Primary (3.03), θ 0.1 / 0.2 / 0.3 | D = 4, E = 3 (3.37), θ 0.1 / 0.2 / 0.3 |
|---|---|---|---|---|---|
| 0.5 | 120 (69) | 0.171 | 0.08 / 0.22 / 0.42 | 0.01 / 0.03 / 0.10 | 0.00 / 0.01 / 0.05 |
| 0.5 | 360 (204) | 0.101 | 0.17 / 0.51 / 0.84 | 0.02 / 0.15 / 0.48 | 0.01 / 0.08 / 0.34 |
| 1.0 | 360 (204) | 0.051 | 0.50 / 0.98 / 1.00 | 0.15 / 0.82 / 1.00 | 0.08 / 0.72 / 0.99 |

- **Reading:**
  - reliability dominates;
  - at r = 0.5 an honest user-level error guarantee leaves the passive engine silent most of the
    time below θ_E3 ≈ 0.3 SD per 30 minutes, even after a year;
  - equivalence statements need a half-width below 0.10. That is out of reach at r = 0.5 (the 90%
    half-width is about 0.17 at look 360 unadjusted), so U_eq will be near zero there.
- These are projections for review and owner decisions (U1, D, E, multiplicity). They are not
  results, and nothing has been tuned to them.

## 12. Decisions needed before version 1

| # | Decision | Who | Proposal |
|---|---|---|---|
| 1 | Primary conditioning set | reviewer | m1 primary, v0 set as sensitivity (§2.1) |
| 2 | Multiplicity configuration and the product's E | owner, reviewer | Primary: Bonferroni over D × E with a Pocock-type constant over looks (§4). The alternative (per path) is incompatible with G4 |
| 3 | G4 unit; G5 definition | reviewer | §8.3 |
| 4 | Removal of the precision gate and the magnitude bands | reviewer | §3 |
| 5 | U1 (x, y) | owner | after reading §11.4 |
| 6 | P7 interval and small-sample remedy | reviewer | Wald and profile in the pilot; remedies explored under the 30-minute rule |
| 7 | P2 demoted to a two-look comparator; P8 inference; P0 dropped; P1 wired or dropped | reviewer | §6 |
| 8 | Removal of the two unimplemented stress mechanisms; A-4 grid and its gaps | reviewer | §5 |
| 9 | β levels (θ_E3 ≈ 0.096 at β = 0.10, below SESOI) | reviewer | keep {0, 0.10, 0.20}; the target run reports θ_E3 per cell |
| 10 | Budget variant and staged approvals | owner | V2, three approvals (§10) |

## 13. Corrections to version 0 (v0 itself is unchanged)

| v0 location | Error | Correction |
|---|---|---|
| §3 "MCAR 20% of days" | Wrong description of the implemented scheme | Test 25%, log 20%, fields 5% (§5) |
| §3 stress list | Two mechanisms were never implemented | Removed, or implemented before the freeze (§5) |
| §3 / §4 looks {30, …, 365}, seven looks | Not the product's schedule | Monthly, 11 analysed (§4) |
| §2 wording table, "No clear association" | Equivalence and non-significance could be confused | §3 |
| §7 G5 "every cell" | C-WA is undefined per null cell; correlated domains pooled | §8.3 |
| §7 G1–G3 pooling over domains | Correlated domains treated as replicates (review item 1) | §8.2 |
| §9 E-3 conclusion on S5 | Explanatory claim beyond the evidence | §11.1 |
| §10 budget 60–70 CPU-hours | Underestimate | §10 |

## References

New in session 3 (Crossref, `docs/validation/phase6-calcs/crossref_2026-12-21_s3.tsv`):
- Armitage, McPherson & Rowe (1969), 10.2307/2343787
- Berger (1982), 10.1080/00401706.1982.10487790
- Hoeffding (1956), 10.1214/aoms/1177728178
- Jennison & Turnbull (1989), 10.1111/j.2517-6161.1989.tb01433.x
- Kenward & Roger (1997), Pocock (1977), Schuirmann (1987), Clopper & Pearson (1934), Lan & DeMets
  (1983), Wilson (1927): DOIs in the same file
- Holm (1979): not registered in Crossref; unverified, not relied on

Other references are as in v0 and `04_METHOD_COMPARISON.md`.

Each reference supports the specific statement it is attached to (title- and abstract-level
reading, as recorded in `03_LITERATURE.md` conventions). None is cited for a claim about real
users.
