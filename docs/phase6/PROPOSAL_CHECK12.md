# Proposal: Check 12, weak-null comparison of the randomized analyses (NOT AUTHORISED, NOT RUN)

**Status.** Session 7, 2026-12-22. Written because review S6 §12 asks for a separate proposal for every further simulation, with the decision that its result could change.
No seed has been opened. The code for it does not exist yet.

**I recommend not running it now.** It only matters if the owner accepts the daily design and if an effect of about half a standard deviation of the daily score is considered plausible
(`A4_DESIGN_SPEC_v0.4.md` §9). Without both, its result changes nothing.

## Decision it would settle

Which analysis is primary: OLS or PRED. And whether a directional sentence is defensible without bounds for missing days.

| Result | Consequence |
|---|---|
| PRED passes N1 to N4, OLS fails at least one | PRED becomes primary |
| Both pass | OLS stays primary unless PRED gains at least 0.05 of correct directions in A1 |
| PRED fails a null | OLS stays. PRED is dropped |
| Both fail N4 | No directional sentence without bounds, for either |

## Design

| Id | Configuration ("no short video", day 120, r 0.8, ψ 0.8 unless named) |
|---|---|
| N1 | Sharp null |
| N2 | Average lag-1 effect 0, the sign follows the state before the assignment |
| N3 | Lag-1 effect 0, lag-2 effect as large as β 0.40 |
| N4 | No effect. The assignment itself adds 10 points of missing scores, more in a bad state |
| N5 | Lag-1 effect 0, same-day effect as large as β 0.40 (test after the assignment is known). Expected: PRED fails. It shows what happens if the order is violated and does not enter the decision |
| A1 | β 0.40 |
| A2 | β 0.40, carryover 0.5 |
| A3 | β 0.40 on average, the effect follows the state |
| A4 | β 0.40, adherence 70%, r 0.5 |

- 1,500 **new** datasets per configuration, all analyses paired. One primary domain. PRED with the working values r 0.5 and ψ 0.8, fixed here and not tuned later.
- Seeds `p6dev|check12|…`, to be registered before the run. No confirmation seed.
- **Pre-written rules.** Null passes at level 0.05 if the one-sided 95% upper bound is below 0.075, at level 0.01 if it is below 0.02. In N3 also: at most 60% of the rejections
  in one direction. Bias rule in A1 to A3: the 95% interval of the ratio of estimate to target lies inside 0.95–1.05. Expected Monte Carlo error of that ratio: about 0.0084
  (0.0133 with 600 datasets in Check 11), so an offset of up to about 0.03 can pass.
- Interval and test use the Student or exact reference throughout. No normal multiplier at a threshold.

## Cost

- Check 11: 10.87 minutes of process CPU for 6,000 datasets with four domains, two days and two estimators. By plain scaling the 13,500 datasets need about 25 minutes. One domain
  and one day should make it cheaper. A smoke run measures it first. **Stop at 30 CPU-minutes.** If the smoke run predicts more than 28, the design comes back for approval.
- Needs a small generator extension (N2, N4, N5, A3) with tests, and PRED in TypeScript with the common test cases of `estimators_s7.json`.
