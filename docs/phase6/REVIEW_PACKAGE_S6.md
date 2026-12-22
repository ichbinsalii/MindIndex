# Phase 6, session 6: package for independent review

**Requested decision.** Review protocol v0.4, the randomized-design specification v0.3 and the measurement strategy. Nothing is frozen. No pilot,
target run, confirmation run, human-participant work or production change was made.

**Branch.** `claude/sleepy-dijkstra-63zq4h`, from `6fb4309` to the commit that adds this file. The plan and code of Check 11 were pushed before the run
(`913a709`).

## The four results that matter most

1. **Family error control cannot deliver display reliability when most users have no association.** With 5% false alarms per person and 80% of the people
   without an association, more than 10% of the people who are shown something see something wrong, even if every real association is found. This is
   arithmetic, and it applies to the randomized design too.
2. **At β 0.20 no boundary studied makes the passive engine both useful and reliable.** So Check 10 cannot change the decision.
3. **A coherent randomized analysis exists that keeps the lag-1 target and loses less power than OLS** (forward-filtered estimator). Coherent
   power at day 120 with "no video": 0.36 (β 0.20) and 0.81 (β 0.40), not the 0.44 and 0.87 quoted before.
4. **Better measurement helps the randomized design and does not rescue the passive engine.**

## What to review

| Document | Content |
|---|---|
| `docs/phase6/reviews/S5-response.md` | Verification, point-by-point response, critique of review S5, self-critique |
| `docs/phase6/05_SIMULATION_PROTOCOL_v0.4.md` | Changes to v0.3: gates, joint requirement (§8.4), Check 10, order of work, corrections |
| `docs/phase6/A4_DESIGN_SPEC_v0.3.md` | Randomized design: sign, four targets, primary analysis, level, missing scores |
| `docs/phase6/EXPLORATORY_S6_PLAN.md` | Check 11: plan before the run, results after |
| `docs/phase6/06_MEASUREMENT_STRATEGY.md` | What the inference layers need from the reliability study. Paper only |
| `docs/phase6/TARGET_RUN_SPEC_v0.3.1.md` | Runner safeguards. Not executed |
| `tests/helpers/p6/randomizedPrimary.ts`, `checks6.ts`, `targetRunV03.ts` | New research code |
| `tests/research/phase6/p6-checks-s6.test.ts`, `p6-targets-v03.test.ts` | Unit tests and opt-in runners |

## Reproduce

```bash
cd docs/validation/phase6-calcs
python3 review_s5_checks.py
python3 a4_estimators_s6.py
python3 aggregate_s6_check11.py
python3 posthoc_s6.py
python3 joint_requirements_v04.py
python3 measurement_requirements_s6.py   # about 3 minutes
```

They need NumPy only. Unit tests: `npx jest tests/research/phase6`.

## Claims to check (highest stakes first)

1. **The forward-filter argument** (A-4 v0.3 §4): the coin flip of day t − 1 is independent of the prediction from earlier outcomes, so carryover adds noise and
   no bias. Does it hold with an estimated covariance, with missing days, and for the inverted interval?
2. **R(w) and its limits** (v0.4 §8.4), and the reading of a = 0.05 / u = 0.10 as about 5–6% (§8.3).
3. **The interval by inversion** in `assignmentEffect`: closed-form acceptance set per redraw, unbounded when |w_b| ≥ w.
4. **The boundary sweep** (`joint_requirements_v04.out` C): post hoc, constant boundaries, β 0.20.
5. **The size of the bias from assignment-dependent missingness** (A-4 v0.3 §6): first-order formula, checked once by numerical integration (0.027 against
   0.029).
6. **Requirement 1 of the measurement strategy:** (1 − r²)/√k for two sessions per day.

## Critique of the previous review (review S5)

Full text: `S5-response.md` §3.
- *Methodological weakness:* Check 10 is approved although both candidates already miss the gate that the same review makes primary.
- *Ambiguous requirement:* limits 0.05 / 0.10 act as about 5–6% in a large sample.
- *Methodological weakness, shared:* G5-all is applied to the passive layer only.
- *Ambiguous requirement:* mandatory sensitivities without a consequence.
- *Legitimate disagreement:* OLS as the primary estimator; a third option exists.
- *Unsupported assumption:* better measurement as a remedy for the passive layer.
- *Ambiguous requirement:* "measurement first" without a criterion, and with a core that needs people and Phase 5 gates.
- All recomputed figures of the review were correct, and the confirmed defects it lists are defects.

## Questions for the reviewer

1. FWD or OLS as the primary randomized analysis, given one condition met without margin?
2. Do you agree that Check 10 should not be run under the present G5-all limits?
3. Should G5-all keep 0.05 / 0.10, now read as about 5–6%, or be restated for the promise the owner wants to make?
4. Is w\* an acceptable replacement for sensitivities without a consequence?
5. Is level 0.01 for the directional sentence of the randomized design the right order of magnitude?
6. Are the requests to P1-R (`06_MEASUREMENT_STRATEGY.md` §3) and the decision table (§4) sound, before anyone sees data?
