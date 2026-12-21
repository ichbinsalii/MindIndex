# Phase 6 session 4: P7 remedy checks (plan written before the runs)

Status: **plan, written and committed before either check runs.**

Authorisation (review S3): "P7 remedy checks, ≤30 CPU-minutes each. Approve the bounded comparison
above on development seeds, once the target for each estimator and the comparison criteria are
written down."

Every result is exploratory development evidence [E]. None of it is confirmatory, and none of it
is a validation claim.

## 1. Methods compared (paired: every method on the same rows)

All methods use m1 rows and the fine ψ grid (step 0.01) with pattern search.

| Label | Point | SE and reference | Code |
|---|---|---|---|
| P3 | OLS | State + noise ML fit to the OLS residuals, σ² = RSS/n, t(n − k) | `p3Sandwich` |
| P3R | OLS | Joint state + noise REML fit, σ² = RSS_GLS/(n − k), x̃'Σ̂x̃/(x̃'x̃)², t(n − k) | `p3Reml` |
| P7-ML | GLS (ML) | ML scale, Wald normal (the session-3 method, now on the fine grid) | `p7StateSpace` |
| P7-REML-t | GLS (REML) | seDf = √(RSS/(n − k) · v_xx), t(n − k); the review's "REML + residual-df scaling + t reference". Same fit as P3R | `p3Reml` info |
| Profile | — | P7-ML profile-likelihood 95% interval (re-optimises ψ, q), on a subset | `p7StateSpace({ profile: true })` |

## 2. Target of each estimator (written down as the review requires)

| Estimator | Target | Where scored |
|---|---|---|
| P3, P3R | θ_E3 (m1) at that look and domain: 0 at design-null targets, else the target run's θ̂ (target run v0.2, MCSE recorded) | Every target that is decided by TARGET_RUN_SPEC_v0.2 §4. Indeterminate targets are left out and counted |
| P7-ML, P7-REML-t, Profile | θ_E3 **only at design-null targets**, where it equals the GLS pseudo-true value (0) [D, spec §8] | Design-null targets. At non-null targets their mean difference from θ_E3 is reported as the *estimand mismatch*, not as bias or coverage |

## 3. Checks, cells, sizes and budget

Seeds: `p6dev|remedy|<cell id>|<cell key>|<rep>`. Looks 60, 120, 240 and 360, all four domains.
Cells are taken from the frozen manifest.

| Check | Cells | Datasets | Profile subset | Projected CPU | Needs targets |
|---|---|---|---|---|---|
| **4a** (calibration at the null) | C04 (r 0.5, ψ 0.8, ρ_x 0.9, β 0: all four domains design null); D01 (r 1, the q = 1 boundary, β 0) | 150 each | First 10 datasets per cell, all looks | ≈ 1,230 s main fits + ≈ 570 s profile ≈ 30 CPU-min | No |
| **4b** (non-null) | C24 (r 0.8, ψ 0.8, ρ_x 0.9, β 0.20, reportRatio 0.2); R01 (same, reportRatio 0); D02 (r 1, β 0.20) | 160, 160, 90 | none | ≈ 1,680 s ≈ 28 CPU-min | Yes: runs after the target run |

**Cost basis [S, smoke timing, cost only].**
- Per dataset (16 analyses): P3 0.92 s, P3R 1.63 s, P7-ML 1.59 s, so ≈ 4.1 s.
- The fine-grid profile costs ≈ 28 s for one dataset's 16 analyses (≈ 1.8 s per fit).
- `REMEDY_PLAN` in `tests/helpers/p6/bench.ts` holds these numbers.

**Hard stop.**
- Each check runs as 4 shards on 4 cores with `P6_WALL_MIN=7.5`: a shard starts no new job after
  7.5 wall-clock minutes, so a check uses at most about 30 CPU-minutes plus one job per shard.
- Jobs are interleaved by dataset index, so a stop leaves the cells balanced.
- A stop before the planned count is reported with the counts reached.

## 4. Measures and pre-specified criteria

Unit: one analysis = dataset × look × domain. Datasets are the replicates: every uncertainty is a
cluster bootstrap over datasets (2,000 resamples, fixed seed in the script).

**Measures, per method × cell × look:**
- non-coverage of the 95% interval;
- non-coverage at the Pocock-type constants 2.535 and 3.03 (imprecise at these sizes; reported,
  not used for decisions);
- mean bias against the target;
- mean width;
- refusals;
- flatQ share and boundary-q share;
- runtime per fit.

**Criteria (screens on development data, not gates).**
- **K1, calibration at design-null targets (4a, and the design-null domains of 4b).** Pooled
  non-coverage over domains ≤ 0.065 at every look ≥ 120, and ≤ 0.080 at look 60.
- **K2, θ_E3 coverage at decided non-null targets (4b, P3 and P3R only).** Non-coverage ≤ 0.065
  at every look ≥ 120, and |mean bias| ≤ 0.1 × mean SE.
- **Selection.**
  - Of P3 and P3R, a method that passes K1 in both 4a cells and K2 in all 4b cells is a pilot
    candidate.
  - If both pass, the one with the smaller mean width at look 360 is preferred, and the width
    ratio is reported.
  - If neither passes, the next step is the parametric-bootstrap check named in review S3, item 8.
    It gets its own plan and cost estimate.
- **P7.**
  - P7-REML-t is "worthwhile as the design-null comparator" if it passes K1 where P7-ML fails.
  - Otherwise P7 is reported as failing calibration and stays out of the pilot.
- **flatQ rule** (spec §9), for the selected method:
  - flatQ becomes a refusal in protocol v0.2 if both hold:
    - at design-null targets with at least 50 flatQ analyses at a look, non-coverage among flatQ
      analyses exceeds 0.10;
    - the method passes K1 overall.
  - Otherwise flatQ stays a flag.
- **Profile cost.** Mean profile time per fit by look replaces the session-3 coarse-grid figure
  (4–6 × Wald) in the budget.

## 5. What these checks cannot show

- Two null configurations and three non-null configurations are not the 47-cell grid. A pass is
  a reason to carry a method into the pilot, not evidence that it is calibrated across the grid.
- 150–180 datasets give a pooled non-coverage SE of about 0.01. They cannot resolve the
  adjusted tails (≈ 0.0024 per look at c = 3.03).
