# Phase 6, session 7: package for independent review

**Requested decision.** Review the corrections, the certification rule and the measurement analysis specification. Nothing is frozen. **No development seed was opened and no simulation was run.**

**Branch.** `claude/sleepy-dijkstra-63zq4h`, from `0783d9e` to the commit that adds this file.

## The five results that matter most

1. **The defects D1 to D4 are confirmed and corrected.** The interval defect made intervals too wide, never too narrow.
2. **OLS has the larger finite-sample bias.** Same enumeration as the review: 0.911 against 0.985 for FWD at 16 days. A third form without projection is exactly unbiased for the average lag-1 effect,
   **if each day's test comes before that day's assignment is known.** If not, filtered estimators are off by up to 0.41 of the same-day effect and OLS by 0.01. Nobody had stated this assumption.
3. **Selection by missing scores is visible in our own null records:** −0.033 (SE 0.006) for OLS. v0.3 had only said that the size held.
4. **Reliability r is neither identifiable without strong assumptions nor needed for planning.** The observable SD of the daily score is enough. In that unit 120 days need an effect of 0.63 to 0.78 SD for 80% power.
5. **Certification at "at most 10%":** no passive policy that speaks often is certified even for w = 0. The randomized design at level 0.01 reaches w\*_L 0.73 at β 0.40 and 0.29 at β 0.20 (exploratory).

## What to review

| Document | Content |
|---|---|
| `docs/phase6/reviews/S6-response.md` | Verification, answers, critique, self-critique |
| `docs/phase6/A4_DESIGN_SPEC_v0.4.md` | Randomized design, complete replacement of v0.3 |
| `docs/phase6/05_SIMULATION_PROTOCOL_v0.5.md` | Certification rule, w\* with uncertainty, corrections |
| `docs/phase6/07_MEASUREMENT_ANALYSIS_SPEC.md` | Identification, effective sizes, requests to P1-R, decision table |
| `docs/phase6/PROPOSAL_CHECK12.md` | The one simulation that could change a decision. Not authorised, not recommended now |
| `docs/phase6/TARGET_RUN_SPEC_v0.3.2.md` | Runner safeguards. Not executed |
| `tests/helpers/p6/randomizedPrimary.ts`, `targetRunV03.ts`, `tests/research/phase6/p6-session7.test.ts` | Code and tests |

## Reproduce

```bash
cd docs/validation/phase6-calcs
python3 review_s6_checks.py
python3 estimators_s7.py            # writes estimators_s7.json, the common test cases
python3 fwd_bias_s7.py
python3 planning_s7.py
python3 certification_s7.py
python3 measurement_design_s7.py
cd ../../.. && npx jest tests/research/phase6/p6-session7.test.ts tests/research/phase6/p6-targets-v03.test.ts
```

## Questions for the reviewer

1. Is the derivation in A-4 v0.4 §4 item 3 and §6 correct (unbiased for any fixed filter; the redraw test conservative for the weak null with a fair coin)? Please attack missing days and working values chosen after a look at the data.
2. OLS as the reference: do you agree that its robustness to the order within a day is the better reason, and not the finite-sample bias?
3. Is it right to apply the new certification rule prospectively only?
4. Is replacing r by the observable SD of the daily score sound? What does it hide?
5. Are the effective sizes in `07` §4 (1, 4 and 27 replicate days) right?
6. Is 0.63 to 0.78 SD reason enough to stop the individual randomized design until a smallest meaningful effect is named?

## Known weak points

- PRED has no simulation record, only a Python definition, and depends on the order of test and assignment within a day.
- All planning figures assume a known covariance, normal errors and an AR(1) state.
- The certification table uses records that were seen before the rule was written.
- The protocol is spread over three documents.
