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

## Check 2. Development benchmarks and the Wald versus profile comparison

Planned separately once generator v3 and P2, P3 and P7 exist. Section added before that run.
