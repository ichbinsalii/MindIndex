# Response to the independent review of Phase 6 session 4

- **Review:** `S4-review.md`, recorded verbatim. Verdict: conditional approval for session 5; prioritise the randomized design; defer the
  passive pilot.
- **Response:** session 5, 2026-12-22, branch `claude/sleepy-dijkstra-63zq4h`.
- **Revised protocol:** `05_SIMULATION_PROTOCOL_v0.3.md`. Earlier versions are unchanged.

**Classification** follows the owner's standing rule: confirmed defect, methodological weakness, unsupported assumption, ambiguous
requirement, unnecessary complexity, legitimate disagreement, optional improvement, or no substantive disagreement.

**What was run, within the authorisation:** Checks 5 to 9, on development seeds, 78.6 minutes of process CPU in total, each check under 30.
The plan, code and aggregation scripts were committed and pushed (`7756414`, `1a91069`) before any seed was opened.

**What was not run:** the pilot, the target run v0.3, the full A-4 grid, the direct W run, and anything on confirmation seeds.

## 1. The review's numbers

All numbers I could recompute agree: the tail 0.00320, the exceedances 11, 2 and 4 of 1,976, the flatQ table, the joint pass probabilities
0.689, 0.160 and 0.0036, the achieved reductions 24.78 and 39.76, and the 11–38 years for equivalence (`review_s4_checks.out`).

## 2. Findings and decisions

| Item | What was done | Classification |
|---|---|---|
| Finding 1: universal wording | Withdrawn. Demonstrated mismatch plus conditions (v0.3 §2.3) | *Confirmed defect in my text* |
| Finding 2: P3R unqualified; K1/K2 stays FAIL | Kept. The 0.82 stays labelled approximate | No disagreement |
| Finding 3: adjusted tail | Rescored with 0.0032, then measured on fresh seeds: 1.34 × nominal at look 120 | *Confirmed defect in my check script*; the concern was justified |
| 3.1 Check 5, seven revisions | All done, with 8,000 datasets instead of 1,200. **PASS** | No disagreement on substance; see §3, points 1 and 2 |
| 3.2 Day 120 | Evaluated on fresh data. **The nine-look family error is outside the limits in C04 (0.076).** Day 180 is proposed | The provisional acceptance was reasonable; the data now speak against it |
| 3.3 flatQ | Paired evaluation. Neither policy meets the pre-written rule | No disagreement |
| 3.4 Betting test as the gate | Adopted, with the lower side, grid, weights and stopping | See §3, point 3 |
| 3.4 Mixture metric with dataset counts | Derived. Not gateable over the whole sequence | See §3, point 4 |
| 3.5 Manifest v0.3 | Mechanism implemented, specified and tested; `isDesignNull` extended; not executed | No disagreement |
| 3.6 Satterthwaite-type df | Implemented for this estimator and compared. It does not meet the rule; t(n − k) stays | No disagreement |
| 3.6 R01 bias | OLS-only, 20,000 datasets: −0.0030 (0.0013). Mostly noise | No disagreement |
| §4 Exposures | E = 1 proposed; validation per exposure; every view counts | No disagreement |
| §5 Equivalence | Removed from the first objective | *Unsupported inference on my side:* I read a necessary condition as if it were the requirement |
| §6 A-4 | Specification v0.1, benchmark, v0.2 | See §3, point 5 |
| §7 CPU time | Process CPU recorded and enforced | *Confirmed reporting defect in sessions 2–4* |

## 3. Critique of review S4

1. **Check 5 by "domain and look".** *Methodological weakness, small.*
   - At β 0 the four domains are exchangeable, so twelve domain × look comparisons repeat one question four times. A failure in a single
     **cell** would have been averaged away.
   - I added twelve cell × look comparisons. They mattered: C04 is the highest at all three reference looks (0.061 at look 120), and the sequence fails only
     there.
2. **"29.2 CPU-minutes before additional overhead" under a hard ceiling of 30.** *Ambiguous requirement.*
   - With the old code the approved size and the ceiling were practically incompatible. Balanced stopping would have ended the run early. The
     review anticipated this case but not that it was the likely one.
   - It was resolved by a faster implementation (0.13 s per dataset for nine looks, against 1.46 s for three), verified fit by fit against the 10,732 stored results.
3. **The betting test as the only formal gate.** *No disagreement on validity. A cost that the review does not mention.*
   - At the boundary its error is about 0.001, not 0.05. At 160 displays with a true share of 0.03 it passes with probability 0.79; Clopper–Pearson
     with 0.97.
   - At the new speed a larger sample pays for this. At the pilot sizes of v0.2 it would not have been affordable.
4. **G5 and the mixture metric.** *Missed issue, and mine first.*
   - The review separates the two estimands correctly. Neither of us said that **G5 as defined cannot fail for the reason that matters.** It looks at
     effect domains, where a false display is a wrong sign. That is rare (at most 1.4% of datasets with a display).
   - False displays come from domains without an association. In the β 0.20 cells 5–27% of the datasets with any display contain a wrong one.
   - The dataset-level mixture test the review asks for needs 421 error-free datasets at three statements each. So it cannot serve as the gate at the planned sizes.
   - Proposal: G5-all, the same indicator over all four domains, with fixed null shares.
5. **"Prioritise A-4" and "randomized experiments: very high priority".** *Unsupported assumption, shared with me.*
   - The review does say that randomization "does not automatically guarantee adequate power". But neither of us had computed the power when A-4 was
     put first.
   - Computed: "30 minutes less" reaches 0.18 at β 0.20 and 0.47 at β 0.40 in 120 days. Only "no video" days are informative (0.44 and 0.87).
   - So the priority depends on a product question that nobody has asked yet: may the app ask for complete abstinence on random days for four months?
6. **The proposed U1.** *Legitimate, but incomplete.*
   - It fixes the chance of a correct statement. It says nothing about how often a displayed statement is wrong. With low power both must be set.
   - It is the reviewer's proposal. The owner has not confirmed it.

On everything else there is no substantive disagreement.

## 4. New findings that change the plan

1. **Calibration of one interval is no longer the problem; the sequence is.** Unadjusted coverage passes everywhere. Over nine looks C04 has 0.076
   [0.067, 0.087] datasets with a false statement.
   - *Two causes:* less information at early looks than the boundary assumes, and a tail 1.34 × nominal at look 120.
   - *Cheapest repair, post hoc:* start at day 180 and keep c = 2.948 (worst cell 0.053, 5% fewer correct statements).
2. **Passive usefulness is now measured:** 0.08–0.23 by day 360 at θ_E3 0.16. The proposed U1 of 0.50 is missed in every core cell.
3. **A displayed statement can be unreliable although the family error is controlled** (v0.3 §8.3).
4. **GLS and the stated estimand differ in the randomized design too** (0.83 of the lag-1 effect with carryover). Test and estimate are now
   separated.
5. **Cost no longer limits the design.** The v0.2 pilot would take 0.26 CPU-h instead of 4.6. Its sample sizes were set by cost and are too small to
   decide anything (0.28 chance of a pass for a well calibrated cell).

## 5. Self-critique of session 5 and earlier work

1. *Confirmed defect (v0.2 §10):* I recommended the randomized design as one that "raises information" without computing it, and told the owner the
   same. For the 30-minute design it is wrong.
2. *Confirmed defect (v0.2 §2.3, §5.2):* two universal statements beyond the evidence. Both withdrawn.
3. *Confirmed defect:* the Check 5 seeds proposed in v0.2 would have repeated Check 4 datasets. The review found it.
4. *Confirmed defect:* "CPU-minutes" in sessions 2–4 were elapsed time. The historical figures stay as recorded and are now labelled.
5. *Confirmed defect:* weekly blocks in documents 02 and 04, daily assignment in the code.
6. *Methodological weakness:* every core null cell examined has ρ_x 0.9. The four null cells with ρ_x 0.3 were not run in session 5. The verdicts of
   Checks 5 and 8 cover the harder half only by assumption.
7. *Methodological weakness:* candidates A and B, G4F-cell, G5-all and the 60-row condition were all formulated after seeing these data. None is
   evidence yet.
8. *Methodological weakness:* the rule of Check 8 used Check 8 alone. It says "not shown to be needed" by a margin of 0.00001, while Check 5 says
   "elevated" at the same look. I report both and do not reinterpret the verdict.
9. *Wrong expectations, kept on record:* the flag's effect at ψ 0.3 (expected none, is about a factor of two); R01 bias below 0.005 at every look (fails at 60 and
   90); power of "no video" daily (expected 0.95, is 0.87) and with 70% adherence (0.75, is 0.60).
10. *Overlap with the deferred pilot:* the usefulness side of Check 6 covers eight cells the pilot would have covered. It was needed for the authorised
    paired flatQ comparison and stayed under the limit. I name it so that the reviewer can judge whether this respects the rule against
    splitting a larger simulation.
11. *Unresolved:* session 4's R01 values lie 2.4 and 2.9 standard errors from the new mean. No code cause was found.
