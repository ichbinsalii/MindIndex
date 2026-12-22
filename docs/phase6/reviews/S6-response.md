# Response to independent review S6 (Phase 6, session 7)

- **Review:** `docs/phase6/reviews/S6-review.md`, on commit `3241eb146f19edd6d452c7f020a66b685e35231e`.
- **Scope kept:** the seven items of review §12. **No development seed was opened, no simulation was run,** no Check 10, target run, pilot, grid, freeze, confirmation seed, production change or human-participant work.
  Smoke seeds were used once to test the target runner.
- The owner relayed the review without a comment. Owner decisions stay open (protocol v0.5 §11).

## 1. Verification

Recomputed independently (`review_s6_checks.out`, `fwd_bias_s7.out`). **Every figure I recomputed agrees:** the counterexample of D1 (1.225752, 0.05, −0.002803, 2.084257 from the committed code), the enumeration
of D3 for all five sizes, the known-covariance figures of D2 for OLS, GLS and the implemented FWD, 0.94998 with the Student multiplier, the primary-domain coverage ranges, the five rounding cases, w\* 0.065 and 0.581, the
standard error 0.0174 and the bounds 0.112 and 0.117, 0.06390924 and 0.07844898, 138 and 0.9703, the selection figures −0.0419 and −0.0486, and the reliability of two sessions.

Not verifiable here: the inputs of the reviewer's second interval example (not given), and the reviewer's own runs.

## 2. Point by point

| Review | Answer | Where |
|---|---|---|
| D1 interval inversion | **Confirmed defect, mine.** Rewritten with a sweep over all limits; regression tests. The error direction is known: too wide only. Check 11 is practically not affected | A-4 v0.4 §5 |
| D2 other estimator in the calculations | **Confirmed defect, mine, and larger than reported:** my two scripts also differ from each other. One shared module now, tested against the TypeScript code | A-4 v0.4 §0, `estimators_s7.py` |
| D3 no proof of an unbiased FWD | **Confirmed defect in my text.** Recommended wording adopted. But see §3 item 1 | A-4 v0.4 §4 |
| D4 target runner | **Confirmed.** Check before every dataset, limit of the operating system, exact shard set, validated CPU figures, fixed commit | `TARGET_RUN_SPEC_v0.3.2.md` |
| M1 fragile carryover rule | Accepted. The verdict stays, its weight does not. Exact references from now on | v0.5 §12 |
| M2 sharp and weak null | Accepted. Definitions, a derivation for the fair coin, enumeration, list of required configurations | A-4 v0.4 §3, §6 |
| M3 coverage in the primary domain; full precision | Accepted. Raw count and full precision are now returned. But see §3 item 6 | A-4 v0.4 §5 |
| M4 decomposition of the GLS loss | Accepted: main mechanism established, remainder open | A-4 v0.4 §4 |
| §4.2 uncertainty of the boundary sweep; matched persistence | Accepted | v0.5 §8.4 |
| §4.3 no Check 10 | Agreed | v0.5 §9.2 |
| §5.1 three quantities | Accepted, with a condition (§3 item 3) | v0.5 §8.3 |
| §5.2 conditions for w\* | Accepted, all six | v0.5 §8.4 |
| §6 level 0.01; the 95% interval contradicts the rule | **Confirmed defect in my proposal.** One level for sentence and interval | A-4 v0.4 §7 |
| §7 sign convention, selection | Accepted, and it is visible in our own records (§3 item 1) | A-4 v0.4 §8 |
| §8 measurement | Identification, effective size and table revised. One change of direction (§3 item 4) | `07_MEASUREMENT_ANALYSIS_SPEC.md` |

## 3. Critique of review S6

1. **D3 is used against the wrong estimator.** *Methodological weakness.*
   - The review shows by enumeration that FWD is biased in small designs, and then makes OLS the reference. It does not report OLS in the same enumeration. **OLS is worse in every row:** 0.823, 0.860, 0.883, 0.899 and
     0.911 against 0.941, 0.964, 0.975, 0.981 and 0.985 for FWD.
   - OLS is also more sensitive to state-dependent missing scores. In the null configuration of Check 11 that has them, its mean estimate is −0.033 (SE 0.006), against −0.008 (SE 0.005) for FWD.
   - I accept OLS as the **provisional reference**, but for another reason (item 2). The bias argument does not support that choice.
   - The useful consequence of D3 is a third form: without the projection and the random denominator the estimate is exactly unbiased. I propose it as the candidate in place of FWD.
2. **A stronger argument against filtering was missed, by the review and by me.** *Unsupported assumption, mine first.*
   - Every filter that uses earlier scores assumes that a day's test is taken **before** the user knows that day's assignment. If the test comes after, and the assignment has a same-day effect, FWD adds −0.12 to −0.41 of that effect
     to the lag-1 estimate, PRED −0.14 to −0.41, OLS −0.01 (day 120, known covariance).
   - The simulator has no same-day effect, so no record could show it. The new design condition is: test first, instruction afterwards.
3. **The new certification rule is a relaxation after the results were seen, and the review does not say so.** *Methodological weakness.*
   - Under 0.05 / 0.10 a true share of 8% fails. Under "certify below 10%" it passes in a large sample. I agree that the new rule expresses the promise better.
   - I adopt it for future runs only. The session 5 verdicts (FAIL) are not judged again.
4. **The decision table on r is kept, although r cannot be identified and is not needed.** *Unnecessary complexity, shared with me.*
   - The review shows that same-day sessions do not separate state and shared error, and still accepts "lower limit of r ≥ 0.7" as a screen.
   - In units of the observable SD of the daily score the precision of the design hardly depends on r (0.20 to 0.22 for r 0.3 to 0.8, ψ up to 0.8). The new table uses that SD.
5. **The correction 217 → 187 misses the main problem.** *Methodological weakness, the formula is mine.*
   - It subtracts one per person and mentions serial dependence as a possible further reduction. With a persistent state 30 people × 7 days carry the information of about **one** independent replicate day, 10 × 20 that of 27.
6. **The primary-domain coverage range is shown without a reference.** *Ambiguous requirement.*
   - A minimum of 0.927 among 20 values looks like undercoverage. If every interval covers exactly 95%, a minimum this low appears with probability 0.15 (independent values assumed). The spread is that of chance (0.0104 against 0.0089).
     It is no evidence in either direction.
7. **"Severity high" for D1 needs the direction of the error.** *Optional improvement.*
   - The defect is real, and a test and an interval that contradict each other are not acceptable. But the old interval was only ever too wide, and it needs a redraw that hardly occurs at 45 or 90 observed days.
     So no published coverage figure was flattering because of it to a relevant degree.

**No substantive disagreement** on D1, D2, D4, M1, M2, M4, Check 10, w\*, level 0.01 as a candidate, and the withdrawal of the claim that better measurement cannot help passive inference in general.

## 4. Self-critique

- **Three defects of session 6 have one cause:** I wrote properties of the idea ("prediction from the past") as properties of the code. The tests checked what I expected and not what could go wrong. The new tests compare with the
  definition for every assignment of a small design.
- **I reported "size held" for the configuration with state-dependent missing scores and did not look at the mean estimate.** It was biased, in data I already had.
- "Is r at least 0.7" and SE = (1 − r²)/√k were mine. Both were wrong as planning tools.
- While fixing D1 my own test found a further flaw: ties in the p-value used an absolute tolerance and could be missed for large values. Corrected. It cannot matter at the scale of the simulated scores.
- **PRED is again an estimator of mine without a simulation record.** This time the unbiasedness is a two-line derivation and is confirmed by complete enumeration (1.000000000000 over all 1,024 assignments of ten days). Its
  coverage at real sizes is unknown, and it fails if the order of test and assignment is not kept.
- The calculations assume normal errors, a correct AR(1) state and equal variances.
- The most important number of this session is uncomfortable for the whole layer: **80% power in 120 days needs an effect of 0.63 (level 0.05) or 0.78 (level 0.01) standard deviations of the daily score.** I should have
  expressed the power in observable units in session 5.
