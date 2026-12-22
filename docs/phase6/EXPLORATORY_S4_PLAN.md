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

---

# Results (added after the runs; the plan above is unchanged)

Code commit `95c98b7` (the `tests/` tree is identical to the freeze commit `3b86a83`). Raw records:
`validation-runs/phase6/s4/`. Outputs: `aggregate_s4_remedy_4a.out`, `aggregate_s4_remedy_4b.out`,
`k1_rule_check_s4.out`.

**Runs.**
- 4a: 29.9 CPU-min. The wall-clock stop was reached: 140 of 150 datasets in C04 and 149 of 150 in
  D01.
  - The shards were not balanced as the plan claimed. With two cells and four shards, each shard
    held one cell only.
- 4b: 28.9 CPU-min, complete (160, 160, 90).
- The aggregation script crashed on refused analyses in section D (a missing filter). The fix
  changes no criterion.

## R1. Verdict by the pre-written rules

| Method | K1 | K2 | Verdict |
|---|---|---|---|
| P3 | Fails in every cell | Fails in every cell | **Fails clearly** |
| P3R | Fails: C04 look 60 (0.082 > 0.080); D02 look 120 (0.067), R01 look 120 (0.069) and look 240 (0.075), limit 0.065 | Coverage passes everywhere. The bias limit fails at look 120 in D02 (0.11 SE) and R01 (0.17 SE) | **Fails narrowly** |
| P7-ML | Fails in every cell | not scored | Fails clearly |
| P7-REML-t | Fails: C04 looks 60 and 120, C24 looks 60 and 240, R01 look 120 | not scored | Fails |

- **No method passes.** The pre-written next step is a parametric-bootstrap check with its own plan
  and cost.
- **flatQ rule: stays a flag**, because its second condition (the method passes K1 overall) is not
  met. The data still point the other way; see R3.

## R2. Defect in my rule (post hoc)

- The limits 0.065 and 0.080 applied to point estimates, with no allowance for Monte Carlo error.
- At these sizes a perfectly calibrated method would break K1 somewhere among the 20 cell × look
  comparisons with probability about 0.82 (`k1_rule_check_s4.out` A; independence assumed).
- So P3R's narrow failure is weak evidence against it, and passing would have been luck. P3's
  failure is not explained by this.
- The verdict above is not changed. A powered check with a three-zone rule is proposed instead
  (protocol v0.2 §12).

Pooled over the five cells, design-null non-coverage [95% cluster bootstrap], post hoc:

| Look (rows) | P3 | P3R | P7-REML-t |
|---|---|---|---|
| 60 (33) | 0.159 [0.141, 0.178] | 0.068 [0.055, 0.080] | 0.079 [0.066, 0.092] |
| 120 (68) | 0.120 [0.106, 0.135] | 0.054 [0.044, 0.065] | 0.062 [0.051, 0.075] |
| 240 (136) | 0.088 [0.075, 0.101] | 0.053 [0.043, 0.063] | 0.053 [0.044, 0.063] |
| 360 (204) | 0.070 [0.059, 0.082] | 0.044 [0.035, 0.053] | 0.049 [0.039, 0.059] |

- At look 60, P3R is anti-conservative: its interval excludes 0.05. From look 120 it is consistent
  with 0.05.

## R3. Other findings

- **The estimand mismatch is real and large [E].**
  - In C24 at look 360, P7-REML-t averages 0.54β, OLS 0.82β and the target 0.83β.
  - P7-ML's 95% interval misses θ_E3 in 0.128 of analyses there, and in 0.228 in D02.
  - Without reporting error (R01) the gap nearly closes: 0.92β against 0.97β.
- **P7's narrower interval is not extra detection power when the exposure is misreported [E].**
  - Mean estimate / mean SE at look 360: C24 6.2 (P3R) against 6.2 (P7-REML-t), D02 6.5 against
    6.8, in units of β / SE.
  - In R01 (no reporting error) P7 does gain: 8.2 against 6.2.
- **flatQ [E].**
  - P3R's non-coverage with and without the flag: 0.097 against 0.057 (4a) and 0.100 against 0.038
    (4b) at look 60; 0.087 against 0.042 and 0.186 (59 analyses) against 0.047 at look 120.
  - The flag is common early (0.09–0.63 at look 60) and rare from look 240 (≤ 0.12).
- **Profile [E].**
  - On the fine grid it costs 27, 22, 15 and 12 × a P7-ML fit at looks 60, 120, 240 and 360,
    against 4–6 × reported in session 3 for the coarse grid.
  - On 24–40 paired analyses per cell and look it was never clearly better than P7-REML-t.
- **R01 bias at looks 60 and 120** (+0.058 and +0.048; intervals exclude 0) is unexplained. OLS is
  consistent for this target, and the bias is −0.003 at look 360. Chance is the likely reading, but
  it is not shown.

# Check 4c: oracle precision map (plan written after 4a and 4b, before 4c runs)

**Why.** Check 4 shows OLS standard errors at ρ_x 0.9 that hardly depend on reliability (0.146,
0.129 and 0.127 at look 360 for r 0.5, 0.8 and 1). Session 3 concluded that "reliability dominates"
usefulness, from P7's SEs at ρ_x 0.5. That conclusion may not hold for θ_E3.

**What.** The exact SE of the OLS coefficient given the rows, with the generator's true error
covariance: √(x̃'Σx̃) / x̃'x̃ (`runOracleSe`; unit-tested against the spread of simulated estimates).
- No error model is fitted, so this is the precision any calibrated OLS interval can at best have.
- Cells C01–C08 (the core β = 0 cells) and D01; 100 datasets each; seeds
  `p6dev|oracle-se|<cell id>|<cell key>|<rep>`; every look with at least 30 rows; one domain.
- Cost: under 1 CPU-minute.

**Use.** Descriptive input to the usefulness projection. There is no pass or fail criterion, and no
method choice depends on it.

**Expectation (written before the run).** At ρ_x 0.9 and ψ 0.8 the SE at look 360 is 0.12–0.15 for
every r. At ρ_x 0.3 it is lower and depends more on r.

## Check 4c results (added after the run)

Code commit `f4e68af`. One shard, 900 datasets, 1.25 CPU-minutes (the plan said under 1). Raw record:
`validation-runs/phase6/s4/oracle4c-p6dev-shard0of1.jsonl`. Output: `path_usefulness_v02.out` A.

| Look 360, oracle SE | ψ 0.3, ρ_x 0.3 | ψ 0.3, ρ_x 0.9 | ψ 0.8, ρ_x 0.3 | ψ 0.8, ρ_x 0.9 |
|---|---|---|---|---|
| r 0.5 | 0.100 | 0.113 | 0.104 | 0.146 |
| r 0.8 | 0.080 | 0.091 | 0.086 | 0.130 |
| r 1 | not run | not run | not run | 0.126 |

- **The written expectation held.** At ρ_x 0.9 and ψ 0.8 the SE is 0.126–0.146. At ρ_x 0.3 it is lower.
  Going from r 0.5 to 0.8 cuts the SE by 17–20% in three of the four combinations, but by only 11%
  when exposure and state are both persistent.
- **Fitted and oracle SEs agree** where both exist (0.146 and 0.146 in C04, 0.127 and 0.126 in D01). So
  P3R's width is not where the precision is lost.
- **Consequence.** Session 3's "reliability dominates" does not hold for θ_E3 when exposure and state
  are both persistent. The usefulness figures are in protocol v0.2 §10.
