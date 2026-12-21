# Phase 6 session 2: exploratory checks, written before the runs

**Status: exploratory, development seeds only.** Nothing here is confirmatory, nothing changes a
historical verdict, and no threshold below is an acceptance gate for any method. This file is
committed before the runs start. Results are reported against it, deviations included.

## Budget and a deviation from the session 1 plan

- `PHASE6_CHECKPOINT.md` (session 1) said each check would take "a few CPU-minutes". The smoke run
  (`validation-runs/phase6/smoke/`, commit `7b8fcb3`) measured 0.42 s per H-1 dataset at T = 120,
  0.92 s at T = 365, and 3.8 s per S5 dataset.
- At a few CPU-minutes, neither check could separate its two explanations: at R = 100 the Monte
  Carlo SE near 0.05 is 0.022.
- **Deviation:** I raise the envelope to about 45 CPU-minutes in total (about 12 minutes on four
  cores):
  - H-1: R = 300 per condition, about 20 CPU-minutes;
  - S5 replication: R = 400, about 25 CPU-minutes.
  For scale, that is about 4% of the Phase 3.1 pilot (21 CPU-hours, recomputed from its records).
  No paid service. The judgment that this is "inexpensive" is mine [J].

## Check 1. H-1: candidate W under AR(1) state + white session error

- **Code:** `runH1` in `tests/helpers/p6Explore.ts`. It uses the repository implementation
  (`createCalendarWildFitter`, `calendarWildTest`) with the pilot's parameters: B = 499 restricted
  and B = 499 unrestricted Rademacher replicates, the φ grid [−0.80, 0.97], and failure share 0.05.
- **Design:** y on (1, x). Days 1..T, no gaps. The null is true (β = 0) and x is independent of y.
- **Seeds:** `p6dev|h1|psi<ψ>|r<r>|rho<ρ>|T<T>|<rep>`.

| Condition | ψ | Reliability r | ρ_x | VR at φ* | Expected rejection if H-1 holds | Expected if W is robust |
|---|---|---|---|---|---|---|
| C1 (worst case) | 0.8 | 0.5 | 0.9 | 1.495 | ≈ 0.10–0.11 (`prop5_check.out` Part 3: GLS 0.114/0.101, HC3 0.115/0.104 at T = 120/365) | ≈ 0.05 |
| C2 (control: AR(1) holds) | 0.8 | 1.0 | 0.9 | 1.000 | ≈ 0.05 (finite-sample φ̂ effect up to ≈ 0.06 at T = 120) | ≈ 0.05 |
| C3 (control: low persistence) | 0.8 | 0.5 | 0.3 | 1.005 | ≈ 0.05 | ≈ 0.05 |

Each condition runs at T = 120 and T = 365.

**Reading rule (exploratory).** I use the 95% Wilson interval of the restricted-bootstrap rejection
rate at 0.05, for C1 at each T:
- **supported** if the lower bound is > 0.065;
- **not supported** if the upper bound is < 0.08;
- **unresolved** otherwise.

C2 and C3 are controls. If either has a lower bound > 0.065, a C1 excess cannot be attributed to
session error alone. I also report the coverage of β = 0 by the 95% unrestricted bootstrap-t
interval, β̂ ± c95 · SE_HC3.

## Check 2. S5 replication

- **Cell:** `P-null|d365|phi0.3|mcar`.
- **Method:** primary unit W:M1:model_complete, run by `analyzeMultivariableV2` with the pilot's
  `RUN_V2` and the comparison block off. The primary unit's computation does not depend on that
  block.
- **Generator:** version 2.
- **Seeds:** `p6dev|s5rep|P-null|d365|phi0.3|mcar|<rep>`, R = 400.

**Statistic.** The share of datasets with at least one BH rejection at q = 0.10 across the four
domains. A domain counts only if computed with n ≥ 30; otherwise p = 1. I report both conventions:
textbook (≤) and the aggregator's strict (<).

**Expectations.** If the pilot's 0.145–0.150 was chance, about 0.08–0.10, the rate pooled over the
13 P-null pilot cells being 0.0969. If the inflation is genuine and specific to this cell, about
0.145.

**Reading rule (exploratory), on the 95% Wilson interval:**
- **replicated** if the lower bound is > 0.10;
- **not replicated** if the upper bound is < 0.145;
- **unresolved** otherwise.

Whatever the outcome, D-050 and the Phase 3.1 verdict stand. A replication on new seeds can inform
Phase 6 design only.

## Not run in session 2

The Phase 2 HAC small-n bias (open question 4) is deferred: it needs the Phase 2 generator and
estimator, about one session of reading, and it does not bear on any Phase 6 design choice that is
due now.
