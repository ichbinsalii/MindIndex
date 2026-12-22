# Phase 6 simulation protocol, version 0.2 (DRAFT, NOT FROZEN)

**Status.** Revised draft for independent review (session 4, 2026-12-22).
- It answers review S3 (`reviews/S3-review.md`: target run approved after its specification is
  fixed, bounded P7 checks approved, pilot deferred).
- No pilot, freeze or confirmation run is authorised, and none was run.
- Versions 0 and 0.1 are kept unchanged. Errors in v0.1 are corrected in §12.
- Once version 1 is frozen, any change is a recorded deviation, and no threshold may move after
  results are seen.

**Evidence labels:**
- [F] fact from the repository;
- [L] verified source;
- [M] mathematical or exact numerical implication;
- [D] my derivation;
- [T] target run v0.2 (144,000 datasets, `aggregate_targets_v02.out`);
- [E] exploratory result on development seeds;
- [P] planning projection, not a result;
- [J] engineering judgment;
- [U] unknown.

## 0. Where each review S3 item is answered

| Review S3 item | Answer | Section |
|---|---|---|
| P7 estimand (blocker) | P7's GLS coefficient equals θ_E3 only at the design null. P7 is scored there and nowhere else. P3R adapts its likelihood to θ_E3 | §2.3, §6 |
| Uncertain targets | t(19) cut-offs, an indeterminate class, a worst-case sensitivity, and a block-and-investigate rule | §2.2 |
| Frozen manifest | `TARGET_RUN_SPEC_v0.2.md` and `target-manifest-v0.2.json`, committed and pushed before any target seed was used | §2.2 |
| 1. m1 and v0 | Both computed. No measurable change in the association, and 28% fewer rows with v0 | §2.1 |
| 2. Family endpoint, mixed paths, boundary targets | G4F added. Effect cells are mixed by design. B01–B04 added, X01 proposed | §5, §8.2 |
| 3. G5 inference, mixture metric | Fixed-weight ratio with a corrected justification, and an exact test for any weights | §8.3 |
| 4. Multiplicity, common interval | One simultaneous interval for both statement types | §4 |
| 5. Direction wording; day 360 versus by day 360 | §3; both probabilities reported | §3, §10 |
| 6. Method roles, flatQ, P1 | §6 | §6 |
| 7. Stress grid, claim limits | Early saving **is** in the product workflow, so an under-recording sensitivity is now required: cells U01–U04 specified, not implemented | §5.2 |
| 8. P7 remedy on the fine grid | Checks 4a and 4b: no method passes the pre-written rule | §9 |
| 9. β levels, usefulness strata, U1 | Strata on θ_E3; the near-threshold stratum is empty in the core grid | §2.2, §10 |
| Display rule across the monthly looks | §4.3 | §4 |
| Per-cell screen has 8.1% power at u | Claim narrowed to the average over the listed cells | §8.1 |

## 1. Aims and the limits of any claim

- The aims are those of v0 §1 (A-1 to A-4). The study compares methods. It validates nothing on
  real users and is not psychometric or clinical evidence.
- A pass will support this claim only: "averaged over the listed cells, for the mechanisms
  implemented here, the rate is below u." It does not support a claim about every cell, about
  untested mechanisms, or about real users.

## 2. Estimands and truth

### 2.1 Estimands

- **θ_E3, m1 set (primary; accepted in review S3 item 1).** OLS projection coefficient of X_{t−1}
  in Y_t on (1, log(1 + d), d/100, X_{t−1}, sleep_{t−1}, weekend_{t−1}, weekend_t). Complete cases,
  all days up to the look. It is look-specific.
- **v0 set (m1 + stress and work at t − 2): sensitivity [T].**
  - Across the 34 cells with a non-null effect-domain target, v0 − m1 lies between −0.0019 and
    +0.0012 at look 360. The largest paired |difference| / SE is 2.7.
  - Rows fall by 28% (18% under MNAR).
  - This holds in a generator where stress and work do not confound. It does not justify the
    adjustment set for real users, which needs its own argument.
- **θ_dyn, β, the ITT effect and forecast gain** keep their v0.1 roles.

### 2.2 Truth used for scoring

Rules: `TARGET_RUN_SPEC_v0.2.md` §4. In brief, with c = 3.883 (two-sided 0.001 under t(19)):
- design-null targets are exactly 0;
- a sign is decided if |θ̂| ≥ c·MCSE;
- equivalence truth is decided if θ̂ ± c·MCSE lies entirely inside or entirely outside ±SESOI;
- everything else is indeterminate and unscored. A worst-case sensitivity counts every display on
  an indeterminate or failed target as false, and all gates are reported both ways.

**Target run result [T].** 47 of 47 cells, no errors, 51.7 CPU-min.
- **Design-null check passed.** Over 3,432 targets the largest |θ̂| / MCSE is 4.76, against the
  family cut-off 6.54. The share above the 5% point of t(19) is 0.051.
- **Precision.** Seven cells end slightly above the 0.005 aim at looks ≥ 120 (largest 0.0058). The
  size rule extends once, from a noisy stage-1 MCSE. Their targets are classified with their own
  MCSE.
- **Indeterminate targets.** No sign is indeterminate from look 120 on. Equivalence truth is
  indeterminate for 4–8% of non-null targets from look 120 on. These are mainly S09 and S12, whose
  θ_E3 is about 0.105, right at the margin.
- **Attenuation.** θ_E3/β at look 360 is 0.78–0.84 in the core cells (derivation: 0.81), 0.67 at
  reporting-error ratio 0.5, and 0.97 without reporting error.
- **Association is not effect.** In this generator:
  - strong confounding gives θ_E3 = 0.075 with β = 0;
  - MNAR observation gives 0.024–0.028 in all four domains with β = 0;
  - feedback gives θ_E3 = −0.041 with β = +0.10, i.e. the opposite sign.
  A statement about θ_E3 can be accurate and still point away from the structural effect. That is
  counted as structural discordance, not as a false statement, and it is why no wording may imply
  a cause.

**Usefulness strata on θ_E3 [T].** Cells at look 360 with both effect domains in the stratum:

| Stratum | Core (24 cells) | Core + stress + B (44 cells) |
|---|---|---|
| Design null | 8 | 12 |
| (0, 0.05) | 0 | 2 |
| Grey zone [0.05, 0.10) | 8 (β 0.10) | 12 |
| A1, just above SESOI [0.10, 0.15) | **0** | 5 |
| A2, ≥ 0.15 | 8 (β 0.20; all about 0.165) | 9 |

The rest are between strata or have the two domains in different strata. The core grid has no cell
just above the threshold, so B01–B04 (θ_E3 ≈ 0.13) join the pilot grid.

### 2.3 P7 and θ_E3

- **At the design null** both population coefficients are 0 [D, spec §8].
- **Elsewhere they differ**, because every non-null cell has error in the recorded exposure and the
  exposure persists (Proposition 4).
- **Measured [E], Check 4b, look 360, ψ 0.8, ρ_x 0.9:**

| Cell | θ_E3/β | OLS mean/β | P7-REML mean/β | P7-ML 95% interval misses θ_E3 |
|---|---|---|---|---|
| C24 (r 0.8) | 0.83 | 0.82 | **0.54** | 0.128 |
| D02 (r 1) | 0.82 | 0.85 | **0.44** | 0.228 |
| R01 (no reporting error) | 0.97 | 0.96 | 0.92 | 0.044 |

- P7's shorter interval is not extra power in C24 and D02: its estimate shrinks as much as its SE.
  Mean estimate over mean SE, in units of β, is 6.2 for P3R and 6.2 for P7-REML-t in C24, and 6.5
  and 6.8 in D02. Only R01 shows a gain (6.2 against 8.2).

## 3. Displayed statements

Per look and domain exactly one statement is shown. **One interval serves both statement types**
(review S3 item 4): I = θ̂ ± c_look·SE, §4.

| Order | Shown when | Statement (draft wording) | False if |
|---|---|---|---|
| 1 | I ⊂ (−SESOI, SESOI) | "In this period, any link between [exposure] and next-day [domain] scores was smaller than [SESOI]" | \|θ_E3(look)\| ≥ SESOI |
| 2 | I excludes 0 | "In this period, [domain] scores tended to be higher (lower) after days with more [exposure], taking sleep and weekends into account. This does not say how big the difference is, or why" | sign differs, or θ_E3(look) = 0 |
| 3 | otherwise, or any refusal | "Not enough reliable data yet to say" | never |

- No magnitude bands and no precision gate (accepted in review S3 item 5).
- Statement 1 will practically never be shown within a year at SESOI 0.10 (§10).

## 4. Looks, multiplicity and the display sequence

### 4.1 Looks

- Schedule: days 30, 60, …, 360.
- **Proposed first analysed look: day 120** (about 68 rows). v0.1 used day 60.
  - *Reason [E]:* at look 60 (about 33 rows) P3R's non-coverage is 0.068 [0.055, 0.080], and 11–19%
    of analyses are refused.
  - *Cost [P]:* none in usefulness. Dropping looks 60 and 90 lowers c from 3.03 to 2.95 and slightly
    raises the chance of a correct statement by look 360 in every core cell
    (`path_usefulness_v02.out` C).
  - *Status:* a choice made after seeing development data. It must hold on new data before a
    freeze. Look 90 was not measured.

### 4.2 Critical values

Constant (Pocock-type) boundary over the analysed looks, Bonferroni over D domains × E exposures
(exact recursion, `boundary_v02.out`):

| First look | D 4, E 1 | D 4, E 2 | D 4, E 3 | D 4, E 4 | Per path at 0.05 |
|---|---|---|---|---|---|
| 60 (11 looks) | 3.032 | 3.251 | 3.373 | 3.457 | 2.535 |
| **120 (9 looks), proposed** | **2.948** | 3.172 | 3.297 | 3.382 | 2.439 |

E is not decided. The Compare screen currently offers four habits, one at a time (short video,
sleep, screen time, stress; `src/features/analytics/Comparison.tsx:17`) [F].

- **Small samples.** c is a normal-theory constant. It is applied as the t(n − k) quantile with the
  same two-sided tail: 2.948 becomes 3.07 at 68 rows and 2.98 at 205. v0.1 applied c directly to
  t-referenced statistics.
- **Why one interval controls both statement types [D].**
  - Suppose every look-specific θ_E3 lies in its interval, for all looks and paths. Then statement 2
    has the right sign, because I excludes 0 and contains θ_E3. Statement 1 is true, because I lies
    inside the margin and contains θ_E3.
  - So P(any false statement) ≤ P(any non-coverage) ≤ 0.05, also for targets that change across
    looks or cross a threshold.
- **Assumption.** The bound needs (θ̂ − θ)/SE over looks to behave like the Brownian reference.
  Missingness, estimated covariance and moving targets can break that. G4F measures it.
- Unadjusted 1.96 has a path-wise error of 0.183 for the 11 row-based looks and 0.208 for 12 equally
  spaced looks [M].

### 4.3 How the display rule is scored across the monthly sequence

1. At each look the statement is recomputed from all data to date. It **replaces** the previous
   one; nothing is carried forward.
2. Each statement is scored against θ_E3 **at that look**, not at look 360.
3. **Path event:** any false statement, of either type, at any analysed look on one domain ×
   exposure path.
4. **Family event:** any path event in the dataset.
5. A later correction does not cancel an earlier false statement.
6. Also reported per path:
   - first look with a correct directional statement;
   - the share shown at look L and the share shown at least once by look L, always both;
   - persistence: the share of later looks that repeat the first statement;
   - withdrawal (a statement, then abstention);
   - reversal (one direction, then the other);
   - switches between statements 1 and 2.

## 5. Cells

### 5.1 Grid

- **Passive cells of the manifest: 44** (24 core, 16 stress, B01–B04). Definitions and targets:
  `TARGET_RUN_SPEC_v0.2.md` §2.
- **Mixed paths.** Every effect cell has two domains with β > 0 and two with β = 0 in the same
  dataset, so the family event covers mixed null and non-null paths.
- **Threshold-crossing path (proposed cell X01).** Entry slips with β = 0.16.
  - In S13 (β 0.10) θ_E3 falls from 0.087 at look 60 to 0.054 at look 360 [T]. The same factor gives
    about 0.14 falling to 0.09 at β 0.16, which crosses SESOI.
  - No current cell crosses it with a decided truth on both sides.
  - It needs a one-cell manifest v0.3 (about 1 CPU-minute) and approval.
- **D01, D02, R01** are diagnostics. They are never in a gate.
- **A-4** is unchanged from v0.1 and limited to perfect adherence.

### 5.2 Mechanisms not covered

- Heteroskedastic session noise and informative under-recording are not implemented. No robustness
  claim covers them.
- **Early saving is part of the product workflow [F].**
  - The daily log always opens on the current date and can be saved at any hour
    (`src/app/lifestyle.tsx:52`, `:103–115`). It is the only screen that writes the log, so an earlier
    day cannot be completed or corrected later.
  - A day saved at noon and not reopened that evening stays under-recorded for good. The evening
    reminder is optional.
  - So review S3's condition (item 7) is met: an informative under-recording sensitivity is
    **required** before any robustness claim. It is not implemented yet.
- **What it can do [D].** Let the recorded exposure be S·X with S in (0, 1].
  - If S is unrelated to everything else, θ_E3 stays 0 when β = 0. When β > 0 it is distorted.
  - If early saving is more likely on days when the person is doing badly, S·X inherits a link with
    the persistent state. Then θ_E3 ≠ 0 although β = 0. Its sign would be positive when poor days
    are the ones cut short: higher recorded use would go with better scores.
- **Proposed cells U01–U04** (reference cell r 0.8, ψ 0.8, ρ_x 0.9): β 0 and 0.20, each with early
  saving unrelated to the state and with early saving more likely in a low state.
  - Proposed values [J]: 30% of days saved early, S uniform on (0.3, 1). For the state-dependent
    version, the log-odds of an early save change by 1 per SD of the state, same average share.
  - The real share is [U]. It can be bounded from existing data, because each log row keeps the time of
    its last save (`updated_at_utc`, one per row and without a time-zone offset).
  - They need a new generator field with continuity tests, and manifest v0.3. The numbers should be
    settled in review before any target seed is used.

## 6. Methods

| ID | Method | Role in v0.2 |
|---|---|---|
| **P3R** | OLS point; variance from a joint state + noise REML fit, residual-df scale, t(n − k) (`p3Reml`) | **The only remaining θ_E3 candidate.** Not qualified: it narrowly failed the Check 4 rule (§9) |
| P3 | OLS point; ML error fit to OLS residuals | **Removed.** Clearly anti-conservative: 0.120 at 68 rows and 0.070 at 204 rows, nominal 0.05 [E] |
| P7-REML-t | GLS point from the same REML fit, df-scaled SE, t(n − k) | Design-null calibration only. Costs nothing extra |
| P7-ML Wald, ML profile | As v0.1 | Removed. The profile costs 12–27 × a Wald fit on the fine grid and showed no clear benefit over P7-REML-t [E] |
| P8 | θ_dyn: OLS with Y_{t−1}, P3R-type variance | Secondary, separately labelled |
| P2, W | Historical comparators | Not in the pilot. Reported from their existing records |
| P1 | Production Spearman + BH | Not wired. Only for an explicit product-baseline comparison with its own scoring, if the owner wants one |
| B1; R1, R2 | Prequential forecast; randomized design | As v0.1 |

- **Refusals:** fewer than 30 rows, singular design, partial leverage above 0.5.
- **flatQ (q profile within 2 log-likelihood units).**
  - The code records a flag; v0.1's text said refusal. The Check 4 rule leaves it a flag, because no
    method met the rule's second condition.
  - *The evidence points the other way [E].* At look 120, P3R's non-coverage is 0.087 with the flag
    against 0.042 without (4a), and 0.186 against 0.047 (4b, 59 flagged analyses).
  - **Proposal for review:** make it a refusal. At look 120 that would silence 0–47% of analyses
    depending on the cell; from look 240 at most 12%.

## 7. Measures

As v0.1 §7, with these changes:
- strata of §2.2 replace the single threshold for usefulness;
- usefulness is reported both at a look and by a look;
- interval widths, abstention, withdrawals and reversals are reported next to usefulness;
- every false-statement measure has its worst-case version (§2.2).

## 8. Gates

Three-zone rule as in v0.1: PASS if U < u and L ≤ a, one-sided 0.05 bounds. Anything else is not a
pass.

### 8.1 What a pooled pass means

- The pooled gate bounds the average over the listed cells. With one cell at 0.15 and eleven at
  0.05 it still passes with probability 0.985.
- The per-cell screen has little power at the limit. At R = 400 it flags a cell at u = 0.075 with
  probability 0.081 (K = 12), 0.057 (K = 16) or 0.040 (K = 24) [M]. It catches gross failures
  only: 0.884 at 0.1125, K = 12.
- **Decision:** the claim is narrowed (§1), and every cell's own upper bound is published next to
  the pooled result.

### 8.2 Gate table

| Gate | Unit | a | u |
|---|---|---|---|
| G1 size, G2 non-coverage of θ_E3 (unadjusted 95%) | Per domain × reference look (120, 360), pooled over a family's cells | 0.06 | 0.075 |
| G3 false directional statement at the design null | Family event, design-null cells | 0.06 | 0.075 |
| G4 any false statement on a path | One indicator per dataset, per domain × exposure path | 0.02 | 0.05 |
| **G4F any false statement in the dataset** (new) | Family event over all domains, looks and both statement types. Null, mixed and near-boundary cells, each family pooled separately | 0.06 | 0.075 |
| G5 wrong displays among displays, effect domains | §8.3 | 0.05 | 0.10 |

**Several exposures.**
- The generator has one exposure, so a family event across exposures cannot be simulated directly.
- By the union bound, the family rate over E exposures is at most the sum of the per-exposure rates,
  under any dependence [M]. So for E exposures G4F is evaluated with c(D·E) and limits a/E and u/E
  (E = 3: 0.02 and 0.025).
- This covers the error guarantee. It says nothing about usefulness with correlated exposures.

### 8.3 G5: the ratio, its inference and the mixture metric

**Estimand.** R = Σ_k w_k f_k / Σ_k w_k d_k with fixed cell weights w_k. Per dataset of cell k, d_k is
the probability of at least one display in the effect domains and f_k the probability of at least
one false one.

**The v0.1 argument was wrong.** Given the number of displays, the errors are not i.i.d. across
heterogeneous cells (review S3 item 3).

**The pooled exact bound is still usable for equal weights [D][M].**
- Let W = 1 − u for a false display, −u for a correct one and 0 for none. If R = u, then
  Var(ΣW) = u(1 − u)Σd_k − Σ(f_k − u·d_k)², summed over datasets.
- That never exceeds the binomial value, so heterogeneity can only make the pooled rule more
  conservative. This is a variance argument, not a finite-sample proof.
- Numerical check (`gate_design_v02.out`): in 400 random designs with R = u exactly, the largest
  false-pass probability was 0.045.

**An exact test for any fixed weights [D].**
- With a_i the dataset weight (largest 1) and λ fixed in [0, 1/(1 − u)], define
  E = Π_i (1 − λ·a_i·W_i).
- Independence and the AM–GM inequality give mean(E) ≤ 1 whenever R ≥ u. Rejecting at E ≥ 20 has
  error at most 0.05. A fixed average over a λ grid keeps this.
- Datasets without a display contribute a factor of 1. This is testing by betting [L: Shafer 2021;
  Waudby-Smith & Ramdas 2023], applied to a weighted ratio of independent, non-identical datasets.
- Its price is power: it needs 42 error-free displays for a PASS against 29, and passes with
  probability 0.79 against 0.97 at 160 displays with a true error share of 0.03.

**Decision (for review).** G5 uses equal cell weights and the pooled exact bound, with the exact test
reported next to it. If the two disagree, the result is INCONCLUSIVE. Cellwise bounds are published.
A union of cellwise bounds was rejected as the gate: it needs 55 error-free displays in every cell.

**Mixture metric (reported, not gated).**
- All wrong displays divided by all displays, with one path × look as the unit. Correct equivalence
  displays count in the denominator.
- Reported at null shares 0.25, 0.50, 0.75 and 0.90, with the exact test's upper bound for those
  weights. The null share among real users is [U].

## 9. Evidence from Check 4 (exploratory)

Full record: `EXPLORATORY_S4_PLAN.md`. Five cells at ρ_x 0.9 and ψ 0.8, 699 datasets.
- **Verdict by the pre-written rule: no method passes.** P3 fails everywhere. P3R fails narrowly:
  0.082 against 0.080 at look 60 in one cell, and 0.067–0.075 against 0.065 in three later
  comparisons. Its θ_E3 coverage passes in every non-null cell, but the bias limit fails twice at
  look 120.
- **The rule itself was defective.** It had no allowance for Monte Carlo error, so a perfectly
  calibrated method would fail it with probability about 0.82 [M, independence assumed].
- **Pooled, post hoc:** P3R's design-null non-coverage is 0.054, 0.053 and 0.044 at looks 120, 240
  and 360, with every interval containing 0.05.
- **Beyond the t-mapped boundary** (nominal 0.0024 per look), P3R has 11/1,976 = 0.0056 at look 120
  and 2/1,976 and 4/1,976 later. The tail at look 120 is not settled, and it is the tail the display
  rule uses.

**Proposed next check (Check 5), not run, needs approval.** P3R only, a powered version of 4a:
- cells C02, C04, C06 and C08 (ρ_x 0.9), 300 datasets each, looks 120, 240 and 360;
- three-zone rule per domain × look, a 0.06, u 0.075, pooled over cells (N = 1,200);
- P(PASS) is 0.97 at a true 0.05 and 0.04 at 0.075 [M];
- about 29 CPU-minutes.
- The bootstrap named in the plan would cost 65–105 CPU-minutes for 100 datasets at one look, too few
  to judge calibration. It is worth running only if Check 5 fails.

## 10. Precision, usefulness and what the pilot can answer

**Precision of any calibrated θ_E3 interval [E], Check 4c** (oracle OLS SE, fitted SEs agree):

| Core β = 0 cell | r | ψ | ρ_x | SE at look 360 | θ_E3 0.16: shown correctly at look 360 / at least once by it | θ_E3 0.30: same | θ_E3 needed for 80% by look 360 |
|---|---|---|---|---|---|---|---|
| C05 (best) | 0.8 | 0.3 | 0.3 | 0.080 | 0.17 / 0.23 | 0.78 / 0.83 | 0.29 |
| C07 | 0.8 | 0.8 | 0.3 | 0.086 | 0.14 / 0.20 | 0.71 / 0.77 | 0.31 |
| C06 | 0.8 | 0.3 | 0.9 | 0.091 | 0.12 / 0.17 | 0.63 / 0.70 | 0.33 |
| C01 | 0.5 | 0.3 | 0.3 | 0.100 | 0.09 / 0.14 | 0.51 / 0.59 | 0.36 |
| C03 | 0.5 | 0.8 | 0.3 | 0.104 | 0.08 / 0.13 | 0.47 / 0.55 | 0.38 |
| C02 | 0.5 | 0.3 | 0.9 | 0.113 | 0.06 / 0.11 | 0.39 / 0.46 | 0.41 |
| C08 | 0.8 | 0.8 | 0.9 | 0.130 | 0.04 / 0.08 | 0.26 / 0.33 | 0.47 |
| C04 (worst) | 0.5 | 0.8 | 0.9 | 0.146 | 0.03 / 0.06 | 0.19 / 0.25 | 0.53 |

Projections [P]: D = 4, E = 1, looks 120–360, normal model, constant θ. With E = 3 the values for
θ_E3 0.16 fall to 0.03–0.14 by look 360.

- **Correction of v0.1's main usefulness finding.** v0.1 said reliability dominates and projected
  0.82 at r = 1. That used P7's SE, which belongs to another coefficient, at ρ_x 0.5. For θ_E3 at
  ρ_x 0.9 and ψ 0.8, perfect reliability barely helps: SE 0.126 at r = 1 against 0.146 at r = 0.5.
  Persistence of exposure and state limits precision as much as reliability does.
- **Equivalence statements are out of reach.** c × SE at look 360 is 0.24–0.43, and SESOI is 0.10.
  At this rate the best core cell would need about six years of data.
- **Consequence for the pilot.**
  - With β ≤ 0.20, θ_E3 is at most about 0.17, and the projected usefulness by look 360 is at most
    about 0.24 in every core cell. The pilot would measure safety. Its usefulness answer is largely
    known in advance.
  - Few displays also make G5 likely to end INCONCLUSIVE.

**Recommendation [J].**
1. Decide U1 and the exposure count E first. If the owner's minimum is, for example, a correct
   statement for half of the users with θ_E3 ≈ 0.16 within a year, the passive engine fails it in
   every core cell, and no pilot is needed to learn that.
2. If the passive engine is kept as a rarely speaking, safe component, run Check 5, then a lean
   pilot that adds β = 0.40 (θ_E3 ≈ 0.33) in the core cells, so that usefulness is measured where
   it can exist.
3. Move the main effort to designs that raise information: the randomized design (A-4), and longer
   or better-timed measurement.

## 11. Budget and decisions

**Budget** (`budget_v02.out`, measured runtimes):

| Stage | Content | CPU-hours |
|---|---|---|
| Check 5 | P3R calibration | 0.5 |
| Pilot | 44 cells + X01, 3,660 datasets, P3R (with P7-REML-t) and B1 at looks 120–360 | 4.6 |
| Pilot with P8 | The same plus θ_dyn | 9.1 |
| Confirmation | 12,200 datasets; without / with P8 | 15.4 / 30.2 |
| R1 randomized-design grid | Unchanged | 6.9 |

- v0.1's V2 pilot was 19.2. The reduction comes from dropping P3, P2, W, the ML fits, the profile
  and looks 60–90.
- Not included: the β = 0.40 and U cells, and any bootstrap remedy.

| # | Decision | Who |
|---|---|---|
| 1 | U1: which θ_E3, which minimum share, by which day | owner |
| 2 | E: how many exposures the product will test per user (Compare offers four today) | owner |
| 3 | Under-recording cells U01–U04: mechanism and values (§5.2) | reviewer |
| 4 | Whether to continue the passive engine given §10, or to move to A-4 first | owner, reviewer |
| 5 | Check 5 as specified in §9 | reviewer |
| 6 | First analysed look 120; the t mapping of c | reviewer |
| 7 | G4F, the union bound for exposures, and the G5 inference of §8.3 | reviewer |
| 8 | flatQ as a refusal | reviewer |
| 9 | One manifest v0.3 holding X01, U01–U04 and the β = 0.40 core cells | reviewer |

## 12. Corrections to version 0.1 (v0.1 itself is unchanged)

| v0.1 location | Error | Correction |
|---|---|---|
| §2.2 | "θ_E3 ≈ 0.096 at β = 0.10": the factor 0.96 came from cells without reporting error, though the text said ratio 0.2 | 0.077–0.084 [T] |
| §2.2 | 3·MCSE described with the normal tail 0.0027 | 0.0074 under t(19); cut-off now 3.883 |
| §4 | Path-wise error 0.208 given for the monthly design | 0.183 for the 11 analysed looks |
| §4 | c applied directly to t-referenced statistics | t mapping (§4.2) |
| §6 | P7 a primary θ_E3 candidate, although Proposition 4 already implied a different coefficient | §2.3 |
| §6 | flatQ described as a refusal; the code only flags it | §6 |
| §8.1 | Screen power at u not stated | 0.081 at K = 12 |
| §8.3 | G5 called i.i.d. given the number of displays | §8.3 |
| §10 | Profile cost 5 × a Wald fit (coarse grid) | 12–27 × on the fine grid |
| §11.3 | The Wald-versus-profile conclusion did not say it used the coarse grid | Repeated on the fine grid (§9) |
| §11.4 | "Reliability dominates"; 0.15 and 0.82 read as "by look 360" | §10: another coefficient, one look only, ρ_x 0.5 |

## References

New in this version, checked in Crossref (`crossref_2026-12-22_s4.tsv`):
- Shafer (2021), 10.1111/rssa.12647
- Waudby-Smith & Ramdas (2023), 10.1093/jrsssb/qkad009

They support the general method (tests from products of bounded bets). The weighted-ratio form in
§8.3 is my derivation and needs review. Other references are as in v0.1.
