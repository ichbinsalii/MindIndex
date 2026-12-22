# A-4: randomized personal experiment, design specification v0.4 (DRAFT)

**Status.** Session 7, 2026-12-22, after review S6. **This version replaces v0.3**; versions 0.1 to 0.3 are kept unchanged.
Synthetic data and calculations only. **No human-participant experiment, no simulation grid and no product wiring is authorised.**

**Evidence labels:** [E] exploratory simulation records, [M] exact or numerical, [D] derivation, [L] verified source, [J] judgment, [U] unknown.
Calculations: `estimators_s7.py` (one definition of every estimator, tested against the TypeScript code), `fwd_bias_s7.out`, `planning_s7.out`,
`review_s6_checks.out`, `certification_s7.out`.

## 0. What was wrong in v0.3

| v0.3 | Verdict | Now |
|---|---|---|
| §4 step 5, "the interval excludes 0 exactly when p ≤ 0.05" | **Confirmed defect (review S6, D1).** The code added the whole line for a redraw with abs(w_b) ≥ w | §5. Corrected and tested |
| §4 "why it keeps the target", "cannot remove or import an effect" | **Confirmed defect (D3).** True for the subtraction alone, not for the estimator | §4 |
| `a4_estimators_s6.py`, `measurement_requirements_s6.py` | **Confirmed defect (D2).** They evaluated another estimator. They also differ from **each other**: one centres the assignment, the other does not | `planning_s7.py`. The old files are kept as records |
| §4 power 0.36 and 0.81 "for the lag-1 effect" | Too broad | §6: chance to reject the sharp null in the correct direction |
| §5 "always show the 95% interval, the sentence at p ≤ 0.01" | Contradictory for a reader | §7 |
| §6 bias formula without a sign convention; "size held" as reassurance | Ambiguous, and it hid a measurable bias | §8 |

## 1. Design (one new condition)

- Every day, independently, with probability 0.5: "skip short videos today" (A = 1) or "a normal day" (A = 0). The sequence is fixed before the start.
- Outcome: next day's score in **one primary domain**, chosen before the start. One analysis day, fixed before the start.
- **New: the assignment of a day is shown only after that day's test.** Otherwise the test of the same day can already carry the effect, and every estimator that uses earlier scores is biased (§4 item 7).
- ITT = assigned minus not assigned. Achieved reduction = E[X | A = 0] − E[X | A = 1].

## 2. Target

**Average lag-1 effect of the assignment.** For each analysed day: next day's score if that day had been assigned, minus the score if it had not, with older
assignments as they were actually drawn. Averaged over the analysed days of this person [D], in the sense of Bojinov & Shephard (2019) [L].
- It is an average over days. Effects may differ between days and may depend on the state.
- It is **not** the effect per minute and **not** the effect of a permanent habit.

## 3. Two null hypotheses

| | Sharp null | Weak null |
|---|---|---|
| Statement | No assignment changed any score on any day | The average lag-1 effect is 0. Single days, and older assignments, may matter |
| What the sentence on the screen needs | — | **this one** |
| Randomization test | Exact, with any statistic | Only approximate, and only for a suitable statistic. Known issue in general: Ding & Dasgupta (2018), Wu & Ding (2021) [L] |

## 4. Estimators: where a bias comes from

**Complete enumeration** of all assignments of small designs [M]. No noise, true effect 1, carryover 0.5, r 0.8, ψ 0.8:

| Observed days | OLS | FWD as implemented | FWD, fixed denominator | No projection of the trend |
|---|---|---|---|---|
| 8 | **0.823** | 0.941 | 0.915 | 1 (exact) |
| 12 | **0.883** | 0.975 | 0.955 | 1 (exact) |
| 16 | **0.911** | 0.985 | 0.970 | 1 (exact) |

1. **The FWD figures of review S6 are reproduced to four digits, and OLS is further from 1 in every row.** Finite-sample bias is a reason to correct my text. It is not
   a reason to prefer OLS.
2. **The source is the projection:** the trend is fitted over the whole period, so a later day, which carries this assignment's carryover, takes part in
   the residual of today. The random denominator works in the other direction and hides part of it.
3. **Subtracting a prediction made from earlier outcomes gives no bias at all** [D]. With a filter fixed in advance, h = a − ½ and r_t = y_t − (prediction from earlier
   outcomes): E[4 h_t r_t | past] = the lag-1 effect of day t. This holds for any carryover, any heterogeneity and any wrong filter. **It needs that no earlier outcome depends on the coin of day t − 1.**
4. **Without carryover** the offset disappears in these designs.
5. At 120 planned days the offsets are small [M]: OLS 0.989 (0.003), FWD 1.002 (0.004), GLS 0.858 (0.003) with a known covariance (Monte Carlo error of the
   average over 250 designs in brackets).
6. **Estimating the covariance:** in Check 11 FWD returned 1.4% less than OLS [E], while with a known covariance it returns about 1% more. So the estimated
   weights are the likely source of the attenuation. Not isolated: the two calculations differ in other respects too (review S6, M4).

7. **An assumption that neither v0.3 nor review S6 states.** The score of day t − 1 enters the prediction of day t. If that test is taken **after** the user knows the assignment of day t − 1, it can carry a
   same-day effect, and the filter subtracts part of it from the lag-1 effect. Share of the same-day effect that is wrongly added at day 120 [M] (Monte Carlo error 0.006–0.007):

   | r, ψ | OLS | GLS | FWD | PRED, own weights | PRED, fixed weights |
   |---|---|---|---|---|---|
   | 0.5, 0.3 | −0.01 | −0.11 | −0.12 | −0.14 | −0.25 |
   | 0.5, 0.8 | −0.01 | −0.17 | −0.24 | −0.25 | −0.25 |
   | 0.8, 0.8 | **−0.01** | −0.28 | **−0.41** | **−0.41** | −0.25 |

   The simulations have no same-day effect, so no record could show this. The condition of §1 removes it by design. **If the order cannot be guaranteed, OLS is the only acceptable choice here.**

**Predictable estimator (PRED), proposed as the successor of FWD** [D][M]:

> τ̂ = (4 / n) Σ h_t (y_t − ŷ_t), ŷ_t from outcomes **before** day t only, with a fixed working covariance and a fixed prior for the trend.

| Property | PRED | FWD | OLS |
|---|---|---|---|
| Unbiased for the average lag-1 effect, any carryover and heterogeneity, if the order of §1 holds and observation does not depend on the assignment | **yes, exactly** | no | no |
| Robust if the test comes after the assignment is known | **no** | **no** | yes, nearly |
| Needs a covariance fitted to the experiment's data | no | yes | no |
| Test of the weak null | §6 | approximate | approximate |
| SD at day 120 (r 0.8 / 0.5, ψ 0.8), known covariance | 0.194 / 0.281 | 0.196 / 0.280 | 0.225 / 0.294 |
| SD at ψ 0.3 (r 0.8 / 0.5) | 0.242 / 0.309 | 0.238 / 0.304 | 0.241 / 0.306 |
| Coverage and power by simulation | **none yet** | Check 11 | Check 11 |

- **A wrong working covariance costs precision and never bias.** With the fixed values r 0.5 and ψ 0.8 the SD at day 120 is at most about 5% above OLS and up to 11% below it in the
  nine truths computed (r 0.3 to 0.8, ψ 0.3 to 0.95).

**Decision for now.** OLS is the provisional reference, as review S6 decides. The better reason is item 7: it does not depend on the order within a day. FWD is no longer developed. PRED is the candidate. It has no TypeScript implementation and no
simulation record, on purpose: both belong to a separately approved step (`PROPOSAL_CHECK12.md`).

## 5. Interval by inversion (corrected)

- A redraw b accepts a constant effect τ if |u_b − τ w_b| ≥ |u − τ w|. The set is an interval if |w_b| < w, **two half-lines** if |w_b| > w, a half-line if equal, and the
  whole line in a tie. All limits are swept and every region with enough accepting redraws is kept.
- **Effect of the defect [M].** The old code replaced a set by a larger one. Its interval could only be **too wide**, never too narrow. It could contain 0 although the
  test rejects 0, as in the reviewer's example.
- **Check 11 is practically not affected [M].** The defect needs a redraw with |w_b| ≥ w. In 200 random designs with 999 redraws each the largest ratio is 0.54–0.64 at day 120
  and 0.72–0.92 at day 60. It reaches 1.00 only with r and ψ of 0.95 at day 60. There single redraws out of 999 are concerned.
- **Reporting rule.** The decision about 0 is the test's own (p and the number of exceeding redraws, full precision). If the region has a gap or is unbounded, its hull is
  shown and labelled, and **no direction is stated if the hull contains 0**.
- Tests (`p6-session7.test.ts`): the reviewer's first example; regions against the test itself, for candidate effects around every limit and on a grid, in all three filter
  settings of a small design; both levels. The review does not give the inputs of its second example. Unbounded regions and gaps are covered by the small design.
- For effects other than 0 the interval still assumes a constant effect, and for FWD unchanged weights.

## 6. Evaluating the weak null

**Why the fair coin helps [D].** For PRED write r_t = μ_t + h_t τ_t, where μ_t and τ_t are known before the coin flip.
- Var(τ̂ − mean τ_t) = (4/n²) Σ E μ_t².
- The redraw distribution has the variance (4/n²) Σ r_t², on average (4/n²) Σ E μ_t² + (1/n²) Σ E τ_t².
- **So different effects on different days make the test conservative and not too liberal,** in large samples. This needs p = 0.5 and predictable adjustment.
  For OLS and FWD it holds only approximately. It says nothing about missing days.

**Complete enumeration, n = 12** (far below the intended size, chosen because every assignment and every redraw can be visited) [M]. Rejection rate at 0.05:

| Null | OLS | FWD | PRED | GLS |
|---|---|---|---|---|
| Sharp | 0.050 | 0.050 | 0.050 | 0.050 |
| Effects ±1.5 by day, average 0 | 0.045 | 0.050 | 0.040 | 0.044 |
| Effect follows the state, average 0 | **0.063** | **0.064** | 0.044 | 0.068 |
| Lag-1 effect 0, carryover 1.5 | 0.058, 87% of them in the wrong sense* | 0.047 | 0.049 | 0.061, 91%* |

\* opposite to the sign of the carryover effect. In PRED the two directions are balanced (52 to 48).

- At 120 days a carryover effect alone moves the lag-1 estimate by −0.036 of it (OLS), −0.012 (FWD) and **−0.30** (GLS) (Monte Carlo error 0.006–0.008) [M]. GLS would report a real
  effect of older days as an opposite effect of yesterday.

**Required before any claim about direction** (review S6, M2): zero average with heterogeneous effects; zero lag-1 with carryover; effects that follow the state; direct
assignment-dependent missingness; low adherence with low reliability. Size against the sharp and the weak null is reported separately. `PROPOSAL_CHECK12.md`.

**What the published figures mean.** 0.36 and 0.81 (OLS 0.28 and 0.74) are the chance to **reject the sharp null in the correct observed direction** under the simulated
alternatives. They are not yet the power of a valid test of the average effect.

## 7. What a user may see

- **One level for everything.** The sentence and the interval on the screen use the same estimator and the same level. With a sentence at p ≤ 0.01 the interval is the 99% interval. No 95%
  interval appears next to a suppressed sentence. `assignmentEffect` takes the level as an argument.
- If the direction is not supported: a descriptive view, and "This experiment could not show a difference."
- Level 0.01 stays a **development candidate**. Measured false alarm rate in the two null configurations: 0.011 over all domains, 0.012 in the primary domain [E].

| "No short video", day 120, level 0.01 [E] | β 0.20 | β 0.40 |
|---|---|---|
| Correct direction shown, OLS / FWD | 0.13 / 0.16 | 0.52 / 0.62 |
| Largest share of people without an effect for "at most 10% see something wrong": estimate | 0.55 / 0.60 | 0.83 / 0.86 |
| The same, lower 95% bound (`05_SIMULATION_PROTOCOL_v0.5.md` §8.4) | 0.21 / 0.29 | 0.69 / 0.73 |

## 8. Missing scores

**Sign convention.** M = 1: the score is missing. s: change of the log-odds of M per unit of the state. Δm = P(M | assigned) − P(M | not assigned). V: covariance of the score with that state.
**Bias of the assigned minus not assigned contrast ≈ −s · Δm · V** (first order).

- With s −0.6 (a worse state means more missing tests), V 0.475 and Δm +0.10: +0.029, by quadrature +0.027.
- **In the simulated MNAR configuration the bias is visible in the records** [E]. Assigned days have *fewer* missing scores there (8.9% instead of 25.9% by calculation), so the expected value is
  about −0.042. Mean estimate of an effect that is truly zero: OLS **−0.033** (SE 0.006), FWD −0.008 (SE 0.005). In the configuration without this mechanism both are within one SE of 0.
  Found after the fact, prompted by review S6 §7.
- v0.3 reported only that the size "held" (0.049–0.057). That was true and not reassuring: a bias of 0.03 is too small to move the size at 120 days.
- Filtering reduces the bias, because the predictable part of the state is removed before the comparison. This is an argument for PRED or FWD against OLS. It is not a protection against
  selection on the unpredictable part.
- **Mandatory before any direction is stated:** the randomization test on "test completed", and bounds over plausible s and Δm. An unremarkable completion test is never proof.

## 9. Feasibility in units that can be observed

Reliability r cannot be observed directly (`07_MEASUREMENT_ANALYSIS_SPEC.md`). The within-person SD of the daily score can. **In that unit the precision hardly depends on r** [M]:
the SD of the OLS estimate at day 120 is 0.20–0.22 for every r from 0.3 to 0.8 and ψ up to 0.8. It is close to 2 / √(observed days).

| Planned days (25% missing) | Effect for 80% power, level 0.05 | level 0.01 | Effect for a chance of 0.36 at level 0.01 |
|---|---|---|---|
| 60 | 0.94 | 1.19 | 0.74 |
| 120 | **0.63** | **0.78** | 0.50 |
| 180 | 0.50 | 0.62 | 0.40 |
| 240 | 0.43 | 0.53 | 0.34 |

Unit: SDs of the daily score. OLS. With a persistent state and good reliability a filtered estimator needs up to 13% less (ψ 0.8) in the cases computed.
- 0.36 is the display probability needed at level 0.01 when 80% of the people have no effect.
- **β 0.40 of the simulations corresponds to 0.55 SD at r 0.8, β 0.20 to 0.27 SD.** Whether skipping short videos for a day moves the next day's score by half a standard deviation in anyone is [U].
  Nothing in Phase 6 supports such a size.
- So the first question for this design is not the estimator. **It is whether an effect of that size is plausible for anyone.**

## 10. Open

| # | Question | Who |
|---|---|---|
| 1 | Is "no short video on random days for 120 days" acceptable, with the test **before** the day's instruction? | owner |
| 2 | Smallest effect that would matter to a user, in score units | owner, P1-R data |
| 3 | Is the argument of §6 right, and does PRED replace FWD as the candidate? | reviewer |
| 4 | Check 12, only if 1 and 2 leave the design alive | owner, reviewer |
| 5 | State-dependent adherence, expectancy, dropout, seasonal change, safety, consent, ethics | not covered by any simulation here |

## References

Bojinov & Shephard (2019), 10.1080/01621459.2018.1527225. Lin (2013), 10.1214/12-AOAS583. Ding & Dasgupta (2018; online 2017), 10.1093/biomet/asx059. Wu & Ding (2021; online 2020),
10.1080/01621459.2020.1750415. All resolved in Crossref (`crossref_2026-12-22_s6.tsv`, `crossref_2026-12-22_s7.tsv`); titles and authors checked, full texts not read in this session.
