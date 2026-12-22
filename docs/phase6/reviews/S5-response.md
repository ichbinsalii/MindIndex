# Response to independent review S5 (Phase 6, session 6)

- **Review:** `docs/phase6/reviews/S5-review.md`, on commit `9c0e1a953dc94126a396ed5594d001695e355791`.
- **Scope kept in session 6:** corrections, joint requirements, randomized-design specification, runner safeguards, one paired re-analysis (Check 11, 10.9
  minutes of process CPU, no new seed). **Not run:** Check 10, the target run, the pilot, a larger A-4 grid. No confirmation seed, no freeze, no
  production change, no human-participant work.
- The owner relayed the review without a comment. Decisions that belong to the owner stay open and are listed in protocol v0.4 §11.

## 1. Verification of the reviewer's figures

Recomputed from the committed records (`review_s5_checks.out`). **Every figure I recomputed agrees** to the digits given: the C04 counts (152, 141, 106 of
2,000), the 483 datasets below 60 rows, the operating characteristics (1.000 / 0.949 / 0.050; 0.811; 0.676 and 0.843), the G5-all table for all
three policies, the null-share scenarios (12.97 / 28.69 / 53.75%), the constants (−1.01840065; 5.84017), and the disagreement counts 115 and 93 of
600.

Two additions:
- Test and estimate also disagree in the other direction (OLS significant, GLS not): 21 and 11 of 600.
- For M = 28 the number of error-free datasets needed for a PASS is 328 (M = 36: 421).

I cannot check the reviewer's own runs (byte-identical reproduction, 10,732 replayed fits with a maximum difference of 1.63e-14). The claim of
bit-for-bit equality is now limited to the runtime in which it was tested (Node v22.23.5, Linux x64).

## 2. Point by point

| Review | Answer | Where |
|---|---|---|
| §2 wording: screen passed, not calibration established; C04 not shown above 0.075 | Accepted, corrected | v0.4 §9.1 |
| §2 decomposition of the excess is a hypothesis with a material residual | Accepted, corrected | v0.4 §4.2 |
| §2 Check 10, pre-commitments | Written as requested. I recommend against running it (§3 item 1) | v0.4 §9.2 |
| §3 G4F-cell, three zones | Accepted | v0.4 §8.2 |
| §4 G5-all as a primary gate; statement level also reported; compositions | Accepted, extended to the randomized layer, with one objection to the limits (§3 items 2 to 4) | v0.4 §8.3, §8.4 |
| §5 betting safeguards; M = 28; boundary error depends on the scenario | Accepted | v0.4 §8.3 |
| §6 Check 6 label; Check 7 wording; C24 offset empirical; Check 8 with the pooled tail | Accepted | v0.4 §9.1 |
| §7 six safeguards; cut-off 5.841 | Implemented with tests. Execution is switched off in the code | `TARGET_RUN_SPEC_v0.3.1.md` |
| §8.1 ITT sign | **Confirmed defect, mine.** Corrected; every use audited, no recorded number changes | A-4 v0.3 §2 |
| §8.2 estimator and estimand | Confirmed. The decomposition is now resolved: a known covariance already gives 0.85 | A-4 v0.3 §3 |
| §8.3 one coherent analysis | Accepted as a requirement. A third estimator is proposed instead of OLS (§3 item 5) | A-4 v0.3 §4 |
| §8.4 the MNAR case has an indirect path | **Confirmed defect in my description.** Corrected, with a first-order size and a safeguard | A-4 v0.3 §6 |
| §8.5 wording | Accepted | A-4 v0.3 §5 |
| §9 pilot dropped; measurement, then randomized, then passive | Accepted. Two qualifications (§3 items 6 and 7) | v0.4 §10, `06_MEASUREMENT_STRATEGY.md` |

## 3. Critique of review S5

1. **Check 10 cannot change the decision it is attached to.** *Methodological weakness (sequence).*
   - The review makes G5-all a primary gate and notes that all three policies fall into its failure region. It then approves a check of the family error of
     two of these policies.
   - A pass would leave both still failing G5-all. I tried constants from 2.5 to 4.5 on the same records: at β 0.20 with half of the people without an association,
     the limit is met only when about 98% of the real associations stay unmentioned (post hoc).
   - What could change the picture is a larger association (cells H01–H08), not a better boundary.
2. **The limits 0.05 / 0.10 do not say what they seem to say.** *Ambiguous requirement.*
   - In the three-zone rule a share between a and u fails once the sample is large. With the fixed grid the turning point is 0.064, and 8% fails
     already with 2,000 displays.
   - So "0.05 / 0.10" promises about 5–6%, not 10%. The owner must not be asked "is 10% acceptable?" on this basis.
3. **G5-all is applied to one layer only.** *Methodological weakness, shared with me.*
   - The same arithmetic holds for the randomized experiment. With "no video", β 0.40, day 120 and a test at 0.05, one shown direction in five is wrong when
     80% of the users have no effect.
   - The review recommends this layer as the next priority without that condition. My proposal is a directional sentence only at p ≤ 0.01.
4. **"Mandatory sensitivities" have no consequence.** *Ambiguous requirement.*
   - 75% and 90% are mandatory, but nothing says what a failure there means. At 0.05 per person the 90% case
     (80% of the people without an association) fails for arithmetic reasons.
   - Proposal: gate at the reference and report w\*, the largest share of people without an association that still passes. Every reliability claim has to
     name it.
5. **OLS as primary was chosen from two candidates.** *Legitimate disagreement about the solution, agreement about the problem.*
   - The review is right that a GLS test beside an OLS estimate is incoherent, and that my "rare cases" was wrong.
   - A forward-only filter keeps the lag-1 target and has its own test and interval. In a paired re-analysis with a rule written before the run it met all
     four conditions: +0.07 to +0.08 power against OLS at day 120, coverage 0.943–0.958.
   - *Against my own proposal:* one condition was met by 0.00004, the estimate is 1–3% attenuated against OLS, and there is no gain at ψ 0.3. If the reviewer
     prefers the simpler OLS, I have no strong objection.
6. **"More reliable measurement raises the power of both layers."** *Unsupported assumption for the passive layer (owner section).*
   - In our own results r 0.8 instead of 0.5 raises passive usefulness from 0.08–0.13 to 0.08–0.23, and by nothing when state and habit both persist
     (0.079 against 0.081). The argument is right for the randomized design.
7. **"Measurement first" has no acceptance criterion, and its core cannot be done in this track.** *Ambiguous requirement.*
   - Reliability per day needs people. The study exists already as a reviewed outline (P1-R, Phase 4 audit §6.2), behind the Phase 5 gates.
   - I therefore wrote what P1-R would have to deliver and which result would change which decision, instead of a second study design.
8. **Two requirements of §7 collide.** *Small ambiguity.* The manifest's hash is to be pinned as reviewed, and its rounded cut-off corrected. Editing the file
   would change the hash. The code pins the file and replaces the value.

On everything else there is no substantive disagreement.

## 4. Self-critique of session 6 and earlier work

1. *Confirmed defects found by the review, all mine:* reversed ITT sign, GLS test beside an OLS estimate described as nearly equivalent, wrong statement
   about the MNAR case, wording about the exposure instead of the assignment, a target runner that executed only v0.2, and three statements that were too firm
   (Checks 5 and 7, causes of the excess).
2. *Confirmed defect:* v0.3 and my report to the owner quoted 0.44 and 0.87 as the power of the randomized design "for the effect". These belong to a test of
   the sharp null. The coherent figures are 0.36 and 0.81.
3. *Methodological weakness:* I proposed G5-all without noticing items 2 and 3 above. Both concern my own proposal as much as the reviewer's limits.
4. *Methodological weakness:* the recommendation to stop the passive engine rests on β 0.20. No passive run at β 0.40 exists.
5. *Methodological weakness:* Check 11 re-used the Check 9 datasets. It compares estimators well and confirms no power figure. The sweep of boundaries
   is post hoc.
6. *Unverified:* the forward-filter argument is my own derivation. The general theory is in the cited papers; I verified their bibliographic data and did not find a
   source for this exact form.
7. *Limitation:* the thresholds in the measurement strategy come from one effect size and one design.
8. *Scope:* the reviewer advised against a large new simulation. Check 11 is small (10.9 CPU-minutes) and opened no seed. It is still a run that
   the review did not list, and I report it as such.

## 5. Questions for the next review

See `REVIEW_PACKAGE_S6.md`.
