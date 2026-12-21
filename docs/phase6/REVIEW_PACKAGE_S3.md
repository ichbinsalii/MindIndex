# Phase 6, session 3: package for independent review

**Requested decision.** Review the revised protocol (v0.1) and the measured computational budget,
as review S2 asks in its closing line ("Return a measured computational budget and the revised
protocol for independent review"). Nothing is frozen. No expensive run, target run, confirmation
run or production change has been made.

**Branch.** `claude/sleepy-dijkstra-63zq4h`.
- Session 3 commits run from `f34158f` to the commit that adds this file; see `git log`.
- Production is untouched. No confirmation seed has been used. Phase 5 stays open.

## What to review

| Document | Content |
|---|---|
| `docs/phase6/reviews/S2-response.md` | Point-by-point response, classified critique of review S2 and of my own work |
| `docs/phase6/05_SIMULATION_PROTOCOL_v0.1.md` | Revised protocol. §0 maps each review item to its section; §12 lists the decisions needed; §13 corrects v0 (kept unchanged) |
| `docs/phase6/EXPLORATORY_S3_PLAN.md` | Plans and expectations for H-2 Checks 1, 1b and Check 2, each committed before its run, with the results appended after |
| `docs/phase6/04_METHOD_COMPARISON.md` §7 | Session 3 evidence and method changes |
| `docs/validation/phase6-calcs/gate_design_v01.py/.out` | Poisson-binomial pooling, correlated domains, Pocock-type constants, minimum N for PASS |
| `docs/validation/phase6-calcs/boundary_check_v01.py/.out` | Exact recursive integration check of the boundary constants |
| `docs/validation/phase6-calcs/aggregate_s3_h2.py`, `aggregate_s3_h2b.py`, `aggregate_s3_check2.py` (+ `.out`) | H-2 and Check 2 aggregations against the pre-written rules |
| `docs/validation/phase6-calcs/usefulness_projection_s3.py/.out` | Planning projection of usefulness; mixture C-WA table |
| `docs/validation/phase6-calcs/budget_v01.py/.out` | Measured budget and variants |
| `tests/helpers/p6/` | Generator v3, row builder, estimators P2/P3/P7, targets, B1/R1 prototypes, benchmark jobs |
| `tests/research/phase6/p6-generator.test.ts`, `p6-estimators.test.ts` | 69 continuity and isolation tests; 23 estimator tests against dense-matrix oracles |

## Reproduce

```bash
cd docs/validation/phase6-calcs
python3 -I gate_design_v01.py        # a few seconds (NumPy)
python3 -I boundary_check_v01.py     # a few seconds
python3 -I aggregate_s3_h2.py ../../../validation-runs/phase6/s3
python3 -I aggregate_s3_h2b.py ../../../validation-runs/phase6/s3
python3 -I aggregate_s3_check2.py ../../../validation-runs/phase6/s3
python3 -I usefulness_projection_s3.py ../../../validation-runs/phase6/s3
python3 -I budget_v01.py ../../../validation-runs/phase6/s3
```

Re-running a check on the same seeds needs the recorded commit (`run-*.json` in
`validation-runs/phase6/s3/`). For Check 2b, about 20 CPU-minutes:

```bash
git checkout 0f526ba6188e4794a13caca80fe53d442e3dfdc0
P6_EXPLORE=wvp P6_STAGE=p6dev P6_REPS=90 P6_SHARD=0/2 P6_OUT=/tmp/p6 P6_COMMIT=0f526ba6188e4794a13caca80fe53d442e3dfdc0 npx jest tests/research/phase6/p6-explore.test.ts --runInBand -t 'phase 6 exploratory shard'
```

Run it again with `P6_SHARD=1/2`. The unit tests run in `npm run check` and on their own:

```bash
npx jest tests/research/phase6/
```

## Results in brief (development and smoke seeds; exploratory only)

- **Generator v3.** Bit-for-bit equal to Phase 3.1 generator 2 when session error is zero (69
  tests).
- **H-2.**
  - W, R = 1,000: 0.061 [0.048, 0.078], unresolved by rule.
  - W's fit with HC3, R = 20,000: 0.0534 [0.0504, 0.0566], material excess excluded.
  - Unresolved for W.
- **Cost.** Seconds per 365-day dataset for 12 monthly looks × 4 domains: P2 4.3, P3 3.1, P7 5.1,
  B1 0.13, R1 4.0. Targets 14 ms. Budget: V1 104, **V2 91 (recommended)**, V3 57 CPU-hours.
  v0's 60–70 was an underestimate.
- **Coarse ψ grid** failed its rule; the fine grid stays.
- **P7 Wald versus profile.**
  - At the design null with about 70 rows, both are anti-conservative (non-coverage 0.08–0.11).
  - At about 200 rows both are near 0.05 when r = 0.5, and 0.08 when r = 1 (a boundary cell).
  - No paired difference was significant. Rule: unresolved; both go into the pilot.
- **Multiplicity.**
  - Unadjusted monthly testing has a path-wise error of 0.208.
  - Pocock-type constants: 2.535 per path; 3.03 with Bonferroni over 4 domains.
- **Usefulness projection [P].** For θ_E3 = 0.2 by day 360 under the primary multiplicity: 0.15
  at reliability 0.5, and 0.82 at reliability 1. Equivalence statements are out of reach at
  r = 0.5.

## Claims to check (highest stakes first)

1. **The G5 argument (v0.1 §8.3).** C-WA among displayed statements depends on the null share π₀
   by Bayes' identity. It equals 1 in any null cell or null domain whenever something is shown.
   So the proposed definition is: effect analyses only, with the mixture C-WA reported without
   gating. Is this an acceptable reading of your G5?
2. **G4's unit (per domain, path-wise) and its implication.** Per-path control at 0.05 is
   incompatible with u = 0.05, so G4 forces Bonferroni-type control across domains.
3. **The multiplicity design (v0.1 §4).**
   - Constant boundary on θ̂/SE for P3 and P7, which have small-sample t or normal references.
   - Bonferroni across domains × exposures.
   - Equivalence via the one-sided crossing of the two-sided constant.
4. **The design-null rule (v0.1 §2.2)** and the 3·MCSE sign rule.
5. **Removal of the precision gate and of magnitude bands (v0.1 §3).** Without the removal,
   directional statements would never be shown at the measured precision.
6. **The conditioning-set change** (m1 primary, v0 set as sensitivity), which changes the primary
   estimand's definition.
7. **The budget's assumptions** (W's cost, P8 = P3, the profile subset, the R1 grid).

## Critique of the previous review (review S2)

Full version in `reviews/S2-response.md` §3. In brief:

1. **G5 as specified is not a method property.** It is prior-dependent, and it is 1 in null
   cells. Combined with item 4 it would fail every method. My v0 shared the defect.
   *Methodological weakness, shared.*
2. **G4 had no unit.** Its values implicitly require Bonferroni-type control across domains.
   *Ambiguous requirement.*
3. **SESOI 0.10 was accepted together with β = 0.10 cells.** Attenuation puts their θ_E3 near or
   below SESOI (0.096 in a smoke-seed observation, to be re-measured), so they may not inform the
   usefulness floor. *Methodological weakness, minor, shared.*
4. **Wald versus profile share the same ML plug-in variance.** The informative comparison is
   with a small-sample remedy. *Optional improvement.*
5. **H-2 has no closing rule for W.** I propose a direct measurement (R ≈ 4,000–5,000, about
   60–75 CPU-minutes, which needs approval), or acceptance of the paired-agreement inference.
   *Ambiguous requirement.*

**No substantive disagreement** with required revisions 1–9 themselves. Each identified a real
defect or gap in v0. The independent recomputation of G1 and G3 in the review was useful and
matched.

## Questions for the reviewer

1. Accept G5 on effect analyses only, with the mixture C-WA reported (not gated)? If not, which
   π₀ should a mixture-level G5 assume, and on what basis?
2. Confirm G4 per domain, path-wise. If so, the primary multiplicity configuration follows.
3. Accept m1 as the primary conditioning set?
4. Accept removal of the precision gate and of the magnitude bands?
5. Which small-sample remedy for P7 should the pilot compare: REML, a t reference, a parametric
   bootstrap or Kenward–Roger? And should the profile interval stay in the pilot?
6. Close H-2 for W by a direct measurement (about 60–75 CPU-minutes), or accept the inference?
7. Budget variant (V1, V2 or V3) and the staged approvals: targets, then the pilot, then
   confirmation.
8. Should the two unimplemented stress mechanisms be implemented before the freeze, or stay
   removed?
