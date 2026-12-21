# Phase 6 session 3: exploratory checks, written before the runs

**Status:** exploratory, development seeds only. The limit is 30 CPU-minutes per check (review
S2). This file is committed before each run starts. Results are reported against it.

## Check 1. H-2: the unpredicted W excess at T = 365 with low exposure persistence

**Background.**
- Session 2 condition C3 (ψ 0.8, r 0.5, ρ_x 0.3, T = 365): W rejected 27/300 (0.090), against
  ≈ 0.05 predicted.
- On those same 300 datasets, before this plan was written, a descriptive look found that the
  normal-reference HC3 test on W's observed fit rejects 23/300. All 23 also reject under W.
- So the session 2 excess is mostly shared by the analytic HC3 test on the same data. The Python
  check (`prop5_check.out`, 4,000 replicates, NumPy generator) gave HC3 0.0535 at this condition.

**Design.**
- `runH2` in `tests/helpers/p6Explore.ts`: the C3 condition at T = 365, with fresh seeds
  `p6dev|h2|psi0.8|r0.5|rho0.3|T365|<rep>`, R = 1,000.
- On every dataset it records three paired results:
  - W's restricted-bootstrap p (pilot parameters);
  - the HC3 t-test p (t with n − 2 df) from W's observed fit;
  - the model-based GLS t-test p from the same fit.
- Estimated cost: 1,000 × 1.0–1.3 s ≈ 17–22 CPU-minutes.

**Reading rules.**
- **Primary: the W rejection rate, 95% Wilson interval.**
  - excess confirmed if the lower bound is > 0.065;
  - excess not confirmed if the upper bound is < 0.065;
  - unresolved otherwise.
- **Attribution, only if the excess is confirmed:**
  - W excess with HC3 near 0.05 (exact McNemar on the W/HC3 discordant pairs, p < 0.05): specific
    to the bootstrap;
  - both elevated: in the studentization or whitening. Then compare the HC3 rate with the NumPy
    value 0.0535. A clear difference points to a difference between the TypeScript and NumPy
    generators, which needs a moment check of `simulateH1`.

**Expectation written before the run.** From Proposition 5 and the NumPy check, W ≈ HC3 ≈
0.05–0.055, i.e. "excess not confirmed".

**Whatever the outcome, H-2 stays recorded.** If not confirmed, it is closed as a probable chance
excess. The session 2 records stay as they are.

### Check 1 result (run 2026-12-21, commit 7d3843c, written after the run)

Records `validation-runs/phase6/s3/h2-p6dev-shard{0,1}of2.jsonl`; aggregation
`docs/validation/phase6-calcs/aggregate_s3_h2.py` → `.out`. 1,000/1,000 datasets analysed, 15.1
CPU-minutes.

| Test | Rejections at 0.05 | Rate | Wilson 95% |
|---|---|---|---|
| W (restricted wild bootstrap) | 61/1,000 | 0.061 | [0.048, 0.078] |
| HC3 t(n − 2), W's fit | 61/1,000 | 0.061 | [0.048, 0.078] |
| GLS model t(n − 2), same fit | 62/1,000 | 0.062 | [0.049, 0.079] |

- **Primary rule: unresolved.** The lower bound 0.048 is below 0.065 and the upper bound 0.078 is
  above it. The expectation written before the run (0.05–0.055, "not confirmed") did not hold as
  stated: the point estimate is higher, but the interval contains both 0.05 and 0.065.
- The attribution step is not read, because the excess is not confirmed (rule above).
  Descriptively: W and HC3 agree on 998 of 1,000 datasets (60 both, 1 W only, 1 HC3 only).
  Whatever the true rate is, W and the analytic HC3 test share it at this condition.
- The HC3 rate (0.061) and the NumPy value (0.0535, 4,000 replicates) differ by 0.0075, about 0.9
  standard errors. No sign of a generator difference.
- Mean φ̂ = 0.392 (Proposition 5 pseudo-true rψ = 0.40; NumPy 0.388).
- H-2 stays **unresolved**. The session 2 records are unchanged. Session 2's 27/300 was the
  observation that raised H-2, so it is not pooled with this run (selection).

## Check 1b. H-2 follow-up with the analytic tests only (written before the run)

**Why.** Check 1 shows that W and the HC3 test reject on the same datasets at this condition
(998/1,000 agree). The HC3 test needs no bootstrap: 46 ms per dataset, against 0.9 s for W
(timed on 200 smoke seeds). A run of 20,000 datasets fits in the 30 CPU-minute limit and can
settle the primary question for the HC3 test. For W it settles it only through the agreement
measured in Check 1. That is an inference, and it is reported as one.

**Design.**
- `runH2b` in `tests/helpers/p6Explore.ts`: the same condition and generator as Check 1 (ψ 0.8,
  r 0.5, ρ_x 0.3, T = 365), fresh seeds `p6dev|h2b|psi0.8|r0.5|rho0.3|T365|<rep>`, R = 20,000.
- It records W's observed fit only: HC3 t(n − 2) p and model t(n − 2) p. No bootstrap.
- Estimated cost: 20,000 × 46 ms ≈ 15 CPU-minutes.

**Reading rules (thresholds unchanged from Check 1).**
- Primary: the HC3 rejection rate, Wilson 95%:
  - material excess confirmed if the lower bound is > 0.065;
  - material excess excluded if the upper bound is < 0.065;
  - unresolved otherwise.
- Secondary, descriptive: whether the lower bound is > 0.05 (some excess over nominal), and the
  difference from the NumPy value 0.0535 (two-sample z).
- For W: the conclusion carries over only as "W rejected on the same datasets as HC3 in 998 of
  1,000 paired cases in Check 1". It is not a measurement of W.

**Expectation written before the run.** HC3 ≈ 0.054–0.058, i.e. "material excess excluded", with
a small excess over 0.05 possible. If the result is "confirmed", the cause is in the
studentization or whitening shared by W and HC3 (not in the bootstrap), and the next step is a
moment check of `simulateH1` against the NumPy generator.

## Check 2. Development benchmarks and the Wald versus profile comparison

Planned separately once generator v3 and P2, P3 and P7 exist. Section added before that run.
