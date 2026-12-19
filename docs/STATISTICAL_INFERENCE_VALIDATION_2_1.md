# Statistical inference validation, Phase 2.1

Status: **internal prototype, not wired to any screen.**
- Protocol: `docs/STATISTICAL_ENGINE_SPEC.md` §3.6. It was committed in 0838197, before any
  Phase 2.1 run.
- Runner: `tests/unit/scoring/temporal-inference-v2-validation.test.ts`. Every table below is its
  output.
- Seeds: `dev21|…` for stages A and B, `confirm21|…` for stage C. Two smoke runs on separate
  `smoke21|…` seeds (3 replications per cell, one with a temporary selection to exercise the
  confirmation code path) checked the plumbing only; their numbers were not used.

Targets (unchanged): null rejection ≤ 0.065 at α = 0.05 and ≤ 0.12 at α = 0.10; 95% coverage
≥ 0.93; 90% coverage ≥ 0.88.

Verdicts:
- A rate gets a verdict only when the method evaluated at least 100 datasets in the cell.
- The verdict compares the rate's Wilson 95% interval with the target.

## Result: stage C confirmation (seeds `confirm21|…`, run once at 298fba1)

**Both candidates meet Q1–Q4 on the confirmation results, with no robustness flag.** The frozen
settings were C1 with b = 0.75 and a minimum of 30 pairs, and C2 with a minimum of 30 pairs. No
setting, threshold or criterion was changed after the run, and no code changed between the freeze
and the run.

One test-only change was made after the run. The Phase 2 isolation guard
(`tests/unit/scoring/temporal-inference.test.ts`) had flagged `temporal-inference-v2.ts` since
0838197, because v2 reuses the calendar HAC. The full check had not been run before those
commits. The guard's allow-list now includes v2, which has its own isolation guard. No file
under `src/` changed, and no number changed.

What "qualified" means here, and what it does not:
- **Q1 asks for no failing verdict, not for passing verdicts.** With 500 datasets per cell the
  Wilson interval is about ±0.02 around a rejection rate near 0.05. A pass at α = 0.05 therefore
  needs an observed rate of about 0.045 or less.
  - Of the 108 assessable primary rates per candidate (cells with ≥ 60 days), 35 pass and 73 are
    inconclusive, for each candidate. None fails.
  - The simulation shows that neither candidate is clearly outside the targets. It does not show
    that they are clearly inside them.
- **Some point estimates miss a target, within Monte Carlo error.** Nine of the 11 are at
  φ = 0.6, and 8 of the 11 are in MCAR cells:

  | Candidate | Rates whose point estimate misses | Worst values |
  |---|---|---|
  | C1 | 7 of 108 | null rejection 0.066 (α .05, 90 d, φ 0.3); 0.126 (α .10, 60 d, φ 0.6); 95% coverage 0.926; 90% coverage 0.870 |
  | C2 | 4 of 108 | null rejection 0.064 (α .05) and 0.124 (α .10), both 90 d, φ 0.6, MCAR; 95% coverage 0.924; 90% coverage 0.860 |
  | ESS benchmark (n ≥ 30) | 2 of 36 (rejection only) | 0.066 (α .05) and 0.122 (α .10), 60 d, φ 0.6 |

- **Power differs a lot.** Rejection at α = 0.05 with 120 days, no missingness and β = 0.3:

  | Method | φ = 0 | φ = 0.3 | φ = 0.6 |
  |---|---|---|---|
  | C1 | 0.628 | 0.608 | 0.406 |
  | C2 | 0.860 | 0.864 | 0.888 |
  | ESS benchmark | 0.838 | 0.790 | 0.558 |
  | Independence t (not calibrated) | 0.848 | 0.834 | 0.776 |

  C1 meets the Q4 floor of 0.50, but it has less power than the ESS benchmark, which gives no
  interval. C2 has the most power, and the only interval that is also calibrated at φ = 0.6.
- **Availability.** The only refusals in primary cells with ≥ 60 days are `too_few_pairs` in the
  60-day MCAR cells (0.6–2.6%). No candidate refused anything with 90 or 120 days. C2 gave no
  `near_unit_root`, `fit_failed` or `unstable_resamples` refusal in any cell, φ = 0.8 included.
- **Stress cells.** The worst null rejection at α = 0.05 is 0.086 for C1 (90 days, φ 0.8, MCAR)
  and 0.078 for C2 (90 days, φ 0.6, AR(2) noise). Both are under the 0.10 flag.
  - Misspecification cells, worst value: 0.074 for C1 and 0.078 for C2.
  - Production's independence t reaches 0.32 in the stress cells.
- **Family cells** (four previous-day tests, BH at q = 0.10; 300 replications; SE from the
  empirical variance of replicate FDP):

  | Method | FDR (range over 4 cells) | SE | FWER | True association found |
  |---|---|---|---|---|
  | C1 | 0.056–0.079 | 0.011–0.013 | 0.080–0.130 | 0.39–0.70 |
  | C2 | 0.044–0.069 | 0.009–0.011 | 0.080–0.117 | 0.82–0.98 |
  | ESS benchmark | 0.044–0.072 | 0.009–0.012 | 0.073–0.123 | 0.46–0.94 |
  | Independence t | 0.088–0.228 | 0.012–0.018 | 0.153–0.363 | 0.77–0.96 |

Limitations that apply to any next step:
- **The simulation favours C2.** The primary generator draws AR(1) outcome noise and a linear
  previous-day effect, which is exactly C2's model. Departures from it (AR(2) noise, t(3)
  innovations, log-normal exposure, informative missingness, a nonlinear trend) were tested only
  under the null, with 90 and 120 days. None failed, but they are a small set of departures.
- **C2 answers a different question.** Its estimand is a linear slope in minutes, not the rank
  correlation θ. It is more sensitive to outlying exposure values. The log-normal cells are the
  only check of that.
- **Previous-day window only.** Longer windows were not run, by the review's rule.
- **Seed separation.** Confirmation used fresh `confirm21|…` seeds. Development used `dev21|…`.
  Both share the generator and the cell grid, so the confirmation guards against overfitting to
  seeds, not against overfitting to the generator.
- **Compute.** In this container C2 takes about 0.15–0.18 s per test, with 499 bootstrap
  replicates. Phones have not been measured.
- **Not approved for production.** Nothing is wired. Activation, and longer windows, need an
  independent review first.

## Summary of stages A and B

- **Stage A (screening, 200 replications, 0838197).** All five settings survived: C1 with
  b = 0.3, 0.5, 0.75 and 1.0, and C2. With 200 replications a "fail" needs a null rejection of
  about 0.10 or more, and no assessable primary cell reached that.
- **Stage B (development; primary 600, stress 400 replications, 0838197).** The pre-registered
  order selects **C1 with b = 0.75 and a minimum of 30 pairs** and **C2 with a minimum of 30
  pairs**.
  - C1 with b = 0.3 or 0.5 fails Q1 at minimum 30: 90% coverage 0.853 at 60 days, φ = 0.6,
    β = 0.3.
  - Development values for the selected settings (primary cells, ≥ 60 days):

    | Setting | Worst null rejection at α = 0.05 | Lowest 95% coverage | Power, 120 d, φ ≤ 0.3 |
    |---|---|---|---|
    | C1 (b 0.75) | 0.072 | 0.913 | 0.62–0.63 |
    | C2 | 0.063 | 0.933 | 0.87–0.89 |

  - C1 has one failing stress cell: 90 days, φ = 0.8, no missingness, null rejection 0.092. Stress
    cells do not decide selection.
  - Both candidates stay at or below about 0.07 in the misspecification cells: AR(2) noise, t(3)
    innovations, log-normal exposure.
  - ESS benchmark, for comparison: worst primary null rejection 0.058, power 0.81–0.84.
    Production's independence t reaches 0.177 in the primary cells.
- **Freeze.** `V2_SELECTED` = {fixedB: b 0.75, min 30; ar1: min 30} was frozen in the commit
  that adds this report, before the confirmation seeds were run.

## Stage A: screening, full output (seeds `dev21|…`, replications 0–199)

| Setting | survives | failing primary cells (rej .05 or cov 95) per minimum |
|---|---|---|
| C1@0.3 | yes | n≥30: none / n≥45: none / n≥60: none |
| C1@0.5 | yes | n≥30: none / n≥45: none / n≥60: none |
| C1@0.75 | yes | n≥30: none / n≥45: none / n≥60: none |
| C1@1 | yes | n≥30: none / n≥45: none / n≥60: none |
| C2 | yes | n≥30: none / n≥45: none / n≥60: none |

### All settings, primary cells

| Cell | Method | m/reps | refusal | rej .05 [Wilson 95%] | rej .10 | cov 95 | cov 90 | verdicts .05/.10/95/90 |
|---|---|---|---|---|---|---|---|---|
| primary · 30d · φ 0 · none · β 0 | C1@0.3|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.3|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.3|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.3|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.3|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.3|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.3|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.3|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.3|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.3|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.3|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.3|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.090 | 0.960 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.380 [0.316, 0.449] | 0.555 | 0.960 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.3|n30 | 198/200 | 0.010 | 0.040 [0.021, 0.078] | 0.076 | 0.955 | 0.924 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.3|n30 | 194/200 | 0.030 | 0.376 [0.311, 0.446] | 0.469 | 0.938 | 0.866 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.095 | 0.950 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.400 [0.335, 0.469] | 0.545 | 0.960 | 0.950 | n/a/n/a/inconclusive/pass |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.3|n30 | 195/200 | 0.025 | 0.051 [0.028, 0.092] | 0.077 | 0.949 | 0.918 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.3|n30 | 197/200 | 0.015 | 0.259 [0.203, 0.324] | 0.396 | 0.924 | 0.878 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.095 | 0.935 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.310 [0.250, 0.377] | 0.440 | 0.920 | 0.860 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.3|n30 | 198/200 | 0.010 | 0.040 [0.021, 0.078] | 0.101 | 0.949 | 0.899 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.3|n30 | 199/200 | 0.005 | 0.256 [0.201, 0.321] | 0.362 | 0.935 | 0.899 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.080 | 0.960 | 0.915 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.540 [0.471, 0.608] | 0.735 | 0.945 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.025 [0.011, 0.057] | 0.080 | 0.970 | 0.910 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.375 [0.311, 0.444] | 0.500 | 0.975 | 0.940 | n/a/n/a/pass/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.095 | 0.960 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.560 [0.491, 0.627] | 0.710 | 0.945 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.025 [0.011, 0.057] | 0.070 | 0.970 | 0.925 | pass/pass/pass/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.445 [0.378, 0.514] | 0.580 | 0.900 | 0.840 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.080 | 0.965 | 0.915 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.400 [0.335, 0.469] | 0.535 | 0.940 | 0.855 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.130 | 0.930 | 0.865 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.290 [0.232, 0.356] | 0.425 | 0.955 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.050 | 0.970 | 0.950 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.645 [0.577, 0.708] | 0.815 | 0.985 | 0.930 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.110 | 0.940 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.455 [0.387, 0.524] | 0.650 | 0.960 | 0.885 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.105 | 0.940 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.725 [0.659, 0.782] | 0.820 | 0.935 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.085 | 0.940 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.515 [0.446, 0.583] | 0.650 | 0.965 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.130 | 0.935 | 0.870 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.510 [0.441, 0.578] | 0.675 | 0.940 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.3|n30 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.115 | 0.950 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.3|n30 | 200/200 | 0.000 | 0.455 [0.387, 0.524] | 0.545 | 0.935 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.5|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.5|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.5|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.5|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.5|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.5|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.5|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.5|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.5|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.5|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.5|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.5|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.085 | 0.960 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.360 [0.297, 0.429] | 0.505 | 0.965 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.5|n30 | 198/200 | 0.010 | 0.035 [0.017, 0.071] | 0.076 | 0.965 | 0.914 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.5|n30 | 194/200 | 0.030 | 0.335 [0.272, 0.404] | 0.443 | 0.954 | 0.892 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.080 | 0.965 | 0.920 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.365 [0.301, 0.434] | 0.505 | 0.965 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.5|n30 | 195/200 | 0.025 | 0.041 [0.021, 0.079] | 0.082 | 0.954 | 0.918 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.5|n30 | 197/200 | 0.015 | 0.239 [0.184, 0.303] | 0.365 | 0.929 | 0.878 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.105 | 0.935 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.315 [0.255, 0.382] | 0.400 | 0.920 | 0.865 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.5|n30 | 198/200 | 0.010 | 0.040 [0.021, 0.078] | 0.106 | 0.944 | 0.889 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.5|n30 | 199/200 | 0.005 | 0.246 [0.192, 0.311] | 0.387 | 0.940 | 0.884 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.025 [0.011, 0.057] | 0.075 | 0.960 | 0.915 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.510 [0.441, 0.578] | 0.670 | 0.950 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.020 [0.008, 0.050] | 0.090 | 0.975 | 0.905 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.330 [0.269, 0.398] | 0.500 | 0.970 | 0.935 | n/a/n/a/pass/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.070 | 0.965 | 0.930 | inconclusive/pass/inconclusive/pass |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.505 [0.436, 0.574] | 0.665 | 0.945 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.085 | 0.965 | 0.915 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.445 [0.378, 0.514] | 0.560 | 0.920 | 0.845 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.080 | 0.965 | 0.915 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.365 [0.301, 0.434] | 0.525 | 0.950 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.080 [0.050, 0.126] | 0.105 | 0.920 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.285 [0.227, 0.351] | 0.380 | 0.955 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.045 | 0.985 | 0.950 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.610 [0.541, 0.675] | 0.770 | 0.955 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.110 | 0.945 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.445 [0.378, 0.514] | 0.630 | 0.950 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.100 | 0.950 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.680 [0.612, 0.741] | 0.790 | 0.940 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.090 | 0.935 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.495 [0.426, 0.564] | 0.630 | 0.965 | 0.920 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.105 | 0.950 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.485 [0.417, 0.554] | 0.645 | 0.930 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.5|n30 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.105 | 0.945 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.5|n30 | 200/200 | 0.000 | 0.450 [0.383, 0.519] | 0.540 | 0.940 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.75|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.75|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.75|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.75|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.75|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.75|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.75|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.75|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.75|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.75|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.75|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.75|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.110 | 0.965 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.385 [0.320, 0.454] | 0.470 | 0.950 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.75|n30 | 198/200 | 0.010 | 0.035 [0.017, 0.071] | 0.071 | 0.960 | 0.929 | inconclusive/pass/inconclusive/pass |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.75|n30 | 194/200 | 0.030 | 0.320 [0.258, 0.388] | 0.438 | 0.943 | 0.892 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.085 | 0.955 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.385 [0.320, 0.454] | 0.520 | 0.965 | 0.925 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.75|n30 | 195/200 | 0.025 | 0.041 [0.021, 0.079] | 0.082 | 0.959 | 0.918 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.75|n30 | 197/200 | 0.015 | 0.218 [0.166, 0.281] | 0.365 | 0.934 | 0.878 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.110 | 0.935 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.310 [0.250, 0.377] | 0.390 | 0.925 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.75|n30 | 198/200 | 0.010 | 0.030 [0.014, 0.065] | 0.106 | 0.955 | 0.889 | pass/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.75|n30 | 199/200 | 0.005 | 0.251 [0.196, 0.316] | 0.372 | 0.930 | 0.879 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.075 | 0.965 | 0.925 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.515 [0.446, 0.583] | 0.680 | 0.945 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.075 | 0.980 | 0.925 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.335 [0.273, 0.403] | 0.505 | 0.960 | 0.935 | n/a/n/a/inconclusive/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.100 | 0.960 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.480 [0.412, 0.549] | 0.670 | 0.935 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.085 | 0.955 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.465 [0.397, 0.534] | 0.530 | 0.920 | 0.855 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.085 | 0.955 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.380 [0.316, 0.449] | 0.530 | 0.945 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.085 [0.054, 0.132] | 0.100 | 0.915 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.245 [0.191, 0.309] | 0.370 | 0.955 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.045 | 0.985 | 0.950 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.585 [0.516, 0.651] | 0.755 | 0.960 | 0.925 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.105 | 0.925 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.430 [0.363, 0.499] | 0.605 | 0.960 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.090 | 0.945 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.680 [0.612, 0.741] | 0.780 | 0.940 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.090 | 0.930 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.495 [0.426, 0.564] | 0.610 | 0.975 | 0.945 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.110 | 0.950 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.495 [0.426, 0.564] | 0.625 | 0.925 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.75|n30 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.105 | 0.945 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.75|n30 | 200/200 | 0.000 | 0.425 [0.359, 0.494] | 0.530 | 0.955 | 0.870 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@1|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@1|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@1|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@1|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@1|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@1|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@1|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@1|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@1|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@1|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@1|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@1|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.110 | 0.955 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · none · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.380 [0.316, 0.449] | 0.475 | 0.945 | 0.920 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0 | C1@1|n30 | 198/200 | 0.010 | 0.040 [0.021, 0.078] | 0.076 | 0.960 | 0.924 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@1|n30 | 194/200 | 0.030 | 0.304 [0.244, 0.372] | 0.448 | 0.954 | 0.887 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.085 | 0.955 | 0.915 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.375 [0.311, 0.444] | 0.515 | 0.970 | 0.925 | n/a/n/a/pass/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@1|n30 | 195/200 | 0.025 | 0.046 [0.024, 0.085] | 0.077 | 0.954 | 0.918 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@1|n30 | 197/200 | 0.015 | 0.234 [0.180, 0.297] | 0.355 | 0.939 | 0.883 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.115 | 0.945 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.305 [0.245, 0.372] | 0.385 | 0.915 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@1|n30 | 198/200 | 0.010 | 0.035 [0.017, 0.071] | 0.101 | 0.960 | 0.899 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@1|n30 | 199/200 | 0.005 | 0.236 [0.183, 0.300] | 0.377 | 0.925 | 0.879 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.075 | 0.965 | 0.920 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.520 [0.451, 0.588] | 0.695 | 0.935 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.075 | 0.985 | 0.910 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.325 [0.264, 0.393] | 0.510 | 0.970 | 0.930 | n/a/n/a/pass/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.100 | 0.955 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.500 [0.431, 0.569] | 0.655 | 0.940 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.095 | 0.965 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.460 [0.392, 0.529] | 0.530 | 0.920 | 0.865 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.095 | 0.960 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.375 [0.311, 0.444] | 0.520 | 0.945 | 0.885 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.085 [0.054, 0.132] | 0.105 | 0.915 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.265 [0.209, 0.330] | 0.375 | 0.955 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.020 [0.008, 0.050] | 0.040 | 0.975 | 0.955 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.585 [0.516, 0.651] | 0.745 | 0.965 | 0.920 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.110 | 0.920 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.425 [0.359, 0.494] | 0.615 | 0.955 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.095 | 0.950 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.680 [0.612, 0.741] | 0.780 | 0.940 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.095 | 0.930 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.470 [0.402, 0.539] | 0.620 | 0.965 | 0.940 | n/a/n/a/inconclusive/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.115 | 0.945 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.505 [0.436, 0.574] | 0.630 | 0.930 | 0.885 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@1|n30 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.100 | 0.945 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@1|n30 | 200/200 | 0.000 | 0.420 [0.354, 0.489] | 0.535 | 0.940 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C2|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C2|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C2|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C2|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C2|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C2|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C2|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C2|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C2|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C2|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C2|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C2|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C2|n30 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.100 | 0.940 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · none · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.550 [0.481, 0.617] | 0.650 | 0.945 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0 | C2|n30 | 198/200 | 0.010 | 0.051 [0.028, 0.090] | 0.096 | 0.949 | 0.899 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0.3 | C2|n30 | 194/200 | 0.030 | 0.397 [0.331, 0.467] | 0.505 | 0.933 | 0.881 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0 | C2|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.085 | 0.960 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.555 [0.486, 0.622] | 0.680 | 0.960 | 0.920 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C2|n30 | 195/200 | 0.025 | 0.026 [0.011, 0.059] | 0.067 | 0.969 | 0.923 | pass/pass/pass/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C2|n30 | 197/200 | 0.015 | 0.371 [0.306, 0.440] | 0.503 | 0.949 | 0.898 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0 | C2|n30 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.085 | 0.965 | 0.910 | pass/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.575 [0.506, 0.641] | 0.705 | 0.960 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C2|n30 | 198/200 | 0.010 | 0.051 [0.028, 0.090] | 0.096 | 0.949 | 0.899 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C2|n30 | 199/200 | 0.005 | 0.367 [0.303, 0.436] | 0.543 | 0.965 | 0.935 | n/a/n/a/inconclusive/pass |
| primary · 90d · φ 0 · none · β 0 | C2|n30 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.090 | 0.935 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.765 [0.702, 0.818] | 0.870 | 0.970 | 0.890 | n/a/n/a/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C2|n30 | 200/200 | 0.000 | 0.025 [0.011, 0.057] | 0.065 | 0.965 | 0.930 | pass/pass/inconclusive/pass |
| primary · 90d · φ 0 · mcar · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.500 [0.431, 0.569] | 0.635 | 0.960 | 0.920 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0 | C2|n30 | 200/200 | 0.000 | 0.060 [0.035, 0.102] | 0.120 | 0.935 | 0.875 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.775 [0.712, 0.827] | 0.865 | 0.945 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C2|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.095 | 0.960 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.580 [0.511, 0.646] | 0.705 | 0.925 | 0.885 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C2|n30 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.070 | 0.965 | 0.920 | pass/pass/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.765 [0.702, 0.818] | 0.855 | 0.940 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C2|n30 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.105 | 0.945 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.495 [0.426, 0.564] | 0.645 | 0.945 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C2|n30 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.090 | 0.980 | 0.905 | pass/inconclusive/pass/inconclusive |
| primary · 120d · φ 0 · none · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.840 [0.783, 0.884] | 0.910 | 0.955 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0 | C2|n30 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.110 | 0.935 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.695 [0.628, 0.755] | 0.790 | 0.955 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C2|n30 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.105 | 0.940 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.905 [0.856, 0.938] | 0.960 | 0.945 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C2|n30 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.110 | 0.955 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.700 [0.633, 0.759] | 0.800 | 0.950 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0 | C2|n30 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.080 | 0.955 | 0.915 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.880 [0.828, 0.918] | 0.920 | 0.940 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C2|n30 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.110 | 0.955 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C2|n30 | 200/200 | 0.000 | 0.700 [0.633, 0.759] | 0.780 | 0.950 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.3|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.3|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.3|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.3|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.3|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.3|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.3|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.3|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.3|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.3|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.3|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.3|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.3|n45 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.090 | 0.960 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.3|n45 | 200/200 | 0.000 | 0.380 [0.316, 0.449] | 0.555 | 0.960 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.3|n45 | 5/200 | 0.975 | 0.000 [0.000, 0.434] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.3|n45 | 3/200 | 0.985 | 0.333 [0.061, 0.792] | 0.333 | 0.667 | 0.667 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.3|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.095 | 0.950 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.3|n45 | 200/200 | 0.000 | 0.400 [0.335, 0.469] | 0.545 | 0.960 | 0.950 | n/a/n/a/inconclusive/pass |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.3|n45 | 5/200 | 0.975 | 0.000 [0.000, 0.434] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.3|n45 | 7/200 | 0.965 | 0.286 [0.082, 0.641] | 0.571 | 1.000 | 1.000 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.3|n45 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.095 | 0.935 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.3|n45 | 200/200 | 0.000 | 0.310 [0.250, 0.377] | 0.440 | 0.920 | 0.860 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.3|n45 | 13/200 | 0.935 | 0.154 [0.043, 0.422] | 0.231 | 0.846 | 0.769 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.3|n45 | 2/200 | 0.990 | 0.000 [0.000, 0.658] | 0.000 | 1.000 | 0.500 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0 · none · β 0 | C1@0.3|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.080 | 0.960 | 0.915 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.3|n45 | 200/200 | 0.000 | 0.540 [0.471, 0.608] | 0.735 | 0.945 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.3|n45 | 200/200 | 0.000 | 0.025 [0.011, 0.057] | 0.080 | 0.970 | 0.910 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.3|n45 | 199/200 | 0.005 | 0.377 [0.312, 0.446] | 0.503 | 0.975 | 0.940 | n/a/n/a/pass/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.3|n45 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.095 | 0.960 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.3|n45 | 200/200 | 0.000 | 0.560 [0.491, 0.627] | 0.710 | 0.945 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.3|n45 | 200/200 | 0.000 | 0.025 [0.011, 0.057] | 0.070 | 0.970 | 0.925 | pass/pass/pass/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.3|n45 | 197/200 | 0.015 | 0.452 [0.384, 0.522] | 0.584 | 0.898 | 0.838 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.3|n45 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.080 | 0.965 | 0.915 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.3|n45 | 200/200 | 0.000 | 0.400 [0.335, 0.469] | 0.535 | 0.940 | 0.855 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.3|n45 | 199/200 | 0.005 | 0.070 [0.042, 0.115] | 0.126 | 0.930 | 0.869 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.3|n45 | 200/200 | 0.000 | 0.290 [0.232, 0.356] | 0.425 | 0.955 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.3|n45 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.050 | 0.970 | 0.950 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.3|n45 | 200/200 | 0.000 | 0.645 [0.577, 0.708] | 0.815 | 0.985 | 0.930 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.3|n45 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.110 | 0.940 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.3|n45 | 200/200 | 0.000 | 0.455 [0.387, 0.524] | 0.650 | 0.960 | 0.885 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.3|n45 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.105 | 0.940 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.3|n45 | 200/200 | 0.000 | 0.725 [0.659, 0.782] | 0.820 | 0.935 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.3|n45 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.085 | 0.940 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.3|n45 | 200/200 | 0.000 | 0.515 [0.446, 0.583] | 0.650 | 0.965 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.3|n45 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.130 | 0.935 | 0.870 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.3|n45 | 200/200 | 0.000 | 0.510 [0.441, 0.578] | 0.675 | 0.940 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.3|n45 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.115 | 0.950 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.3|n45 | 200/200 | 0.000 | 0.455 [0.387, 0.524] | 0.545 | 0.935 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.5|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.5|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.5|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.5|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.5|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.5|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.5|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.5|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.5|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.5|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.5|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.5|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.5|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.085 | 0.960 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.5|n45 | 200/200 | 0.000 | 0.360 [0.297, 0.429] | 0.505 | 0.965 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.5|n45 | 5/200 | 0.975 | 0.000 [0.000, 0.434] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.5|n45 | 3/200 | 0.985 | 0.333 [0.061, 0.792] | 0.333 | 0.667 | 0.667 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.5|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.080 | 0.965 | 0.920 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.5|n45 | 200/200 | 0.000 | 0.365 [0.301, 0.434] | 0.505 | 0.965 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.5|n45 | 5/200 | 0.975 | 0.000 [0.000, 0.434] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.5|n45 | 7/200 | 0.965 | 0.286 [0.082, 0.641] | 0.571 | 1.000 | 1.000 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.5|n45 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.105 | 0.935 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.5|n45 | 200/200 | 0.000 | 0.315 [0.255, 0.382] | 0.400 | 0.920 | 0.865 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.5|n45 | 13/200 | 0.935 | 0.231 [0.082, 0.503] | 0.231 | 0.769 | 0.769 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.5|n45 | 2/200 | 0.990 | 0.000 [0.000, 0.658] | 0.000 | 1.000 | 0.500 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0 · none · β 0 | C1@0.5|n45 | 200/200 | 0.000 | 0.025 [0.011, 0.057] | 0.075 | 0.960 | 0.915 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.5|n45 | 200/200 | 0.000 | 0.510 [0.441, 0.578] | 0.670 | 0.950 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.5|n45 | 200/200 | 0.000 | 0.020 [0.008, 0.050] | 0.090 | 0.975 | 0.905 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.5|n45 | 199/200 | 0.005 | 0.332 [0.270, 0.400] | 0.497 | 0.970 | 0.935 | n/a/n/a/pass/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.5|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.070 | 0.965 | 0.930 | inconclusive/pass/inconclusive/pass |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.5|n45 | 200/200 | 0.000 | 0.505 [0.436, 0.574] | 0.665 | 0.945 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.5|n45 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.085 | 0.965 | 0.915 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.5|n45 | 197/200 | 0.015 | 0.447 [0.379, 0.516] | 0.563 | 0.919 | 0.843 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.5|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.080 | 0.965 | 0.915 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.5|n45 | 200/200 | 0.000 | 0.365 [0.301, 0.434] | 0.525 | 0.950 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.5|n45 | 199/200 | 0.005 | 0.080 [0.050, 0.127] | 0.101 | 0.920 | 0.899 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.5|n45 | 200/200 | 0.000 | 0.285 [0.227, 0.351] | 0.380 | 0.955 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.5|n45 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.045 | 0.985 | 0.950 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.5|n45 | 200/200 | 0.000 | 0.610 [0.541, 0.675] | 0.770 | 0.955 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.5|n45 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.110 | 0.945 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.5|n45 | 200/200 | 0.000 | 0.445 [0.378, 0.514] | 0.630 | 0.950 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.5|n45 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.100 | 0.950 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.5|n45 | 200/200 | 0.000 | 0.680 [0.612, 0.741] | 0.790 | 0.940 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.5|n45 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.090 | 0.935 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.5|n45 | 200/200 | 0.000 | 0.495 [0.426, 0.564] | 0.630 | 0.965 | 0.920 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.5|n45 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.105 | 0.950 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.5|n45 | 200/200 | 0.000 | 0.485 [0.417, 0.554] | 0.645 | 0.930 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.5|n45 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.105 | 0.945 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.5|n45 | 200/200 | 0.000 | 0.450 [0.383, 0.519] | 0.540 | 0.940 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.75|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.75|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.75|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.75|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.75|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.75|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.75|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.75|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.75|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.75|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.75|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.75|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.75|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.110 | 0.965 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.75|n45 | 200/200 | 0.000 | 0.385 [0.320, 0.454] | 0.470 | 0.950 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.75|n45 | 5/200 | 0.975 | 0.000 [0.000, 0.434] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.75|n45 | 3/200 | 0.985 | 0.333 [0.061, 0.792] | 0.333 | 0.667 | 0.667 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.75|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.085 | 0.955 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.75|n45 | 200/200 | 0.000 | 0.385 [0.320, 0.454] | 0.520 | 0.965 | 0.925 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.75|n45 | 5/200 | 0.975 | 0.000 [0.000, 0.434] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.75|n45 | 7/200 | 0.965 | 0.286 [0.082, 0.641] | 0.571 | 1.000 | 0.857 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.75|n45 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.110 | 0.935 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.75|n45 | 200/200 | 0.000 | 0.310 [0.250, 0.377] | 0.390 | 0.925 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.75|n45 | 13/200 | 0.935 | 0.154 [0.043, 0.422] | 0.231 | 0.769 | 0.769 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.75|n45 | 2/200 | 0.990 | 0.000 [0.000, 0.658] | 0.000 | 1.000 | 0.500 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0 · none · β 0 | C1@0.75|n45 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.075 | 0.965 | 0.925 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.75|n45 | 200/200 | 0.000 | 0.515 [0.446, 0.583] | 0.680 | 0.945 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.75|n45 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.075 | 0.980 | 0.925 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.75|n45 | 199/200 | 0.005 | 0.337 [0.275, 0.405] | 0.508 | 0.960 | 0.935 | n/a/n/a/inconclusive/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.75|n45 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.100 | 0.960 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.75|n45 | 200/200 | 0.000 | 0.480 [0.412, 0.549] | 0.670 | 0.935 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.75|n45 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.085 | 0.955 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.75|n45 | 197/200 | 0.015 | 0.472 [0.404, 0.542] | 0.533 | 0.919 | 0.853 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.75|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.085 | 0.955 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.75|n45 | 200/200 | 0.000 | 0.380 [0.316, 0.449] | 0.530 | 0.945 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.75|n45 | 199/200 | 0.005 | 0.085 [0.054, 0.133] | 0.101 | 0.915 | 0.899 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.75|n45 | 200/200 | 0.000 | 0.245 [0.191, 0.309] | 0.370 | 0.955 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.75|n45 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.045 | 0.985 | 0.950 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.75|n45 | 200/200 | 0.000 | 0.585 [0.516, 0.651] | 0.755 | 0.960 | 0.925 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.75|n45 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.105 | 0.925 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.75|n45 | 200/200 | 0.000 | 0.430 [0.363, 0.499] | 0.605 | 0.960 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.75|n45 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.090 | 0.945 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.75|n45 | 200/200 | 0.000 | 0.680 [0.612, 0.741] | 0.780 | 0.940 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.75|n45 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.090 | 0.930 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.75|n45 | 200/200 | 0.000 | 0.495 [0.426, 0.564] | 0.610 | 0.975 | 0.945 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.75|n45 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.110 | 0.950 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.75|n45 | 200/200 | 0.000 | 0.495 [0.426, 0.564] | 0.625 | 0.925 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.75|n45 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.105 | 0.945 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.75|n45 | 200/200 | 0.000 | 0.425 [0.359, 0.494] | 0.530 | 0.955 | 0.870 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@1|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@1|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@1|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@1|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@1|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@1|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@1|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@1|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@1|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@1|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@1|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@1|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@1|n45 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.110 | 0.955 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · none · β 0.3 | C1@1|n45 | 200/200 | 0.000 | 0.380 [0.316, 0.449] | 0.475 | 0.945 | 0.920 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0 | C1@1|n45 | 5/200 | 0.975 | 0.000 [0.000, 0.434] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@1|n45 | 3/200 | 0.985 | 0.333 [0.061, 0.792] | 0.333 | 0.667 | 0.667 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.3 · none · β 0 | C1@1|n45 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.085 | 0.955 | 0.915 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@1|n45 | 200/200 | 0.000 | 0.375 [0.311, 0.444] | 0.515 | 0.970 | 0.925 | n/a/n/a/pass/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@1|n45 | 5/200 | 0.975 | 0.000 [0.000, 0.434] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@1|n45 | 7/200 | 0.965 | 0.286 [0.082, 0.641] | 0.571 | 1.000 | 0.857 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.6 · none · β 0 | C1@1|n45 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.115 | 0.945 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@1|n45 | 200/200 | 0.000 | 0.305 [0.245, 0.372] | 0.385 | 0.915 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@1|n45 | 13/200 | 0.935 | 0.154 [0.043, 0.422] | 0.231 | 0.846 | 0.769 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@1|n45 | 2/200 | 0.990 | 0.000 [0.000, 0.658] | 0.000 | 1.000 | 0.500 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0 · none · β 0 | C1@1|n45 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.075 | 0.965 | 0.920 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@1|n45 | 200/200 | 0.000 | 0.520 [0.451, 0.588] | 0.695 | 0.935 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C1@1|n45 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.075 | 0.985 | 0.910 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@1|n45 | 199/200 | 0.005 | 0.327 [0.265, 0.395] | 0.513 | 0.970 | 0.930 | n/a/n/a/pass/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@1|n45 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.100 | 0.955 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@1|n45 | 200/200 | 0.000 | 0.500 [0.431, 0.569] | 0.655 | 0.940 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@1|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.095 | 0.965 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@1|n45 | 197/200 | 0.015 | 0.462 [0.394, 0.532] | 0.533 | 0.919 | 0.863 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@1|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.095 | 0.960 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@1|n45 | 200/200 | 0.000 | 0.375 [0.311, 0.444] | 0.520 | 0.945 | 0.885 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@1|n45 | 199/200 | 0.005 | 0.085 [0.054, 0.133] | 0.101 | 0.915 | 0.899 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@1|n45 | 200/200 | 0.000 | 0.265 [0.209, 0.330] | 0.375 | 0.955 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@1|n45 | 200/200 | 0.000 | 0.020 [0.008, 0.050] | 0.040 | 0.975 | 0.955 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@1|n45 | 200/200 | 0.000 | 0.585 [0.516, 0.651] | 0.745 | 0.965 | 0.920 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0 | C1@1|n45 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.110 | 0.920 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@1|n45 | 200/200 | 0.000 | 0.425 [0.359, 0.494] | 0.615 | 0.955 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@1|n45 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.095 | 0.950 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@1|n45 | 200/200 | 0.000 | 0.680 [0.612, 0.741] | 0.780 | 0.940 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@1|n45 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.095 | 0.930 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@1|n45 | 200/200 | 0.000 | 0.470 [0.402, 0.539] | 0.620 | 0.965 | 0.940 | n/a/n/a/inconclusive/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@1|n45 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.115 | 0.945 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@1|n45 | 200/200 | 0.000 | 0.505 [0.436, 0.574] | 0.630 | 0.930 | 0.885 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@1|n45 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.100 | 0.945 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@1|n45 | 200/200 | 0.000 | 0.420 [0.354, 0.489] | 0.535 | 0.940 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C2|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C2|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C2|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C2|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C2|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C2|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C2|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C2|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C2|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C2|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C2|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C2|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C2|n45 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.100 | 0.940 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · none · β 0.3 | C2|n45 | 200/200 | 0.000 | 0.550 [0.481, 0.617] | 0.650 | 0.945 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0 | C2|n45 | 5/200 | 0.975 | 0.000 [0.000, 0.434] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0 · mcar · β 0.3 | C2|n45 | 3/200 | 0.985 | 0.333 [0.061, 0.792] | 0.667 | 1.000 | 1.000 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.3 · none · β 0 | C2|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.085 | 0.960 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0.3 | C2|n45 | 200/200 | 0.000 | 0.555 [0.486, 0.622] | 0.680 | 0.960 | 0.920 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C2|n45 | 5/200 | 0.975 | 0.000 [0.000, 0.434] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C2|n45 | 7/200 | 0.965 | 0.429 [0.158, 0.750] | 0.571 | 0.857 | 0.857 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.6 · none · β 0 | C2|n45 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.085 | 0.965 | 0.910 | pass/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C2|n45 | 200/200 | 0.000 | 0.575 [0.506, 0.641] | 0.705 | 0.960 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C2|n45 | 13/200 | 0.935 | 0.077 [0.014, 0.333] | 0.154 | 0.923 | 0.846 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C2|n45 | 2/200 | 0.990 | 0.000 [0.000, 0.658] | 0.000 | 1.000 | 1.000 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0 · none · β 0 | C2|n45 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.090 | 0.935 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C2|n45 | 200/200 | 0.000 | 0.765 [0.702, 0.818] | 0.870 | 0.970 | 0.890 | n/a/n/a/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C2|n45 | 200/200 | 0.000 | 0.025 [0.011, 0.057] | 0.065 | 0.965 | 0.930 | pass/pass/inconclusive/pass |
| primary · 90d · φ 0 · mcar · β 0.3 | C2|n45 | 199/200 | 0.005 | 0.503 [0.434, 0.571] | 0.638 | 0.960 | 0.920 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0 | C2|n45 | 200/200 | 0.000 | 0.060 [0.035, 0.102] | 0.120 | 0.935 | 0.875 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C2|n45 | 200/200 | 0.000 | 0.775 [0.712, 0.827] | 0.865 | 0.945 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C2|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.095 | 0.960 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C2|n45 | 197/200 | 0.015 | 0.589 [0.519, 0.655] | 0.716 | 0.924 | 0.883 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C2|n45 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.070 | 0.965 | 0.920 | pass/pass/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C2|n45 | 200/200 | 0.000 | 0.765 [0.702, 0.818] | 0.855 | 0.940 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C2|n45 | 199/200 | 0.005 | 0.050 [0.028, 0.090] | 0.106 | 0.945 | 0.894 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C2|n45 | 200/200 | 0.000 | 0.495 [0.426, 0.564] | 0.645 | 0.945 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C2|n45 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.090 | 0.980 | 0.905 | pass/inconclusive/pass/inconclusive |
| primary · 120d · φ 0 · none · β 0.3 | C2|n45 | 200/200 | 0.000 | 0.840 [0.783, 0.884] | 0.910 | 0.955 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0 | C2|n45 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.110 | 0.935 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C2|n45 | 200/200 | 0.000 | 0.695 [0.628, 0.755] | 0.790 | 0.955 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C2|n45 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.105 | 0.940 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C2|n45 | 200/200 | 0.000 | 0.905 [0.856, 0.938] | 0.960 | 0.945 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C2|n45 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.110 | 0.955 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C2|n45 | 200/200 | 0.000 | 0.700 [0.633, 0.759] | 0.800 | 0.950 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0 | C2|n45 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.080 | 0.955 | 0.915 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C2|n45 | 200/200 | 0.000 | 0.880 [0.828, 0.918] | 0.920 | 0.940 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C2|n45 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.110 | 0.955 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C2|n45 | 200/200 | 0.000 | 0.700 [0.633, 0.759] | 0.780 | 0.950 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.3|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | C1@0.3|n60 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.080 | 0.960 | 0.915 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.3|n60 | 200/200 | 0.000 | 0.540 [0.471, 0.608] | 0.735 | 0.945 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.3|n60 | 49/200 | 0.755 | 0.000 [0.000, 0.073] | 0.082 | 1.000 | 0.898 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.3|n60 | 63/200 | 0.685 | 0.476 [0.358, 0.597] | 0.587 | 0.984 | 0.937 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.3|n60 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.095 | 0.960 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.3|n60 | 200/200 | 0.000 | 0.560 [0.491, 0.627] | 0.710 | 0.945 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.3|n60 | 45/200 | 0.775 | 0.044 [0.012, 0.148] | 0.156 | 0.956 | 0.844 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.3|n60 | 59/200 | 0.705 | 0.475 [0.353, 0.600] | 0.627 | 0.932 | 0.915 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.3|n60 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.080 | 0.965 | 0.915 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.3|n60 | 200/200 | 0.000 | 0.400 [0.335, 0.469] | 0.535 | 0.940 | 0.855 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.3|n60 | 54/200 | 0.730 | 0.037 [0.010, 0.125] | 0.111 | 0.963 | 0.870 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.3|n60 | 60/200 | 0.700 | 0.317 [0.213, 0.442] | 0.483 | 0.950 | 0.950 | n/a/n/a/not assessable/not assessable |
| primary · 120d · φ 0 · none · β 0 | C1@0.3|n60 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.050 | 0.970 | 0.950 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.3|n60 | 200/200 | 0.000 | 0.645 [0.577, 0.708] | 0.815 | 0.985 | 0.930 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.3|n60 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.110 | 0.940 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.3|n60 | 199/200 | 0.005 | 0.457 [0.390, 0.527] | 0.648 | 0.960 | 0.884 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.3|n60 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.105 | 0.940 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.3|n60 | 200/200 | 0.000 | 0.725 [0.659, 0.782] | 0.820 | 0.935 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.3|n60 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.085 | 0.940 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.3|n60 | 200/200 | 0.000 | 0.515 [0.446, 0.583] | 0.650 | 0.965 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.3|n60 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.130 | 0.935 | 0.870 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.3|n60 | 200/200 | 0.000 | 0.510 [0.441, 0.578] | 0.675 | 0.940 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.3|n60 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.115 | 0.950 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.3|n60 | 200/200 | 0.000 | 0.455 [0.387, 0.524] | 0.545 | 0.935 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.5|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | C1@0.5|n60 | 200/200 | 0.000 | 0.025 [0.011, 0.057] | 0.075 | 0.960 | 0.915 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.5|n60 | 200/200 | 0.000 | 0.510 [0.441, 0.578] | 0.670 | 0.950 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.5|n60 | 49/200 | 0.755 | 0.000 [0.000, 0.073] | 0.102 | 0.980 | 0.878 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.5|n60 | 63/200 | 0.685 | 0.444 [0.328, 0.567] | 0.587 | 0.984 | 0.921 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.5|n60 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.070 | 0.965 | 0.930 | inconclusive/pass/inconclusive/pass |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.5|n60 | 200/200 | 0.000 | 0.505 [0.436, 0.574] | 0.665 | 0.945 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.5|n60 | 45/200 | 0.775 | 0.044 [0.012, 0.148] | 0.111 | 0.956 | 0.889 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.5|n60 | 59/200 | 0.705 | 0.525 [0.400, 0.647] | 0.627 | 0.949 | 0.898 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.5|n60 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.080 | 0.965 | 0.915 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.5|n60 | 200/200 | 0.000 | 0.365 [0.301, 0.434] | 0.525 | 0.950 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.5|n60 | 54/200 | 0.730 | 0.056 [0.019, 0.151] | 0.093 | 0.944 | 0.907 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.5|n60 | 60/200 | 0.700 | 0.333 [0.227, 0.459] | 0.417 | 0.950 | 0.917 | n/a/n/a/not assessable/not assessable |
| primary · 120d · φ 0 · none · β 0 | C1@0.5|n60 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.045 | 0.985 | 0.950 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.5|n60 | 200/200 | 0.000 | 0.610 [0.541, 0.675] | 0.770 | 0.955 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.5|n60 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.110 | 0.945 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.5|n60 | 199/200 | 0.005 | 0.447 [0.380, 0.517] | 0.633 | 0.950 | 0.899 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.5|n60 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.100 | 0.950 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.5|n60 | 200/200 | 0.000 | 0.680 [0.612, 0.741] | 0.790 | 0.940 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.5|n60 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.090 | 0.935 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.5|n60 | 200/200 | 0.000 | 0.495 [0.426, 0.564] | 0.630 | 0.965 | 0.920 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.5|n60 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.105 | 0.950 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.5|n60 | 200/200 | 0.000 | 0.485 [0.417, 0.554] | 0.645 | 0.930 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.5|n60 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.105 | 0.945 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.5|n60 | 200/200 | 0.000 | 0.450 [0.383, 0.519] | 0.540 | 0.940 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.75|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | C1@0.75|n60 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.075 | 0.965 | 0.925 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.75|n60 | 200/200 | 0.000 | 0.515 [0.446, 0.583] | 0.680 | 0.945 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.75|n60 | 49/200 | 0.755 | 0.000 [0.000, 0.073] | 0.082 | 1.000 | 0.918 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.75|n60 | 63/200 | 0.685 | 0.429 [0.314, 0.551] | 0.556 | 0.968 | 0.937 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.75|n60 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.100 | 0.960 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.75|n60 | 200/200 | 0.000 | 0.480 [0.412, 0.549] | 0.670 | 0.935 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.75|n60 | 45/200 | 0.775 | 0.067 [0.023, 0.179] | 0.156 | 0.933 | 0.844 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.75|n60 | 59/200 | 0.705 | 0.508 [0.384, 0.632] | 0.576 | 0.966 | 0.898 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.75|n60 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.085 | 0.955 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.75|n60 | 200/200 | 0.000 | 0.380 [0.316, 0.449] | 0.530 | 0.945 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.75|n60 | 54/200 | 0.730 | 0.074 [0.029, 0.176] | 0.111 | 0.926 | 0.889 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.75|n60 | 60/200 | 0.700 | 0.233 [0.144, 0.354] | 0.433 | 0.950 | 0.933 | n/a/n/a/not assessable/not assessable |
| primary · 120d · φ 0 · none · β 0 | C1@0.75|n60 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.045 | 0.985 | 0.950 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.75|n60 | 200/200 | 0.000 | 0.585 [0.516, 0.651] | 0.755 | 0.960 | 0.925 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.75|n60 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.105 | 0.925 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.75|n60 | 199/200 | 0.005 | 0.432 [0.365, 0.502] | 0.608 | 0.960 | 0.899 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.75|n60 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.090 | 0.945 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.75|n60 | 200/200 | 0.000 | 0.680 [0.612, 0.741] | 0.780 | 0.940 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.75|n60 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.090 | 0.930 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.75|n60 | 200/200 | 0.000 | 0.495 [0.426, 0.564] | 0.610 | 0.975 | 0.945 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.75|n60 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.110 | 0.950 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.75|n60 | 200/200 | 0.000 | 0.495 [0.426, 0.564] | 0.625 | 0.925 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.75|n60 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.105 | 0.945 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.75|n60 | 200/200 | 0.000 | 0.425 [0.359, 0.494] | 0.530 | 0.955 | 0.870 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@1|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | C1@1|n60 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.075 | 0.965 | 0.920 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@1|n60 | 200/200 | 0.000 | 0.520 [0.451, 0.588] | 0.695 | 0.935 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C1@1|n60 | 49/200 | 0.755 | 0.000 [0.000, 0.073] | 0.082 | 1.000 | 0.898 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@1|n60 | 63/200 | 0.685 | 0.413 [0.300, 0.536] | 0.571 | 0.984 | 0.937 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0.3 · none · β 0 | C1@1|n60 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.100 | 0.955 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@1|n60 | 200/200 | 0.000 | 0.500 [0.431, 0.569] | 0.655 | 0.940 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@1|n60 | 45/200 | 0.775 | 0.044 [0.012, 0.148] | 0.156 | 0.956 | 0.822 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@1|n60 | 59/200 | 0.705 | 0.525 [0.400, 0.647] | 0.576 | 0.966 | 0.898 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0.6 · none · β 0 | C1@1|n60 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.095 | 0.960 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@1|n60 | 200/200 | 0.000 | 0.375 [0.311, 0.444] | 0.520 | 0.945 | 0.885 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@1|n60 | 54/200 | 0.730 | 0.074 [0.029, 0.176] | 0.111 | 0.926 | 0.889 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@1|n60 | 60/200 | 0.700 | 0.250 [0.158, 0.372] | 0.433 | 0.950 | 0.950 | n/a/n/a/not assessable/not assessable |
| primary · 120d · φ 0 · none · β 0 | C1@1|n60 | 200/200 | 0.000 | 0.020 [0.008, 0.050] | 0.040 | 0.975 | 0.955 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@1|n60 | 200/200 | 0.000 | 0.585 [0.516, 0.651] | 0.745 | 0.965 | 0.920 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0 | C1@1|n60 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.110 | 0.920 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@1|n60 | 199/200 | 0.005 | 0.427 [0.360, 0.497] | 0.618 | 0.955 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@1|n60 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.095 | 0.950 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@1|n60 | 200/200 | 0.000 | 0.680 [0.612, 0.741] | 0.780 | 0.940 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@1|n60 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.095 | 0.930 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@1|n60 | 200/200 | 0.000 | 0.470 [0.402, 0.539] | 0.620 | 0.965 | 0.940 | n/a/n/a/inconclusive/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@1|n60 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.115 | 0.945 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@1|n60 | 200/200 | 0.000 | 0.505 [0.436, 0.574] | 0.630 | 0.930 | 0.885 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@1|n60 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.100 | 0.945 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@1|n60 | 200/200 | 0.000 | 0.420 [0.354, 0.489] | 0.535 | 0.940 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C2|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | C2|n60 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.090 | 0.935 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C2|n60 | 200/200 | 0.000 | 0.765 [0.702, 0.818] | 0.870 | 0.970 | 0.890 | n/a/n/a/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C2|n60 | 49/200 | 0.755 | 0.020 [0.004, 0.107] | 0.041 | 0.980 | 0.959 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0 · mcar · β 0.3 | C2|n60 | 63/200 | 0.685 | 0.571 [0.449, 0.686] | 0.698 | 0.952 | 0.921 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0.3 · none · β 0 | C2|n60 | 200/200 | 0.000 | 0.060 [0.035, 0.102] | 0.120 | 0.935 | 0.875 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C2|n60 | 200/200 | 0.000 | 0.775 [0.712, 0.827] | 0.865 | 0.945 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C2|n60 | 45/200 | 0.775 | 0.067 [0.023, 0.179] | 0.178 | 0.911 | 0.822 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C2|n60 | 59/200 | 0.705 | 0.644 [0.517, 0.754] | 0.763 | 0.966 | 0.932 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0.6 · none · β 0 | C2|n60 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.070 | 0.965 | 0.920 | pass/pass/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C2|n60 | 200/200 | 0.000 | 0.765 [0.702, 0.818] | 0.855 | 0.940 | 0.915 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C2|n60 | 54/200 | 0.730 | 0.074 [0.029, 0.176] | 0.111 | 0.926 | 0.889 | not assessable/not assessable/not assessable/not assessable |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C2|n60 | 60/200 | 0.700 | 0.567 [0.441, 0.684] | 0.733 | 0.983 | 0.950 | n/a/n/a/not assessable/not assessable |
| primary · 120d · φ 0 · none · β 0 | C2|n60 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.090 | 0.980 | 0.905 | pass/inconclusive/pass/inconclusive |
| primary · 120d · φ 0 · none · β 0.3 | C2|n60 | 200/200 | 0.000 | 0.840 [0.783, 0.884] | 0.910 | 0.955 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0 | C2|n60 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.110 | 0.935 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C2|n60 | 199/200 | 0.005 | 0.693 [0.626, 0.753] | 0.789 | 0.955 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C2|n60 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.105 | 0.940 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C2|n60 | 200/200 | 0.000 | 0.905 [0.856, 0.938] | 0.960 | 0.945 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C2|n60 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.110 | 0.955 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C2|n60 | 200/200 | 0.000 | 0.700 [0.633, 0.759] | 0.800 | 0.950 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0 | C2|n60 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.080 | 0.955 | 0.915 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C2|n60 | 200/200 | 0.000 | 0.880 [0.828, 0.918] | 0.920 | 0.940 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C2|n60 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.110 | 0.955 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C2|n60 | 200/200 | 0.000 | 0.700 [0.633, 0.759] | 0.780 | 0.950 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | naive|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | naive|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | naive|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | naive|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | naive|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | naive|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | naive|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | naive|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | naive|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | naive|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | naive|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | naive|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | naive|n30 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.120 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.545 [0.476, 0.613] | 0.660 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | naive|n30 | 198/200 | 0.010 | 0.051 [0.028, 0.090] | 0.101 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | naive|n30 | 194/200 | 0.030 | 0.397 [0.331, 0.467] | 0.510 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | naive|n30 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.140 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.575 [0.506, 0.641] | 0.675 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | naive|n30 | 195/200 | 0.025 | 0.031 [0.014, 0.065] | 0.072 | – | – | inconclusive/pass/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | naive|n30 | 197/200 | 0.015 | 0.421 [0.355, 0.491] | 0.518 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | naive|n30 | 200/200 | 0.000 | 0.155 [0.111, 0.212] | 0.260 | – | – | fail/fail/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.540 [0.471, 0.608] | 0.605 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | naive|n30 | 198/200 | 0.010 | 0.096 [0.062, 0.145] | 0.172 | – | – | inconclusive/fail/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | naive|n30 | 199/200 | 0.005 | 0.412 [0.346, 0.481] | 0.508 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | naive|n30 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.730 [0.665, 0.787] | 0.830 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | naive|n30 | 200/200 | 0.000 | 0.020 [0.008, 0.050] | 0.085 | – | – | pass/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.445 [0.378, 0.514] | 0.595 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | naive|n30 | 200/200 | 0.000 | 0.075 [0.046, 0.120] | 0.135 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.735 [0.670, 0.791] | 0.830 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | naive|n30 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.090 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.560 [0.491, 0.627] | 0.650 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | naive|n30 | 200/200 | 0.000 | 0.135 [0.094, 0.189] | 0.245 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.675 [0.607, 0.736] | 0.765 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | naive|n30 | 200/200 | 0.000 | 0.125 [0.086, 0.178] | 0.225 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.490 [0.422, 0.559] | 0.580 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | naive|n30 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.045 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.835 [0.777, 0.880] | 0.920 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | naive|n30 | 200/200 | 0.000 | 0.060 [0.035, 0.102] | 0.115 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.625 [0.556, 0.689] | 0.750 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | naive|n30 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.150 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.860 [0.805, 0.901] | 0.915 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | naive|n30 | 200/200 | 0.000 | 0.080 [0.050, 0.126] | 0.130 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.690 [0.623, 0.750] | 0.775 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | naive|n30 | 200/200 | 0.000 | 0.200 [0.150, 0.261] | 0.280 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.820 [0.761, 0.867] | 0.875 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | naive|n30 | 200/200 | 0.000 | 0.120 [0.082, 0.172] | 0.200 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | naive|n30 | 200/200 | 0.000 | 0.610 [0.541, 0.675] | 0.725 | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | ess|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | ess|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | ess|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | ess|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | ess|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | ess|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | ess|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | ess|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | ess|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | ess|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | ess|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | ess|n30 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | ess|n30 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.115 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.520 [0.451, 0.588] | 0.645 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | ess|n30 | 198/200 | 0.010 | 0.030 [0.014, 0.065] | 0.081 | – | – | pass/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | ess|n30 | 194/200 | 0.030 | 0.366 [0.301, 0.436] | 0.479 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | ess|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.480 [0.412, 0.549] | 0.625 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | ess|n30 | 195/200 | 0.025 | 0.015 [0.005, 0.044] | 0.051 | – | – | pass/pass/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | ess|n30 | 197/200 | 0.015 | 0.325 [0.263, 0.393] | 0.477 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | ess|n30 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.105 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.350 [0.287, 0.418] | 0.465 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | ess|n30 | 198/200 | 0.010 | 0.020 [0.008, 0.051] | 0.056 | – | – | pass/pass/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | ess|n30 | 199/200 | 0.005 | 0.226 [0.174, 0.289] | 0.357 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | ess|n30 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.085 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.715 [0.649, 0.773] | 0.810 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | ess|n30 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.065 | – | – | pass/pass/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.390 [0.325, 0.459] | 0.550 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | ess|n30 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.105 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.705 [0.638, 0.764] | 0.790 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | ess|n30 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.070 | – | – | inconclusive/pass/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.505 [0.436, 0.574] | 0.580 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | ess|n30 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.075 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.470 [0.402, 0.539] | 0.580 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | ess|n30 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.300 [0.241, 0.367] | 0.425 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | ess|n30 | 200/200 | 0.000 | 0.025 [0.011, 0.057] | 0.045 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.830 [0.772, 0.876] | 0.900 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | ess|n30 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.595 [0.526, 0.661] | 0.730 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | ess|n30 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.115 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.830 [0.772, 0.876] | 0.900 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | ess|n30 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.625 [0.556, 0.689] | 0.740 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | ess|n30 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.130 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.630 [0.561, 0.694] | 0.755 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | ess|n30 | 200/200 | 0.000 | 0.020 [0.008, 0.050] | 0.045 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | ess|n30 | 200/200 | 0.000 | 0.405 [0.339, 0.474] | 0.535 | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | naive|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | naive|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | naive|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | naive|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | naive|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | naive|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | naive|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | naive|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | naive|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | naive|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | naive|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | naive|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | naive|n45 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.120 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | naive|n45 | 200/200 | 0.000 | 0.545 [0.476, 0.613] | 0.660 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | naive|n45 | 5/200 | 0.975 | 0.000 [0.000, 0.434] | 0.000 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | naive|n45 | 3/200 | 0.985 | 0.333 [0.061, 0.792] | 0.667 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | naive|n45 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.140 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | naive|n45 | 200/200 | 0.000 | 0.575 [0.506, 0.641] | 0.675 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | naive|n45 | 5/200 | 0.975 | 0.000 [0.000, 0.434] | 0.000 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | naive|n45 | 7/200 | 0.965 | 0.429 [0.158, 0.750] | 0.571 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | naive|n45 | 200/200 | 0.000 | 0.155 [0.111, 0.212] | 0.260 | – | – | fail/fail/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | naive|n45 | 200/200 | 0.000 | 0.540 [0.471, 0.608] | 0.605 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | naive|n45 | 13/200 | 0.935 | 0.385 [0.177, 0.645] | 0.385 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | naive|n45 | 2/200 | 0.990 | 0.000 [0.000, 0.658] | 0.000 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | naive|n45 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | naive|n45 | 200/200 | 0.000 | 0.730 [0.665, 0.787] | 0.830 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | naive|n45 | 200/200 | 0.000 | 0.020 [0.008, 0.050] | 0.085 | – | – | pass/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | naive|n45 | 199/200 | 0.005 | 0.447 [0.380, 0.517] | 0.598 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | naive|n45 | 200/200 | 0.000 | 0.075 [0.046, 0.120] | 0.135 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | naive|n45 | 200/200 | 0.000 | 0.735 [0.670, 0.791] | 0.830 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | naive|n45 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.090 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | naive|n45 | 197/200 | 0.015 | 0.569 [0.499, 0.636] | 0.660 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | naive|n45 | 200/200 | 0.000 | 0.135 [0.094, 0.189] | 0.245 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | naive|n45 | 200/200 | 0.000 | 0.675 [0.607, 0.736] | 0.765 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | naive|n45 | 199/200 | 0.005 | 0.121 [0.082, 0.173] | 0.221 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | naive|n45 | 200/200 | 0.000 | 0.490 [0.422, 0.559] | 0.580 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | naive|n45 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.045 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | naive|n45 | 200/200 | 0.000 | 0.835 [0.777, 0.880] | 0.920 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | naive|n45 | 200/200 | 0.000 | 0.060 [0.035, 0.102] | 0.115 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | naive|n45 | 200/200 | 0.000 | 0.625 [0.556, 0.689] | 0.750 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | naive|n45 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.150 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | naive|n45 | 200/200 | 0.000 | 0.860 [0.805, 0.901] | 0.915 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | naive|n45 | 200/200 | 0.000 | 0.080 [0.050, 0.126] | 0.130 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | naive|n45 | 200/200 | 0.000 | 0.690 [0.623, 0.750] | 0.775 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | naive|n45 | 200/200 | 0.000 | 0.200 [0.150, 0.261] | 0.280 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | naive|n45 | 200/200 | 0.000 | 0.820 [0.761, 0.867] | 0.875 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | naive|n45 | 200/200 | 0.000 | 0.120 [0.082, 0.172] | 0.200 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | naive|n45 | 200/200 | 0.000 | 0.610 [0.541, 0.675] | 0.725 | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | ess|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | ess|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | ess|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | ess|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | ess|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | ess|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | ess|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | ess|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | ess|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | ess|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | ess|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | ess|n45 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | ess|n45 | 200/200 | 0.000 | 0.065 [0.038, 0.108] | 0.115 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | ess|n45 | 200/200 | 0.000 | 0.520 [0.451, 0.588] | 0.645 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | ess|n45 | 5/200 | 0.975 | 0.000 [0.000, 0.434] | 0.000 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | ess|n45 | 3/200 | 0.985 | 0.333 [0.061, 0.792] | 0.333 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | ess|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | ess|n45 | 200/200 | 0.000 | 0.480 [0.412, 0.549] | 0.625 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | ess|n45 | 5/200 | 0.975 | 0.000 [0.000, 0.434] | 0.000 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | ess|n45 | 7/200 | 0.965 | 0.429 [0.158, 0.750] | 0.571 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | ess|n45 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.105 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | ess|n45 | 200/200 | 0.000 | 0.350 [0.287, 0.418] | 0.465 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | ess|n45 | 13/200 | 0.935 | 0.077 [0.014, 0.333] | 0.154 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | ess|n45 | 2/200 | 0.990 | 0.000 [0.000, 0.658] | 0.000 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | ess|n45 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.085 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | ess|n45 | 200/200 | 0.000 | 0.715 [0.649, 0.773] | 0.810 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | ess|n45 | 200/200 | 0.000 | 0.015 [0.005, 0.043] | 0.065 | – | – | pass/pass/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | ess|n45 | 199/200 | 0.005 | 0.392 [0.327, 0.461] | 0.553 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | ess|n45 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.105 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | ess|n45 | 200/200 | 0.000 | 0.705 [0.638, 0.764] | 0.790 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | ess|n45 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.070 | – | – | inconclusive/pass/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | ess|n45 | 197/200 | 0.015 | 0.513 [0.443, 0.582] | 0.589 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | ess|n45 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.075 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | ess|n45 | 200/200 | 0.000 | 0.470 [0.402, 0.539] | 0.580 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | ess|n45 | 199/200 | 0.005 | 0.055 [0.031, 0.096] | 0.101 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | ess|n45 | 200/200 | 0.000 | 0.300 [0.241, 0.367] | 0.425 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | ess|n45 | 200/200 | 0.000 | 0.025 [0.011, 0.057] | 0.045 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | ess|n45 | 200/200 | 0.000 | 0.830 [0.772, 0.876] | 0.900 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | ess|n45 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | ess|n45 | 200/200 | 0.000 | 0.595 [0.526, 0.661] | 0.730 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | ess|n45 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.115 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | ess|n45 | 200/200 | 0.000 | 0.830 [0.772, 0.876] | 0.900 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | ess|n45 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | ess|n45 | 200/200 | 0.000 | 0.625 [0.556, 0.689] | 0.740 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | ess|n45 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.130 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | ess|n45 | 200/200 | 0.000 | 0.630 [0.561, 0.694] | 0.755 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | ess|n45 | 200/200 | 0.000 | 0.020 [0.008, 0.050] | 0.045 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | ess|n45 | 200/200 | 0.000 | 0.405 [0.339, 0.474] | 0.535 | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | naive|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | naive|n60 | 200/200 | 0.000 | 0.040 [0.020, 0.077] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | naive|n60 | 200/200 | 0.000 | 0.730 [0.665, 0.787] | 0.830 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | naive|n60 | 49/200 | 0.755 | 0.000 [0.000, 0.073] | 0.102 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | naive|n60 | 63/200 | 0.685 | 0.540 [0.418, 0.657] | 0.683 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | naive|n60 | 200/200 | 0.000 | 0.075 [0.046, 0.120] | 0.135 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | naive|n60 | 200/200 | 0.000 | 0.735 [0.670, 0.791] | 0.830 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | naive|n60 | 45/200 | 0.775 | 0.111 [0.048, 0.235] | 0.156 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | naive|n60 | 59/200 | 0.705 | 0.627 [0.500, 0.739] | 0.712 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | naive|n60 | 200/200 | 0.000 | 0.135 [0.094, 0.189] | 0.245 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | naive|n60 | 200/200 | 0.000 | 0.675 [0.607, 0.736] | 0.765 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | naive|n60 | 54/200 | 0.730 | 0.093 [0.040, 0.199] | 0.204 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | naive|n60 | 60/200 | 0.700 | 0.533 [0.409, 0.654] | 0.617 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | naive|n60 | 200/200 | 0.000 | 0.030 [0.014, 0.064] | 0.045 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | naive|n60 | 200/200 | 0.000 | 0.835 [0.777, 0.880] | 0.920 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | naive|n60 | 200/200 | 0.000 | 0.060 [0.035, 0.102] | 0.115 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | naive|n60 | 199/200 | 0.005 | 0.623 [0.554, 0.688] | 0.749 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | naive|n60 | 200/200 | 0.000 | 0.070 [0.042, 0.114] | 0.150 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | naive|n60 | 200/200 | 0.000 | 0.860 [0.805, 0.901] | 0.915 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | naive|n60 | 200/200 | 0.000 | 0.080 [0.050, 0.126] | 0.130 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | naive|n60 | 200/200 | 0.000 | 0.690 [0.623, 0.750] | 0.775 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | naive|n60 | 200/200 | 0.000 | 0.200 [0.150, 0.261] | 0.280 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | naive|n60 | 200/200 | 0.000 | 0.820 [0.761, 0.867] | 0.875 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | naive|n60 | 200/200 | 0.000 | 0.120 [0.082, 0.172] | 0.200 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | naive|n60 | 200/200 | 0.000 | 0.610 [0.541, 0.675] | 0.725 | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | ess|n60 | 0/200 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | ess|n60 | 200/200 | 0.000 | 0.035 [0.017, 0.070] | 0.085 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | ess|n60 | 200/200 | 0.000 | 0.715 [0.649, 0.773] | 0.810 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | ess|n60 | 49/200 | 0.755 | 0.000 [0.000, 0.073] | 0.061 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | ess|n60 | 63/200 | 0.685 | 0.492 [0.373, 0.612] | 0.651 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | ess|n60 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.105 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | ess|n60 | 200/200 | 0.000 | 0.705 [0.638, 0.764] | 0.790 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | ess|n60 | 45/200 | 0.775 | 0.111 [0.048, 0.235] | 0.133 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | ess|n60 | 59/200 | 0.705 | 0.576 [0.449, 0.694] | 0.661 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | ess|n60 | 200/200 | 0.000 | 0.045 [0.024, 0.083] | 0.075 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | ess|n60 | 200/200 | 0.000 | 0.470 [0.402, 0.539] | 0.580 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | ess|n60 | 54/200 | 0.730 | 0.056 [0.019, 0.151] | 0.093 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | ess|n60 | 60/200 | 0.700 | 0.317 [0.213, 0.442] | 0.450 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | ess|n60 | 200/200 | 0.000 | 0.025 [0.011, 0.057] | 0.045 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | ess|n60 | 200/200 | 0.000 | 0.830 [0.772, 0.876] | 0.900 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | ess|n60 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | ess|n60 | 199/200 | 0.005 | 0.593 [0.524, 0.659] | 0.729 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | ess|n60 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.115 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | ess|n60 | 200/200 | 0.000 | 0.830 [0.772, 0.876] | 0.900 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | ess|n60 | 200/200 | 0.000 | 0.055 [0.031, 0.096] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | ess|n60 | 200/200 | 0.000 | 0.625 [0.556, 0.689] | 0.740 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | ess|n60 | 200/200 | 0.000 | 0.050 [0.027, 0.090] | 0.130 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | ess|n60 | 200/200 | 0.000 | 0.630 [0.561, 0.694] | 0.755 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | ess|n60 | 200/200 | 0.000 | 0.020 [0.008, 0.050] | 0.045 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | ess|n60 | 200/200 | 0.000 | 0.405 [0.339, 0.474] | 0.535 | – | – | n/a/n/a/n/a/n/a |

## Stage B: development, full output (seeds `dev21|…`; primary 600, stress 400 replications)

Screening survivors: C1@0.3, C1@0.5, C1@0.75, C1@1, C2.

**Selected:** C1 b = 0.75, minimum 30; C2 minimum 30.

### Q1–Q4 per setting (development results)

| Setting | Q1–Q4 | assessable share | reasons |
|---|---|---|---|
| C1@0.3|n30 | not met | 1.000 | Q1: 1 failing cell(s): 60d · φ 0.6 · none · β 0.3 |
| C1@0.5|n30 | not met | 1.000 | Q1: 1 failing cell(s): 60d · φ 0.6 · none · β 0.3 |
| C1@0.75|n30 | all met | 1.000 | – |
| C1@1|n30 | all met | 1.000 | – |
| C2|n30 | all met | 1.000 | – |
| C1@0.3|n45 | not met | 0.833 | Q1: 1 failing cell(s): 60d · φ 0.6 · none · β 0.3 |
| C1@0.5|n45 | not met | 0.833 | Q1: 1 failing cell(s): 60d · φ 0.6 · none · β 0.3 |
| C1@0.75|n45 | all met | 0.833 | – |
| C1@1|n45 | all met | 0.833 | – |
| C2|n45 | all met | 0.833 | – |
| C1@0.3|n60 | all met | 0.667 | – |
| C1@0.5|n60 | all met | 0.667 | – |
| C1@0.75|n60 | all met | 0.667 | – |
| C1@1|n60 | all met | 0.667 | – |
| C2|n60 | all met | 0.667 | – |

### Primary and stress cells, all settings

| Cell | Method | m/reps | refusal | rej .05 [Wilson 95%] | rej .10 | cov 95 | cov 90 | verdicts .05/.10/95/90 |
|---|---|---|---|---|---|---|---|---|
| primary · 30d · φ 0 · none · β 0 | C1@0.3|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.3|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.3|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.3|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.3|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.3|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.3|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.3|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.3|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.3|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.3|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.3|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.083 | 0.962 | 0.912 | pass/pass/pass/pass |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.408 [0.370, 0.448] | 0.572 | 0.963 | 0.922 | n/a/n/a/pass/pass |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.3|n30 | 597/600 | 0.005 | 0.045 [0.031, 0.065] | 0.089 | 0.951 | 0.910 | inconclusive/pass/pass/pass |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.3|n30 | 585/600 | 0.025 | 0.320 [0.283, 0.359] | 0.431 | 0.930 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.090 | 0.953 | 0.905 | pass/pass/pass/inconclusive |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.363 [0.326, 0.403] | 0.515 | 0.948 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.3|n30 | 589/600 | 0.018 | 0.042 [0.029, 0.062] | 0.075 | 0.956 | 0.922 | pass/pass/pass/pass |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.3|n30 | 589/600 | 0.018 | 0.270 [0.236, 0.307] | 0.402 | 0.935 | 0.888 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.078 [0.059, 0.103] | 0.138 | 0.915 | 0.855 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.327 [0.290, 0.365] | 0.432 | 0.913 | 0.852 | n/a/n/a/inconclusive/fail |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.3|n30 | 594/600 | 0.010 | 0.069 [0.051, 0.092] | 0.121 | 0.926 | 0.879 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.3|n30 | 593/600 | 0.012 | 0.272 [0.237, 0.309] | 0.378 | 0.927 | 0.867 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.047 [0.032, 0.067] | 0.098 | 0.948 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.618 [0.579, 0.656] | 0.770 | 0.970 | 0.907 | n/a/n/a/pass/pass |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.035 [0.023, 0.053] | 0.090 | 0.960 | 0.907 | pass/pass/pass/pass |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.383 [0.345, 0.423] | 0.525 | 0.957 | 0.913 | n/a/n/a/pass/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.057 [0.041, 0.078] | 0.095 | 0.940 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.543 [0.503, 0.583] | 0.693 | 0.952 | 0.900 | n/a/n/a/pass/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.082 | 0.955 | 0.912 | pass/pass/pass/pass |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.407 [0.368, 0.446] | 0.547 | 0.932 | 0.883 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.045 [0.031, 0.065] | 0.107 | 0.950 | 0.883 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.405 [0.366, 0.445] | 0.533 | 0.930 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.075 [0.057, 0.099] | 0.120 | 0.923 | 0.877 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.345 [0.308, 0.384] | 0.473 | 0.950 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.085 | 0.953 | 0.913 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.675 [0.637, 0.711] | 0.823 | 0.962 | 0.923 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.053 [0.038, 0.074] | 0.118 | 0.942 | 0.882 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.490 [0.450, 0.530] | 0.628 | 0.952 | 0.890 | n/a/n/a/pass/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.083 | 0.957 | 0.915 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.673 [0.635, 0.710] | 0.788 | 0.948 | 0.910 | n/a/n/a/inconclusive/pass |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.048 [0.034, 0.069] | 0.087 | 0.948 | 0.908 | inconclusive/pass/inconclusive/pass |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.497 [0.457, 0.537] | 0.645 | 0.963 | 0.918 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.048 [0.034, 0.069] | 0.097 | 0.947 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.488 [0.449, 0.528] | 0.643 | 0.937 | 0.897 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.3|n30 | 600/600 | 0.000 | 0.068 [0.051, 0.091] | 0.110 | 0.932 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.3|n30 | 600/600 | 0.000 | 0.397 [0.358, 0.436] | 0.525 | 0.943 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C1@0.3|n30 | 400/400 | 0.000 | 0.092 [0.068, 0.125] | 0.150 | 0.907 | 0.850 | fail/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0.3 | C1@0.3|n30 | 400/400 | 0.000 | 0.292 [0.250, 0.339] | 0.388 | 0.900 | 0.865 | n/a/n/a/fail/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C1@0.3|n30 | 400/400 | 0.000 | 0.080 [0.057, 0.111] | 0.125 | 0.917 | 0.865 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C1@0.3|n30 | 400/400 | 0.000 | 0.268 [0.226, 0.313] | 0.385 | 0.922 | 0.863 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C1@0.3|n30 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.077 | 0.945 | 0.917 | inconclusive/pass/inconclusive/pass |
| stress · 90d · φ 0.3 · none · β 0 · trend | C1@0.3|n30 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.100 | – | – | pass/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C1@0.3|n30 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.120 | 0.955 | 0.877 | pass/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C1@0.3|n30 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.090 | 0.945 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.3|n30 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.107 | 0.945 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · informative · β 0 | C1@0.3|n30 | 400/400 | 0.000 | 0.068 [0.047, 0.096] | 0.107 | 0.925 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · trend | C1@0.3|n30 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.107 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C1@0.3|n30 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.095 | 0.955 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C1@0.3|n30 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.098 | 0.932 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.3|n30 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.100 | 0.950 | 0.900 | pass/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0 | C1@0.3|n30 | 400/400 | 0.000 | 0.072 [0.051, 0.102] | 0.113 | 0.920 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C1@0.3|n30 | 400/400 | 0.000 | 0.302 [0.260, 0.349] | 0.417 | 0.920 | 0.873 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0 | C1@0.3|n30 | 400/400 | 0.000 | 0.087 [0.064, 0.119] | 0.138 | 0.912 | 0.860 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C1@0.3|n30 | 400/400 | 0.000 | 0.247 [0.208, 0.292] | 0.375 | 0.935 | 0.887 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C1@0.3|n30 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.102 | 0.943 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · trend | C1@0.3|n30 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.090 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C1@0.3|n30 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.090 | 0.953 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C1@0.3|n30 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.098 | 0.940 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.3|n30 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.107 | 0.935 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C1@0.3|n30 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.100 | 0.955 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · trend | C1@0.3|n30 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.107 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C1@0.3|n30 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.102 | 0.955 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C1@0.3|n30 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.107 | 0.932 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.3|n30 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.102 | 0.948 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.5|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.5|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.5|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.5|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.5|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.5|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.5|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.5|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.5|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.5|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.5|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.5|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.035 [0.023, 0.053] | 0.085 | 0.957 | 0.910 | pass/pass/pass/pass |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.405 [0.366, 0.445] | 0.545 | 0.965 | 0.920 | n/a/n/a/pass/pass |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.5|n30 | 597/600 | 0.005 | 0.042 [0.029, 0.061] | 0.090 | 0.953 | 0.899 | pass/pass/pass/inconclusive |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.5|n30 | 585/600 | 0.025 | 0.296 [0.260, 0.334] | 0.412 | 0.935 | 0.882 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.080 | 0.957 | 0.918 | pass/pass/pass/pass |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.338 [0.302, 0.377] | 0.493 | 0.945 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.5|n30 | 589/600 | 0.018 | 0.036 [0.023, 0.054] | 0.075 | 0.961 | 0.924 | pass/pass/pass/pass |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.5|n30 | 589/600 | 0.018 | 0.250 [0.216, 0.286] | 0.372 | 0.939 | 0.886 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.078 [0.059, 0.103] | 0.140 | 0.918 | 0.858 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.318 [0.282, 0.357] | 0.415 | 0.913 | 0.853 | n/a/n/a/inconclusive/fail |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.5|n30 | 594/600 | 0.010 | 0.062 [0.046, 0.085] | 0.121 | 0.929 | 0.875 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.5|n30 | 593/600 | 0.012 | 0.266 [0.232, 0.303] | 0.378 | 0.934 | 0.862 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.043 [0.030, 0.063] | 0.102 | 0.948 | 0.893 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.568 [0.528, 0.607] | 0.728 | 0.960 | 0.913 | n/a/n/a/pass/pass |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.090 | 0.958 | 0.905 | pass/pass/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.350 [0.313, 0.389] | 0.503 | 0.957 | 0.907 | n/a/n/a/pass/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.087 | 0.945 | 0.913 | inconclusive/pass/inconclusive/pass |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.503 [0.463, 0.543] | 0.635 | 0.950 | 0.902 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.080 | 0.957 | 0.920 | pass/pass/pass/pass |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.402 [0.363, 0.441] | 0.542 | 0.933 | 0.885 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.045 [0.031, 0.065] | 0.108 | 0.948 | 0.887 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.372 [0.334, 0.411] | 0.527 | 0.942 | 0.887 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.072 [0.054, 0.095] | 0.107 | 0.927 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.310 [0.274, 0.348] | 0.452 | 0.942 | 0.885 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.033 [0.022, 0.051] | 0.078 | 0.958 | 0.918 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.647 [0.608, 0.684] | 0.797 | 0.958 | 0.912 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.113 | 0.942 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.472 [0.432, 0.512] | 0.615 | 0.948 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.073 | 0.958 | 0.925 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.630 [0.591, 0.668] | 0.757 | 0.958 | 0.908 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.088 | 0.945 | 0.910 | inconclusive/pass/inconclusive/pass |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.470 [0.430, 0.510] | 0.613 | 0.962 | 0.922 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.037 [0.024, 0.055] | 0.090 | 0.960 | 0.907 | pass/pass/pass/pass |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.465 [0.425, 0.505] | 0.622 | 0.942 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.5|n30 | 600/600 | 0.000 | 0.062 [0.045, 0.084] | 0.113 | 0.930 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.5|n30 | 600/600 | 0.000 | 0.365 [0.327, 0.404] | 0.502 | 0.945 | 0.897 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C1@0.5|n30 | 400/400 | 0.000 | 0.095 [0.070, 0.128] | 0.152 | 0.905 | 0.848 | fail/fail/inconclusive/fail |
| stress · 90d · φ 0.8 · none · β 0.3 | C1@0.5|n30 | 400/400 | 0.000 | 0.278 [0.236, 0.323] | 0.365 | 0.912 | 0.860 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C1@0.5|n30 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.128 | 0.930 | 0.868 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C1@0.5|n30 | 400/400 | 0.000 | 0.242 [0.203, 0.287] | 0.365 | 0.925 | 0.870 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C1@0.5|n30 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.083 | 0.963 | 0.912 | pass/pass/pass/pass |
| stress · 90d · φ 0.3 · none · β 0 · trend | C1@0.5|n30 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C1@0.5|n30 | 400/400 | 0.000 | 0.030 [0.017, 0.052] | 0.100 | 0.968 | 0.892 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C1@0.5|n30 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.077 | 0.953 | 0.920 | inconclusive/pass/inconclusive/pass |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.5|n30 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.113 | 0.935 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · informative · β 0 | C1@0.5|n30 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.113 | 0.932 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · trend | C1@0.5|n30 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.115 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C1@0.5|n30 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.107 | 0.960 | 0.890 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C1@0.5|n30 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.110 | 0.938 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.5|n30 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.100 | 0.948 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0 | C1@0.5|n30 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.107 | 0.932 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C1@0.5|n30 | 400/400 | 0.000 | 0.290 [0.248, 0.336] | 0.405 | 0.920 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0 | C1@0.5|n30 | 400/400 | 0.000 | 0.072 [0.051, 0.102] | 0.117 | 0.922 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C1@0.5|n30 | 400/400 | 0.000 | 0.242 [0.203, 0.287] | 0.352 | 0.940 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C1@0.5|n30 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.098 | 0.955 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · trend | C1@0.5|n30 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.095 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C1@0.5|n30 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.098 | 0.948 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C1@0.5|n30 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.095 | 0.935 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.5|n30 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.092 | 0.938 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C1@0.5|n30 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.095 | 0.955 | 0.895 | pass/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · trend | C1@0.5|n30 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C1@0.5|n30 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.102 | 0.953 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C1@0.5|n30 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.102 | 0.940 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.5|n30 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.090 | 0.950 | 0.907 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.75|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.75|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.75|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.75|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.75|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.75|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.75|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.75|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.75|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.75|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.75|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.75|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.043 [0.030, 0.063] | 0.092 | 0.957 | 0.908 | pass/pass/pass/pass |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.407 [0.368, 0.446] | 0.527 | 0.960 | 0.918 | n/a/n/a/pass/pass |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.75|n30 | 597/600 | 0.005 | 0.042 [0.029, 0.061] | 0.085 | 0.953 | 0.911 | pass/pass/pass/pass |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.75|n30 | 585/600 | 0.025 | 0.287 [0.252, 0.325] | 0.405 | 0.930 | 0.887 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.043 [0.030, 0.063] | 0.085 | 0.950 | 0.908 | pass/pass/inconclusive/pass |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.345 [0.308, 0.384] | 0.490 | 0.942 | 0.908 | n/a/n/a/inconclusive/pass |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.75|n30 | 589/600 | 0.018 | 0.036 [0.023, 0.054] | 0.085 | 0.963 | 0.915 | pass/pass/pass/pass |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.75|n30 | 589/600 | 0.018 | 0.241 [0.208, 0.277] | 0.370 | 0.944 | 0.888 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.072 [0.054, 0.095] | 0.133 | 0.923 | 0.863 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.313 [0.278, 0.352] | 0.405 | 0.913 | 0.862 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.75|n30 | 594/600 | 0.010 | 0.061 [0.044, 0.083] | 0.111 | 0.933 | 0.886 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.75|n30 | 593/600 | 0.012 | 0.272 [0.237, 0.309] | 0.369 | 0.927 | 0.860 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.098 | 0.957 | 0.900 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.572 [0.532, 0.611] | 0.723 | 0.963 | 0.920 | n/a/n/a/pass/pass |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.087 | 0.957 | 0.913 | pass/pass/pass/pass |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.345 [0.308, 0.384] | 0.495 | 0.952 | 0.910 | n/a/n/a/pass/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.057 [0.041, 0.078] | 0.098 | 0.942 | 0.898 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.487 [0.447, 0.527] | 0.645 | 0.948 | 0.903 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.080 | 0.955 | 0.915 | pass/pass/pass/pass |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.407 [0.368, 0.446] | 0.522 | 0.933 | 0.888 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.117 | 0.942 | 0.877 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.375 [0.337, 0.414] | 0.525 | 0.940 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.072 [0.054, 0.095] | 0.107 | 0.923 | 0.893 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.303 [0.268, 0.341] | 0.443 | 0.943 | 0.888 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.033 [0.022, 0.051] | 0.075 | 0.960 | 0.923 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.632 [0.592, 0.669] | 0.778 | 0.957 | 0.920 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.060 [0.044, 0.082] | 0.110 | 0.935 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.450 [0.411, 0.490] | 0.600 | 0.955 | 0.902 | n/a/n/a/pass/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.070 | 0.957 | 0.923 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.615 [0.575, 0.653] | 0.743 | 0.957 | 0.917 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.093 | 0.950 | 0.903 | inconclusive/pass/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.457 [0.417, 0.497] | 0.607 | 0.963 | 0.930 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.098 | 0.955 | 0.895 | pass/inconclusive/pass/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.468 [0.429, 0.508] | 0.605 | 0.940 | 0.910 | n/a/n/a/inconclusive/pass |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.75|n30 | 600/600 | 0.000 | 0.060 [0.044, 0.082] | 0.113 | 0.937 | 0.883 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.75|n30 | 600/600 | 0.000 | 0.360 [0.323, 0.399] | 0.487 | 0.950 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C1@0.75|n30 | 400/400 | 0.000 | 0.092 [0.068, 0.125] | 0.150 | 0.907 | 0.850 | fail/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0.3 | C1@0.75|n30 | 400/400 | 0.000 | 0.273 [0.231, 0.318] | 0.362 | 0.912 | 0.863 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C1@0.75|n30 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.133 | 0.930 | 0.860 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C1@0.75|n30 | 400/400 | 0.000 | 0.273 [0.231, 0.318] | 0.362 | 0.927 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C1@0.75|n30 | 400/400 | 0.000 | 0.035 [0.021, 0.058] | 0.072 | 0.960 | 0.925 | pass/pass/pass/pass |
| stress · 90d · φ 0.3 · none · β 0 · trend | C1@0.75|n30 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C1@0.75|n30 | 400/400 | 0.000 | 0.030 [0.017, 0.052] | 0.105 | 0.963 | 0.895 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C1@0.75|n30 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.083 | 0.953 | 0.917 | inconclusive/pass/inconclusive/pass |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.75|n30 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.105 | 0.953 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · informative · β 0 | C1@0.75|n30 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.110 | 0.935 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · trend | C1@0.75|n30 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.102 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C1@0.75|n30 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.107 | 0.945 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C1@0.75|n30 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.117 | 0.932 | 0.877 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.75|n30 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.087 | 0.945 | 0.910 | inconclusive/pass/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0 | C1@0.75|n30 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.110 | 0.938 | 0.882 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C1@0.75|n30 | 400/400 | 0.000 | 0.273 [0.231, 0.318] | 0.403 | 0.917 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0 | C1@0.75|n30 | 400/400 | 0.000 | 0.077 [0.055, 0.108] | 0.110 | 0.922 | 0.882 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C1@0.75|n30 | 400/400 | 0.000 | 0.223 [0.184, 0.266] | 0.362 | 0.943 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C1@0.75|n30 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.098 | 0.955 | 0.902 | pass/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · trend | C1@0.75|n30 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C1@0.75|n30 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.098 | 0.945 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C1@0.75|n30 | 400/400 | 0.000 | 0.068 [0.047, 0.096] | 0.092 | 0.927 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.75|n30 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.100 | 0.938 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C1@0.75|n30 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.092 | 0.963 | 0.897 | pass/inconclusive/pass/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · trend | C1@0.75|n30 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.092 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C1@0.75|n30 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.092 | 0.943 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C1@0.75|n30 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.107 | 0.938 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.75|n30 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.092 | 0.955 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@1|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@1|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@1|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@1|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@1|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@1|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@1|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@1|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@1|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@1|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@1|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@1|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.037 [0.024, 0.055] | 0.092 | 0.957 | 0.908 | pass/pass/pass/pass |
| primary · 60d · φ 0 · none · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.407 [0.368, 0.446] | 0.528 | 0.958 | 0.922 | n/a/n/a/pass/pass |
| primary · 60d · φ 0 · mcar · β 0 | C1@1|n30 | 597/600 | 0.005 | 0.044 [0.030, 0.063] | 0.094 | 0.953 | 0.905 | pass/pass/pass/inconclusive |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@1|n30 | 585/600 | 0.025 | 0.277 [0.242, 0.315] | 0.410 | 0.935 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.045 [0.031, 0.065] | 0.083 | 0.952 | 0.913 | pass/pass/pass/pass |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.348 [0.311, 0.387] | 0.490 | 0.942 | 0.912 | n/a/n/a/inconclusive/pass |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@1|n30 | 589/600 | 0.018 | 0.041 [0.028, 0.060] | 0.078 | 0.959 | 0.919 | pass/pass/pass/pass |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@1|n30 | 589/600 | 0.018 | 0.250 [0.216, 0.286] | 0.367 | 0.942 | 0.891 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.065 [0.048, 0.088] | 0.135 | 0.923 | 0.863 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.317 [0.281, 0.355] | 0.398 | 0.917 | 0.865 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@1|n30 | 594/600 | 0.010 | 0.061 [0.044, 0.083] | 0.113 | 0.936 | 0.884 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@1|n30 | 593/600 | 0.012 | 0.263 [0.229, 0.300] | 0.374 | 0.921 | 0.858 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.102 | 0.960 | 0.890 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.573 [0.533, 0.612] | 0.725 | 0.960 | 0.917 | n/a/n/a/pass/pass |
| primary · 90d · φ 0 · mcar · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.088 | 0.958 | 0.903 | pass/pass/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.348 [0.311, 0.387] | 0.500 | 0.957 | 0.907 | n/a/n/a/pass/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.055 [0.039, 0.076] | 0.097 | 0.942 | 0.903 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.495 [0.455, 0.535] | 0.637 | 0.948 | 0.908 | n/a/n/a/inconclusive/pass |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.088 | 0.958 | 0.907 | pass/pass/pass/pass |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.405 [0.366, 0.445] | 0.518 | 0.932 | 0.892 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.122 | 0.947 | 0.872 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.380 [0.342, 0.419] | 0.523 | 0.942 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.073 [0.055, 0.097] | 0.108 | 0.927 | 0.888 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.315 [0.279, 0.353] | 0.443 | 0.947 | 0.888 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.072 | 0.955 | 0.925 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.630 [0.591, 0.668] | 0.782 | 0.958 | 0.915 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.062 [0.045, 0.084] | 0.112 | 0.928 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.448 [0.409, 0.488] | 0.603 | 0.953 | 0.897 | n/a/n/a/pass/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.075 | 0.960 | 0.922 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.607 [0.567, 0.645] | 0.742 | 0.958 | 0.912 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.092 | 0.948 | 0.902 | inconclusive/pass/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.450 [0.411, 0.490] | 0.603 | 0.960 | 0.930 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.045 [0.031, 0.065] | 0.098 | 0.953 | 0.898 | pass/inconclusive/pass/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.472 [0.432, 0.512] | 0.610 | 0.940 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@1|n30 | 600/600 | 0.000 | 0.058 [0.042, 0.080] | 0.117 | 0.940 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@1|n30 | 600/600 | 0.000 | 0.360 [0.323, 0.399] | 0.502 | 0.942 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C1@1|n30 | 400/400 | 0.000 | 0.090 [0.066, 0.122] | 0.155 | 0.905 | 0.838 | fail/fail/inconclusive/fail |
| stress · 90d · φ 0.8 · none · β 0.3 | C1@1|n30 | 400/400 | 0.000 | 0.282 [0.241, 0.329] | 0.355 | 0.915 | 0.868 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C1@1|n30 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.133 | 0.938 | 0.863 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C1@1|n30 | 400/400 | 0.000 | 0.263 [0.222, 0.308] | 0.357 | 0.917 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C1@1|n30 | 400/400 | 0.000 | 0.035 [0.021, 0.058] | 0.068 | 0.963 | 0.930 | pass/pass/pass/pass |
| stress · 90d · φ 0.3 · none · β 0 · trend | C1@1|n30 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C1@1|n30 | 400/400 | 0.000 | 0.033 [0.019, 0.055] | 0.107 | 0.963 | 0.887 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C1@1|n30 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.085 | 0.953 | 0.915 | inconclusive/pass/inconclusive/pass |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C1@1|n30 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.102 | 0.948 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · informative · β 0 | C1@1|n30 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.105 | 0.935 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · trend | C1@1|n30 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C1@1|n30 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.105 | 0.945 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C1@1|n30 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.113 | 0.935 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C1@1|n30 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.092 | 0.943 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0 | C1@1|n30 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.110 | 0.935 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C1@1|n30 | 400/400 | 0.000 | 0.285 [0.243, 0.331] | 0.400 | 0.922 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0 | C1@1|n30 | 400/400 | 0.000 | 0.075 [0.053, 0.105] | 0.113 | 0.920 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C1@1|n30 | 400/400 | 0.000 | 0.225 [0.187, 0.268] | 0.355 | 0.943 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C1@1|n30 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.087 | 0.955 | 0.910 | inconclusive/pass/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · trend | C1@1|n30 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.105 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C1@1|n30 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.092 | 0.945 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C1@1|n30 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.092 | 0.930 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C1@1|n30 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.107 | 0.943 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C1@1|n30 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.102 | 0.955 | 0.895 | pass/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · trend | C1@1|n30 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.087 | – | – | inconclusive/pass/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C1@1|n30 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.092 | 0.940 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C1@1|n30 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.100 | 0.938 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C1@1|n30 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.098 | 0.950 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C2|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C2|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C2|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C2|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C2|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C2|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C2|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C2|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C2|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C2|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C2|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C2|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C2|n30 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.090 | 0.955 | 0.907 | pass/pass/pass/pass |
| primary · 60d · φ 0 · none · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.598 [0.559, 0.637] | 0.700 | 0.952 | 0.908 | n/a/n/a/pass/pass |
| primary · 60d · φ 0 · mcar · β 0 | C2|n30 | 597/600 | 0.005 | 0.050 [0.035, 0.071] | 0.097 | 0.950 | 0.899 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0.3 | C2|n30 | 585/600 | 0.025 | 0.388 [0.349, 0.428] | 0.513 | 0.937 | 0.872 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0 | C2|n30 | 600/600 | 0.000 | 0.053 [0.038, 0.074] | 0.092 | 0.943 | 0.903 | inconclusive/pass/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.542 [0.502, 0.581] | 0.673 | 0.938 | 0.893 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C2|n30 | 589/600 | 0.018 | 0.032 [0.021, 0.050] | 0.087 | 0.963 | 0.907 | pass/pass/pass/pass |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C2|n30 | 589/600 | 0.018 | 0.351 [0.314, 0.391] | 0.472 | 0.952 | 0.903 | n/a/n/a/pass/inconclusive |
| primary · 60d · φ 0.6 · none · β 0 | C2|n30 | 600/600 | 0.000 | 0.048 [0.034, 0.069] | 0.103 | 0.950 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.547 [0.507, 0.586] | 0.682 | 0.938 | 0.870 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C2|n30 | 594/600 | 0.010 | 0.045 [0.031, 0.065] | 0.096 | 0.948 | 0.901 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C2|n30 | 593/600 | 0.012 | 0.379 [0.341, 0.419] | 0.514 | 0.949 | 0.912 | n/a/n/a/inconclusive/pass |
| primary · 90d · φ 0 · none · β 0 | C2|n30 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.103 | 0.942 | 0.893 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.800 [0.766, 0.830] | 0.880 | 0.963 | 0.898 | n/a/n/a/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C2|n30 | 600/600 | 0.000 | 0.033 [0.022, 0.051] | 0.082 | 0.963 | 0.912 | pass/pass/pass/pass |
| primary · 90d · φ 0 · mcar · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.512 [0.472, 0.551] | 0.663 | 0.948 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0 | C2|n30 | 600/600 | 0.000 | 0.055 [0.039, 0.076] | 0.113 | 0.942 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.782 [0.747, 0.813] | 0.870 | 0.947 | 0.902 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C2|n30 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.097 | 0.953 | 0.902 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.575 [0.535, 0.614] | 0.703 | 0.940 | 0.892 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C2|n30 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.092 | 0.955 | 0.902 | pass/pass/pass/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.772 [0.736, 0.803] | 0.843 | 0.947 | 0.888 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C2|n30 | 600/600 | 0.000 | 0.055 [0.039, 0.076] | 0.103 | 0.940 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.552 [0.512, 0.591] | 0.670 | 0.942 | 0.893 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C2|n30 | 600/600 | 0.000 | 0.045 [0.031, 0.065] | 0.102 | 0.950 | 0.892 | pass/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.867 [0.837, 0.892] | 0.928 | 0.953 | 0.910 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C2|n30 | 600/600 | 0.000 | 0.055 [0.039, 0.076] | 0.105 | 0.940 | 0.893 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.662 [0.623, 0.698] | 0.775 | 0.947 | 0.892 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C2|n30 | 600/600 | 0.000 | 0.047 [0.032, 0.067] | 0.090 | 0.950 | 0.908 | inconclusive/pass/inconclusive/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.892 [0.864, 0.914] | 0.945 | 0.953 | 0.905 | n/a/n/a/pass/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C2|n30 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.087 | 0.957 | 0.908 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.698 [0.660, 0.734] | 0.803 | 0.955 | 0.922 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C2|n30 | 600/600 | 0.000 | 0.032 [0.020, 0.049] | 0.070 | 0.968 | 0.927 | pass/pass/pass/pass |
| primary · 120d · φ 0.6 · none · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.885 [0.857, 0.908] | 0.920 | 0.947 | 0.908 | n/a/n/a/inconclusive/pass |
| primary · 120d · φ 0.6 · mcar · β 0 | C2|n30 | 600/600 | 0.000 | 0.063 [0.046, 0.086] | 0.115 | 0.933 | 0.882 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C2|n30 | 600/600 | 0.000 | 0.692 [0.654, 0.727] | 0.793 | 0.957 | 0.902 | n/a/n/a/pass/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C2|n30 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.107 | 0.932 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0.3 | C2|n30 | 400/400 | 0.000 | 0.743 [0.697, 0.783] | 0.828 | 0.945 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C2|n30 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.085 | 0.950 | 0.910 | inconclusive/pass/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C2|n30 | 400/400 | 0.000 | 0.550 [0.501, 0.598] | 0.655 | 0.943 | 0.907 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C2|n30 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.105 | 0.950 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · trend | C2|n30 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.117 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C2|n30 | 400/400 | 0.000 | 0.035 [0.021, 0.058] | 0.090 | 0.963 | 0.905 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C2|n30 | 400/400 | 0.000 | 0.035 [0.021, 0.058] | 0.083 | 0.963 | 0.915 | pass/pass/pass/pass |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C2|n30 | 400/400 | 0.000 | 0.030 [0.017, 0.052] | 0.080 | 0.963 | 0.920 | pass/pass/pass/pass |
| stress · 90d · φ 0.6 · informative · β 0 | C2|n30 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.083 | 0.955 | 0.912 | inconclusive/pass/inconclusive/pass |
| stress · 90d · φ 0.6 · none · β 0 · trend | C2|n30 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.102 | – | – | pass/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C2|n30 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.113 | 0.950 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C2|n30 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.090 | 0.948 | 0.907 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C2|n30 | 400/400 | 0.000 | 0.030 [0.017, 0.052] | 0.070 | 0.970 | 0.927 | pass/pass/pass/pass |
| stress · 120d · φ 0.8 · none · β 0 | C2|n30 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.107 | 0.950 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C2|n30 | 400/400 | 0.000 | 0.873 [0.836, 0.902] | 0.907 | 0.943 | 0.840 | n/a/n/a/inconclusive/fail |
| stress · 120d · φ 0.8 · mcar · β 0 | C2|n30 | 400/400 | 0.000 | 0.028 [0.015, 0.049] | 0.090 | 0.973 | 0.907 | pass/inconclusive/pass/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C2|n30 | 400/400 | 0.000 | 0.675 [0.628, 0.719] | 0.790 | 0.940 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C2|n30 | 400/400 | 0.000 | 0.028 [0.015, 0.049] | 0.063 | 0.973 | 0.935 | pass/pass/pass/pass |
| stress · 120d · φ 0.3 · none · β 0 · trend | C2|n30 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C2|n30 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.098 | 0.950 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C2|n30 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.110 | 0.927 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C2|n30 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.110 | 0.935 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C2|n30 | 400/400 | 0.000 | 0.035 [0.021, 0.058] | 0.085 | 0.965 | 0.915 | pass/pass/pass/pass |
| stress · 120d · φ 0.6 · none · β 0 · trend | C2|n30 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.083 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C2|n30 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.117 | 0.932 | 0.877 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C2|n30 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.100 | 0.948 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C2|n30 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.102 | 0.945 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.3|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.3|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.3|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.3|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.3|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.3|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.3|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.3|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.3|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.3|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.3|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.3|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.3|n45 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.083 | 0.962 | 0.912 | pass/pass/pass/pass |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.3|n45 | 600/600 | 0.000 | 0.408 [0.370, 0.448] | 0.572 | 0.963 | 0.922 | n/a/n/a/pass/pass |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.3|n45 | 17/600 | 0.972 | 0.059 [0.010, 0.270] | 0.059 | 0.941 | 0.941 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.3|n45 | 12/600 | 0.980 | 0.500 [0.254, 0.746] | 0.583 | 0.750 | 0.750 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.3|n45 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.090 | 0.953 | 0.905 | pass/pass/pass/inconclusive |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.3|n45 | 600/600 | 0.000 | 0.363 [0.326, 0.403] | 0.515 | 0.948 | 0.905 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.3|n45 | 9/600 | 0.985 | 0.000 [0.000, 0.299] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.3|n45 | 20/600 | 0.967 | 0.300 [0.145, 0.519] | 0.500 | 0.950 | 0.850 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.3|n45 | 600/600 | 0.000 | 0.078 [0.059, 0.103] | 0.138 | 0.915 | 0.855 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.3|n45 | 600/600 | 0.000 | 0.327 [0.290, 0.365] | 0.432 | 0.913 | 0.852 | n/a/n/a/inconclusive/fail |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.3|n45 | 21/600 | 0.965 | 0.095 [0.027, 0.289] | 0.143 | 0.905 | 0.857 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.3|n45 | 13/600 | 0.978 | 0.538 [0.291, 0.768] | 0.615 | 0.923 | 0.769 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0 · none · β 0 | C1@0.3|n45 | 600/600 | 0.000 | 0.047 [0.032, 0.067] | 0.098 | 0.948 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.3|n45 | 600/600 | 0.000 | 0.618 [0.579, 0.656] | 0.770 | 0.970 | 0.907 | n/a/n/a/pass/pass |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.3|n45 | 598/600 | 0.003 | 0.035 [0.023, 0.053] | 0.090 | 0.960 | 0.906 | pass/pass/pass/pass |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.3|n45 | 597/600 | 0.005 | 0.384 [0.345, 0.423] | 0.526 | 0.956 | 0.913 | n/a/n/a/pass/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.3|n45 | 600/600 | 0.000 | 0.057 [0.041, 0.078] | 0.095 | 0.940 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.3|n45 | 600/600 | 0.000 | 0.543 [0.503, 0.583] | 0.693 | 0.952 | 0.900 | n/a/n/a/pass/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.3|n45 | 597/600 | 0.005 | 0.042 [0.029, 0.061] | 0.082 | 0.955 | 0.911 | pass/pass/pass/pass |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.3|n45 | 596/600 | 0.007 | 0.409 [0.371, 0.449] | 0.549 | 0.931 | 0.883 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.3|n45 | 600/600 | 0.000 | 0.045 [0.031, 0.065] | 0.107 | 0.950 | 0.883 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.3|n45 | 600/600 | 0.000 | 0.405 [0.366, 0.445] | 0.533 | 0.930 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.3|n45 | 598/600 | 0.003 | 0.075 [0.057, 0.099] | 0.119 | 0.923 | 0.878 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.3|n45 | 598/600 | 0.003 | 0.346 [0.309, 0.385] | 0.475 | 0.950 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.3|n45 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.085 | 0.953 | 0.913 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.3|n45 | 600/600 | 0.000 | 0.675 [0.637, 0.711] | 0.823 | 0.962 | 0.923 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.3|n45 | 600/600 | 0.000 | 0.053 [0.038, 0.074] | 0.118 | 0.942 | 0.882 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.3|n45 | 600/600 | 0.000 | 0.490 [0.450, 0.530] | 0.628 | 0.952 | 0.890 | n/a/n/a/pass/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.3|n45 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.083 | 0.957 | 0.915 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.3|n45 | 600/600 | 0.000 | 0.673 [0.635, 0.710] | 0.788 | 0.948 | 0.910 | n/a/n/a/inconclusive/pass |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.3|n45 | 600/600 | 0.000 | 0.048 [0.034, 0.069] | 0.087 | 0.948 | 0.908 | inconclusive/pass/inconclusive/pass |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.3|n45 | 600/600 | 0.000 | 0.497 [0.457, 0.537] | 0.645 | 0.963 | 0.918 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.3|n45 | 600/600 | 0.000 | 0.048 [0.034, 0.069] | 0.097 | 0.947 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.3|n45 | 600/600 | 0.000 | 0.488 [0.449, 0.528] | 0.643 | 0.937 | 0.897 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.3|n45 | 600/600 | 0.000 | 0.068 [0.051, 0.091] | 0.110 | 0.932 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.3|n45 | 600/600 | 0.000 | 0.397 [0.358, 0.436] | 0.525 | 0.943 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C1@0.3|n45 | 400/400 | 0.000 | 0.092 [0.068, 0.125] | 0.150 | 0.907 | 0.850 | fail/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0.3 | C1@0.3|n45 | 400/400 | 0.000 | 0.292 [0.250, 0.339] | 0.388 | 0.900 | 0.865 | n/a/n/a/fail/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C1@0.3|n45 | 400/400 | 0.000 | 0.080 [0.057, 0.111] | 0.125 | 0.917 | 0.865 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C1@0.3|n45 | 399/400 | 0.002 | 0.268 [0.227, 0.314] | 0.383 | 0.922 | 0.862 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C1@0.3|n45 | 395/400 | 0.012 | 0.046 [0.029, 0.071] | 0.078 | 0.944 | 0.916 | inconclusive/pass/inconclusive/pass |
| stress · 90d · φ 0.3 · none · β 0 · trend | C1@0.3|n45 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.100 | – | – | pass/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C1@0.3|n45 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.120 | 0.955 | 0.877 | pass/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C1@0.3|n45 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.090 | 0.945 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.3|n45 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.107 | 0.945 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · informative · β 0 | C1@0.3|n45 | 396/400 | 0.010 | 0.068 [0.047, 0.097] | 0.109 | 0.924 | 0.891 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · trend | C1@0.3|n45 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.107 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C1@0.3|n45 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.095 | 0.955 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C1@0.3|n45 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.098 | 0.932 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.3|n45 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.100 | 0.950 | 0.900 | pass/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0 | C1@0.3|n45 | 400/400 | 0.000 | 0.072 [0.051, 0.102] | 0.113 | 0.920 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C1@0.3|n45 | 400/400 | 0.000 | 0.302 [0.260, 0.349] | 0.417 | 0.920 | 0.873 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0 | C1@0.3|n45 | 400/400 | 0.000 | 0.087 [0.064, 0.119] | 0.138 | 0.912 | 0.860 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C1@0.3|n45 | 400/400 | 0.000 | 0.247 [0.208, 0.292] | 0.375 | 0.935 | 0.887 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C1@0.3|n45 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.102 | 0.943 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · trend | C1@0.3|n45 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.090 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C1@0.3|n45 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.090 | 0.953 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C1@0.3|n45 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.098 | 0.940 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.3|n45 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.107 | 0.935 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C1@0.3|n45 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.100 | 0.955 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · trend | C1@0.3|n45 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.107 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C1@0.3|n45 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.102 | 0.955 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C1@0.3|n45 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.107 | 0.932 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.3|n45 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.102 | 0.948 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.5|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.5|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.5|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.5|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.5|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.5|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.5|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.5|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.5|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.5|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.5|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.5|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.5|n45 | 600/600 | 0.000 | 0.035 [0.023, 0.053] | 0.085 | 0.957 | 0.910 | pass/pass/pass/pass |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.5|n45 | 600/600 | 0.000 | 0.405 [0.366, 0.445] | 0.545 | 0.965 | 0.920 | n/a/n/a/pass/pass |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.5|n45 | 17/600 | 0.972 | 0.000 [0.000, 0.184] | 0.059 | 0.941 | 0.941 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.5|n45 | 12/600 | 0.980 | 0.417 [0.193, 0.680] | 0.583 | 0.917 | 0.750 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.5|n45 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.080 | 0.957 | 0.918 | pass/pass/pass/pass |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.5|n45 | 600/600 | 0.000 | 0.338 [0.302, 0.377] | 0.493 | 0.945 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.5|n45 | 9/600 | 0.985 | 0.000 [0.000, 0.299] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.5|n45 | 20/600 | 0.967 | 0.300 [0.145, 0.519] | 0.400 | 0.950 | 0.900 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.5|n45 | 600/600 | 0.000 | 0.078 [0.059, 0.103] | 0.140 | 0.918 | 0.858 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.5|n45 | 600/600 | 0.000 | 0.318 [0.282, 0.357] | 0.415 | 0.913 | 0.853 | n/a/n/a/inconclusive/fail |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.5|n45 | 21/600 | 0.965 | 0.143 [0.050, 0.346] | 0.143 | 0.857 | 0.857 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.5|n45 | 13/600 | 0.978 | 0.462 [0.232, 0.709] | 0.538 | 0.923 | 0.846 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0 · none · β 0 | C1@0.5|n45 | 600/600 | 0.000 | 0.043 [0.030, 0.063] | 0.102 | 0.948 | 0.893 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.5|n45 | 600/600 | 0.000 | 0.568 [0.528, 0.607] | 0.728 | 0.960 | 0.913 | n/a/n/a/pass/pass |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.5|n45 | 598/600 | 0.003 | 0.038 [0.026, 0.057] | 0.090 | 0.958 | 0.905 | pass/pass/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.5|n45 | 597/600 | 0.005 | 0.350 [0.313, 0.389] | 0.503 | 0.956 | 0.906 | n/a/n/a/pass/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.5|n45 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.087 | 0.945 | 0.913 | inconclusive/pass/inconclusive/pass |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.5|n45 | 600/600 | 0.000 | 0.503 [0.463, 0.543] | 0.635 | 0.950 | 0.902 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.5|n45 | 597/600 | 0.005 | 0.040 [0.027, 0.059] | 0.080 | 0.956 | 0.920 | pass/pass/pass/pass |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.5|n45 | 596/600 | 0.007 | 0.403 [0.364, 0.443] | 0.544 | 0.933 | 0.884 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.5|n45 | 600/600 | 0.000 | 0.045 [0.031, 0.065] | 0.108 | 0.948 | 0.887 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.5|n45 | 600/600 | 0.000 | 0.372 [0.334, 0.411] | 0.527 | 0.942 | 0.887 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.5|n45 | 598/600 | 0.003 | 0.072 [0.054, 0.095] | 0.105 | 0.926 | 0.888 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.5|n45 | 598/600 | 0.003 | 0.311 [0.275, 0.349] | 0.453 | 0.941 | 0.885 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.5|n45 | 600/600 | 0.000 | 0.033 [0.022, 0.051] | 0.078 | 0.958 | 0.918 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.5|n45 | 600/600 | 0.000 | 0.647 [0.608, 0.684] | 0.797 | 0.958 | 0.912 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.5|n45 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.113 | 0.942 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.5|n45 | 600/600 | 0.000 | 0.472 [0.432, 0.512] | 0.615 | 0.948 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.5|n45 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.073 | 0.958 | 0.925 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.5|n45 | 600/600 | 0.000 | 0.630 [0.591, 0.668] | 0.757 | 0.958 | 0.908 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.5|n45 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.088 | 0.945 | 0.910 | inconclusive/pass/inconclusive/pass |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.5|n45 | 600/600 | 0.000 | 0.470 [0.430, 0.510] | 0.613 | 0.962 | 0.922 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.5|n45 | 600/600 | 0.000 | 0.037 [0.024, 0.055] | 0.090 | 0.960 | 0.907 | pass/pass/pass/pass |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.5|n45 | 600/600 | 0.000 | 0.465 [0.425, 0.505] | 0.622 | 0.942 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.5|n45 | 600/600 | 0.000 | 0.062 [0.045, 0.084] | 0.113 | 0.930 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.5|n45 | 600/600 | 0.000 | 0.365 [0.327, 0.404] | 0.502 | 0.945 | 0.897 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C1@0.5|n45 | 400/400 | 0.000 | 0.095 [0.070, 0.128] | 0.152 | 0.905 | 0.848 | fail/fail/inconclusive/fail |
| stress · 90d · φ 0.8 · none · β 0.3 | C1@0.5|n45 | 400/400 | 0.000 | 0.278 [0.236, 0.323] | 0.365 | 0.912 | 0.860 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C1@0.5|n45 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.128 | 0.930 | 0.868 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C1@0.5|n45 | 399/400 | 0.002 | 0.243 [0.204, 0.288] | 0.363 | 0.925 | 0.870 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C1@0.5|n45 | 395/400 | 0.012 | 0.038 [0.023, 0.062] | 0.084 | 0.962 | 0.911 | pass/pass/pass/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · trend | C1@0.5|n45 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C1@0.5|n45 | 400/400 | 0.000 | 0.030 [0.017, 0.052] | 0.100 | 0.968 | 0.892 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C1@0.5|n45 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.077 | 0.953 | 0.920 | inconclusive/pass/inconclusive/pass |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.5|n45 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.113 | 0.935 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · informative · β 0 | C1@0.5|n45 | 396/400 | 0.010 | 0.063 [0.043, 0.092] | 0.114 | 0.932 | 0.886 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · trend | C1@0.5|n45 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.115 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C1@0.5|n45 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.107 | 0.960 | 0.890 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C1@0.5|n45 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.110 | 0.938 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.5|n45 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.100 | 0.948 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0 | C1@0.5|n45 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.107 | 0.932 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C1@0.5|n45 | 400/400 | 0.000 | 0.290 [0.248, 0.336] | 0.405 | 0.920 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0 | C1@0.5|n45 | 400/400 | 0.000 | 0.072 [0.051, 0.102] | 0.117 | 0.922 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C1@0.5|n45 | 400/400 | 0.000 | 0.242 [0.203, 0.287] | 0.352 | 0.940 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C1@0.5|n45 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.098 | 0.955 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · trend | C1@0.5|n45 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.095 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C1@0.5|n45 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.098 | 0.948 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C1@0.5|n45 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.095 | 0.935 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.5|n45 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.092 | 0.938 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C1@0.5|n45 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.095 | 0.955 | 0.895 | pass/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · trend | C1@0.5|n45 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C1@0.5|n45 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.102 | 0.953 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C1@0.5|n45 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.102 | 0.940 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.5|n45 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.090 | 0.950 | 0.907 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.75|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.75|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.75|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.75|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.75|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.75|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.75|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.75|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.75|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.75|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.75|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.75|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.75|n45 | 600/600 | 0.000 | 0.043 [0.030, 0.063] | 0.092 | 0.957 | 0.908 | pass/pass/pass/pass |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.75|n45 | 600/600 | 0.000 | 0.407 [0.368, 0.446] | 0.527 | 0.960 | 0.918 | n/a/n/a/pass/pass |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.75|n45 | 17/600 | 0.972 | 0.000 [0.000, 0.184] | 0.000 | 1.000 | 0.941 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.75|n45 | 12/600 | 0.980 | 0.500 [0.254, 0.746] | 0.500 | 0.833 | 0.750 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.75|n45 | 600/600 | 0.000 | 0.043 [0.030, 0.063] | 0.085 | 0.950 | 0.908 | pass/pass/inconclusive/pass |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.75|n45 | 600/600 | 0.000 | 0.345 [0.308, 0.384] | 0.490 | 0.942 | 0.908 | n/a/n/a/inconclusive/pass |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.75|n45 | 9/600 | 0.985 | 0.000 [0.000, 0.299] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.75|n45 | 20/600 | 0.967 | 0.300 [0.145, 0.519] | 0.450 | 1.000 | 0.850 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.75|n45 | 600/600 | 0.000 | 0.072 [0.054, 0.095] | 0.133 | 0.923 | 0.863 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.75|n45 | 600/600 | 0.000 | 0.313 [0.278, 0.352] | 0.405 | 0.913 | 0.862 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.75|n45 | 21/600 | 0.965 | 0.095 [0.027, 0.289] | 0.143 | 0.857 | 0.857 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.75|n45 | 13/600 | 0.978 | 0.462 [0.232, 0.709] | 0.615 | 0.923 | 0.846 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0 · none · β 0 | C1@0.75|n45 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.098 | 0.957 | 0.900 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.75|n45 | 600/600 | 0.000 | 0.572 [0.532, 0.611] | 0.723 | 0.963 | 0.920 | n/a/n/a/pass/pass |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.75|n45 | 598/600 | 0.003 | 0.040 [0.027, 0.059] | 0.087 | 0.957 | 0.913 | pass/pass/pass/pass |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.75|n45 | 597/600 | 0.005 | 0.345 [0.308, 0.384] | 0.496 | 0.951 | 0.910 | n/a/n/a/pass/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.75|n45 | 600/600 | 0.000 | 0.057 [0.041, 0.078] | 0.098 | 0.942 | 0.898 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.75|n45 | 600/600 | 0.000 | 0.487 [0.447, 0.527] | 0.645 | 0.948 | 0.903 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.75|n45 | 597/600 | 0.005 | 0.040 [0.027, 0.059] | 0.080 | 0.955 | 0.915 | pass/pass/pass/pass |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.75|n45 | 596/600 | 0.007 | 0.409 [0.371, 0.449] | 0.523 | 0.933 | 0.888 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.75|n45 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.117 | 0.942 | 0.877 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.75|n45 | 600/600 | 0.000 | 0.375 [0.337, 0.414] | 0.525 | 0.940 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.75|n45 | 598/600 | 0.003 | 0.072 [0.054, 0.095] | 0.107 | 0.923 | 0.893 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.75|n45 | 598/600 | 0.003 | 0.304 [0.269, 0.342] | 0.445 | 0.943 | 0.888 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.75|n45 | 600/600 | 0.000 | 0.033 [0.022, 0.051] | 0.075 | 0.960 | 0.923 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.75|n45 | 600/600 | 0.000 | 0.632 [0.592, 0.669] | 0.778 | 0.957 | 0.920 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.75|n45 | 600/600 | 0.000 | 0.060 [0.044, 0.082] | 0.110 | 0.935 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.75|n45 | 600/600 | 0.000 | 0.450 [0.411, 0.490] | 0.600 | 0.955 | 0.902 | n/a/n/a/pass/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.75|n45 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.070 | 0.957 | 0.923 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.75|n45 | 600/600 | 0.000 | 0.615 [0.575, 0.653] | 0.743 | 0.957 | 0.917 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.75|n45 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.093 | 0.950 | 0.903 | inconclusive/pass/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.75|n45 | 600/600 | 0.000 | 0.457 [0.417, 0.497] | 0.607 | 0.963 | 0.930 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.75|n45 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.098 | 0.955 | 0.895 | pass/inconclusive/pass/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.75|n45 | 600/600 | 0.000 | 0.468 [0.429, 0.508] | 0.605 | 0.940 | 0.910 | n/a/n/a/inconclusive/pass |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.75|n45 | 600/600 | 0.000 | 0.060 [0.044, 0.082] | 0.113 | 0.937 | 0.883 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.75|n45 | 600/600 | 0.000 | 0.360 [0.323, 0.399] | 0.487 | 0.950 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C1@0.75|n45 | 400/400 | 0.000 | 0.092 [0.068, 0.125] | 0.150 | 0.907 | 0.850 | fail/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0.3 | C1@0.75|n45 | 400/400 | 0.000 | 0.273 [0.231, 0.318] | 0.362 | 0.912 | 0.863 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C1@0.75|n45 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.133 | 0.930 | 0.860 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C1@0.75|n45 | 399/400 | 0.002 | 0.271 [0.229, 0.316] | 0.361 | 0.927 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C1@0.75|n45 | 395/400 | 0.012 | 0.035 [0.021, 0.059] | 0.073 | 0.959 | 0.924 | pass/pass/pass/pass |
| stress · 90d · φ 0.3 · none · β 0 · trend | C1@0.75|n45 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C1@0.75|n45 | 400/400 | 0.000 | 0.030 [0.017, 0.052] | 0.105 | 0.963 | 0.895 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C1@0.75|n45 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.083 | 0.953 | 0.917 | inconclusive/pass/inconclusive/pass |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.75|n45 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.105 | 0.953 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · informative · β 0 | C1@0.75|n45 | 396/400 | 0.010 | 0.061 [0.041, 0.089] | 0.111 | 0.934 | 0.889 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · trend | C1@0.75|n45 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.102 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C1@0.75|n45 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.107 | 0.945 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C1@0.75|n45 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.117 | 0.932 | 0.877 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.75|n45 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.087 | 0.945 | 0.910 | inconclusive/pass/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0 | C1@0.75|n45 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.110 | 0.938 | 0.882 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C1@0.75|n45 | 400/400 | 0.000 | 0.273 [0.231, 0.318] | 0.403 | 0.917 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0 | C1@0.75|n45 | 400/400 | 0.000 | 0.077 [0.055, 0.108] | 0.110 | 0.922 | 0.882 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C1@0.75|n45 | 400/400 | 0.000 | 0.223 [0.184, 0.266] | 0.362 | 0.943 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C1@0.75|n45 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.098 | 0.955 | 0.902 | pass/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · trend | C1@0.75|n45 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C1@0.75|n45 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.098 | 0.945 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C1@0.75|n45 | 400/400 | 0.000 | 0.068 [0.047, 0.096] | 0.092 | 0.927 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.75|n45 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.100 | 0.938 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C1@0.75|n45 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.092 | 0.963 | 0.897 | pass/inconclusive/pass/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · trend | C1@0.75|n45 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.092 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C1@0.75|n45 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.092 | 0.943 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C1@0.75|n45 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.107 | 0.938 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.75|n45 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.092 | 0.955 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@1|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@1|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@1|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@1|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@1|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@1|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@1|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@1|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@1|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@1|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@1|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@1|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@1|n45 | 600/600 | 0.000 | 0.037 [0.024, 0.055] | 0.092 | 0.957 | 0.908 | pass/pass/pass/pass |
| primary · 60d · φ 0 · none · β 0.3 | C1@1|n45 | 600/600 | 0.000 | 0.407 [0.368, 0.446] | 0.528 | 0.958 | 0.922 | n/a/n/a/pass/pass |
| primary · 60d · φ 0 · mcar · β 0 | C1@1|n45 | 17/600 | 0.972 | 0.000 [0.000, 0.184] | 0.059 | 1.000 | 0.941 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@1|n45 | 12/600 | 0.980 | 0.417 [0.193, 0.680] | 0.500 | 0.833 | 0.750 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.3 · none · β 0 | C1@1|n45 | 600/600 | 0.000 | 0.045 [0.031, 0.065] | 0.083 | 0.952 | 0.913 | pass/pass/pass/pass |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@1|n45 | 600/600 | 0.000 | 0.348 [0.311, 0.387] | 0.490 | 0.942 | 0.912 | n/a/n/a/inconclusive/pass |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@1|n45 | 9/600 | 0.985 | 0.000 [0.000, 0.299] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@1|n45 | 20/600 | 0.967 | 0.300 [0.145, 0.519] | 0.450 | 0.950 | 0.900 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.6 · none · β 0 | C1@1|n45 | 600/600 | 0.000 | 0.065 [0.048, 0.088] | 0.135 | 0.923 | 0.863 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@1|n45 | 600/600 | 0.000 | 0.317 [0.281, 0.355] | 0.398 | 0.917 | 0.865 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@1|n45 | 21/600 | 0.965 | 0.095 [0.027, 0.289] | 0.143 | 0.905 | 0.857 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@1|n45 | 13/600 | 0.978 | 0.462 [0.232, 0.709] | 0.615 | 0.923 | 0.846 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0 · none · β 0 | C1@1|n45 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.102 | 0.960 | 0.890 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@1|n45 | 600/600 | 0.000 | 0.573 [0.533, 0.612] | 0.725 | 0.960 | 0.917 | n/a/n/a/pass/pass |
| primary · 90d · φ 0 · mcar · β 0 | C1@1|n45 | 598/600 | 0.003 | 0.038 [0.026, 0.057] | 0.089 | 0.958 | 0.903 | pass/pass/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@1|n45 | 597/600 | 0.005 | 0.348 [0.311, 0.387] | 0.499 | 0.956 | 0.906 | n/a/n/a/pass/pass |
| primary · 90d · φ 0.3 · none · β 0 | C1@1|n45 | 600/600 | 0.000 | 0.055 [0.039, 0.076] | 0.097 | 0.942 | 0.903 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@1|n45 | 600/600 | 0.000 | 0.495 [0.455, 0.535] | 0.637 | 0.948 | 0.908 | n/a/n/a/inconclusive/pass |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@1|n45 | 597/600 | 0.005 | 0.040 [0.027, 0.059] | 0.089 | 0.958 | 0.906 | pass/pass/pass/pass |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@1|n45 | 596/600 | 0.007 | 0.406 [0.367, 0.446] | 0.520 | 0.931 | 0.891 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@1|n45 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.122 | 0.947 | 0.872 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@1|n45 | 600/600 | 0.000 | 0.380 [0.342, 0.419] | 0.523 | 0.942 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@1|n45 | 598/600 | 0.003 | 0.074 [0.055, 0.097] | 0.107 | 0.926 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@1|n45 | 598/600 | 0.003 | 0.316 [0.280, 0.354] | 0.445 | 0.946 | 0.888 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@1|n45 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.072 | 0.955 | 0.925 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@1|n45 | 600/600 | 0.000 | 0.630 [0.591, 0.668] | 0.782 | 0.958 | 0.915 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@1|n45 | 600/600 | 0.000 | 0.062 [0.045, 0.084] | 0.112 | 0.928 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@1|n45 | 600/600 | 0.000 | 0.448 [0.409, 0.488] | 0.603 | 0.953 | 0.897 | n/a/n/a/pass/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@1|n45 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.075 | 0.960 | 0.922 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@1|n45 | 600/600 | 0.000 | 0.607 [0.567, 0.645] | 0.742 | 0.958 | 0.912 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@1|n45 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.092 | 0.948 | 0.902 | inconclusive/pass/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@1|n45 | 600/600 | 0.000 | 0.450 [0.411, 0.490] | 0.603 | 0.960 | 0.930 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@1|n45 | 600/600 | 0.000 | 0.045 [0.031, 0.065] | 0.098 | 0.953 | 0.898 | pass/inconclusive/pass/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@1|n45 | 600/600 | 0.000 | 0.472 [0.432, 0.512] | 0.610 | 0.940 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@1|n45 | 600/600 | 0.000 | 0.058 [0.042, 0.080] | 0.117 | 0.940 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@1|n45 | 600/600 | 0.000 | 0.360 [0.323, 0.399] | 0.502 | 0.942 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C1@1|n45 | 400/400 | 0.000 | 0.090 [0.066, 0.122] | 0.155 | 0.905 | 0.838 | fail/fail/inconclusive/fail |
| stress · 90d · φ 0.8 · none · β 0.3 | C1@1|n45 | 400/400 | 0.000 | 0.282 [0.241, 0.329] | 0.355 | 0.915 | 0.868 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C1@1|n45 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.133 | 0.938 | 0.863 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C1@1|n45 | 399/400 | 0.002 | 0.261 [0.220, 0.306] | 0.356 | 0.917 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C1@1|n45 | 395/400 | 0.012 | 0.035 [0.021, 0.059] | 0.068 | 0.962 | 0.929 | pass/pass/pass/pass |
| stress · 90d · φ 0.3 · none · β 0 · trend | C1@1|n45 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C1@1|n45 | 400/400 | 0.000 | 0.033 [0.019, 0.055] | 0.107 | 0.963 | 0.887 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C1@1|n45 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.085 | 0.953 | 0.915 | inconclusive/pass/inconclusive/pass |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C1@1|n45 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.102 | 0.948 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · informative · β 0 | C1@1|n45 | 396/400 | 0.010 | 0.061 [0.041, 0.089] | 0.106 | 0.934 | 0.889 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · trend | C1@1|n45 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C1@1|n45 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.105 | 0.945 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C1@1|n45 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.113 | 0.935 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C1@1|n45 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.092 | 0.943 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0 | C1@1|n45 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.110 | 0.935 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C1@1|n45 | 400/400 | 0.000 | 0.285 [0.243, 0.331] | 0.400 | 0.922 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0 | C1@1|n45 | 400/400 | 0.000 | 0.075 [0.053, 0.105] | 0.113 | 0.920 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C1@1|n45 | 400/400 | 0.000 | 0.225 [0.187, 0.268] | 0.355 | 0.943 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C1@1|n45 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.087 | 0.955 | 0.910 | inconclusive/pass/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · trend | C1@1|n45 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.105 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C1@1|n45 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.092 | 0.945 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C1@1|n45 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.092 | 0.930 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C1@1|n45 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.107 | 0.943 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C1@1|n45 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.102 | 0.955 | 0.895 | pass/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · trend | C1@1|n45 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.087 | – | – | inconclusive/pass/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C1@1|n45 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.092 | 0.940 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C1@1|n45 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.100 | 0.938 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C1@1|n45 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.098 | 0.950 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C2|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C2|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C2|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C2|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C2|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C2|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C2|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C2|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C2|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C2|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C2|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C2|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C2|n45 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.090 | 0.955 | 0.907 | pass/pass/pass/pass |
| primary · 60d · φ 0 · none · β 0.3 | C2|n45 | 600/600 | 0.000 | 0.598 [0.559, 0.637] | 0.700 | 0.952 | 0.908 | n/a/n/a/pass/pass |
| primary · 60d · φ 0 · mcar · β 0 | C2|n45 | 17/600 | 0.972 | 0.000 [0.000, 0.184] | 0.059 | 1.000 | 0.941 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0 · mcar · β 0.3 | C2|n45 | 12/600 | 0.980 | 0.583 [0.320, 0.807] | 0.667 | 0.917 | 0.833 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.3 · none · β 0 | C2|n45 | 600/600 | 0.000 | 0.053 [0.038, 0.074] | 0.092 | 0.943 | 0.903 | inconclusive/pass/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0.3 | C2|n45 | 600/600 | 0.000 | 0.542 [0.502, 0.581] | 0.673 | 0.938 | 0.893 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C2|n45 | 9/600 | 0.985 | 0.000 [0.000, 0.299] | 0.000 | 1.000 | 1.000 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C2|n45 | 20/600 | 0.967 | 0.400 [0.219, 0.613] | 0.650 | 0.900 | 0.900 | n/a/n/a/not assessable/not assessable |
| primary · 60d · φ 0.6 · none · β 0 | C2|n45 | 600/600 | 0.000 | 0.048 [0.034, 0.069] | 0.103 | 0.950 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C2|n45 | 600/600 | 0.000 | 0.547 [0.507, 0.586] | 0.682 | 0.938 | 0.870 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C2|n45 | 21/600 | 0.965 | 0.048 [0.008, 0.227] | 0.095 | 0.952 | 0.905 | not assessable/not assessable/not assessable/not assessable |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C2|n45 | 13/600 | 0.978 | 0.462 [0.232, 0.709] | 0.538 | 0.923 | 0.923 | n/a/n/a/not assessable/not assessable |
| primary · 90d · φ 0 · none · β 0 | C2|n45 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.103 | 0.942 | 0.893 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C2|n45 | 600/600 | 0.000 | 0.800 [0.766, 0.830] | 0.880 | 0.963 | 0.898 | n/a/n/a/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C2|n45 | 598/600 | 0.003 | 0.033 [0.022, 0.051] | 0.082 | 0.963 | 0.911 | pass/pass/pass/pass |
| primary · 90d · φ 0 · mcar · β 0.3 | C2|n45 | 597/600 | 0.005 | 0.513 [0.473, 0.552] | 0.665 | 0.948 | 0.894 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0 | C2|n45 | 600/600 | 0.000 | 0.055 [0.039, 0.076] | 0.113 | 0.942 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C2|n45 | 600/600 | 0.000 | 0.782 [0.747, 0.813] | 0.870 | 0.947 | 0.902 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C2|n45 | 597/600 | 0.005 | 0.037 [0.024, 0.055] | 0.094 | 0.956 | 0.905 | pass/pass/pass/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C2|n45 | 596/600 | 0.007 | 0.579 [0.539, 0.618] | 0.708 | 0.940 | 0.891 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C2|n45 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.092 | 0.955 | 0.902 | pass/pass/pass/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C2|n45 | 600/600 | 0.000 | 0.772 [0.736, 0.803] | 0.843 | 0.947 | 0.888 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C2|n45 | 598/600 | 0.003 | 0.055 [0.040, 0.076] | 0.104 | 0.940 | 0.896 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C2|n45 | 598/600 | 0.003 | 0.552 [0.512, 0.591] | 0.671 | 0.941 | 0.893 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C2|n45 | 600/600 | 0.000 | 0.045 [0.031, 0.065] | 0.102 | 0.950 | 0.892 | pass/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0.3 | C2|n45 | 600/600 | 0.000 | 0.867 [0.837, 0.892] | 0.928 | 0.953 | 0.910 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C2|n45 | 600/600 | 0.000 | 0.055 [0.039, 0.076] | 0.105 | 0.940 | 0.893 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C2|n45 | 600/600 | 0.000 | 0.662 [0.623, 0.698] | 0.775 | 0.947 | 0.892 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C2|n45 | 600/600 | 0.000 | 0.047 [0.032, 0.067] | 0.090 | 0.950 | 0.908 | inconclusive/pass/inconclusive/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C2|n45 | 600/600 | 0.000 | 0.892 [0.864, 0.914] | 0.945 | 0.953 | 0.905 | n/a/n/a/pass/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C2|n45 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.087 | 0.957 | 0.908 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C2|n45 | 600/600 | 0.000 | 0.698 [0.660, 0.734] | 0.803 | 0.955 | 0.922 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C2|n45 | 600/600 | 0.000 | 0.032 [0.020, 0.049] | 0.070 | 0.968 | 0.927 | pass/pass/pass/pass |
| primary · 120d · φ 0.6 · none · β 0.3 | C2|n45 | 600/600 | 0.000 | 0.885 [0.857, 0.908] | 0.920 | 0.947 | 0.908 | n/a/n/a/inconclusive/pass |
| primary · 120d · φ 0.6 · mcar · β 0 | C2|n45 | 600/600 | 0.000 | 0.063 [0.046, 0.086] | 0.115 | 0.933 | 0.882 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C2|n45 | 600/600 | 0.000 | 0.692 [0.654, 0.727] | 0.793 | 0.957 | 0.902 | n/a/n/a/pass/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C2|n45 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.107 | 0.932 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0.3 | C2|n45 | 400/400 | 0.000 | 0.743 [0.697, 0.783] | 0.828 | 0.945 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C2|n45 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.085 | 0.950 | 0.910 | inconclusive/pass/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C2|n45 | 399/400 | 0.002 | 0.551 [0.502, 0.599] | 0.657 | 0.942 | 0.907 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C2|n45 | 395/400 | 0.012 | 0.046 [0.029, 0.071] | 0.106 | 0.949 | 0.889 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · trend | C2|n45 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.117 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C2|n45 | 400/400 | 0.000 | 0.035 [0.021, 0.058] | 0.090 | 0.963 | 0.905 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C2|n45 | 400/400 | 0.000 | 0.035 [0.021, 0.058] | 0.083 | 0.963 | 0.915 | pass/pass/pass/pass |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C2|n45 | 400/400 | 0.000 | 0.030 [0.017, 0.052] | 0.080 | 0.963 | 0.920 | pass/pass/pass/pass |
| stress · 90d · φ 0.6 · informative · β 0 | C2|n45 | 396/400 | 0.010 | 0.043 [0.027, 0.068] | 0.083 | 0.955 | 0.912 | inconclusive/pass/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · trend | C2|n45 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.102 | – | – | pass/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C2|n45 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.113 | 0.950 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C2|n45 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.090 | 0.948 | 0.907 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C2|n45 | 400/400 | 0.000 | 0.030 [0.017, 0.052] | 0.070 | 0.970 | 0.927 | pass/pass/pass/pass |
| stress · 120d · φ 0.8 · none · β 0 | C2|n45 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.107 | 0.950 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C2|n45 | 400/400 | 0.000 | 0.873 [0.836, 0.902] | 0.907 | 0.943 | 0.840 | n/a/n/a/inconclusive/fail |
| stress · 120d · φ 0.8 · mcar · β 0 | C2|n45 | 400/400 | 0.000 | 0.028 [0.015, 0.049] | 0.090 | 0.973 | 0.907 | pass/inconclusive/pass/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C2|n45 | 400/400 | 0.000 | 0.675 [0.628, 0.719] | 0.790 | 0.940 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C2|n45 | 400/400 | 0.000 | 0.028 [0.015, 0.049] | 0.063 | 0.973 | 0.935 | pass/pass/pass/pass |
| stress · 120d · φ 0.3 · none · β 0 · trend | C2|n45 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C2|n45 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.098 | 0.950 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C2|n45 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.110 | 0.927 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C2|n45 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.110 | 0.935 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C2|n45 | 400/400 | 0.000 | 0.035 [0.021, 0.058] | 0.085 | 0.965 | 0.915 | pass/pass/pass/pass |
| stress · 120d · φ 0.6 · none · β 0 · trend | C2|n45 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.083 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C2|n45 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.117 | 0.932 | 0.877 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C2|n45 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.100 | 0.948 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C2|n45 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.102 | 0.945 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.3|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | C1@0.3|n60 | 600/600 | 0.000 | 0.047 [0.032, 0.067] | 0.098 | 0.948 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.3|n60 | 600/600 | 0.000 | 0.618 [0.579, 0.656] | 0.770 | 0.970 | 0.907 | n/a/n/a/pass/pass |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.3|n60 | 166/600 | 0.723 | 0.024 [0.009, 0.060] | 0.108 | 0.976 | 0.886 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.3|n60 | 170/600 | 0.717 | 0.412 [0.341, 0.487] | 0.582 | 0.976 | 0.912 | n/a/n/a/pass/inconclusive |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.3|n60 | 600/600 | 0.000 | 0.057 [0.041, 0.078] | 0.095 | 0.940 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.3|n60 | 600/600 | 0.000 | 0.543 [0.503, 0.583] | 0.693 | 0.952 | 0.900 | n/a/n/a/pass/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.3|n60 | 161/600 | 0.732 | 0.031 [0.013, 0.071] | 0.081 | 0.969 | 0.907 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.3|n60 | 183/600 | 0.695 | 0.410 [0.341, 0.482] | 0.568 | 0.940 | 0.896 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.3|n60 | 600/600 | 0.000 | 0.045 [0.031, 0.065] | 0.107 | 0.950 | 0.883 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.3|n60 | 600/600 | 0.000 | 0.405 [0.366, 0.445] | 0.533 | 0.930 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.3|n60 | 165/600 | 0.725 | 0.061 [0.033, 0.108] | 0.103 | 0.933 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.3|n60 | 167/600 | 0.722 | 0.377 [0.307, 0.453] | 0.533 | 0.934 | 0.892 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.3|n60 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.085 | 0.953 | 0.913 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.3|n60 | 600/600 | 0.000 | 0.675 [0.637, 0.711] | 0.823 | 0.962 | 0.923 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.3|n60 | 599/600 | 0.002 | 0.053 [0.038, 0.074] | 0.119 | 0.942 | 0.881 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.3|n60 | 598/600 | 0.003 | 0.490 [0.450, 0.530] | 0.627 | 0.952 | 0.890 | n/a/n/a/pass/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.3|n60 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.083 | 0.957 | 0.915 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.3|n60 | 600/600 | 0.000 | 0.673 [0.635, 0.710] | 0.788 | 0.948 | 0.910 | n/a/n/a/inconclusive/pass |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.3|n60 | 600/600 | 0.000 | 0.048 [0.034, 0.069] | 0.087 | 0.948 | 0.908 | inconclusive/pass/inconclusive/pass |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.3|n60 | 598/600 | 0.003 | 0.497 [0.457, 0.537] | 0.645 | 0.963 | 0.918 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.3|n60 | 600/600 | 0.000 | 0.048 [0.034, 0.069] | 0.097 | 0.947 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.3|n60 | 600/600 | 0.000 | 0.488 [0.449, 0.528] | 0.643 | 0.937 | 0.897 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.3|n60 | 598/600 | 0.003 | 0.069 [0.051, 0.092] | 0.110 | 0.931 | 0.886 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.3|n60 | 600/600 | 0.000 | 0.397 [0.358, 0.436] | 0.525 | 0.943 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C1@0.3|n60 | 400/400 | 0.000 | 0.092 [0.068, 0.125] | 0.150 | 0.907 | 0.850 | fail/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0.3 | C1@0.3|n60 | 400/400 | 0.000 | 0.292 [0.250, 0.339] | 0.388 | 0.900 | 0.865 | n/a/n/a/fail/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C1@0.3|n60 | 116/400 | 0.710 | 0.052 [0.024, 0.108] | 0.103 | 0.940 | 0.879 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C1@0.3|n60 | 133/400 | 0.667 | 0.263 [0.196, 0.344] | 0.391 | 0.940 | 0.887 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C1@0.3|n60 | 85/400 | 0.787 | 0.024 [0.006, 0.082] | 0.071 | 0.965 | 0.929 | not assessable/not assessable/not assessable/not assessable |
| stress · 90d · φ 0.3 · none · β 0 · trend | C1@0.3|n60 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.100 | – | – | pass/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C1@0.3|n60 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.120 | 0.955 | 0.877 | pass/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C1@0.3|n60 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.090 | 0.945 | 0.910 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.3|n60 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.107 | 0.945 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · informative · β 0 | C1@0.3|n60 | 99/400 | 0.752 | 0.071 [0.035, 0.139] | 0.111 | 0.929 | 0.889 | not assessable/not assessable/not assessable/not assessable |
| stress · 90d · φ 0.6 · none · β 0 · trend | C1@0.3|n60 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.107 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C1@0.3|n60 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.095 | 0.955 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C1@0.3|n60 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.098 | 0.932 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.3|n60 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.100 | 0.950 | 0.900 | pass/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0 | C1@0.3|n60 | 400/400 | 0.000 | 0.072 [0.051, 0.102] | 0.113 | 0.920 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C1@0.3|n60 | 400/400 | 0.000 | 0.302 [0.260, 0.349] | 0.417 | 0.920 | 0.873 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0 | C1@0.3|n60 | 400/400 | 0.000 | 0.087 [0.064, 0.119] | 0.138 | 0.912 | 0.860 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C1@0.3|n60 | 400/400 | 0.000 | 0.247 [0.208, 0.292] | 0.375 | 0.935 | 0.887 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C1@0.3|n60 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.102 | 0.943 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · trend | C1@0.3|n60 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.090 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C1@0.3|n60 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.090 | 0.953 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C1@0.3|n60 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.098 | 0.940 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.3|n60 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.107 | 0.935 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C1@0.3|n60 | 397/400 | 0.007 | 0.043 [0.027, 0.068] | 0.101 | 0.955 | 0.899 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · trend | C1@0.3|n60 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.107 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C1@0.3|n60 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.102 | 0.955 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C1@0.3|n60 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.107 | 0.932 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.3|n60 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.102 | 0.948 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.5|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | C1@0.5|n60 | 600/600 | 0.000 | 0.043 [0.030, 0.063] | 0.102 | 0.948 | 0.893 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.5|n60 | 600/600 | 0.000 | 0.568 [0.528, 0.607] | 0.728 | 0.960 | 0.913 | n/a/n/a/pass/pass |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.5|n60 | 166/600 | 0.723 | 0.030 [0.013, 0.069] | 0.090 | 0.964 | 0.898 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.5|n60 | 170/600 | 0.717 | 0.376 [0.307, 0.451] | 0.535 | 0.965 | 0.894 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.5|n60 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.087 | 0.945 | 0.913 | inconclusive/pass/inconclusive/pass |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.5|n60 | 600/600 | 0.000 | 0.503 [0.463, 0.543] | 0.635 | 0.950 | 0.902 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.5|n60 | 161/600 | 0.732 | 0.025 [0.010, 0.062] | 0.050 | 0.975 | 0.950 | pass/pass/pass/pass |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.5|n60 | 183/600 | 0.695 | 0.426 [0.357, 0.499] | 0.574 | 0.929 | 0.902 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.5|n60 | 600/600 | 0.000 | 0.045 [0.031, 0.065] | 0.108 | 0.948 | 0.887 | pass/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.5|n60 | 600/600 | 0.000 | 0.372 [0.334, 0.411] | 0.527 | 0.942 | 0.887 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.5|n60 | 165/600 | 0.725 | 0.061 [0.033, 0.108] | 0.109 | 0.933 | 0.891 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.5|n60 | 167/600 | 0.722 | 0.335 [0.268, 0.410] | 0.497 | 0.928 | 0.892 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.5|n60 | 600/600 | 0.000 | 0.033 [0.022, 0.051] | 0.078 | 0.958 | 0.918 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.5|n60 | 600/600 | 0.000 | 0.647 [0.608, 0.684] | 0.797 | 0.958 | 0.912 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.5|n60 | 599/600 | 0.002 | 0.050 [0.035, 0.071] | 0.114 | 0.942 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.5|n60 | 598/600 | 0.003 | 0.472 [0.432, 0.512] | 0.615 | 0.948 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.5|n60 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.073 | 0.958 | 0.925 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.5|n60 | 600/600 | 0.000 | 0.630 [0.591, 0.668] | 0.757 | 0.958 | 0.908 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.5|n60 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.088 | 0.945 | 0.910 | inconclusive/pass/inconclusive/pass |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.5|n60 | 598/600 | 0.003 | 0.470 [0.430, 0.510] | 0.614 | 0.962 | 0.921 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.5|n60 | 600/600 | 0.000 | 0.037 [0.024, 0.055] | 0.090 | 0.960 | 0.907 | pass/pass/pass/pass |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.5|n60 | 600/600 | 0.000 | 0.465 [0.425, 0.505] | 0.622 | 0.942 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.5|n60 | 598/600 | 0.003 | 0.062 [0.045, 0.084] | 0.114 | 0.930 | 0.886 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.5|n60 | 600/600 | 0.000 | 0.365 [0.327, 0.404] | 0.502 | 0.945 | 0.897 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C1@0.5|n60 | 400/400 | 0.000 | 0.095 [0.070, 0.128] | 0.152 | 0.905 | 0.848 | fail/fail/inconclusive/fail |
| stress · 90d · φ 0.8 · none · β 0.3 | C1@0.5|n60 | 400/400 | 0.000 | 0.278 [0.236, 0.323] | 0.365 | 0.912 | 0.860 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C1@0.5|n60 | 116/400 | 0.710 | 0.052 [0.024, 0.108] | 0.095 | 0.948 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C1@0.5|n60 | 133/400 | 0.667 | 0.211 [0.150, 0.287] | 0.376 | 0.932 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C1@0.5|n60 | 85/400 | 0.787 | 0.012 [0.002, 0.064] | 0.071 | 0.988 | 0.918 | not assessable/not assessable/not assessable/not assessable |
| stress · 90d · φ 0.3 · none · β 0 · trend | C1@0.5|n60 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C1@0.5|n60 | 400/400 | 0.000 | 0.030 [0.017, 0.052] | 0.100 | 0.968 | 0.892 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C1@0.5|n60 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.077 | 0.953 | 0.920 | inconclusive/pass/inconclusive/pass |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.5|n60 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.113 | 0.935 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · informative · β 0 | C1@0.5|n60 | 99/400 | 0.752 | 0.071 [0.035, 0.139] | 0.111 | 0.929 | 0.889 | not assessable/not assessable/not assessable/not assessable |
| stress · 90d · φ 0.6 · none · β 0 · trend | C1@0.5|n60 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.115 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C1@0.5|n60 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.107 | 0.960 | 0.890 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C1@0.5|n60 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.110 | 0.938 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.5|n60 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.100 | 0.948 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0 | C1@0.5|n60 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.107 | 0.932 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C1@0.5|n60 | 400/400 | 0.000 | 0.290 [0.248, 0.336] | 0.405 | 0.920 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0 | C1@0.5|n60 | 400/400 | 0.000 | 0.072 [0.051, 0.102] | 0.117 | 0.922 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C1@0.5|n60 | 400/400 | 0.000 | 0.242 [0.203, 0.287] | 0.352 | 0.940 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C1@0.5|n60 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.098 | 0.955 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · trend | C1@0.5|n60 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.095 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C1@0.5|n60 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.098 | 0.948 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C1@0.5|n60 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.095 | 0.935 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.5|n60 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.092 | 0.938 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C1@0.5|n60 | 397/400 | 0.007 | 0.040 [0.025, 0.064] | 0.096 | 0.955 | 0.894 | pass/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · trend | C1@0.5|n60 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C1@0.5|n60 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.102 | 0.953 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C1@0.5|n60 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.102 | 0.940 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.5|n60 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.090 | 0.950 | 0.907 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@0.75|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | C1@0.75|n60 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.098 | 0.957 | 0.900 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@0.75|n60 | 600/600 | 0.000 | 0.572 [0.532, 0.611] | 0.723 | 0.963 | 0.920 | n/a/n/a/pass/pass |
| primary · 90d · φ 0 · mcar · β 0 | C1@0.75|n60 | 166/600 | 0.723 | 0.030 [0.013, 0.069] | 0.096 | 0.964 | 0.904 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@0.75|n60 | 170/600 | 0.717 | 0.365 [0.296, 0.439] | 0.512 | 0.953 | 0.912 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0 | C1@0.75|n60 | 600/600 | 0.000 | 0.057 [0.041, 0.078] | 0.098 | 0.942 | 0.898 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@0.75|n60 | 600/600 | 0.000 | 0.487 [0.447, 0.527] | 0.645 | 0.948 | 0.903 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@0.75|n60 | 161/600 | 0.732 | 0.031 [0.013, 0.071] | 0.075 | 0.969 | 0.925 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@0.75|n60 | 183/600 | 0.695 | 0.393 [0.326, 0.466] | 0.541 | 0.945 | 0.896 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@0.75|n60 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.117 | 0.942 | 0.877 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@0.75|n60 | 600/600 | 0.000 | 0.375 [0.337, 0.414] | 0.525 | 0.940 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@0.75|n60 | 165/600 | 0.725 | 0.073 [0.042, 0.123] | 0.109 | 0.921 | 0.891 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@0.75|n60 | 167/600 | 0.722 | 0.329 [0.263, 0.404] | 0.509 | 0.934 | 0.892 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@0.75|n60 | 600/600 | 0.000 | 0.033 [0.022, 0.051] | 0.075 | 0.960 | 0.923 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@0.75|n60 | 600/600 | 0.000 | 0.632 [0.592, 0.669] | 0.778 | 0.957 | 0.920 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@0.75|n60 | 599/600 | 0.002 | 0.060 [0.044, 0.082] | 0.110 | 0.935 | 0.886 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@0.75|n60 | 598/600 | 0.003 | 0.450 [0.410, 0.490] | 0.600 | 0.955 | 0.901 | n/a/n/a/pass/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@0.75|n60 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.070 | 0.957 | 0.923 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@0.75|n60 | 600/600 | 0.000 | 0.615 [0.575, 0.653] | 0.743 | 0.957 | 0.917 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@0.75|n60 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.093 | 0.950 | 0.903 | inconclusive/pass/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@0.75|n60 | 598/600 | 0.003 | 0.457 [0.417, 0.497] | 0.607 | 0.963 | 0.930 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@0.75|n60 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.098 | 0.955 | 0.895 | pass/inconclusive/pass/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@0.75|n60 | 600/600 | 0.000 | 0.468 [0.429, 0.508] | 0.605 | 0.940 | 0.910 | n/a/n/a/inconclusive/pass |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@0.75|n60 | 598/600 | 0.003 | 0.060 [0.044, 0.082] | 0.114 | 0.936 | 0.883 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@0.75|n60 | 600/600 | 0.000 | 0.360 [0.323, 0.399] | 0.487 | 0.950 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C1@0.75|n60 | 400/400 | 0.000 | 0.092 [0.068, 0.125] | 0.150 | 0.907 | 0.850 | fail/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0.3 | C1@0.75|n60 | 400/400 | 0.000 | 0.273 [0.231, 0.318] | 0.362 | 0.912 | 0.863 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C1@0.75|n60 | 116/400 | 0.710 | 0.034 [0.013, 0.085] | 0.112 | 0.948 | 0.888 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C1@0.75|n60 | 133/400 | 0.667 | 0.256 [0.189, 0.336] | 0.338 | 0.947 | 0.902 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C1@0.75|n60 | 85/400 | 0.787 | 0.024 [0.006, 0.082] | 0.059 | 0.976 | 0.941 | not assessable/not assessable/not assessable/not assessable |
| stress · 90d · φ 0.3 · none · β 0 · trend | C1@0.75|n60 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C1@0.75|n60 | 400/400 | 0.000 | 0.030 [0.017, 0.052] | 0.105 | 0.963 | 0.895 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C1@0.75|n60 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.083 | 0.953 | 0.917 | inconclusive/pass/inconclusive/pass |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.75|n60 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.105 | 0.953 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · informative · β 0 | C1@0.75|n60 | 99/400 | 0.752 | 0.081 [0.042, 0.151] | 0.111 | 0.909 | 0.889 | not assessable/not assessable/not assessable/not assessable |
| stress · 90d · φ 0.6 · none · β 0 · trend | C1@0.75|n60 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.102 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C1@0.75|n60 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.107 | 0.945 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C1@0.75|n60 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.117 | 0.932 | 0.877 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.75|n60 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.087 | 0.945 | 0.910 | inconclusive/pass/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0 | C1@0.75|n60 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.110 | 0.938 | 0.882 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C1@0.75|n60 | 400/400 | 0.000 | 0.273 [0.231, 0.318] | 0.403 | 0.917 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0 | C1@0.75|n60 | 400/400 | 0.000 | 0.077 [0.055, 0.108] | 0.110 | 0.922 | 0.882 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C1@0.75|n60 | 400/400 | 0.000 | 0.223 [0.184, 0.266] | 0.362 | 0.943 | 0.880 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C1@0.75|n60 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.098 | 0.955 | 0.902 | pass/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · trend | C1@0.75|n60 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C1@0.75|n60 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.098 | 0.945 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C1@0.75|n60 | 400/400 | 0.000 | 0.068 [0.047, 0.096] | 0.092 | 0.927 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C1@0.75|n60 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.100 | 0.938 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C1@0.75|n60 | 397/400 | 0.007 | 0.038 [0.023, 0.061] | 0.093 | 0.962 | 0.897 | pass/inconclusive/pass/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · trend | C1@0.75|n60 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.092 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C1@0.75|n60 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.092 | 0.943 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C1@0.75|n60 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.107 | 0.938 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C1@0.75|n60 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.092 | 0.955 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1@1|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | C1@1|n60 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.102 | 0.960 | 0.890 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1@1|n60 | 600/600 | 0.000 | 0.573 [0.533, 0.612] | 0.725 | 0.960 | 0.917 | n/a/n/a/pass/pass |
| primary · 90d · φ 0 · mcar · β 0 | C1@1|n60 | 166/600 | 0.723 | 0.030 [0.013, 0.069] | 0.102 | 0.964 | 0.886 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C1@1|n60 | 170/600 | 0.717 | 0.371 [0.302, 0.445] | 0.518 | 0.965 | 0.912 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0 | C1@1|n60 | 600/600 | 0.000 | 0.055 [0.039, 0.076] | 0.097 | 0.942 | 0.903 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1@1|n60 | 600/600 | 0.000 | 0.495 [0.455, 0.535] | 0.637 | 0.948 | 0.908 | n/a/n/a/inconclusive/pass |
| primary · 90d · φ 0.3 · mcar · β 0 | C1@1|n60 | 161/600 | 0.732 | 0.025 [0.010, 0.062] | 0.075 | 0.975 | 0.919 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1@1|n60 | 183/600 | 0.695 | 0.410 [0.341, 0.482] | 0.546 | 0.934 | 0.891 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1@1|n60 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.122 | 0.947 | 0.872 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1@1|n60 | 600/600 | 0.000 | 0.380 [0.342, 0.419] | 0.523 | 0.942 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1@1|n60 | 165/600 | 0.725 | 0.073 [0.042, 0.123] | 0.109 | 0.927 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1@1|n60 | 167/600 | 0.722 | 0.341 [0.274, 0.416] | 0.503 | 0.934 | 0.898 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1@1|n60 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.072 | 0.955 | 0.925 | pass/pass/pass/pass |
| primary · 120d · φ 0 · none · β 0.3 | C1@1|n60 | 600/600 | 0.000 | 0.630 [0.591, 0.668] | 0.782 | 0.958 | 0.915 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C1@1|n60 | 599/600 | 0.002 | 0.062 [0.045, 0.084] | 0.112 | 0.928 | 0.886 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1@1|n60 | 598/600 | 0.003 | 0.448 [0.409, 0.488] | 0.604 | 0.953 | 0.896 | n/a/n/a/pass/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C1@1|n60 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.075 | 0.960 | 0.922 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C1@1|n60 | 600/600 | 0.000 | 0.607 [0.567, 0.645] | 0.742 | 0.958 | 0.912 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.3 · mcar · β 0 | C1@1|n60 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.092 | 0.948 | 0.902 | inconclusive/pass/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1@1|n60 | 598/600 | 0.003 | 0.450 [0.410, 0.490] | 0.604 | 0.960 | 0.930 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C1@1|n60 | 600/600 | 0.000 | 0.045 [0.031, 0.065] | 0.098 | 0.953 | 0.898 | pass/inconclusive/pass/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1@1|n60 | 600/600 | 0.000 | 0.472 [0.432, 0.512] | 0.610 | 0.940 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1@1|n60 | 598/600 | 0.003 | 0.059 [0.042, 0.080] | 0.117 | 0.940 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1@1|n60 | 600/600 | 0.000 | 0.360 [0.323, 0.399] | 0.502 | 0.942 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C1@1|n60 | 400/400 | 0.000 | 0.090 [0.066, 0.122] | 0.155 | 0.905 | 0.838 | fail/fail/inconclusive/fail |
| stress · 90d · φ 0.8 · none · β 0.3 | C1@1|n60 | 400/400 | 0.000 | 0.282 [0.241, 0.329] | 0.355 | 0.915 | 0.868 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C1@1|n60 | 116/400 | 0.710 | 0.052 [0.024, 0.108] | 0.103 | 0.948 | 0.888 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C1@1|n60 | 133/400 | 0.667 | 0.248 [0.182, 0.328] | 0.331 | 0.940 | 0.902 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C1@1|n60 | 85/400 | 0.787 | 0.012 [0.002, 0.064] | 0.059 | 0.988 | 0.941 | not assessable/not assessable/not assessable/not assessable |
| stress · 90d · φ 0.3 · none · β 0 · trend | C1@1|n60 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C1@1|n60 | 400/400 | 0.000 | 0.033 [0.019, 0.055] | 0.107 | 0.963 | 0.887 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C1@1|n60 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.085 | 0.953 | 0.915 | inconclusive/pass/inconclusive/pass |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C1@1|n60 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.102 | 0.948 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · informative · β 0 | C1@1|n60 | 99/400 | 0.752 | 0.071 [0.035, 0.139] | 0.111 | 0.909 | 0.889 | not assessable/not assessable/not assessable/not assessable |
| stress · 90d · φ 0.6 · none · β 0 · trend | C1@1|n60 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C1@1|n60 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.105 | 0.945 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C1@1|n60 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.113 | 0.935 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C1@1|n60 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.092 | 0.943 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0 | C1@1|n60 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.110 | 0.935 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C1@1|n60 | 400/400 | 0.000 | 0.285 [0.243, 0.331] | 0.400 | 0.922 | 0.875 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0 | C1@1|n60 | 400/400 | 0.000 | 0.075 [0.053, 0.105] | 0.113 | 0.920 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C1@1|n60 | 400/400 | 0.000 | 0.225 [0.187, 0.268] | 0.355 | 0.943 | 0.890 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C1@1|n60 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.087 | 0.955 | 0.910 | inconclusive/pass/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · trend | C1@1|n60 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.105 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C1@1|n60 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.092 | 0.945 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C1@1|n60 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.092 | 0.930 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C1@1|n60 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.107 | 0.943 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C1@1|n60 | 397/400 | 0.007 | 0.040 [0.025, 0.064] | 0.103 | 0.955 | 0.894 | pass/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · trend | C1@1|n60 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.087 | – | – | inconclusive/pass/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C1@1|n60 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.092 | 0.940 | 0.905 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C1@1|n60 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.100 | 0.938 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C1@1|n60 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.098 | 0.950 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C2|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | C2|n60 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.103 | 0.942 | 0.893 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C2|n60 | 600/600 | 0.000 | 0.800 [0.766, 0.830] | 0.880 | 0.963 | 0.898 | n/a/n/a/pass/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C2|n60 | 166/600 | 0.723 | 0.048 [0.025, 0.092] | 0.084 | 0.952 | 0.916 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C2|n60 | 170/600 | 0.717 | 0.541 [0.466, 0.614] | 0.724 | 0.953 | 0.924 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0 | C2|n60 | 600/600 | 0.000 | 0.055 [0.039, 0.076] | 0.113 | 0.942 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C2|n60 | 600/600 | 0.000 | 0.782 [0.747, 0.813] | 0.870 | 0.947 | 0.902 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C2|n60 | 161/600 | 0.732 | 0.031 [0.013, 0.071] | 0.106 | 0.963 | 0.894 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C2|n60 | 183/600 | 0.695 | 0.574 [0.501, 0.643] | 0.710 | 0.956 | 0.913 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C2|n60 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.092 | 0.955 | 0.902 | pass/pass/pass/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C2|n60 | 600/600 | 0.000 | 0.772 [0.736, 0.803] | 0.843 | 0.947 | 0.888 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C2|n60 | 165/600 | 0.725 | 0.079 [0.047, 0.130] | 0.121 | 0.921 | 0.879 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C2|n60 | 167/600 | 0.722 | 0.611 [0.535, 0.681] | 0.737 | 0.952 | 0.904 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C2|n60 | 600/600 | 0.000 | 0.045 [0.031, 0.065] | 0.102 | 0.950 | 0.892 | pass/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0.3 | C2|n60 | 600/600 | 0.000 | 0.867 [0.837, 0.892] | 0.928 | 0.953 | 0.910 | n/a/n/a/pass/pass |
| primary · 120d · φ 0 · mcar · β 0 | C2|n60 | 599/600 | 0.002 | 0.053 [0.038, 0.074] | 0.104 | 0.942 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C2|n60 | 598/600 | 0.003 | 0.661 [0.622, 0.697] | 0.774 | 0.946 | 0.891 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C2|n60 | 600/600 | 0.000 | 0.047 [0.032, 0.067] | 0.090 | 0.950 | 0.908 | inconclusive/pass/inconclusive/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C2|n60 | 600/600 | 0.000 | 0.892 [0.864, 0.914] | 0.945 | 0.953 | 0.905 | n/a/n/a/pass/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C2|n60 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.087 | 0.957 | 0.908 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C2|n60 | 598/600 | 0.003 | 0.697 [0.659, 0.733] | 0.803 | 0.955 | 0.921 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · none · β 0 | C2|n60 | 600/600 | 0.000 | 0.032 [0.020, 0.049] | 0.070 | 0.968 | 0.927 | pass/pass/pass/pass |
| primary · 120d · φ 0.6 · none · β 0.3 | C2|n60 | 600/600 | 0.000 | 0.885 [0.857, 0.908] | 0.920 | 0.947 | 0.908 | n/a/n/a/inconclusive/pass |
| primary · 120d · φ 0.6 · mcar · β 0 | C2|n60 | 598/600 | 0.003 | 0.064 [0.047, 0.086] | 0.115 | 0.933 | 0.881 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C2|n60 | 600/600 | 0.000 | 0.692 [0.654, 0.727] | 0.793 | 0.957 | 0.902 | n/a/n/a/pass/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C2|n60 | 400/400 | 0.000 | 0.063 [0.043, 0.091] | 0.107 | 0.932 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0.3 | C2|n60 | 400/400 | 0.000 | 0.743 [0.697, 0.783] | 0.828 | 0.945 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C2|n60 | 116/400 | 0.710 | 0.060 [0.030, 0.119] | 0.112 | 0.940 | 0.879 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C2|n60 | 133/400 | 0.667 | 0.556 [0.472, 0.638] | 0.669 | 0.925 | 0.910 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C2|n60 | 85/400 | 0.787 | 0.059 [0.025, 0.130] | 0.141 | 0.941 | 0.859 | not assessable/not assessable/not assessable/not assessable |
| stress · 90d · φ 0.3 · none · β 0 · trend | C2|n60 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.117 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C2|n60 | 400/400 | 0.000 | 0.035 [0.021, 0.058] | 0.090 | 0.963 | 0.905 | pass/inconclusive/pass/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C2|n60 | 400/400 | 0.000 | 0.035 [0.021, 0.058] | 0.083 | 0.963 | 0.915 | pass/pass/pass/pass |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C2|n60 | 400/400 | 0.000 | 0.030 [0.017, 0.052] | 0.080 | 0.963 | 0.920 | pass/pass/pass/pass |
| stress · 90d · φ 0.6 · informative · β 0 | C2|n60 | 99/400 | 0.752 | 0.040 [0.016, 0.099] | 0.111 | 0.949 | 0.889 | not assessable/not assessable/not assessable/not assessable |
| stress · 90d · φ 0.6 · none · β 0 · trend | C2|n60 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.102 | – | – | pass/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C2|n60 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.113 | 0.950 | 0.885 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C2|n60 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.090 | 0.948 | 0.907 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C2|n60 | 400/400 | 0.000 | 0.030 [0.017, 0.052] | 0.070 | 0.970 | 0.927 | pass/pass/pass/pass |
| stress · 120d · φ 0.8 · none · β 0 | C2|n60 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.107 | 0.950 | 0.887 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C2|n60 | 400/400 | 0.000 | 0.873 [0.836, 0.902] | 0.907 | 0.943 | 0.840 | n/a/n/a/inconclusive/fail |
| stress · 120d · φ 0.8 · mcar · β 0 | C2|n60 | 400/400 | 0.000 | 0.028 [0.015, 0.049] | 0.090 | 0.973 | 0.907 | pass/inconclusive/pass/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C2|n60 | 400/400 | 0.000 | 0.675 [0.628, 0.719] | 0.790 | 0.940 | 0.895 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C2|n60 | 400/400 | 0.000 | 0.028 [0.015, 0.049] | 0.063 | 0.973 | 0.935 | pass/pass/pass/pass |
| stress · 120d · φ 0.3 · none · β 0 · trend | C2|n60 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C2|n60 | 400/400 | 0.000 | 0.045 [0.029, 0.070] | 0.098 | 0.950 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C2|n60 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.110 | 0.927 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C2|n60 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.110 | 0.935 | 0.890 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C2|n60 | 397/400 | 0.007 | 0.035 [0.021, 0.058] | 0.086 | 0.965 | 0.914 | pass/pass/pass/pass |
| stress · 120d · φ 0.6 · none · β 0 · trend | C2|n60 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.083 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C2|n60 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.117 | 0.932 | 0.877 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C2|n60 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.100 | 0.948 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C2|n60 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.102 | 0.945 | 0.895 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 30d · φ 0 · none · β 0 | naive|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | naive|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | naive|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | naive|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | naive|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | naive|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | naive|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | naive|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | naive|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | naive|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | naive|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | naive|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | naive|n30 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.112 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.592 [0.552, 0.630] | 0.700 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | naive|n30 | 597/600 | 0.005 | 0.054 [0.038, 0.075] | 0.111 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | naive|n30 | 585/600 | 0.025 | 0.403 [0.364, 0.444] | 0.504 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | naive|n30 | 600/600 | 0.000 | 0.075 [0.057, 0.099] | 0.143 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.540 [0.500, 0.579] | 0.645 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | naive|n30 | 589/600 | 0.018 | 0.039 [0.026, 0.058] | 0.087 | – | – | pass/pass/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | naive|n30 | 589/600 | 0.018 | 0.380 [0.342, 0.420] | 0.486 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | naive|n30 | 600/600 | 0.000 | 0.177 [0.148, 0.209] | 0.263 | – | – | fail/fail/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.538 [0.498, 0.578] | 0.620 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | naive|n30 | 594/600 | 0.010 | 0.121 [0.097, 0.150] | 0.195 | – | – | fail/fail/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | naive|n30 | 593/600 | 0.012 | 0.425 [0.386, 0.465] | 0.508 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | naive|n30 | 600/600 | 0.000 | 0.043 [0.030, 0.063] | 0.108 | – | – | pass/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.760 [0.724, 0.792] | 0.850 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | naive|n30 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.082 | – | – | pass/pass/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.512 [0.472, 0.551] | 0.627 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | naive|n30 | 600/600 | 0.000 | 0.078 [0.059, 0.103] | 0.135 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.735 [0.698, 0.769] | 0.815 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | naive|n30 | 600/600 | 0.000 | 0.065 [0.048, 0.088] | 0.113 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.557 [0.517, 0.596] | 0.673 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | naive|n30 | 600/600 | 0.000 | 0.152 [0.125, 0.183] | 0.242 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.658 [0.619, 0.695] | 0.750 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | naive|n30 | 600/600 | 0.000 | 0.130 [0.105, 0.159] | 0.203 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.547 [0.507, 0.586] | 0.648 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | naive|n30 | 600/600 | 0.000 | 0.048 [0.034, 0.069] | 0.090 | – | – | inconclusive/pass/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.843 [0.812, 0.870] | 0.915 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | naive|n30 | 600/600 | 0.000 | 0.053 [0.038, 0.074] | 0.120 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.615 [0.575, 0.653] | 0.732 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | naive|n30 | 600/600 | 0.000 | 0.068 [0.051, 0.091] | 0.127 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.852 [0.821, 0.878] | 0.898 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | naive|n30 | 600/600 | 0.000 | 0.057 [0.041, 0.078] | 0.120 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.677 [0.638, 0.713] | 0.768 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | naive|n30 | 600/600 | 0.000 | 0.167 [0.139, 0.199] | 0.235 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.817 [0.784, 0.846] | 0.872 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | naive|n30 | 600/600 | 0.000 | 0.117 [0.093, 0.145] | 0.187 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | naive|n30 | 600/600 | 0.000 | 0.647 [0.608, 0.684] | 0.740 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0 | naive|n30 | 400/400 | 0.000 | 0.323 [0.279, 0.370] | 0.407 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0.3 | naive|n30 | 400/400 | 0.000 | 0.660 [0.612, 0.705] | 0.723 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0 | naive|n30 | 400/400 | 0.000 | 0.220 [0.182, 0.263] | 0.333 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0.3 | naive|n30 | 400/400 | 0.000 | 0.552 [0.504, 0.600] | 0.608 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.3 · informative · β 0 | naive|n30 | 400/400 | 0.000 | 0.075 [0.053, 0.105] | 0.117 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · trend | naive|n30 | 400/400 | 0.000 | 0.080 [0.057, 0.111] | 0.152 | – | – | inconclusive/fail/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | naive|n30 | 400/400 | 0.000 | 0.083 [0.059, 0.114] | 0.142 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | naive|n30 | 400/400 | 0.000 | 0.100 [0.074, 0.133] | 0.165 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | naive|n30 | 400/400 | 0.000 | 0.070 [0.049, 0.099] | 0.120 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · informative · β 0 | naive|n30 | 400/400 | 0.000 | 0.110 [0.083, 0.144] | 0.177 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · trend | naive|n30 | 400/400 | 0.000 | 0.180 [0.145, 0.221] | 0.270 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | naive|n30 | 400/400 | 0.000 | 0.140 [0.109, 0.177] | 0.210 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | naive|n30 | 400/400 | 0.000 | 0.170 [0.136, 0.210] | 0.240 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | naive|n30 | 400/400 | 0.000 | 0.142 [0.112, 0.180] | 0.258 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0 | naive|n30 | 400/400 | 0.000 | 0.343 [0.298, 0.390] | 0.405 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0.3 | naive|n30 | 400/400 | 0.000 | 0.730 [0.684, 0.771] | 0.782 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0 | naive|n30 | 400/400 | 0.000 | 0.240 [0.201, 0.284] | 0.310 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0.3 | naive|n30 | 400/400 | 0.000 | 0.620 [0.572, 0.666] | 0.690 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.3 · informative · β 0 | naive|n30 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · trend | naive|n30 | 400/400 | 0.000 | 0.095 [0.070, 0.128] | 0.158 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | naive|n30 | 400/400 | 0.000 | 0.080 [0.057, 0.111] | 0.138 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | naive|n30 | 400/400 | 0.000 | 0.080 [0.057, 0.111] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | naive|n30 | 400/400 | 0.000 | 0.087 [0.064, 0.119] | 0.152 | – | – | inconclusive/fail/n/a/n/a |
| stress · 120d · φ 0.6 · informative · β 0 | naive|n30 | 400/400 | 0.000 | 0.105 [0.079, 0.139] | 0.193 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · trend | naive|n30 | 400/400 | 0.000 | 0.182 [0.148, 0.223] | 0.253 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | naive|n30 | 400/400 | 0.000 | 0.147 [0.116, 0.186] | 0.212 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | naive|n30 | 400/400 | 0.000 | 0.172 [0.139, 0.213] | 0.258 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | naive|n30 | 400/400 | 0.000 | 0.155 [0.123, 0.194] | 0.220 | – | – | fail/fail/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | ess|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | ess|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | ess|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | ess|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | ess|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | ess|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | ess|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | ess|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | ess|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | ess|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | ess|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | ess|n30 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | ess|n30 | 600/600 | 0.000 | 0.043 [0.030, 0.063] | 0.098 | – | – | pass/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.555 [0.515, 0.594] | 0.680 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | ess|n30 | 597/600 | 0.005 | 0.034 [0.022, 0.051] | 0.089 | – | – | pass/pass/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | ess|n30 | 585/600 | 0.025 | 0.345 [0.308, 0.385] | 0.462 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | ess|n30 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.478 [0.439, 0.518] | 0.593 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | ess|n30 | 589/600 | 0.018 | 0.029 [0.018, 0.046] | 0.065 | – | – | pass/pass/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | ess|n30 | 589/600 | 0.018 | 0.299 [0.263, 0.337] | 0.423 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | ess|n30 | 600/600 | 0.000 | 0.058 [0.042, 0.080] | 0.133 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.338 [0.302, 0.377] | 0.455 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | ess|n30 | 594/600 | 0.010 | 0.034 [0.022, 0.051] | 0.077 | – | – | pass/pass/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | ess|n30 | 593/600 | 0.012 | 0.221 [0.189, 0.256] | 0.354 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | ess|n30 | 600/600 | 0.000 | 0.033 [0.022, 0.051] | 0.092 | – | – | pass/pass/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.742 [0.705, 0.775] | 0.838 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | ess|n30 | 600/600 | 0.000 | 0.028 [0.018, 0.045] | 0.067 | – | – | pass/pass/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.462 [0.422, 0.502] | 0.587 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | ess|n30 | 600/600 | 0.000 | 0.055 [0.039, 0.076] | 0.108 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.682 [0.643, 0.718] | 0.780 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | ess|n30 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.082 | – | – | inconclusive/pass/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.467 [0.427, 0.507] | 0.613 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | ess|n30 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.097 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.470 [0.430, 0.510] | 0.600 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | ess|n30 | 600/600 | 0.000 | 0.038 [0.026, 0.057] | 0.087 | – | – | pass/pass/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.330 [0.294, 0.369] | 0.480 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | ess|n30 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.083 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.835 [0.803, 0.863] | 0.905 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | ess|n30 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.102 | – | – | pass/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.580 [0.540, 0.619] | 0.707 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | ess|n30 | 600/600 | 0.000 | 0.057 [0.041, 0.078] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.813 [0.780, 0.842] | 0.880 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | ess|n30 | 600/600 | 0.000 | 0.037 [0.024, 0.055] | 0.082 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.590 [0.550, 0.629] | 0.727 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | ess|n30 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.102 | – | – | pass/inconclusive/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.607 [0.567, 0.645] | 0.727 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | ess|n30 | 600/600 | 0.000 | 0.035 [0.023, 0.053] | 0.070 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | ess|n30 | 600/600 | 0.000 | 0.407 [0.368, 0.446] | 0.547 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0 | ess|n30 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.147 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0.3 | ess|n30 | 400/400 | 0.000 | 0.302 [0.260, 0.349] | 0.448 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0 | ess|n30 | 400/400 | 0.000 | 0.025 [0.014, 0.045] | 0.058 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0.3 | ess|n30 | 400/400 | 0.000 | 0.170 [0.136, 0.210] | 0.305 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.3 · informative · β 0 | ess|n30 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.087 | – | – | inconclusive/pass/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · trend | ess|n30 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.117 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | ess|n30 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | ess|n30 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.107 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | ess|n30 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.083 | – | – | inconclusive/pass/n/a/n/a |
| stress · 90d · φ 0.6 · informative · β 0 | ess|n30 | 400/400 | 0.000 | 0.048 [0.031, 0.073] | 0.072 | – | – | inconclusive/pass/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · trend | ess|n30 | 400/400 | 0.000 | 0.077 [0.055, 0.108] | 0.140 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | ess|n30 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.087 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | ess|n30 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | ess|n30 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.063 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0 | ess|n30 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0.3 | ess|n30 | 400/400 | 0.000 | 0.360 [0.314, 0.408] | 0.470 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0 | ess|n30 | 400/400 | 0.000 | 0.007 [0.003, 0.022] | 0.070 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0.3 | ess|n30 | 400/400 | 0.000 | 0.205 [0.168, 0.247] | 0.328 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.3 · informative · β 0 | ess|n30 | 400/400 | 0.000 | 0.035 [0.021, 0.058] | 0.075 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · trend | ess|n30 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | ess|n30 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.092 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | ess|n30 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.095 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | ess|n30 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · informative · β 0 | ess|n30 | 400/400 | 0.000 | 0.030 [0.017, 0.052] | 0.075 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · trend | ess|n30 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.125 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | ess|n30 | 400/400 | 0.000 | 0.033 [0.019, 0.055] | 0.113 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | ess|n30 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | ess|n30 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | naive|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | naive|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | naive|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | naive|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | naive|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | naive|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | naive|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | naive|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | naive|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | naive|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | naive|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | naive|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | naive|n45 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.112 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | naive|n45 | 600/600 | 0.000 | 0.592 [0.552, 0.630] | 0.700 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | naive|n45 | 17/600 | 0.972 | 0.000 [0.000, 0.184] | 0.059 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | naive|n45 | 12/600 | 0.980 | 0.500 [0.254, 0.746] | 0.667 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | naive|n45 | 600/600 | 0.000 | 0.075 [0.057, 0.099] | 0.143 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | naive|n45 | 600/600 | 0.000 | 0.540 [0.500, 0.579] | 0.645 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | naive|n45 | 9/600 | 0.985 | 0.000 [0.000, 0.299] | 0.000 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | naive|n45 | 20/600 | 0.967 | 0.450 [0.258, 0.658] | 0.600 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | naive|n45 | 600/600 | 0.000 | 0.177 [0.148, 0.209] | 0.263 | – | – | fail/fail/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | naive|n45 | 600/600 | 0.000 | 0.538 [0.498, 0.578] | 0.620 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | naive|n45 | 21/600 | 0.965 | 0.238 [0.106, 0.451] | 0.286 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | naive|n45 | 13/600 | 0.978 | 0.692 [0.424, 0.873] | 0.692 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | naive|n45 | 600/600 | 0.000 | 0.043 [0.030, 0.063] | 0.108 | – | – | pass/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | naive|n45 | 600/600 | 0.000 | 0.760 [0.724, 0.792] | 0.850 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | naive|n45 | 598/600 | 0.003 | 0.038 [0.026, 0.057] | 0.082 | – | – | pass/pass/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | naive|n45 | 597/600 | 0.005 | 0.513 [0.473, 0.552] | 0.628 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | naive|n45 | 600/600 | 0.000 | 0.078 [0.059, 0.103] | 0.135 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | naive|n45 | 600/600 | 0.000 | 0.735 [0.698, 0.769] | 0.815 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | naive|n45 | 597/600 | 0.005 | 0.065 [0.048, 0.088] | 0.112 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | naive|n45 | 596/600 | 0.007 | 0.560 [0.520, 0.600] | 0.678 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | naive|n45 | 600/600 | 0.000 | 0.152 [0.125, 0.183] | 0.242 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | naive|n45 | 600/600 | 0.000 | 0.658 [0.619, 0.695] | 0.750 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | naive|n45 | 598/600 | 0.003 | 0.129 [0.104, 0.158] | 0.202 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | naive|n45 | 598/600 | 0.003 | 0.547 [0.507, 0.586] | 0.649 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | naive|n45 | 600/600 | 0.000 | 0.048 [0.034, 0.069] | 0.090 | – | – | inconclusive/pass/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | naive|n45 | 600/600 | 0.000 | 0.843 [0.812, 0.870] | 0.915 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | naive|n45 | 600/600 | 0.000 | 0.053 [0.038, 0.074] | 0.120 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | naive|n45 | 600/600 | 0.000 | 0.615 [0.575, 0.653] | 0.732 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | naive|n45 | 600/600 | 0.000 | 0.068 [0.051, 0.091] | 0.127 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | naive|n45 | 600/600 | 0.000 | 0.852 [0.821, 0.878] | 0.898 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | naive|n45 | 600/600 | 0.000 | 0.057 [0.041, 0.078] | 0.120 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | naive|n45 | 600/600 | 0.000 | 0.677 [0.638, 0.713] | 0.768 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | naive|n45 | 600/600 | 0.000 | 0.167 [0.139, 0.199] | 0.235 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | naive|n45 | 600/600 | 0.000 | 0.817 [0.784, 0.846] | 0.872 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | naive|n45 | 600/600 | 0.000 | 0.117 [0.093, 0.145] | 0.187 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | naive|n45 | 600/600 | 0.000 | 0.647 [0.608, 0.684] | 0.740 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0 | naive|n45 | 400/400 | 0.000 | 0.323 [0.279, 0.370] | 0.407 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0.3 | naive|n45 | 400/400 | 0.000 | 0.660 [0.612, 0.705] | 0.723 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0 | naive|n45 | 400/400 | 0.000 | 0.220 [0.182, 0.263] | 0.333 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0.3 | naive|n45 | 399/400 | 0.002 | 0.554 [0.505, 0.602] | 0.607 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.3 · informative · β 0 | naive|n45 | 395/400 | 0.012 | 0.076 [0.054, 0.106] | 0.119 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · trend | naive|n45 | 400/400 | 0.000 | 0.080 [0.057, 0.111] | 0.152 | – | – | inconclusive/fail/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | naive|n45 | 400/400 | 0.000 | 0.083 [0.059, 0.114] | 0.142 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | naive|n45 | 400/400 | 0.000 | 0.100 [0.074, 0.133] | 0.165 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | naive|n45 | 400/400 | 0.000 | 0.070 [0.049, 0.099] | 0.120 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · informative · β 0 | naive|n45 | 396/400 | 0.010 | 0.111 [0.084, 0.146] | 0.179 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · trend | naive|n45 | 400/400 | 0.000 | 0.180 [0.145, 0.221] | 0.270 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | naive|n45 | 400/400 | 0.000 | 0.140 [0.109, 0.177] | 0.210 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | naive|n45 | 400/400 | 0.000 | 0.170 [0.136, 0.210] | 0.240 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | naive|n45 | 400/400 | 0.000 | 0.142 [0.112, 0.180] | 0.258 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0 | naive|n45 | 400/400 | 0.000 | 0.343 [0.298, 0.390] | 0.405 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0.3 | naive|n45 | 400/400 | 0.000 | 0.730 [0.684, 0.771] | 0.782 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0 | naive|n45 | 400/400 | 0.000 | 0.240 [0.201, 0.284] | 0.310 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0.3 | naive|n45 | 400/400 | 0.000 | 0.620 [0.572, 0.666] | 0.690 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.3 · informative · β 0 | naive|n45 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · trend | naive|n45 | 400/400 | 0.000 | 0.095 [0.070, 0.128] | 0.158 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | naive|n45 | 400/400 | 0.000 | 0.080 [0.057, 0.111] | 0.138 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | naive|n45 | 400/400 | 0.000 | 0.080 [0.057, 0.111] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | naive|n45 | 400/400 | 0.000 | 0.087 [0.064, 0.119] | 0.152 | – | – | inconclusive/fail/n/a/n/a |
| stress · 120d · φ 0.6 · informative · β 0 | naive|n45 | 400/400 | 0.000 | 0.105 [0.079, 0.139] | 0.193 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · trend | naive|n45 | 400/400 | 0.000 | 0.182 [0.148, 0.223] | 0.253 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | naive|n45 | 400/400 | 0.000 | 0.147 [0.116, 0.186] | 0.212 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | naive|n45 | 400/400 | 0.000 | 0.172 [0.139, 0.213] | 0.258 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | naive|n45 | 400/400 | 0.000 | 0.155 [0.123, 0.194] | 0.220 | – | – | fail/fail/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | ess|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | ess|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | ess|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | ess|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | ess|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | ess|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | ess|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | ess|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | ess|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | ess|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | ess|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | ess|n45 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | ess|n45 | 600/600 | 0.000 | 0.043 [0.030, 0.063] | 0.098 | – | – | pass/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | ess|n45 | 600/600 | 0.000 | 0.555 [0.515, 0.594] | 0.680 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | ess|n45 | 17/600 | 0.972 | 0.000 [0.000, 0.184] | 0.059 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | ess|n45 | 12/600 | 0.980 | 0.500 [0.254, 0.746] | 0.583 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | ess|n45 | 600/600 | 0.000 | 0.050 [0.035, 0.070] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | ess|n45 | 600/600 | 0.000 | 0.478 [0.439, 0.518] | 0.593 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | ess|n45 | 9/600 | 0.985 | 0.000 [0.000, 0.299] | 0.000 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | ess|n45 | 20/600 | 0.967 | 0.400 [0.219, 0.613] | 0.550 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | ess|n45 | 600/600 | 0.000 | 0.058 [0.042, 0.080] | 0.133 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | ess|n45 | 600/600 | 0.000 | 0.338 [0.302, 0.377] | 0.455 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | ess|n45 | 21/600 | 0.965 | 0.048 [0.008, 0.227] | 0.095 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | ess|n45 | 13/600 | 0.978 | 0.462 [0.232, 0.709] | 0.615 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | ess|n45 | 600/600 | 0.000 | 0.033 [0.022, 0.051] | 0.092 | – | – | pass/pass/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | ess|n45 | 600/600 | 0.000 | 0.742 [0.705, 0.775] | 0.838 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | ess|n45 | 598/600 | 0.003 | 0.028 [0.018, 0.045] | 0.067 | – | – | pass/pass/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | ess|n45 | 597/600 | 0.005 | 0.462 [0.423, 0.502] | 0.588 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | ess|n45 | 600/600 | 0.000 | 0.055 [0.039, 0.076] | 0.108 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | ess|n45 | 600/600 | 0.000 | 0.682 [0.643, 0.718] | 0.780 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | ess|n45 | 597/600 | 0.005 | 0.050 [0.035, 0.071] | 0.082 | – | – | inconclusive/pass/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | ess|n45 | 596/600 | 0.007 | 0.470 [0.430, 0.510] | 0.617 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | ess|n45 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.097 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | ess|n45 | 600/600 | 0.000 | 0.470 [0.430, 0.510] | 0.600 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | ess|n45 | 598/600 | 0.003 | 0.038 [0.026, 0.057] | 0.087 | – | – | pass/pass/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | ess|n45 | 598/600 | 0.003 | 0.331 [0.295, 0.370] | 0.482 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | ess|n45 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.083 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | ess|n45 | 600/600 | 0.000 | 0.835 [0.803, 0.863] | 0.905 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | ess|n45 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.102 | – | – | pass/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | ess|n45 | 600/600 | 0.000 | 0.580 [0.540, 0.619] | 0.707 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | ess|n45 | 600/600 | 0.000 | 0.057 [0.041, 0.078] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | ess|n45 | 600/600 | 0.000 | 0.813 [0.780, 0.842] | 0.880 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | ess|n45 | 600/600 | 0.000 | 0.037 [0.024, 0.055] | 0.082 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | ess|n45 | 600/600 | 0.000 | 0.590 [0.550, 0.629] | 0.727 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | ess|n45 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.102 | – | – | pass/inconclusive/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | ess|n45 | 600/600 | 0.000 | 0.607 [0.567, 0.645] | 0.727 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | ess|n45 | 600/600 | 0.000 | 0.035 [0.023, 0.053] | 0.070 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | ess|n45 | 600/600 | 0.000 | 0.407 [0.368, 0.446] | 0.547 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0 | ess|n45 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.147 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0.3 | ess|n45 | 400/400 | 0.000 | 0.302 [0.260, 0.349] | 0.448 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0 | ess|n45 | 400/400 | 0.000 | 0.025 [0.014, 0.045] | 0.058 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0.3 | ess|n45 | 399/400 | 0.002 | 0.170 [0.137, 0.210] | 0.306 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.3 · informative · β 0 | ess|n45 | 395/400 | 0.012 | 0.053 [0.035, 0.080] | 0.089 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · trend | ess|n45 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.117 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | ess|n45 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | ess|n45 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.107 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | ess|n45 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.083 | – | – | inconclusive/pass/n/a/n/a |
| stress · 90d · φ 0.6 · informative · β 0 | ess|n45 | 396/400 | 0.010 | 0.048 [0.031, 0.074] | 0.073 | – | – | inconclusive/pass/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · trend | ess|n45 | 400/400 | 0.000 | 0.077 [0.055, 0.108] | 0.140 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | ess|n45 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.087 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | ess|n45 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | ess|n45 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.063 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0 | ess|n45 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0.3 | ess|n45 | 400/400 | 0.000 | 0.360 [0.314, 0.408] | 0.470 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0 | ess|n45 | 400/400 | 0.000 | 0.007 [0.003, 0.022] | 0.070 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0.3 | ess|n45 | 400/400 | 0.000 | 0.205 [0.168, 0.247] | 0.328 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.3 · informative · β 0 | ess|n45 | 400/400 | 0.000 | 0.035 [0.021, 0.058] | 0.075 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · trend | ess|n45 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | ess|n45 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.092 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | ess|n45 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.095 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | ess|n45 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · informative · β 0 | ess|n45 | 400/400 | 0.000 | 0.030 [0.017, 0.052] | 0.075 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · trend | ess|n45 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.125 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | ess|n45 | 400/400 | 0.000 | 0.033 [0.019, 0.055] | 0.113 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | ess|n45 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | ess|n45 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | naive|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | naive|n60 | 600/600 | 0.000 | 0.043 [0.030, 0.063] | 0.108 | – | – | pass/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | naive|n60 | 600/600 | 0.000 | 0.760 [0.724, 0.792] | 0.850 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | naive|n60 | 166/600 | 0.723 | 0.048 [0.025, 0.092] | 0.090 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | naive|n60 | 170/600 | 0.717 | 0.571 [0.495, 0.643] | 0.688 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | naive|n60 | 600/600 | 0.000 | 0.078 [0.059, 0.103] | 0.135 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | naive|n60 | 600/600 | 0.000 | 0.735 [0.698, 0.769] | 0.815 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | naive|n60 | 161/600 | 0.732 | 0.062 [0.034, 0.111] | 0.099 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | naive|n60 | 183/600 | 0.695 | 0.590 [0.518, 0.659] | 0.694 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | naive|n60 | 600/600 | 0.000 | 0.152 [0.125, 0.183] | 0.242 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | naive|n60 | 600/600 | 0.000 | 0.658 [0.619, 0.695] | 0.750 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | naive|n60 | 165/600 | 0.725 | 0.127 [0.085, 0.187] | 0.194 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | naive|n60 | 167/600 | 0.722 | 0.593 [0.517, 0.664] | 0.677 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | naive|n60 | 600/600 | 0.000 | 0.048 [0.034, 0.069] | 0.090 | – | – | inconclusive/pass/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | naive|n60 | 600/600 | 0.000 | 0.843 [0.812, 0.870] | 0.915 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | naive|n60 | 599/600 | 0.002 | 0.053 [0.038, 0.074] | 0.119 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | naive|n60 | 598/600 | 0.003 | 0.614 [0.574, 0.652] | 0.731 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | naive|n60 | 600/600 | 0.000 | 0.068 [0.051, 0.091] | 0.127 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | naive|n60 | 600/600 | 0.000 | 0.852 [0.821, 0.878] | 0.898 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | naive|n60 | 600/600 | 0.000 | 0.057 [0.041, 0.078] | 0.120 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | naive|n60 | 598/600 | 0.003 | 0.677 [0.639, 0.713] | 0.769 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | naive|n60 | 600/600 | 0.000 | 0.167 [0.139, 0.199] | 0.235 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | naive|n60 | 600/600 | 0.000 | 0.817 [0.784, 0.846] | 0.872 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | naive|n60 | 598/600 | 0.003 | 0.117 [0.094, 0.145] | 0.187 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | naive|n60 | 600/600 | 0.000 | 0.647 [0.608, 0.684] | 0.740 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0 | naive|n60 | 400/400 | 0.000 | 0.323 [0.279, 0.370] | 0.407 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0.3 | naive|n60 | 400/400 | 0.000 | 0.660 [0.612, 0.705] | 0.723 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0 | naive|n60 | 116/400 | 0.710 | 0.198 [0.136, 0.280] | 0.284 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0.3 | naive|n60 | 133/400 | 0.667 | 0.602 [0.517, 0.681] | 0.654 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.3 · informative · β 0 | naive|n60 | 85/400 | 0.787 | 0.071 [0.033, 0.146] | 0.129 | – | – | not assessable/not assessable/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · trend | naive|n60 | 400/400 | 0.000 | 0.080 [0.057, 0.111] | 0.152 | – | – | inconclusive/fail/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | naive|n60 | 400/400 | 0.000 | 0.083 [0.059, 0.114] | 0.142 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | naive|n60 | 400/400 | 0.000 | 0.100 [0.074, 0.133] | 0.165 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | naive|n60 | 400/400 | 0.000 | 0.070 [0.049, 0.099] | 0.120 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · informative · β 0 | naive|n60 | 99/400 | 0.752 | 0.111 [0.063, 0.188] | 0.162 | – | – | not assessable/not assessable/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · trend | naive|n60 | 400/400 | 0.000 | 0.180 [0.145, 0.221] | 0.270 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | naive|n60 | 400/400 | 0.000 | 0.140 [0.109, 0.177] | 0.210 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | naive|n60 | 400/400 | 0.000 | 0.170 [0.136, 0.210] | 0.240 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | naive|n60 | 400/400 | 0.000 | 0.142 [0.112, 0.180] | 0.258 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0 | naive|n60 | 400/400 | 0.000 | 0.343 [0.298, 0.390] | 0.405 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0.3 | naive|n60 | 400/400 | 0.000 | 0.730 [0.684, 0.771] | 0.782 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0 | naive|n60 | 400/400 | 0.000 | 0.240 [0.201, 0.284] | 0.310 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0.3 | naive|n60 | 400/400 | 0.000 | 0.620 [0.572, 0.666] | 0.690 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.3 · informative · β 0 | naive|n60 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · trend | naive|n60 | 400/400 | 0.000 | 0.095 [0.070, 0.128] | 0.158 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | naive|n60 | 400/400 | 0.000 | 0.080 [0.057, 0.111] | 0.138 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | naive|n60 | 400/400 | 0.000 | 0.080 [0.057, 0.111] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | naive|n60 | 400/400 | 0.000 | 0.087 [0.064, 0.119] | 0.152 | – | – | inconclusive/fail/n/a/n/a |
| stress · 120d · φ 0.6 · informative · β 0 | naive|n60 | 397/400 | 0.007 | 0.106 [0.079, 0.140] | 0.191 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · trend | naive|n60 | 400/400 | 0.000 | 0.182 [0.148, 0.223] | 0.253 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | naive|n60 | 400/400 | 0.000 | 0.147 [0.116, 0.186] | 0.212 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | naive|n60 | 400/400 | 0.000 | 0.172 [0.139, 0.213] | 0.258 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | naive|n60 | 400/400 | 0.000 | 0.155 [0.123, 0.194] | 0.220 | – | – | fail/fail/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | ess|n60 | 0/600 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | ess|n60 | 600/600 | 0.000 | 0.033 [0.022, 0.051] | 0.092 | – | – | pass/pass/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | ess|n60 | 600/600 | 0.000 | 0.742 [0.705, 0.775] | 0.838 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | ess|n60 | 166/600 | 0.723 | 0.030 [0.013, 0.069] | 0.072 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | ess|n60 | 170/600 | 0.717 | 0.500 [0.426, 0.574] | 0.653 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | ess|n60 | 600/600 | 0.000 | 0.055 [0.039, 0.076] | 0.108 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | ess|n60 | 600/600 | 0.000 | 0.682 [0.643, 0.718] | 0.780 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | ess|n60 | 161/600 | 0.732 | 0.062 [0.034, 0.111] | 0.068 | – | – | inconclusive/pass/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | ess|n60 | 183/600 | 0.695 | 0.486 [0.415, 0.558] | 0.639 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | ess|n60 | 600/600 | 0.000 | 0.052 [0.037, 0.072] | 0.097 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | ess|n60 | 600/600 | 0.000 | 0.470 [0.430, 0.510] | 0.600 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | ess|n60 | 165/600 | 0.725 | 0.055 [0.029, 0.100] | 0.097 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | ess|n60 | 167/600 | 0.722 | 0.335 [0.268, 0.410] | 0.521 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | ess|n60 | 600/600 | 0.000 | 0.040 [0.027, 0.059] | 0.083 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | ess|n60 | 600/600 | 0.000 | 0.835 [0.803, 0.863] | 0.905 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | ess|n60 | 599/600 | 0.002 | 0.040 [0.027, 0.059] | 0.100 | – | – | pass/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | ess|n60 | 598/600 | 0.003 | 0.579 [0.539, 0.618] | 0.706 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | ess|n60 | 600/600 | 0.000 | 0.057 [0.041, 0.078] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | ess|n60 | 600/600 | 0.000 | 0.813 [0.780, 0.842] | 0.880 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | ess|n60 | 600/600 | 0.000 | 0.037 [0.024, 0.055] | 0.082 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | ess|n60 | 598/600 | 0.003 | 0.590 [0.550, 0.629] | 0.727 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | ess|n60 | 600/600 | 0.000 | 0.042 [0.028, 0.061] | 0.102 | – | – | pass/inconclusive/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | ess|n60 | 600/600 | 0.000 | 0.607 [0.567, 0.645] | 0.727 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | ess|n60 | 598/600 | 0.003 | 0.035 [0.023, 0.053] | 0.070 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | ess|n60 | 600/600 | 0.000 | 0.407 [0.368, 0.446] | 0.547 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0 | ess|n60 | 400/400 | 0.000 | 0.065 [0.045, 0.094] | 0.147 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0.3 | ess|n60 | 400/400 | 0.000 | 0.302 [0.260, 0.349] | 0.448 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0 | ess|n60 | 116/400 | 0.710 | 0.026 [0.009, 0.073] | 0.043 | – | – | inconclusive/pass/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0.3 | ess|n60 | 133/400 | 0.667 | 0.150 [0.100, 0.221] | 0.301 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.3 · informative · β 0 | ess|n60 | 85/400 | 0.787 | 0.059 [0.025, 0.130] | 0.094 | – | – | not assessable/not assessable/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · trend | ess|n60 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.117 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | ess|n60 | 400/400 | 0.000 | 0.043 [0.027, 0.067] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | ess|n60 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.107 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | ess|n60 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.083 | – | – | inconclusive/pass/n/a/n/a |
| stress · 90d · φ 0.6 · informative · β 0 | ess|n60 | 99/400 | 0.752 | 0.051 [0.022, 0.113] | 0.051 | – | – | not assessable/not assessable/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · trend | ess|n60 | 400/400 | 0.000 | 0.077 [0.055, 0.108] | 0.140 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | ess|n60 | 400/400 | 0.000 | 0.037 [0.023, 0.061] | 0.087 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | ess|n60 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | ess|n60 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.063 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0 | ess|n60 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0.3 | ess|n60 | 400/400 | 0.000 | 0.360 [0.314, 0.408] | 0.470 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0 | ess|n60 | 400/400 | 0.000 | 0.007 [0.003, 0.022] | 0.070 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0.3 | ess|n60 | 400/400 | 0.000 | 0.205 [0.168, 0.247] | 0.328 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.3 · informative · β 0 | ess|n60 | 400/400 | 0.000 | 0.035 [0.021, 0.058] | 0.075 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · trend | ess|n60 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | ess|n60 | 400/400 | 0.000 | 0.052 [0.035, 0.079] | 0.092 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | ess|n60 | 400/400 | 0.000 | 0.040 [0.025, 0.064] | 0.095 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | ess|n60 | 400/400 | 0.000 | 0.060 [0.041, 0.088] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · informative · β 0 | ess|n60 | 397/400 | 0.007 | 0.030 [0.017, 0.052] | 0.076 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · trend | ess|n60 | 400/400 | 0.000 | 0.058 [0.039, 0.085] | 0.125 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | ess|n60 | 400/400 | 0.000 | 0.033 [0.019, 0.055] | 0.113 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | ess|n60 | 400/400 | 0.000 | 0.055 [0.037, 0.082] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | ess|n60 | 400/400 | 0.000 | 0.050 [0.033, 0.076] | 0.095 | – | – | inconclusive/inconclusive/n/a/n/a |

## Stage C: confirmation, full output (seeds `confirm21|…`; primary and stress 500, family 300 replications; run once)

Frozen settings: {"fixedB":{"b":0.75,"minPairs":30},"ar1":{"minPairs":30}}.

### Qualification (Q1–Q4)

| Setting | Q1–Q4 | assessable share | reasons |
|---|---|---|---|
| C1 | all met | 1.000 | – |
| C2 | all met | 1.000 | – |

- C1 robustness flag: none
- C2 robustness flag: none

### Family cells (four previous-day tests, BH q < 0.10)

| Cell | Method | reps | FDR | empirical SE | FWER | true association found |
|---|---|---|---|---|---|---|
| 120d · φ 0.3 · none · β 0.4 | naive | 300 | 0.088 | 0.012 | 0.153 | 0.960 |
| 120d · φ 0.3 · none · β 0.4 | ess | 300 | 0.062 | 0.011 | 0.107 | 0.937 |
| 120d · φ 0.3 · none · β 0.4 | C1 | 300 | 0.079 | 0.012 | 0.130 | 0.700 |
| 120d · φ 0.3 · none · β 0.4 | C2 | 300 | 0.044 | 0.009 | 0.080 | 0.973 |
| 120d · φ 0.3 · mcar · β 0.4 | naive | 300 | 0.097 | 0.013 | 0.167 | 0.843 |
| 120d · φ 0.3 · mcar · β 0.4 | ess | 300 | 0.072 | 0.012 | 0.123 | 0.780 |
| 120d · φ 0.3 · mcar · β 0.4 | C1 | 300 | 0.078 | 0.013 | 0.120 | 0.530 |
| 120d · φ 0.3 · mcar · β 0.4 | C2 | 300 | 0.063 | 0.011 | 0.107 | 0.840 |
| 120d · φ 0.6 · none · β 0.4 | naive | 300 | 0.228 | 0.018 | 0.363 | 0.883 |
| 120d · φ 0.6 · none · β 0.4 | ess | 300 | 0.066 | 0.012 | 0.103 | 0.720 |
| 120d · φ 0.6 · none · β 0.4 | C1 | 300 | 0.071 | 0.013 | 0.103 | 0.560 |
| 120d · φ 0.6 · none · β 0.4 | C2 | 300 | 0.051 | 0.009 | 0.097 | 0.977 |
| 120d · φ 0.6 · mcar · β 0.4 | naive | 300 | 0.172 | 0.017 | 0.277 | 0.773 |
| 120d · φ 0.6 · mcar · β 0.4 | ess | 300 | 0.044 | 0.009 | 0.073 | 0.460 |
| 120d · φ 0.6 · mcar · β 0.4 | C1 | 300 | 0.056 | 0.011 | 0.080 | 0.390 |
| 120d · φ 0.6 · mcar · β 0.4 | C2 | 300 | 0.069 | 0.011 | 0.117 | 0.817 |

### All cells

| Cell | Method | m/reps | refusal | rej .05 [Wilson 95%] | rej .10 | cov 95 | cov 90 | verdicts .05/.10/95/90 |
|---|---|---|---|---|---|---|---|---|
| primary · 30d · φ 0 · none · β 0 | C1 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C1 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C1 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C1 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C1 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C1 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C1 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C1 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C1 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C1 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C1 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C1 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C1 | 500/500 | 0.000 | 0.042 [0.028, 0.063] | 0.094 | 0.954 | 0.900 | pass/inconclusive/pass/inconclusive |
| primary · 60d · φ 0 · none · β 0.3 | C1 | 500/500 | 0.000 | 0.398 [0.356, 0.442] | 0.568 | 0.948 | 0.902 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0 · mcar · β 0 | C1 | 488/500 | 0.024 | 0.039 [0.025, 0.060] | 0.082 | 0.961 | 0.912 | pass/pass/pass/pass |
| primary · 60d · φ 0 · mcar · β 0.3 | C1 | 487/500 | 0.026 | 0.248 [0.212, 0.289] | 0.398 | 0.949 | 0.893 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0 | C1 | 500/500 | 0.000 | 0.034 [0.021, 0.054] | 0.068 | 0.964 | 0.928 | pass/pass/pass/pass |
| primary · 60d · φ 0.3 · none · β 0.3 | C1 | 500/500 | 0.000 | 0.370 [0.329, 0.413] | 0.480 | 0.942 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C1 | 491/500 | 0.018 | 0.053 [0.036, 0.076] | 0.096 | 0.945 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C1 | 495/500 | 0.010 | 0.275 [0.237, 0.316] | 0.400 | 0.949 | 0.919 | n/a/n/a/inconclusive/pass |
| primary · 60d · φ 0.6 · none · β 0 | C1 | 500/500 | 0.000 | 0.062 [0.044, 0.087] | 0.126 | 0.934 | 0.870 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C1 | 500/500 | 0.000 | 0.262 [0.225, 0.302] | 0.388 | 0.948 | 0.894 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C1 | 497/500 | 0.006 | 0.054 [0.038, 0.078] | 0.095 | 0.938 | 0.897 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C1 | 493/500 | 0.014 | 0.247 [0.211, 0.287] | 0.345 | 0.951 | 0.903 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0 | C1 | 500/500 | 0.000 | 0.042 [0.028, 0.063] | 0.096 | 0.954 | 0.900 | pass/inconclusive/pass/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C1 | 500/500 | 0.000 | 0.562 [0.518, 0.605] | 0.716 | 0.942 | 0.910 | n/a/n/a/inconclusive/pass |
| primary · 90d · φ 0 · mcar · β 0 | C1 | 500/500 | 0.000 | 0.038 [0.024, 0.059] | 0.086 | 0.958 | 0.914 | pass/pass/pass/pass |
| primary · 90d · φ 0 · mcar · β 0.3 | C1 | 500/500 | 0.000 | 0.374 [0.333, 0.417] | 0.512 | 0.946 | 0.876 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0 | C1 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.106 | 0.932 | 0.888 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0.3 | C1 | 500/500 | 0.000 | 0.450 [0.407, 0.494] | 0.614 | 0.940 | 0.886 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C1 | 500/500 | 0.000 | 0.044 [0.029, 0.066] | 0.078 | 0.956 | 0.922 | inconclusive/pass/pass/pass |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C1 | 500/500 | 0.000 | 0.352 [0.311, 0.395] | 0.504 | 0.940 | 0.888 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0 | C1 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.112 | 0.940 | 0.880 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · none · β 0.3 | C1 | 500/500 | 0.000 | 0.382 [0.340, 0.425] | 0.534 | 0.954 | 0.908 | n/a/n/a/pass/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C1 | 500/500 | 0.000 | 0.064 [0.046, 0.089] | 0.124 | 0.936 | 0.874 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C1 | 500/500 | 0.000 | 0.294 [0.256, 0.335] | 0.414 | 0.926 | 0.884 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C1 | 500/500 | 0.000 | 0.040 [0.026, 0.061] | 0.092 | 0.956 | 0.898 | pass/inconclusive/pass/inconclusive |
| primary · 120d · φ 0 · none · β 0.3 | C1 | 500/500 | 0.000 | 0.628 [0.585, 0.669] | 0.780 | 0.944 | 0.906 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0 | C1 | 500/500 | 0.000 | 0.042 [0.028, 0.063] | 0.088 | 0.954 | 0.904 | pass/pass/pass/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C1 | 500/500 | 0.000 | 0.444 [0.401, 0.488] | 0.604 | 0.950 | 0.912 | n/a/n/a/inconclusive/pass |
| primary · 120d · φ 0.3 · none · β 0 | C1 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.090 | 0.950 | 0.910 | inconclusive/pass/inconclusive/pass |
| primary · 120d · φ 0.3 · none · β 0.3 | C1 | 500/500 | 0.000 | 0.608 [0.565, 0.650] | 0.748 | 0.940 | 0.884 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · mcar · β 0 | C1 | 500/500 | 0.000 | 0.044 [0.029, 0.066] | 0.084 | 0.954 | 0.910 | inconclusive/pass/pass/pass |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C1 | 500/500 | 0.000 | 0.518 [0.474, 0.561] | 0.656 | 0.944 | 0.900 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0 | C1 | 500/500 | 0.000 | 0.060 [0.042, 0.084] | 0.094 | 0.938 | 0.904 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0.3 | C1 | 500/500 | 0.000 | 0.406 [0.364, 0.450] | 0.544 | 0.960 | 0.900 | n/a/n/a/pass/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0 | C1 | 500/500 | 0.000 | 0.044 [0.029, 0.066] | 0.100 | 0.954 | 0.898 | inconclusive/inconclusive/pass/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C1 | 500/500 | 0.000 | 0.354 [0.313, 0.397] | 0.502 | 0.948 | 0.908 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C1 | 500/500 | 0.000 | 0.074 [0.054, 0.100] | 0.138 | 0.924 | 0.862 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0.3 | C1 | 500/500 | 0.000 | 0.244 [0.208, 0.284] | 0.354 | 0.936 | 0.856 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C1 | 500/500 | 0.000 | 0.086 [0.064, 0.114] | 0.130 | 0.910 | 0.866 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C1 | 500/500 | 0.000 | 0.278 [0.241, 0.319] | 0.402 | 0.920 | 0.864 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · informative · β 0 | C1 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.090 | 0.948 | 0.906 | inconclusive/pass/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · trend | C1 | 500/500 | 0.000 | 0.038 [0.024, 0.059] | 0.082 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C1 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.100 | 0.952 | 0.898 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C1 | 500/500 | 0.000 | 0.042 [0.028, 0.063] | 0.082 | 0.950 | 0.912 | pass/pass/inconclusive/pass |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C1 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.092 | 0.950 | 0.906 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · informative · β 0 | C1 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.092 | 0.944 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · trend | C1 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.092 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C1 | 500/500 | 0.000 | 0.074 [0.054, 0.100] | 0.124 | 0.920 | 0.874 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C1 | 500/500 | 0.000 | 0.070 [0.051, 0.096] | 0.116 | 0.926 | 0.884 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C1 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.084 | 0.954 | 0.914 | inconclusive/pass/pass/pass |
| stress · 120d · φ 0.8 · none · β 0 | C1 | 500/500 | 0.000 | 0.058 [0.041, 0.082] | 0.108 | 0.934 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C1 | 500/500 | 0.000 | 0.274 [0.237, 0.315] | 0.370 | 0.938 | 0.894 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0 | C1 | 500/500 | 0.000 | 0.064 [0.046, 0.089] | 0.126 | 0.932 | 0.872 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C1 | 500/500 | 0.000 | 0.286 [0.248, 0.327] | 0.412 | 0.924 | 0.886 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C1 | 500/500 | 0.000 | 0.060 [0.042, 0.084] | 0.104 | 0.934 | 0.896 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · trend | C1 | 500/500 | 0.000 | 0.034 [0.021, 0.054] | 0.076 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C1 | 500/500 | 0.000 | 0.050 [0.034, 0.073] | 0.098 | 0.946 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C1 | 500/500 | 0.000 | 0.038 [0.024, 0.059] | 0.094 | 0.956 | 0.906 | pass/inconclusive/pass/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C1 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.094 | 0.948 | 0.904 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C1 | 500/500 | 0.000 | 0.072 [0.052, 0.098] | 0.100 | 0.928 | 0.900 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · trend | C1 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.086 | – | – | inconclusive/pass/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C1 | 500/500 | 0.000 | 0.036 [0.023, 0.056] | 0.094 | 0.962 | 0.904 | pass/inconclusive/pass/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C1 | 500/500 | 0.000 | 0.056 [0.039, 0.080] | 0.114 | 0.938 | 0.884 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C1 | 500/500 | 0.000 | 0.034 [0.021, 0.054] | 0.100 | 0.960 | 0.900 | pass/inconclusive/pass/inconclusive |
| primary · 30d · φ 0 · none · β 0 | C2 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | C2 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | C2 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | C2 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | C2 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | C2 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | C2 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | C2 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | C2 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | C2 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | C2 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | C2 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | C2 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.104 | 0.942 | 0.894 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0 · none · β 0.3 | C2 | 500/500 | 0.000 | 0.586 [0.542, 0.628] | 0.712 | 0.954 | 0.898 | n/a/n/a/pass/inconclusive |
| primary · 60d · φ 0 · mcar · β 0 | C2 | 488/500 | 0.024 | 0.029 [0.017, 0.048] | 0.076 | 0.969 | 0.922 | pass/pass/pass/pass |
| primary · 60d · φ 0 · mcar · β 0.3 | C2 | 487/500 | 0.026 | 0.386 [0.344, 0.430] | 0.513 | 0.943 | 0.897 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · none · β 0 | C2 | 500/500 | 0.000 | 0.022 [0.012, 0.039] | 0.072 | 0.976 | 0.928 | pass/pass/pass/pass |
| primary · 60d · φ 0.3 · none · β 0.3 | C2 | 500/500 | 0.000 | 0.568 [0.524, 0.611] | 0.686 | 0.942 | 0.904 | n/a/n/a/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0 | C2 | 491/500 | 0.018 | 0.055 [0.038, 0.079] | 0.108 | 0.941 | 0.888 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.3 · mcar · β 0.3 | C2 | 495/500 | 0.010 | 0.414 [0.372, 0.458] | 0.547 | 0.947 | 0.911 | n/a/n/a/inconclusive/pass |
| primary · 60d · φ 0.6 · none · β 0 | C2 | 500/500 | 0.000 | 0.040 [0.026, 0.061] | 0.100 | 0.950 | 0.900 | pass/inconclusive/inconclusive/inconclusive |
| primary · 60d · φ 0.6 · none · β 0.3 | C2 | 500/500 | 0.000 | 0.542 [0.498, 0.585] | 0.694 | 0.954 | 0.898 | n/a/n/a/pass/inconclusive |
| primary · 60d · φ 0.6 · mcar · β 0 | C2 | 497/500 | 0.006 | 0.026 [0.015, 0.044] | 0.074 | 0.968 | 0.920 | pass/pass/pass/pass |
| primary · 60d · φ 0.6 · mcar · β 0.3 | C2 | 493/500 | 0.014 | 0.387 [0.345, 0.431] | 0.499 | 0.945 | 0.897 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0 | C2 | 500/500 | 0.000 | 0.054 [0.037, 0.077] | 0.116 | 0.946 | 0.884 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · none · β 0.3 | C2 | 500/500 | 0.000 | 0.786 [0.748, 0.820] | 0.896 | 0.946 | 0.886 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0 | C2 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.102 | 0.946 | 0.896 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0 · mcar · β 0.3 | C2 | 500/500 | 0.000 | 0.526 [0.482, 0.569] | 0.646 | 0.936 | 0.886 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · none · β 0 | C2 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.082 | 0.954 | 0.910 | inconclusive/pass/pass/pass |
| primary · 90d · φ 0.3 · none · β 0.3 | C2 | 500/500 | 0.000 | 0.736 [0.696, 0.773] | 0.834 | 0.940 | 0.888 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0 | C2 | 500/500 | 0.000 | 0.034 [0.021, 0.054] | 0.086 | 0.958 | 0.908 | pass/pass/pass/inconclusive |
| primary · 90d · φ 0.3 · mcar · β 0.3 | C2 | 500/500 | 0.000 | 0.590 [0.546, 0.632] | 0.704 | 0.948 | 0.910 | n/a/n/a/inconclusive/pass |
| primary · 90d · φ 0.6 · none · β 0 | C2 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.078 | 0.950 | 0.918 | inconclusive/pass/inconclusive/pass |
| primary · 90d · φ 0.6 · none · β 0.3 | C2 | 500/500 | 0.000 | 0.800 [0.763, 0.833] | 0.862 | 0.948 | 0.888 | n/a/n/a/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0 | C2 | 500/500 | 0.000 | 0.064 [0.046, 0.089] | 0.124 | 0.930 | 0.874 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 90d · φ 0.6 · mcar · β 0.3 | C2 | 500/500 | 0.000 | 0.566 [0.522, 0.609] | 0.680 | 0.946 | 0.860 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0 | C2 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.098 | 0.942 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · none · β 0.3 | C2 | 500/500 | 0.000 | 0.860 [0.827, 0.888] | 0.922 | 0.932 | 0.898 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0 | C2 | 500/500 | 0.000 | 0.056 [0.039, 0.080] | 0.100 | 0.940 | 0.894 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0 · mcar · β 0.3 | C2 | 500/500 | 0.000 | 0.676 [0.634, 0.716] | 0.798 | 0.954 | 0.898 | n/a/n/a/pass/inconclusive |
| primary · 120d · φ 0.3 · none · β 0 | C2 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.112 | 0.952 | 0.886 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.3 · none · β 0.3 | C2 | 500/500 | 0.000 | 0.864 [0.831, 0.891] | 0.934 | 0.950 | 0.912 | n/a/n/a/inconclusive/pass |
| primary · 120d · φ 0.3 · mcar · β 0 | C2 | 500/500 | 0.000 | 0.032 [0.020, 0.051] | 0.060 | 0.968 | 0.936 | pass/pass/pass/pass |
| primary · 120d · φ 0.3 · mcar · β 0.3 | C2 | 500/500 | 0.000 | 0.734 [0.694, 0.771] | 0.826 | 0.946 | 0.904 | n/a/n/a/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · none · β 0 | C2 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.086 | 0.948 | 0.910 | inconclusive/pass/inconclusive/pass |
| primary · 120d · φ 0.6 · none · β 0.3 | C2 | 500/500 | 0.000 | 0.888 [0.857, 0.913] | 0.944 | 0.956 | 0.912 | n/a/n/a/pass/pass |
| primary · 120d · φ 0.6 · mcar · β 0 | C2 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.094 | 0.944 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| primary · 120d · φ 0.6 · mcar · β 0.3 | C2 | 500/500 | 0.000 | 0.702 [0.660, 0.740] | 0.816 | 0.924 | 0.892 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0 | C2 | 500/500 | 0.000 | 0.050 [0.034, 0.073] | 0.088 | 0.948 | 0.904 | inconclusive/pass/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · none · β 0.3 | C2 | 500/500 | 0.000 | 0.752 [0.712, 0.788] | 0.844 | 0.940 | 0.896 | n/a/n/a/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0 | C2 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.102 | 0.948 | 0.892 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.8 · mcar · β 0.3 | C2 | 500/500 | 0.000 | 0.568 [0.524, 0.611] | 0.680 | 0.966 | 0.914 | n/a/n/a/pass/pass |
| stress · 90d · φ 0.3 · informative · β 0 | C2 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.092 | 0.946 | 0.902 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · trend | C2 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.084 | – | – | inconclusive/pass/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | C2 | 500/500 | 0.000 | 0.062 [0.044, 0.087] | 0.098 | 0.934 | 0.894 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | C2 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.096 | 0.952 | 0.896 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | C2 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.086 | 0.946 | 0.914 | inconclusive/pass/inconclusive/pass |
| stress · 90d · φ 0.6 · informative · β 0 | C2 | 500/500 | 0.000 | 0.036 [0.023, 0.056] | 0.078 | 0.964 | 0.922 | pass/pass/pass/pass |
| stress · 90d · φ 0.6 · none · β 0 · trend | C2 | 500/500 | 0.000 | 0.044 [0.029, 0.066] | 0.096 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | C2 | 500/500 | 0.000 | 0.078 [0.058, 0.105] | 0.140 | 0.918 | 0.858 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | C2 | 500/500 | 0.000 | 0.058 [0.041, 0.082] | 0.106 | 0.932 | 0.888 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | C2 | 500/500 | 0.000 | 0.054 [0.037, 0.077] | 0.090 | 0.946 | 0.908 | inconclusive/pass/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0 | C2 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.110 | 0.952 | 0.886 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · none · β 0.3 | C2 | 500/500 | 0.000 | 0.868 [0.836, 0.895] | 0.914 | 0.954 | 0.896 | n/a/n/a/pass/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0 | C2 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.114 | 0.940 | 0.878 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.8 · mcar · β 0.3 | C2 | 500/500 | 0.000 | 0.660 [0.617, 0.700] | 0.786 | 0.936 | 0.896 | n/a/n/a/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · informative · β 0 | C2 | 500/500 | 0.000 | 0.064 [0.046, 0.089] | 0.110 | 0.934 | 0.884 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · trend | C2 | 500/500 | 0.000 | 0.050 [0.034, 0.073] | 0.096 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | C2 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.110 | 0.944 | 0.888 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | C2 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.100 | 0.948 | 0.896 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | C2 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.096 | 0.946 | 0.898 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · informative · β 0 | C2 | 500/500 | 0.000 | 0.040 [0.026, 0.061] | 0.082 | 0.954 | 0.914 | pass/pass/pass/pass |
| stress · 120d · φ 0.6 · none · β 0 · trend | C2 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.102 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | C2 | 500/500 | 0.000 | 0.070 [0.051, 0.096] | 0.124 | 0.930 | 0.868 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | C2 | 500/500 | 0.000 | 0.060 [0.042, 0.084] | 0.110 | 0.932 | 0.888 | inconclusive/inconclusive/inconclusive/inconclusive |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | C2 | 500/500 | 0.000 | 0.024 [0.014, 0.041] | 0.072 | 0.964 | 0.928 | pass/pass/pass/pass |
| primary · 30d · φ 0 · none · β 0 | naive|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | naive|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | naive|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | naive|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | naive|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | naive|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | naive|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | naive|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | naive|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | naive|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | naive|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | naive|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | naive|n30 | 500/500 | 0.000 | 0.056 [0.039, 0.080] | 0.116 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.582 [0.538, 0.624] | 0.676 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | naive|n30 | 488/500 | 0.024 | 0.039 [0.025, 0.060] | 0.090 | – | – | pass/pass/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | naive|n30 | 487/500 | 0.026 | 0.382 [0.340, 0.426] | 0.497 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | naive|n30 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.096 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.566 [0.522, 0.609] | 0.660 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | naive|n30 | 491/500 | 0.018 | 0.055 [0.038, 0.079] | 0.120 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | naive|n30 | 495/500 | 0.010 | 0.426 [0.383, 0.470] | 0.529 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | naive|n30 | 500/500 | 0.000 | 0.190 [0.158, 0.227] | 0.254 | – | – | fail/fail/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.518 [0.474, 0.561] | 0.592 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | naive|n30 | 497/500 | 0.006 | 0.095 [0.072, 0.123] | 0.157 | – | – | fail/fail/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | naive|n30 | 493/500 | 0.014 | 0.396 [0.353, 0.439] | 0.515 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | naive|n30 | 500/500 | 0.000 | 0.050 [0.034, 0.073] | 0.106 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.768 [0.729, 0.803] | 0.862 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | naive|n30 | 500/500 | 0.000 | 0.056 [0.039, 0.080] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.514 [0.470, 0.558] | 0.624 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | naive|n30 | 500/500 | 0.000 | 0.072 [0.052, 0.098] | 0.112 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.684 [0.642, 0.723] | 0.792 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | naive|n30 | 500/500 | 0.000 | 0.034 [0.021, 0.054] | 0.092 | – | – | pass/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.564 [0.520, 0.607] | 0.692 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | naive|n30 | 500/500 | 0.000 | 0.160 [0.130, 0.195] | 0.224 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.718 [0.677, 0.756] | 0.812 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | naive|n30 | 500/500 | 0.000 | 0.144 [0.116, 0.177] | 0.210 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.558 [0.514, 0.601] | 0.668 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | naive|n30 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.104 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.848 [0.814, 0.877] | 0.920 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | naive|n30 | 500/500 | 0.000 | 0.056 [0.039, 0.080] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.660 [0.617, 0.700] | 0.758 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | naive|n30 | 500/500 | 0.000 | 0.078 [0.058, 0.105] | 0.116 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.834 [0.799, 0.864] | 0.902 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | naive|n30 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.738 [0.698, 0.775] | 0.812 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | naive|n30 | 500/500 | 0.000 | 0.148 [0.120, 0.182] | 0.228 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.776 [0.737, 0.810] | 0.838 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | naive|n30 | 500/500 | 0.000 | 0.138 [0.111, 0.171] | 0.210 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.652 [0.609, 0.692] | 0.738 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0 | naive|n30 | 500/500 | 0.000 | 0.316 [0.277, 0.358] | 0.408 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.634 [0.591, 0.675] | 0.708 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0 | naive|n30 | 500/500 | 0.000 | 0.250 [0.214, 0.290] | 0.336 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.584 [0.540, 0.626] | 0.662 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.3 · informative · β 0 | naive|n30 | 500/500 | 0.000 | 0.054 [0.037, 0.077] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · trend | naive|n30 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.118 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | naive|n30 | 500/500 | 0.000 | 0.080 [0.059, 0.107] | 0.148 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | naive|n30 | 500/500 | 0.000 | 0.068 [0.049, 0.094] | 0.146 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | naive|n30 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · informative · β 0 | naive|n30 | 500/500 | 0.000 | 0.096 [0.073, 0.125] | 0.166 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · trend | naive|n30 | 500/500 | 0.000 | 0.184 [0.152, 0.220] | 0.252 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | naive|n30 | 500/500 | 0.000 | 0.170 [0.140, 0.205] | 0.256 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | naive|n30 | 500/500 | 0.000 | 0.180 [0.149, 0.216] | 0.268 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | naive|n30 | 500/500 | 0.000 | 0.158 [0.129, 0.193] | 0.254 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0 | naive|n30 | 500/500 | 0.000 | 0.320 [0.281, 0.362] | 0.408 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.728 [0.687, 0.765] | 0.788 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0 | naive|n30 | 500/500 | 0.000 | 0.268 [0.231, 0.308] | 0.360 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0.3 | naive|n30 | 500/500 | 0.000 | 0.606 [0.563, 0.648] | 0.688 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.3 · informative · β 0 | naive|n30 | 500/500 | 0.000 | 0.070 [0.051, 0.096] | 0.138 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · trend | naive|n30 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.142 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | naive|n30 | 500/500 | 0.000 | 0.088 [0.066, 0.116] | 0.172 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | naive|n30 | 500/500 | 0.000 | 0.078 [0.058, 0.105] | 0.138 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | naive|n30 | 500/500 | 0.000 | 0.080 [0.059, 0.107] | 0.142 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · informative · β 0 | naive|n30 | 500/500 | 0.000 | 0.110 [0.085, 0.140] | 0.166 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · trend | naive|n30 | 500/500 | 0.000 | 0.168 [0.138, 0.203] | 0.254 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | naive|n30 | 500/500 | 0.000 | 0.150 [0.121, 0.184] | 0.232 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | naive|n30 | 500/500 | 0.000 | 0.184 [0.152, 0.220] | 0.276 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | naive|n30 | 500/500 | 0.000 | 0.160 [0.130, 0.195] | 0.254 | – | – | fail/fail/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | ess|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | ess|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | ess|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | ess|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | ess|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | ess|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | ess|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | ess|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | ess|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | ess|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | ess|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | ess|n30 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | ess|n30 | 500/500 | 0.000 | 0.054 [0.037, 0.077] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.554 [0.510, 0.597] | 0.658 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | ess|n30 | 488/500 | 0.024 | 0.029 [0.017, 0.048] | 0.072 | – | – | pass/pass/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | ess|n30 | 487/500 | 0.026 | 0.304 [0.265, 0.346] | 0.433 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | ess|n30 | 500/500 | 0.000 | 0.024 [0.014, 0.041] | 0.072 | – | – | pass/pass/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.500 [0.456, 0.544] | 0.616 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | ess|n30 | 491/500 | 0.018 | 0.029 [0.017, 0.047] | 0.077 | – | – | pass/pass/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | ess|n30 | 495/500 | 0.010 | 0.321 [0.282, 0.364] | 0.457 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | ess|n30 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.332 [0.292, 0.374] | 0.446 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | ess|n30 | 497/500 | 0.006 | 0.026 [0.015, 0.044] | 0.064 | – | – | pass/pass/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | ess|n30 | 493/500 | 0.014 | 0.233 [0.198, 0.273] | 0.329 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | ess|n30 | 500/500 | 0.000 | 0.040 [0.026, 0.061] | 0.098 | – | – | pass/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.758 [0.719, 0.793] | 0.846 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | ess|n30 | 500/500 | 0.000 | 0.050 [0.034, 0.073] | 0.088 | – | – | inconclusive/pass/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.456 [0.413, 0.500] | 0.592 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | ess|n30 | 500/500 | 0.000 | 0.062 [0.044, 0.087] | 0.080 | – | – | inconclusive/pass/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.622 [0.579, 0.663] | 0.746 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | ess|n30 | 500/500 | 0.000 | 0.018 [0.009, 0.034] | 0.058 | – | – | pass/pass/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.498 [0.454, 0.542] | 0.608 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | ess|n30 | 500/500 | 0.000 | 0.058 [0.041, 0.082] | 0.112 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.516 [0.472, 0.560] | 0.634 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | ess|n30 | 500/500 | 0.000 | 0.050 [0.034, 0.073] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.342 [0.302, 0.385] | 0.464 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | ess|n30 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.094 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.838 [0.803, 0.868] | 0.910 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | ess|n30 | 500/500 | 0.000 | 0.038 [0.024, 0.059] | 0.100 | – | – | pass/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.608 [0.565, 0.650] | 0.730 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | ess|n30 | 500/500 | 0.000 | 0.060 [0.042, 0.084] | 0.092 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.790 [0.752, 0.823] | 0.866 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | ess|n30 | 500/500 | 0.000 | 0.026 [0.015, 0.044] | 0.064 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.654 [0.611, 0.694] | 0.776 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | ess|n30 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.094 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.558 [0.514, 0.601] | 0.688 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | ess|n30 | 500/500 | 0.000 | 0.044 [0.029, 0.066] | 0.088 | – | – | inconclusive/pass/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.432 [0.389, 0.476] | 0.580 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0 | ess|n30 | 500/500 | 0.000 | 0.056 [0.039, 0.080] | 0.114 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.290 [0.252, 0.331] | 0.412 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0 | ess|n30 | 500/500 | 0.000 | 0.032 [0.020, 0.051] | 0.068 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.196 [0.164, 0.233] | 0.320 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.3 · informative · β 0 | ess|n30 | 500/500 | 0.000 | 0.028 [0.017, 0.046] | 0.070 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · trend | ess|n30 | 500/500 | 0.000 | 0.044 [0.029, 0.066] | 0.086 | – | – | inconclusive/pass/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | ess|n30 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.092 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | ess|n30 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.080 | – | – | inconclusive/pass/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | ess|n30 | 500/500 | 0.000 | 0.042 [0.028, 0.063] | 0.096 | – | – | pass/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · informative · β 0 | ess|n30 | 500/500 | 0.000 | 0.020 [0.011, 0.036] | 0.054 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · trend | ess|n30 | 500/500 | 0.000 | 0.054 [0.037, 0.077] | 0.108 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | ess|n30 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | ess|n30 | 500/500 | 0.000 | 0.042 [0.028, 0.063] | 0.098 | – | – | pass/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | ess|n30 | 500/500 | 0.000 | 0.040 [0.026, 0.061] | 0.090 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0 | ess|n30 | 500/500 | 0.000 | 0.058 [0.041, 0.082] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.342 [0.302, 0.385] | 0.472 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0 | ess|n30 | 500/500 | 0.000 | 0.022 [0.012, 0.039] | 0.060 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0.3 | ess|n30 | 500/500 | 0.000 | 0.222 [0.188, 0.260] | 0.344 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.3 · informative · β 0 | ess|n30 | 500/500 | 0.000 | 0.056 [0.039, 0.080] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · trend | ess|n30 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.096 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | ess|n30 | 500/500 | 0.000 | 0.038 [0.024, 0.059] | 0.114 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | ess|n30 | 500/500 | 0.000 | 0.038 [0.024, 0.059] | 0.102 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | ess|n30 | 500/500 | 0.000 | 0.060 [0.042, 0.084] | 0.094 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · informative · β 0 | ess|n30 | 500/500 | 0.000 | 0.036 [0.023, 0.056] | 0.086 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · trend | ess|n30 | 500/500 | 0.000 | 0.054 [0.037, 0.077] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | ess|n30 | 500/500 | 0.000 | 0.050 [0.034, 0.073] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | ess|n30 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.106 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | ess|n30 | 500/500 | 0.000 | 0.038 [0.024, 0.059] | 0.082 | – | – | pass/pass/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | naive|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | naive|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | naive|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | naive|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | naive|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | naive|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | naive|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | naive|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | naive|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | naive|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | naive|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | naive|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | naive|n45 | 500/500 | 0.000 | 0.056 [0.039, 0.080] | 0.116 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.582 [0.538, 0.624] | 0.676 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | naive|n45 | 15/500 | 0.970 | 0.000 [0.000, 0.204] | 0.133 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | naive|n45 | 14/500 | 0.972 | 0.500 [0.268, 0.732] | 0.571 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | naive|n45 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.096 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.566 [0.522, 0.609] | 0.660 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | naive|n45 | 18/500 | 0.964 | 0.167 [0.058, 0.392] | 0.222 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | naive|n45 | 15/500 | 0.970 | 0.533 [0.301, 0.752] | 0.667 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | naive|n45 | 500/500 | 0.000 | 0.190 [0.158, 0.227] | 0.254 | – | – | fail/fail/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.518 [0.474, 0.561] | 0.592 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | naive|n45 | 19/500 | 0.962 | 0.053 [0.009, 0.246] | 0.158 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | naive|n45 | 12/500 | 0.976 | 0.667 [0.391, 0.862] | 0.667 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | naive|n45 | 500/500 | 0.000 | 0.050 [0.034, 0.073] | 0.106 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.768 [0.729, 0.803] | 0.862 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | naive|n45 | 500/500 | 0.000 | 0.056 [0.039, 0.080] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.514 [0.470, 0.558] | 0.624 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | naive|n45 | 500/500 | 0.000 | 0.072 [0.052, 0.098] | 0.112 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.684 [0.642, 0.723] | 0.792 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | naive|n45 | 499/500 | 0.002 | 0.034 [0.021, 0.054] | 0.092 | – | – | pass/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | naive|n45 | 498/500 | 0.004 | 0.564 [0.520, 0.607] | 0.693 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | naive|n45 | 500/500 | 0.000 | 0.160 [0.130, 0.195] | 0.224 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.718 [0.677, 0.756] | 0.812 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | naive|n45 | 498/500 | 0.004 | 0.145 [0.116, 0.178] | 0.211 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | naive|n45 | 497/500 | 0.006 | 0.557 [0.513, 0.600] | 0.668 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | naive|n45 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.104 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.848 [0.814, 0.877] | 0.920 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | naive|n45 | 500/500 | 0.000 | 0.056 [0.039, 0.080] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.660 [0.617, 0.700] | 0.758 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | naive|n45 | 500/500 | 0.000 | 0.078 [0.058, 0.105] | 0.116 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.834 [0.799, 0.864] | 0.902 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | naive|n45 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.738 [0.698, 0.775] | 0.812 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | naive|n45 | 500/500 | 0.000 | 0.148 [0.120, 0.182] | 0.228 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.776 [0.737, 0.810] | 0.838 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | naive|n45 | 500/500 | 0.000 | 0.138 [0.111, 0.171] | 0.210 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.652 [0.609, 0.692] | 0.738 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0 | naive|n45 | 500/500 | 0.000 | 0.316 [0.277, 0.358] | 0.408 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.634 [0.591, 0.675] | 0.708 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0 | naive|n45 | 496/500 | 0.008 | 0.248 [0.212, 0.288] | 0.335 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0.3 | naive|n45 | 499/500 | 0.002 | 0.585 [0.541, 0.628] | 0.663 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.3 · informative · β 0 | naive|n45 | 492/500 | 0.016 | 0.051 [0.035, 0.074] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · trend | naive|n45 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.118 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | naive|n45 | 500/500 | 0.000 | 0.080 [0.059, 0.107] | 0.148 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | naive|n45 | 500/500 | 0.000 | 0.068 [0.049, 0.094] | 0.146 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | naive|n45 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · informative · β 0 | naive|n45 | 492/500 | 0.016 | 0.098 [0.074, 0.127] | 0.167 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · trend | naive|n45 | 500/500 | 0.000 | 0.184 [0.152, 0.220] | 0.252 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | naive|n45 | 500/500 | 0.000 | 0.170 [0.140, 0.205] | 0.256 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | naive|n45 | 500/500 | 0.000 | 0.180 [0.149, 0.216] | 0.268 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | naive|n45 | 500/500 | 0.000 | 0.158 [0.129, 0.193] | 0.254 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0 | naive|n45 | 500/500 | 0.000 | 0.320 [0.281, 0.362] | 0.408 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.728 [0.687, 0.765] | 0.788 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0 | naive|n45 | 500/500 | 0.000 | 0.268 [0.231, 0.308] | 0.360 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0.3 | naive|n45 | 500/500 | 0.000 | 0.606 [0.563, 0.648] | 0.688 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.3 · informative · β 0 | naive|n45 | 500/500 | 0.000 | 0.070 [0.051, 0.096] | 0.138 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · trend | naive|n45 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.142 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | naive|n45 | 500/500 | 0.000 | 0.088 [0.066, 0.116] | 0.172 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | naive|n45 | 500/500 | 0.000 | 0.078 [0.058, 0.105] | 0.138 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | naive|n45 | 500/500 | 0.000 | 0.080 [0.059, 0.107] | 0.142 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · informative · β 0 | naive|n45 | 500/500 | 0.000 | 0.110 [0.085, 0.140] | 0.166 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · trend | naive|n45 | 500/500 | 0.000 | 0.168 [0.138, 0.203] | 0.254 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | naive|n45 | 500/500 | 0.000 | 0.150 [0.121, 0.184] | 0.232 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | naive|n45 | 500/500 | 0.000 | 0.184 [0.152, 0.220] | 0.276 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | naive|n45 | 500/500 | 0.000 | 0.160 [0.130, 0.195] | 0.254 | – | – | fail/fail/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | ess|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | ess|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | ess|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | ess|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | ess|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | ess|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | ess|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | ess|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | ess|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | ess|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | ess|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | ess|n45 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | ess|n45 | 500/500 | 0.000 | 0.054 [0.037, 0.077] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.554 [0.510, 0.597] | 0.658 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | ess|n45 | 15/500 | 0.970 | 0.000 [0.000, 0.204] | 0.133 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | ess|n45 | 14/500 | 0.972 | 0.429 [0.214, 0.674] | 0.500 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | ess|n45 | 500/500 | 0.000 | 0.024 [0.014, 0.041] | 0.072 | – | – | pass/pass/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.500 [0.456, 0.544] | 0.616 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | ess|n45 | 18/500 | 0.964 | 0.056 [0.010, 0.258] | 0.111 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | ess|n45 | 15/500 | 0.970 | 0.533 [0.301, 0.752] | 0.533 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | ess|n45 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.332 [0.292, 0.374] | 0.446 | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | ess|n45 | 19/500 | 0.962 | 0.000 [0.000, 0.168] | 0.105 | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | ess|n45 | 12/500 | 0.976 | 0.500 [0.254, 0.746] | 0.500 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | ess|n45 | 500/500 | 0.000 | 0.040 [0.026, 0.061] | 0.098 | – | – | pass/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.758 [0.719, 0.793] | 0.846 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | ess|n45 | 500/500 | 0.000 | 0.050 [0.034, 0.073] | 0.088 | – | – | inconclusive/pass/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.456 [0.413, 0.500] | 0.592 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | ess|n45 | 500/500 | 0.000 | 0.062 [0.044, 0.087] | 0.080 | – | – | inconclusive/pass/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.622 [0.579, 0.663] | 0.746 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | ess|n45 | 499/500 | 0.002 | 0.018 [0.010, 0.034] | 0.058 | – | – | pass/pass/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | ess|n45 | 498/500 | 0.004 | 0.498 [0.454, 0.542] | 0.608 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | ess|n45 | 500/500 | 0.000 | 0.058 [0.041, 0.082] | 0.112 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.516 [0.472, 0.560] | 0.634 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | ess|n45 | 498/500 | 0.004 | 0.050 [0.034, 0.073] | 0.098 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | ess|n45 | 497/500 | 0.006 | 0.342 [0.302, 0.385] | 0.463 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | ess|n45 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.094 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.838 [0.803, 0.868] | 0.910 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | ess|n45 | 500/500 | 0.000 | 0.038 [0.024, 0.059] | 0.100 | – | – | pass/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.608 [0.565, 0.650] | 0.730 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | ess|n45 | 500/500 | 0.000 | 0.060 [0.042, 0.084] | 0.092 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.790 [0.752, 0.823] | 0.866 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | ess|n45 | 500/500 | 0.000 | 0.026 [0.015, 0.044] | 0.064 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.654 [0.611, 0.694] | 0.776 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | ess|n45 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.094 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.558 [0.514, 0.601] | 0.688 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | ess|n45 | 500/500 | 0.000 | 0.044 [0.029, 0.066] | 0.088 | – | – | inconclusive/pass/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.432 [0.389, 0.476] | 0.580 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0 | ess|n45 | 500/500 | 0.000 | 0.056 [0.039, 0.080] | 0.114 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.290 [0.252, 0.331] | 0.412 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0 | ess|n45 | 496/500 | 0.008 | 0.032 [0.020, 0.052] | 0.067 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0.3 | ess|n45 | 499/500 | 0.002 | 0.196 [0.164, 0.234] | 0.321 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.3 · informative · β 0 | ess|n45 | 492/500 | 0.016 | 0.024 [0.014, 0.042] | 0.067 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · trend | ess|n45 | 500/500 | 0.000 | 0.044 [0.029, 0.066] | 0.086 | – | – | inconclusive/pass/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | ess|n45 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.092 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | ess|n45 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.080 | – | – | inconclusive/pass/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | ess|n45 | 500/500 | 0.000 | 0.042 [0.028, 0.063] | 0.096 | – | – | pass/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · informative · β 0 | ess|n45 | 492/500 | 0.016 | 0.020 [0.011, 0.037] | 0.055 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · trend | ess|n45 | 500/500 | 0.000 | 0.054 [0.037, 0.077] | 0.108 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | ess|n45 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | ess|n45 | 500/500 | 0.000 | 0.042 [0.028, 0.063] | 0.098 | – | – | pass/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | ess|n45 | 500/500 | 0.000 | 0.040 [0.026, 0.061] | 0.090 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0 | ess|n45 | 500/500 | 0.000 | 0.058 [0.041, 0.082] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.342 [0.302, 0.385] | 0.472 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0 | ess|n45 | 500/500 | 0.000 | 0.022 [0.012, 0.039] | 0.060 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0.3 | ess|n45 | 500/500 | 0.000 | 0.222 [0.188, 0.260] | 0.344 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.3 · informative · β 0 | ess|n45 | 500/500 | 0.000 | 0.056 [0.039, 0.080] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · trend | ess|n45 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.096 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | ess|n45 | 500/500 | 0.000 | 0.038 [0.024, 0.059] | 0.114 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | ess|n45 | 500/500 | 0.000 | 0.038 [0.024, 0.059] | 0.102 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | ess|n45 | 500/500 | 0.000 | 0.060 [0.042, 0.084] | 0.094 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · informative · β 0 | ess|n45 | 500/500 | 0.000 | 0.036 [0.023, 0.056] | 0.086 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · trend | ess|n45 | 500/500 | 0.000 | 0.054 [0.037, 0.077] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | ess|n45 | 500/500 | 0.000 | 0.050 [0.034, 0.073] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | ess|n45 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.106 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | ess|n45 | 500/500 | 0.000 | 0.038 [0.024, 0.059] | 0.082 | – | – | pass/pass/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | naive|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | naive|n60 | 500/500 | 0.000 | 0.050 [0.034, 0.073] | 0.106 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | naive|n60 | 500/500 | 0.000 | 0.768 [0.729, 0.803] | 0.862 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | naive|n60 | 135/500 | 0.730 | 0.030 [0.012, 0.074] | 0.052 | – | – | inconclusive/pass/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | naive|n60 | 126/500 | 0.748 | 0.595 [0.508, 0.677] | 0.714 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | naive|n60 | 500/500 | 0.000 | 0.072 [0.052, 0.098] | 0.112 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | naive|n60 | 500/500 | 0.000 | 0.684 [0.642, 0.723] | 0.792 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | naive|n60 | 143/500 | 0.714 | 0.035 [0.015, 0.079] | 0.119 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | naive|n60 | 157/500 | 0.686 | 0.567 [0.489, 0.642] | 0.707 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | naive|n60 | 500/500 | 0.000 | 0.160 [0.130, 0.195] | 0.224 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | naive|n60 | 500/500 | 0.000 | 0.718 [0.677, 0.756] | 0.812 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | naive|n60 | 155/500 | 0.690 | 0.181 [0.128, 0.249] | 0.277 | – | – | fail/fail/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | naive|n60 | 143/500 | 0.714 | 0.587 [0.505, 0.665] | 0.692 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | naive|n60 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.104 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | naive|n60 | 500/500 | 0.000 | 0.848 [0.814, 0.877] | 0.920 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | naive|n60 | 499/500 | 0.002 | 0.056 [0.039, 0.080] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | naive|n60 | 500/500 | 0.000 | 0.660 [0.617, 0.700] | 0.758 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | naive|n60 | 500/500 | 0.000 | 0.078 [0.058, 0.105] | 0.116 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | naive|n60 | 500/500 | 0.000 | 0.834 [0.799, 0.864] | 0.902 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | naive|n60 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | naive|n60 | 500/500 | 0.000 | 0.738 [0.698, 0.775] | 0.812 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | naive|n60 | 500/500 | 0.000 | 0.148 [0.120, 0.182] | 0.228 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | naive|n60 | 500/500 | 0.000 | 0.776 [0.737, 0.810] | 0.838 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | naive|n60 | 499/500 | 0.002 | 0.138 [0.111, 0.171] | 0.210 | – | – | fail/fail/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | naive|n60 | 500/500 | 0.000 | 0.652 [0.609, 0.692] | 0.738 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0 | naive|n60 | 500/500 | 0.000 | 0.316 [0.277, 0.358] | 0.408 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0.3 | naive|n60 | 500/500 | 0.000 | 0.634 [0.591, 0.675] | 0.708 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0 | naive|n60 | 136/500 | 0.728 | 0.206 [0.146, 0.281] | 0.279 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0.3 | naive|n60 | 138/500 | 0.724 | 0.645 [0.562, 0.720] | 0.696 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.3 · informative · β 0 | naive|n60 | 113/500 | 0.774 | 0.044 [0.019, 0.099] | 0.088 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · trend | naive|n60 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.118 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | naive|n60 | 500/500 | 0.000 | 0.080 [0.059, 0.107] | 0.148 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | naive|n60 | 500/500 | 0.000 | 0.068 [0.049, 0.094] | 0.146 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | naive|n60 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · informative · β 0 | naive|n60 | 117/500 | 0.766 | 0.051 [0.024, 0.107] | 0.094 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · trend | naive|n60 | 500/500 | 0.000 | 0.184 [0.152, 0.220] | 0.252 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | naive|n60 | 500/500 | 0.000 | 0.170 [0.140, 0.205] | 0.256 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | naive|n60 | 500/500 | 0.000 | 0.180 [0.149, 0.216] | 0.268 | – | – | fail/fail/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | naive|n60 | 500/500 | 0.000 | 0.158 [0.129, 0.193] | 0.254 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0 | naive|n60 | 500/500 | 0.000 | 0.320 [0.281, 0.362] | 0.408 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0.3 | naive|n60 | 500/500 | 0.000 | 0.728 [0.687, 0.765] | 0.788 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0 | naive|n60 | 500/500 | 0.000 | 0.268 [0.231, 0.308] | 0.360 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0.3 | naive|n60 | 497/500 | 0.006 | 0.606 [0.562, 0.648] | 0.686 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.3 · informative · β 0 | naive|n60 | 499/500 | 0.002 | 0.070 [0.051, 0.096] | 0.138 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · trend | naive|n60 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.142 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | naive|n60 | 500/500 | 0.000 | 0.088 [0.066, 0.116] | 0.172 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | naive|n60 | 500/500 | 0.000 | 0.078 [0.058, 0.105] | 0.138 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | naive|n60 | 500/500 | 0.000 | 0.080 [0.059, 0.107] | 0.142 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · informative · β 0 | naive|n60 | 496/500 | 0.008 | 0.111 [0.086, 0.142] | 0.167 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · trend | naive|n60 | 500/500 | 0.000 | 0.168 [0.138, 0.203] | 0.254 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | naive|n60 | 500/500 | 0.000 | 0.150 [0.121, 0.184] | 0.232 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | naive|n60 | 500/500 | 0.000 | 0.184 [0.152, 0.220] | 0.276 | – | – | fail/fail/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | naive|n60 | 500/500 | 0.000 | 0.160 [0.130, 0.195] | 0.254 | – | – | fail/fail/n/a/n/a |
| primary · 30d · φ 0 · none · β 0 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · none · β 0.3 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0 · mcar · β 0.3 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · none · β 0.3 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.3 · mcar · β 0.3 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · none · β 0.3 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 30d · φ 0.6 · mcar · β 0.3 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · none · β 0 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · none · β 0.3 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0 · mcar · β 0.3 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · none · β 0.3 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.3 · mcar · β 0.3 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · none · β 0.3 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | not assessable/not assessable/n/a/n/a |
| primary · 60d · φ 0.6 · mcar · β 0.3 | ess|n60 | 0/500 | 1.000 | – [–, –] | – | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · none · β 0 | ess|n60 | 500/500 | 0.000 | 0.040 [0.026, 0.061] | 0.098 | – | – | pass/inconclusive/n/a/n/a |
| primary · 90d · φ 0 · none · β 0.3 | ess|n60 | 500/500 | 0.000 | 0.758 [0.719, 0.793] | 0.846 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0 | ess|n60 | 135/500 | 0.730 | 0.030 [0.012, 0.074] | 0.044 | – | – | inconclusive/pass/n/a/n/a |
| primary · 90d · φ 0 · mcar · β 0.3 | ess|n60 | 126/500 | 0.748 | 0.532 [0.445, 0.617] | 0.698 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0 | ess|n60 | 500/500 | 0.000 | 0.062 [0.044, 0.087] | 0.080 | – | – | inconclusive/pass/n/a/n/a |
| primary · 90d · φ 0.3 · none · β 0.3 | ess|n60 | 500/500 | 0.000 | 0.622 [0.579, 0.663] | 0.746 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0 | ess|n60 | 143/500 | 0.714 | 0.014 [0.004, 0.050] | 0.084 | – | – | pass/inconclusive/n/a/n/a |
| primary · 90d · φ 0.3 · mcar · β 0.3 | ess|n60 | 157/500 | 0.686 | 0.510 [0.432, 0.587] | 0.637 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0 | ess|n60 | 500/500 | 0.000 | 0.058 [0.041, 0.082] | 0.112 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · none · β 0.3 | ess|n60 | 500/500 | 0.000 | 0.516 [0.472, 0.560] | 0.634 | – | – | n/a/n/a/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0 | ess|n60 | 155/500 | 0.690 | 0.039 [0.018, 0.082] | 0.116 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 90d · φ 0.6 · mcar · β 0.3 | ess|n60 | 143/500 | 0.714 | 0.392 [0.315, 0.473] | 0.497 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · none · β 0 | ess|n60 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.094 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · none · β 0.3 | ess|n60 | 500/500 | 0.000 | 0.838 [0.803, 0.868] | 0.910 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0 | ess|n60 | 499/500 | 0.002 | 0.038 [0.025, 0.059] | 0.100 | – | – | pass/inconclusive/n/a/n/a |
| primary · 120d · φ 0 · mcar · β 0.3 | ess|n60 | 500/500 | 0.000 | 0.608 [0.565, 0.650] | 0.730 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0 | ess|n60 | 500/500 | 0.000 | 0.060 [0.042, 0.084] | 0.092 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.3 · none · β 0.3 | ess|n60 | 500/500 | 0.000 | 0.790 [0.752, 0.823] | 0.866 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0 | ess|n60 | 500/500 | 0.000 | 0.026 [0.015, 0.044] | 0.064 | – | – | pass/pass/n/a/n/a |
| primary · 120d · φ 0.3 · mcar · β 0.3 | ess|n60 | 500/500 | 0.000 | 0.654 [0.611, 0.694] | 0.776 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0 | ess|n60 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.094 | – | – | inconclusive/inconclusive/n/a/n/a |
| primary · 120d · φ 0.6 · none · β 0.3 | ess|n60 | 500/500 | 0.000 | 0.558 [0.514, 0.601] | 0.688 | – | – | n/a/n/a/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0 | ess|n60 | 499/500 | 0.002 | 0.044 [0.029, 0.066] | 0.088 | – | – | inconclusive/pass/n/a/n/a |
| primary · 120d · φ 0.6 · mcar · β 0.3 | ess|n60 | 500/500 | 0.000 | 0.432 [0.389, 0.476] | 0.580 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0 | ess|n60 | 500/500 | 0.000 | 0.056 [0.039, 0.080] | 0.114 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.8 · none · β 0.3 | ess|n60 | 500/500 | 0.000 | 0.290 [0.252, 0.331] | 0.412 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0 | ess|n60 | 136/500 | 0.728 | 0.022 [0.008, 0.063] | 0.059 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.8 · mcar · β 0.3 | ess|n60 | 138/500 | 0.724 | 0.225 [0.163, 0.301] | 0.377 | – | – | n/a/n/a/n/a/n/a |
| stress · 90d · φ 0.3 · informative · β 0 | ess|n60 | 113/500 | 0.774 | 0.018 [0.005, 0.062] | 0.053 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · trend | ess|n60 | 500/500 | 0.000 | 0.044 [0.029, 0.066] | 0.086 | – | – | inconclusive/pass/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · ar2_noise | ess|n60 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.092 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · t3_innovations | ess|n60 | 500/500 | 0.000 | 0.048 [0.032, 0.070] | 0.080 | – | – | inconclusive/pass/n/a/n/a |
| stress · 90d · φ 0.3 · none · β 0 · lognormal_exposure | ess|n60 | 500/500 | 0.000 | 0.042 [0.028, 0.063] | 0.096 | – | – | pass/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · informative · β 0 | ess|n60 | 117/500 | 0.766 | 0.017 [0.005, 0.060] | 0.026 | – | – | pass/pass/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · trend | ess|n60 | 500/500 | 0.000 | 0.054 [0.037, 0.077] | 0.108 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · ar2_noise | ess|n60 | 500/500 | 0.000 | 0.066 [0.047, 0.091] | 0.122 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · t3_innovations | ess|n60 | 500/500 | 0.000 | 0.042 [0.028, 0.063] | 0.098 | – | – | pass/inconclusive/n/a/n/a |
| stress · 90d · φ 0.6 · none · β 0 · lognormal_exposure | ess|n60 | 500/500 | 0.000 | 0.040 [0.026, 0.061] | 0.090 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0 | ess|n60 | 500/500 | 0.000 | 0.058 [0.041, 0.082] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.8 · none · β 0.3 | ess|n60 | 500/500 | 0.000 | 0.342 [0.302, 0.385] | 0.472 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0 | ess|n60 | 500/500 | 0.000 | 0.022 [0.012, 0.039] | 0.060 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.8 · mcar · β 0.3 | ess|n60 | 497/500 | 0.006 | 0.223 [0.189, 0.262] | 0.346 | – | – | n/a/n/a/n/a/n/a |
| stress · 120d · φ 0.3 · informative · β 0 | ess|n60 | 499/500 | 0.002 | 0.056 [0.039, 0.080] | 0.100 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · trend | ess|n60 | 500/500 | 0.000 | 0.046 [0.031, 0.068] | 0.096 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · ar2_noise | ess|n60 | 500/500 | 0.000 | 0.038 [0.024, 0.059] | 0.114 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · t3_innovations | ess|n60 | 500/500 | 0.000 | 0.038 [0.024, 0.059] | 0.102 | – | – | pass/inconclusive/n/a/n/a |
| stress · 120d · φ 0.3 · none · β 0 · lognormal_exposure | ess|n60 | 500/500 | 0.000 | 0.060 [0.042, 0.084] | 0.094 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · informative · β 0 | ess|n60 | 496/500 | 0.008 | 0.036 [0.023, 0.057] | 0.087 | – | – | pass/pass/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · trend | ess|n60 | 500/500 | 0.000 | 0.054 [0.037, 0.077] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · ar2_noise | ess|n60 | 500/500 | 0.000 | 0.050 [0.034, 0.073] | 0.110 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · t3_innovations | ess|n60 | 500/500 | 0.000 | 0.052 [0.036, 0.075] | 0.106 | – | – | inconclusive/inconclusive/n/a/n/a |
| stress · 120d · φ 0.6 · none · β 0 · lognormal_exposure | ess|n60 | 500/500 | 0.000 | 0.038 [0.024, 0.059] | 0.082 | – | – | pass/pass/n/a/n/a |
