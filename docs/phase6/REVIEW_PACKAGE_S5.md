# Phase 6, session 5: package for independent review

**Requested decision.** Review protocol v0.3 and the session 5 results. Decide on Check 10, the target run v0.3 and the next step for
the randomized design. Nothing is frozen. No pilot, target run, confirmation run or production change was made.

**Branch.** `claude/sleepy-dijkstra-63zq4h`.
- Session 5 commits run from `3419dc7` to the commit that adds this file; see `git log`.
- Plan and code were pushed before any seed was opened: `7756414`, then `1a91069` (the code commit of the runs).
- No confirmation seed has been used. Phase 5 and Phase 6 stay open.

## The five results that matter most

1. **The single interval is calibrated in the four cells tested; the sequence is not in one of them.** Check 5 passes 24 of 24 comparisons (0.044–0.061,
   nominal 0.05). Over nine looks, 0.076 [0.067, 0.087] of the C04 datasets contain a false statement, outside the limits 0.06 / 0.075.
2. **Passive usefulness is measured and low.** 0.08–0.23 by day 360 at θ_E3 about 0.16. The provisional U1 of 0.50 is missed in every core cell.
3. **A displayed statement can be unreliable although the family error is controlled.** In the β 0.20 cells 5–27% of the datasets with any display contain
   a wrong statement. G5 looks only at effect domains and cannot see it.
4. **Randomization does not bring precision by itself.** At day 120 and β 0.20: 0.18 with "30 minutes less", 0.44 with "no video" days. At β 0.40: 0.47 and
   0.87.
5. **The computational budget is no longer a constraint.** P3R takes 0.13 s per dataset against 4.4 s before, with identical results on all 10,732 stored
   fits.

## What to review

| Document | Content |
|---|---|
| `docs/phase6/reviews/S4-response.md` | Point-by-point response, critique of review S4, self-critique |
| `docs/phase6/05_SIMULATION_PROTOCOL_v0.3.md` | Revised protocol. §0 maps review items, §11 decisions, §12 corrections to v0.2 |
| `docs/phase6/EXPLORATORY_S5_PLAN.md` | Plan and rules (before the runs), then results R1–R7 |
| `docs/phase6/A4_DESIGN_SPEC_v0.1.md`, `_v0.2.md` | Randomized design before and after the benchmark |
| `docs/phase6/TARGET_RUN_SPEC_v0.3.md`, `target-manifest-v0.3.json` | Draft, not executed. Early-saving mechanism in §3 |
| `tests/helpers/p6/fast.ts`, `generatorV3.ts` (3.1), `randomized.ts`, `checks5.ts` | New research code |
| `tests/research/phase6/p6-session5.test.ts` | Continuity, equality and mechanism tests |

## Reproduce

```bash
cd docs/validation/phase6-calcs
python3 aggregate_s5_check5.py
python3 aggregate_s5_check6.py
python3 aggregate_s5_check7.py
python3 aggregate_s5_check8.py
python3 aggregate_s5_check9.py
python3 posthoc_s5.py
python3 posthoc_s5b.py
python3 gate_design_v03.py
python3 budget_v03.py
python3 check5_oc_s5.py
```

They need NumPy only and read the gzipped records in `validation-runs/phase6/s5/`. Unit tests: `npx jest tests/research/phase6`.

## Claims to check (highest stakes first)

1. **The cause of the sequential excess.** Correlation between looks lower than the boundary assumes, plus a tail 1.34 × nominal at look 120
   (`posthoc_s5.out` A and D).
2. **Display reliability** (`posthoc_s5.out` C, v0.3 §8.3): G5 is nearly uninformative, and low power makes displayed statements unreliable.
3. **GLS versus the ITT target** (`posthoc_s5b.out` F): 0.83 of the lag-1 effect under carryover. The explanation for weekly blocks is a hypothesis.
4. **The lower-side betting test** and the block-wise stopping argument (`gate_design_v03.py`, docstring).
5. **The integrated and the Satterthwaite-type references** in `fast.ts` (`integratedCritical`, `remlShapePath`).
6. **The pooled target against the mean single-user estimate** (Check 7): the derivation and the 10% offset at look 120 in C24.
7. **The early-saving mechanism:** state without session error, intercept calibration, order of operations.

## Critique of the previous review (review S4)

Full text and classification: `S4-response.md` §3.
- *Methodological weakness, small:* results "at each domain and look" repeat one question, because the domains are exchangeable at β 0. A bad cell would
  have been averaged away. I added cell × look.
- *Ambiguous requirement:* 29.2 CPU-minutes before overhead under a hard 30-minute ceiling.
- *Cost not mentioned:* the betting gate has an error of about 0.001 at the boundary instead of 0.05, so it needs more displays.
- *Missed issue, mine first:* G5 on effect domains cannot detect the false statements that matter.
- *Unsupported assumption, shared:* A-4 was put first before anyone had computed its power.
- *Incomplete:* U1 sets the chance of a correct statement but not the reliability of a shown one.
- On everything else there is no substantive disagreement. All recomputed numbers of the review were correct.

## Questions for the reviewer

1. Check 10 (v0.3 §9.2): is candidate A (first look 180, c 2.948) the right one to test, or should the boundary be derived from the measured
   information instead of a margin?
2. Should G4F-cell be a gate, given that it was proposed after seeing C04?
3. G5-all: which limits, and which null share, would you defend?
4. May the target run v0.3 be executed as specified?
5. Is the passive pilot now unnecessary, as v0.3 §10 argues, or do the stress cells justify it?
6. For the randomized design: is OLS for the estimate and GLS for the test acceptable, or should one statistic serve both?
