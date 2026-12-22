# Response to independent review S9 (Phase 6, session 10): correction record

- **Review:** `S9-review.md`, on `e14ec01`. **Scope:** its §15, corrections in place. No simulation, seed, new estimator, app or test change, freeze or closure.
- **Verification** (`docs/validation/phase6-calcs/corrections_s10.out`): every figure of the review I recomputed agrees. Its code statements on experiments, index, symbol rule and key retention are right. Not verifiable from here: the publisher page of Tu et al.

## Corrections

| Review | Answer | Class | Changed |
|---|---|---|---|
| F1 proof | Accepted, four points. The earlier bound was valid, only looser | Minor, mine | `STATISTICAL_CORRECTIONS_S9.md` §3 |
| F2, F3, F8, He et al. | Accepted | – | `09`, `10` §5 |
| F4 "lower limit" | Accepted | Confirmed wording defect, mine | `08` §1, §2 |
| F5 count model | Accepted: estimands, correlated hits and false alarms, "not identified" as a result | Methodological weakness, mine | `10` §4 |
| F6 precision | **Right.** Factor (1 + c²) was missing. 33 people with 12 pairs, not 30 | Confirmed defect, mine | `10` §8 |
| F7 validation | **Right:** two different limits | Confirmed defect, mine. See critique 1 | `10` §6, §8 |
| §5 missed signals | Accepted; no scoring change | – | `10` §5 |
| §6 references | Accepted: two references, no "usual range" | Methodological weakness, mine | `12` §3 |
| §9.1 experiments | Agreed; owner decision | – | `12` §6, `13` |
| §9.2 index | **Right**, I had missed it | Confirmed product defect | `12` §3 |
| §9.3 symbol match | Right: score and rule belong together | See critique 2 | `10` §5 |
| §10 selection, release | Accepted | Missed by me | `10` §3, `12` §6, `13` |
| §14 conclusion | Adopted word for word | No substantive disagreement | `12` §10 |

## Critique of review S9

1. **59, 299 and 358 people are not sample sizes.** *Methodological weakness.* They need zero exceedances. A method whose rate equals the limit passes in 5% of such studies, one with half that rate in 22%. For 80% about 386, 1,950 and 2,340 people are needed. The consequence is larger than the review says: level 4 for daily results is not a realistic goal, and P1-V should not be planned for it.
2. **"Introduces another bias" is misleading for symbol match.** *Unsupported assumption.* The selection exists today and does more harm there: accepted guessing shows 64.6 correct per minute against 35.6 in an honest example. With the difference it is 9.3 against 33.8. The proposal reduces the damage; the rule must change with it.
3. **The key kept after "delete all"** is a known and documented choice of Phase 5 (PRIVACY.md, P0-3 (a)). *No new defect.* The open part is the design of key removal.
4. **"Establish which devices are usable" and "a release candidate that passes the gates"** are listed among three changes before outside users. *Ambiguous requirement.* Each is a programme. The smallest useful step is one camera session on one phone.

No substantive disagreement on the verdict, the priorities and the boundaries.

## Self-critique

- F6 and F7 are again formulas that I had checked numerically and not for their meaning.
- I proposed the rank and "correct minus wrong" without testing them against practice and the existing validity rule.
- I found the experiment feature only when the owner asked about the app, although it contradicts eight sessions of this research.

## Decisions of the owner (2026-12-22, in their own words: "I approve all four of your recommendations"; D-P6-11)

1. Camera measurement with a second phone: **yes**. Date, phone and the approval of the criteria (finding §8, revision 3) are still open.
2. Experiments: habit tracking stays, the comparison of test scores goes: **yes**.
3. Index: off the main screens, four tasks in their own units: **yes**.
4. Retirement of the 120-day experiment: **confirmed**.
