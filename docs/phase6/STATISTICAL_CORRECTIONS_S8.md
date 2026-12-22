# Phase 6: statistical corrections of session 8

> **Amended on 2026-12-22 (session 9): §1 (column "worst case") and §2 (size bound) are restated in `STATISTICAL_CORRECTIONS_S9.md` §3.** The text below is unchanged.

**Status.** 2026-12-22, after review S7. **This document amends** `A4_DESIGN_SPEC_v0.4.md` (§4, §6, §8, §9) and `05_SIMULATION_PROTOCOL_v0.5.md` (§8.3, §8.4). Both files stay unchanged as records.
Nothing is frozen. No simulation, no development seed. Labels: [M] exact or numerical, [D] derivation, [E] exploratory records, [L] source, [J] judgment, [U] unknown.
Calculations: `review_s7_checks.out`, `corrections_s8.out`, `certification_s8.out` in `docs/validation/phase6-calcs/`.

## 1. Withdrawn: "different effects make the test conservative in large samples" (A-4 v0.4 §6)

**Confirmed defect, mine (review S7, D1).** The two variance identities are right. The conclusion does not follow from them. A larger *average* variance of the reference distribution says nothing about the rejection rate if the variance itself
depends on earlier assignments.

**The reviewer's counterexample is reproduced to all digits** [M]. Residuals have size 1. At half time they become 0 if the imbalance is significant at that moment.

**It is not the worst case** [M]. If the residuals become 0 on the first day (from day 10) on which the imbalance is significant:

| Observed days | Reviewer's process, level 0.05 / 0.01 | Worst case, level 0.05 / 0.01 |
|---|---|---|
| 120 | 0.053 / 0.013 | **0.22 / 0.057** |
| 240 | 0.068 / 0.014 | 0.28 / 0.075 |
| 1,000 | 0.075 / 0.015 | 0.39 / 0.115 |
| 4,000 | 0.079 / 0.017 | 0.49 / 0.154 |

There is no lag-1 effect on any day in either process. For the weak null without conditions, the level is no guarantee at all.

## 2. What holds instead

Notation: h_t = ±½, fair and independent of the past; r_t = y_t − ŷ_t = μ_t + h_t τ_t, with μ_t and τ_t fixed by the past before the coin; V = Σ (h_t r_t)².

| Null hypothesis | Redraw test with PRED | Conditions |
|---|---|---|
| **Sharp:** no assignment changed any score | **Exact** at every sample size [D] | Fair coin, fixed design |
| **No lag-1 effect on any day.** Older assignments may matter | Valid in large samples **if** V / c → 1 in probability for a value c that does not depend on the assignments, and no single day dominates V | Martingale central limit theorem (Hall & Heyde 1980) [L] |
| **The average lag-1 effect is 0.** Days may differ | As above for Σ μ_t², then conservative because of the term Σ τ_t² / 4 | As above, and Σ μ_t h_t τ_t / n → 0 |
| Any of the last two, without the condition | **No validity** | §1 |

**How much can go wrong** [D][M]. Let ρ be the largest possible V divided by the smallest, as earlier assignments vary with everything else fixed. In the large-sample limit and without lag-1 effects the size is at most the probability that a
Brownian motion leaves its fixed-level limits at some time between 1 and ρ (Dubins & Schwarz 1965 [L]):

| ρ | 1 | 1.1 | 1.25 | 1.5 | 2 | 4 |
|---|---|---|---|---|---|---|
| Largest size, level 0.05 | 0.050 | 0.084 | 0.107 | 0.133 | 0.169 | 0.244 |
| Largest size, level 0.01 | 0.010 | 0.019 | 0.025 | 0.033 | 0.044 | 0.068 |

- The bound is attained by the worst case. Ordinary processes stay far below.
- **In the linear model of the simulations** a carryover c moves V only by about c / (s√n) (relative SD; s = SD of the residuals): 5% at c/s 0.5 and 90 observed days. The condition holds there in the limit [D]. The enumeration at n = 12
  (0.040 to 0.049, §6) shows no excess.
- **Where it could fail in people:** if assignments change how much scores *vary* for a longer time, for example if days without video make somebody stop trying. [U]

**A test that needs no such condition** [D]. For "no lag-1 effect on any day" h_t r_t is symmetric given the past, so exp(λS − λ²V/2) has expectation ≤ 1 for every fixed λ (de la Peña 1999 [L]). Rejecting when the average over ±λ reaches 1/α is
valid at every sample size and for every process.
- Price: the limit is 2.72 instead of 1.96 (level 0.05) or 3.26 instead of 2.58 (0.01) if λ is chosen well. The detectable effect grows by a factor of 1.27 or 1.20, the days by 1.6 or 1.4.
- It does not cover the average null with effects that differ between days.
- Not proposed for use now. It shows what full protection would cost.

**Four claims that must stay apart from now on** (review S7, D1): unbiased estimating equation; exact test of the sharp null; approximate validity for a weak null with its conditions; calibration in a list of simulated processes.

## 3. Other statements about PRED

- **Target with effects that depend on older assignments.** The average τ̄ is then random. The correct statement is E[τ̂ − τ̄] = 0. It is not unbiased given the realised history.
- **Constant assignments are allowed for PRED.** Table B of `fwd_bias_s7.out` set them to zero. With them [M]: 0.0498, 0.0400, 0.0444, 0.0495 (sharp; effects ±1.5; effect follows the state; carryover only). Nothing changes in substance.
- **An experiment that is discarded because its assignment looks unbalanced** has another distribution. Not allowed without its own analysis.
- **Working values** (r, ψ, trend prior) are fixed in advance, or come from a separate earlier period of the same person. Tuning on the whole experiment destroys the unbiasedness, also with a triangular filter. Ordinary cross-validation
  does not repair that.

### Missing scores

| Target | What it means | Status |
|---|---|---|
| Every scheduled day | Average effect over all planned days | **Not identified** without assumptions about the missing days |
| Observed days | Average effect over days whose observation does not depend on the assignment | Target of all estimators here. The days may be a selection (better states), and then the result speaks about those days only |
| Days of those who completed | Observation depends on the assignment | Biased; bounds only (A-4 §8) |

**The denominator** (review S7, M2 B) [M]. Observation 0.6 or 0.9 depending on an assignment, true effect 1, prediction wrong by μ on every day:

| Observation depends on | Divide by observed days | Divide by the expected number |
|---|---|---|
| nothing | 1 | 1 |
| an **older** assignment | 1 + 0.40 μ / n | 1 (exact) |
| **this** assignment | 1 − 0.40 μ, at every n | 1 − 0.40 μ, at every n |

- **The reviewer's mechanism is real and small:** +0.003 μ at 120 planned days. Selection by the same assignment is about 120 times larger and is not touched by any choice of the denominator.
- So the denominator stays the number of observed days. The effort belongs into bounds for the selection.

### Conditions for "test first, instruction afterwards"

Review S7, M4 is adopted as a list of design requirements: concealed allocation (also in notifications, widgets and calendars); no guessable rule; no repeated, edited or discarded test after the allocation is seen; defined days, time zone and lag; no later
re-scoring of values used as history; a rule for a missed test, fixed in advance; and a **defined exposure window**. If the test is taken in the afternoon, "no short videos today" is a weaker instruction than the simulated one. That lowers the effect and hence the power.

## 4. Certification (amends protocol v0.5 §8.3 and §8.4)

**Confirmed defect (review S7, D4):** the rule "both reached → REFUTED" stood in the text and not in the code. Now one procedure for the verdict, the frontier and the operating characteristics (`certification_s8.py`):

| State after a complete block | Meaning |
|---|---|
| Neither limit reached | Continue. At the planned size: INCONCLUSIVE |
| Certificate only | Provisional. A later refutation withdraws it. CERTIFIED only at the planned size |
| Refutation, with or without certificate | REFUTED, final at once |

- For the composition w, the certified range is scanned upwards from 0 and stops at the first w that is not certified **or** is refuted. The refuted range is scanned **downwards** from 0.99 and stops at the first w that is not refuted.
  Both are fixed sequences of nested hypotheses, because θ(w) = w E s₀ + (1 − w) E s₁ with E s₀ ≥ 0 can cross 0 only upwards [D].
- **No published value changes** [M]. In all recorded policies no w reaches both limits. In the sample-size curves the competing refutation costs at most 0.003 of the chance to certify.

**The exact binomial test** ("simpler and better", v0.5 §8.3) was stated too broadly. Correct:
- It is exact if the cell of every simulated person is **drawn at random** from the fixed mixture. Then displayed people are independent draws from one population. This is a free design choice and is recommended if the test is used.
- With the same number of people in every cell the displays are not identically distributed. The variance is then smaller, so the test errs on the safe side in large samples [D]. In five examples with a true share of exactly 10%, also extreme ones, wrong certificates
  have probability 0.027 to 0.039, never above the 0.035 to 0.039 of the drawn mixture [M]. Examples, not a proof for every case.
- For unequal weights and w > 0 the betting test stays.

**The null cells of the randomized design do not match** (review S7, §4.4) [E]. They use a 30-minute limit, and a 60-minute limit with state-dependent missing scores. The effect cells use "no short video". By null cell the certified w for FWD, β 0.40 is
0.70 / 0.70, together 0.73; for OLS 0.65 / 0.68 / 0.69. **All these values carry the mark "unmatched null".** A claim needs null and effect cells with the same assignment, missingness, adherence and display rule. No such record exists.

## 5. Code

| Point | Change | Test |
|---|---|---|
| D2 interval tests | All 126 non-constant assignments instead of every third; tolerance grows with the size of the limit; the reviewer's second example with its inputs | `p6-session7.test.ts` |
| D2 direction | `statedDirection`: no direction unless the test rejects **and** the hull of the region excludes 0. The four assignments of the reviewer are found and give no direction | same |
| D3 shard limit | A missing or NaN limit is refused. The CPU use is compared with the limit computed on the spot, not with the reported one | `p6-targets-v03.test.ts`, two new cases |

`V03_EXECUTION_APPROVED` is still `false`.

## 6. Terms

- Session 7 ran **no new Phase 6 dataset**. But "nothing is simulated" in `fwd_bias_s7.py` was wrong for table B: 160 random noise paths. The same holds for the random designs in `planning_s7.py`. Exact over assignments, Monte Carlo over the rest.
- "Power" without a named null hypothesis is not used any more.

## 7. Check 12

Not run, not revised. The reviewer's figures are right [M]: a calibrated method passes the four size gates at level 0.01 with probability 0.71 only, and the 60% balance rule with 0.58. The twelve requirements of review S7 §7.4 are recorded there and become due **only
if** the individual design is taken up again. `09_EFFECT_PLAUSIBILITY.md` recommends against that.

## References

Hall & Heyde (1980), *Martingale Limit Theory and Its Application*, chapter "The Central Limit Theorem", 10.1016/b978-0-12-319350-6.50009-8. de la Peña (1999), "A General Class of Exponential Inequalities for Martingales and Ratios", 10.1214/aop/1022677271.
Dubins & Schwarz (1965), "On Continuous Martingales", 10.1073/pnas.53.5.913. **Only the bibliographic data were checked** (`crossref_2026-12-22_s8.tsv`). The full texts were not read; the results are used from memory and need the reviewer's eye.
