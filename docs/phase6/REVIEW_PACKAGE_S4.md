# Phase 6, session 4: package for independent review

**Requested decision.** Review protocol v0.2 and decide on Check 5, manifest v0.3 and the lean pilot.
Nothing is frozen. No pilot, confirmation run or production change was made.

**Branch.** `claude/sleepy-dijkstra-63zq4h`.
- Session 4 commits run from `b14b580` to the commit that adds this file; see `git log`.
- No confirmation seed has been used. Phase 5 stays open.

## The four results that matter most

1. **P7 does not estimate the stated target.** In C24 at look 360, θ_E3 is 0.83β and P7-REML
   averages 0.54β. P7 is now used only at the design null.
2. **No method passed the pre-written remedy rule.** P3 fails clearly. P3R, the likelihood adapted to
   the OLS target, fails narrowly. The rule itself was badly designed: a calibrated method would
   fail it with probability about 0.82.
3. **Passive usefulness is low.** For θ_E3 = 0.16, the projected chance of a correct direction by look
   360 is 0.06–0.23 across the core cells. Equivalence statements are out of reach.
4. **Early saving is part of the product workflow.** The informative under-recording sensitivity that
   review S3 made conditional is therefore required.

## What to review

| Document | Content |
|---|---|
| `docs/phase6/reviews/S3-response.md` | Point-by-point response; critique of review S3 and of my own work |
| `docs/phase6/05_SIMULATION_PROTOCOL_v0.2.md` | Revised protocol. §0 maps review items, §11 lists decisions, §12 corrects v0.1 |
| `docs/phase6/TARGET_RUN_SPEC_v0.2.md`, `target-manifest-v0.2.json` | Frozen before the target run (`3b86a83`); §8 is the P7 estimand argument |
| `docs/phase6/EXPLORATORY_S4_PLAN.md` | Plan and criteria for Check 4, committed before the runs, then results and deviations |
| `docs/validation/phase6-calcs/aggregate_targets_v02.out` | Targets, null check, strata, indeterminate targets |
| `docs/validation/phase6-calcs/aggregate_s4_remedy_4a.out`, `_4b.out`, `k1_rule_check_s4.out` | Check 4 against its rules; post hoc checks |
| `docs/validation/phase6-calcs/gate_design_v02.out` | G5 inference: variance identity, random-design search, exact test |
| `docs/validation/phase6-calcs/boundary_v02.out`, `path_usefulness_v02.out`, `budget_v02.out` | Boundary, usefulness, budget and Check 5 design |
| `tests/helpers/p6/estimators.ts` (`p3Reml`), `target.ts`, `targetRun.ts`, `bench.ts` | New research code |

## Reproduce

```bash
cd docs/validation/phase6-calcs
python3 aggregate_targets_v02.py
python3 aggregate_s4_remedy.py 4a
python3 aggregate_s4_remedy.py 4b
python3 k1_rule_check_s4.py
python3 gate_design_v02.py
python3 boundary_v02.py
python3 path_usefulness_v02.py
python3 budget_v02.py
```

Unit tests: `npx jest tests/research/phase6`.

## Claims to check (highest stakes first)

1. **P3R.** The OLS point with the joint REML covariance, σ² = RSS_GLS / (n − k) and t(n − k) is a
   valid interval for θ_E3 when the state + noise model holds. Is the residual-df scale the right
   choice for an OLS point, or should a Satterthwaite-type df be used?
2. **One interval for both statement types.** If every look-specific θ_E3 is covered, no displayed
   statement is false. Is anything missing for paths whose target moves across looks?
3. **G5.** Var(ΣW) = u(1 − u)Σd_k − Σ(f_k − u·d_k)² at R = u, so the pooled exact bound is
   conservative for equal weights. Is a variance argument with a numerical search enough for a gate, or
   should the exact betting test be the gate?
4. **The betting test** Π(1 − λ·a_i·W_i) for a fixed-weight ratio of independent, non-identical datasets
   is my derivation. Please check the supermartingale-free argument (independence, then AM–GM).
5. **The union bound over exposures** (limits a/E and u/E) as the reading of "spanning all exposures".
6. **Usefulness.** The projection treats θ_E3 as constant and uses independent increments. Is it too
   pessimistic anywhere?

## Critique of the previous review (review S3)

Full text and classification: `S3-response.md` §3.
- *Ambiguous requirement:* a family endpoint "spanning all … exposures" cannot be simulated with a
  one-exposure generator, and no dependence between exposures was specified.
- *Legitimate disagreement, narrow:* the criticism of the G5 argument is correct, but the pooled bound
  is conservative for equal weights and need not be discarded.
- *Methodological weakness, shared:* the remedy sequence for P7 said "if that fails" without a
  criterion or a precision. The criterion I then wrote was poor.
- *Missed issue, my error:* v0.1's θ_E3 ≈ 0.096 at β 0.10 was wrong (0.077–0.084), and item 9 relied on
  it.
- *Missed issue, mine first:* neither of us asked whether a pilot at β ≤ 0.20 can answer the
  usefulness question. On the new projections it cannot.
- On everything else there is no substantive disagreement.

## Questions for the reviewer

1. Approve Check 5 as specified (v0.2 §9): 1,200 datasets, looks 120, 240 and 360, about 29
   CPU-minutes?
2. Accept day 120 as the first analysed look, given that it was chosen after seeing development data?
3. Should flatQ become a refusal? The pre-written rule says no. The conditional non-coverage at look
   120 says yes (0.087 against 0.042, and 0.186 against 0.047).
4. Manifest v0.3: X01, U01–U04 and β = 0.40 core cells. Are the under-recording values (30% early
   days, S uniform on (0.3, 1), log-odds slope 1 per SD) acceptable as a sensitivity?
5. Is the passive pilot still worth running, or should the randomized design (A-4) come first?
