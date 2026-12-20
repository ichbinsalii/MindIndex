# Owner decision summary — MindIndex Phase 3.2 feasibility report (PR #17)

**PR:** https://github.com/ichbinsalii/MindIndex/pull/17. It is docs only, open and not merged.
**Head:** `75c40f2957471e54e126c533cbb7ba4fbc2e393f` on `claude/sharp-hawking-73lsex`.
**Base:** `improve/statistical-engine-phase-3-1` (PR #16 head, `276c719`).
**Report:** `docs/STATISTICAL_ENGINE_PHASE3_2_FEASIBILITY.md`, revision 3. CI is green.

## 1. Where things stand

**Facts**
- **Phase 3.1 (PR #16) is final and negative under protocol v2.**
  - No minimum window was selected for candidate W.
  - The only fail at minimums 30, 45 and 60 was S5: BH FDR 0.145 [0.103, 0.200] in P-null 365 d, φ 0.3, MCAR.
  - That record (D-050) is unchanged.
- **Phase 3.2 was research only.** It consisted of a literature review and desk analysis, with no code, no simulation, no protocol change and no production change.
- **Review history.**
  - The first independent review asked for major revision. Revision 2 addressed it.
  - The second independent review accepted the report with minor revisions. Revision 3 addressed them.
  - The report is now ready for an owner decision.
- **Open PR stack, none merged:**
  - #14 (Phase 2.1);
  - #15 (Phase 3), based on #14;
  - #16 (Phase 3.1), based on #15;
  - #17 (Phase 3.2 report), based on #16.
- **Production is unchanged.** That covers associations, scores, `SCORING_VERSION`, schema, assessment timing, demo coefficients and screens.

## 2. What the report concludes

Each finding carries its evidence label: [E] literature, [M] MindIndex pilot evidence, [D] analytic derivation, [C] conjecture.

1. **The v2 validation rules themselves are defective [D].**
   - At the boundary (true complete-null family error = q), S5 fails a cell with probability 0.027 at R = 200, and 0.023–0.038 for R = 150–5,000.
   - It passes the cell with probability 0.012–0.026 over the same range.
   - The cell is inconclusive about 95% of the time, and more replications do not fix this.
   - Per-cell passes at the v1/v2 tolerances need about 1,500–2,100 replications. The pilots used 150–200.
   - This explains the shape of the result. **It does not reverse the v2 verdict.**
2. **Distributed entry errors (F3) are the main open statistical problem [D, consistent with M].**
   - Several plausible-looking decimal slips each stay below the leverage bound and mask each other.
   - A simplified calculation gives about −84% attenuation at n = 120 with three slips, matching the pilot. This is a consistency check, not a reproduction.
3. **No estimator is a clean fix.**
   - Bad leverage points with large residuals can be down-weighted by high-breakdown estimators (S, LTS, MM, τ) [E].
   - Those estimators have unbounded influence in x [E]. They also protect mainly when effects are large [C].
   - x-weighted methods (GM, x-weighted LS) bound influence in x only under weight conditions. They also down-weight legitimate high days [E/C].
   - Small-sample robust inference and joint dependent-bootstrap validity remain unresolved for this setting [C].
4. **For small effects, auxiliary information is needed [C].**
   - Without identifying assumptions or extra data, uniform correction is not guaranteed.
   - Entry-time confirmation of unusual values (P4) is the only lever found that acts at the source.

## 3. Options for the owner

| Option | What it means | Cost and risk |
|---|---|---|
| **A. Track A only** | Draft protocol-v3 **criteria**: common estimand, one-sided harm limits with power floors, joint gates (assessability, conditional calibration, unconditional harm, power), per-cell vetoes, FDP-based FDR, exact-binomial Monte Carlo sizes, sealed held-out generators, compute budget. No engine work, no simulation. | Desk work only. It is reusable whatever happens next. |
| **B. Track A, then Track B** | After A, a desk comparison of MM (or τ), GM and x-weighted LS against the common target, under whitening propagation with fixed and estimated φ, at n = 30–365. Still no code. | More desk work. It may end in "no candidate is adequate". |
| **C. Close Phase 3 (P5)** | Keep exploratory associations descriptive, with the known limits documented. | Leaves F1–F3 unresolved for inference. It is a legitimate outcome, not a failure. |
| **D. Entry-time confirmation (P4)** | A product and design decision, separate from Phase 3: confirm values far above the user's own robust range. | Needs a design review. It addresses small-effect attenuation at the source. |

D can be combined with A, B or C.

## 4. Recommendation

The recommendation is a conjecture [C], not established evidence.

- **Recommended:** A, with D evaluated separately as a product decision. B is decided only after A has been reviewed.
- **Why:**
  - Any future method can only be judged fairly with repaired criteria.
  - Track A costs no simulation.
  - Its output stays useful even if Phase 3 is later closed.
- **How to test the recommendation:** Track A succeeds if its criteria draft passes independent review **and** its exact-power Monte Carlo sizes fit a compute budget the owner sets in advance.
- **What would change it:**
  - **Choose C:** the Track A sizes exceed the budget, or review finds the criteria unworkable.
  - **Weaken the statistical case for B:** D is adopted.
  - **Stop B and choose C:** B shows that no candidate keeps the maximum bias acceptable at n ≤ 60, or that no credible small-sample inference exists.

## 5. Decisions the owner needs to make

1. Accept the Phase 3.2 report as the basis for the decision? (yes / no)
2. Which option: A / A+B / C, and whether to open D separately.
3. If A or B:
   - the research budget (proposed: one deliverable and at most two independent-review rounds per track);
   - the compute budget that any later pilot must fit, fixed in advance;
   - the stopping criteria (proposed in the report, §8).
4. **Merge policy for the open stack (#14 → #17).**
   - #16 and #17 are documentation and evidence of negative or feasibility results.
   - None of the four PRs changes production behaviour. The new engine code in #15 and #16 is unwired.
   - Merging needs explicit owner approval.

## 6. Constraints that stay in force until the owner decides

- No implementation.
- No simulation.
- No change to protocol v2.
- No confirmation run.
- No production change.
- No merge.
- Phase 3.1 remains final and negative.
- Track A and Track B have not started.

## Request to GPT

Please check this summary against the report and both reviews. Specifically:
- Does it state the conclusions and options accurately, without overstating any [C] item?
- Is the recommendation, with its test and stopping conditions, defensible?
- Is anything missing that the owner needs in order to decide?
