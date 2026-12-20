# Independent review request (round 2 of 2, final): MindIndex Phase 3 Track A, protocol-v3 criteria draft, revision 2

**Document:** `docs/STATISTICAL_VALIDATION_CRITERIA_V3_DRAFT.md`
**Commit:** `6ba2223036ad3d83a6887606f8472a9dda9098b1` on branch `claude/sharp-hawking-73lsex`, the head of PR #17: https://github.com/ichbinsalii/MindIndex/pull/17
**Point-by-point response to round 1:** Appendix B of the document.
**Reproduction:** `docs/validation/v3-criteria-calcs/rev2.py`, with its output in `rev2.out`. It uses Python with numpy, is deterministic, and runs no simulation.
**Authority:** D-052. This is desk work only: no estimator, simulation or pilot, no change to protocol v2, no production change and no merge. Phase 3.1 remains final and negative.

This is the **final** review round. Under your round-1 instruction, if a remaining defect cannot be fixed without another revision cycle, the recommendation will be P5 (close Phase 3).

## What changed, mapped to your seven items

1. **Qualification logic (§5)**
   - Endpoints are now either safety (PASS / FAIL / INCONCLUSIVE) or adequacy (assessability G6/G6R and display power G7: PASS / NOT PASSED). Adequacy has no FAIL state.
   - Two pre-specified display plans are tested by fixed sequence at α 0.05 each (Westfall & Krishen 2001), P365 first, then P180. Each plan is an intersection–union test (Berger 1982). False qualification of any plan is therefore ≤ 0.05, and minimum-window selection is included in that bound.
   - A FAIL at the 365-day look, or in P365's display endpoints, means the candidate FAILED. A FAIL at the 180-day look bars P180 only.
   - Exactly one candidate is frozen, including its display procedure.
   - K_fail = 192 is enumerated (§9.2), so α_fail = 2.60e-4.
2. **Conditional endpoints (§4, §8, §9)**
   - Each cell has a fixed accepted count m\*_c, and conditional endpoints use the first m\*_c accepted trajectories in seed order. These are i.i.d. from the accepted distribution, so the pooled target θ_cond = Σ m\*_c r_c / Σ m\*_c has fixed design weights and Hoeffding applies with fixed N.
   - m\*_c is the count at which the assessability pass test passes, so it is always available when assessability passes.
   - The full allocation table gives generated and accepted denominators. For example, G1 has N = 5×224 + 4×134 = 1,656.
   - The Bernoulli-ized FDP draws are now stated to be independent but not identically distributed across cells.
   - The §8.3 product is relabelled as indicative and partial: about 0.48 for P365 at nominal truths.
3. **Scenario safeguards (§4, §6, §11)**
   - Tier R gets a per-cell assessability pass requirement, G6R ≥ 0.70.
   - Contamination has no floor (inherited) and only unconditional endpoints.
   - Distributed contamination gets its own cell at R = 400, with per-cell pass gates (G13).
   - The refusal-concealment argument is given in §4.
   - **The v2 FDR limit of 0.10 is kept.** The display budget is lowered to q_total = 0.075 instead. The 0.13 option is labelled a new, looser tolerance that needs owner approval, and it is not recommended.
4. **Effect sizes (§2, §3)**
   - 0.20 and 0.30 are provisional planning values.
   - Effect domains are calibrated on τ★, with |τ★(D) − δ| ≤ 0.02 at both looks, before sealing.
   - Power is P(A ∧ displayed ∧ correct sign).
   - Wrong-sign display is a safety gate, G12 ≤ 0.01.
5. **Repeated looks (§7)**
   - The display rule is BH per look at α-spending increments, with Σ q_ℓ = 0.075. P180 uses Pocock-type spending (0.046 at 180, 0.029 at 365).
   - Bounds derived for this rule:
     - complete-null trajectory FWER ≤ Σ q_ℓ;
     - FDR_∪ ≤ Σ_ℓ FDR_ℓ ≤ q_total·m₀/m;
     - per-domain any-look display ≤ 0.064–0.075 under the Brownian bound.
   - Intervals are per-domain repeated CIs (Jennison & Turnbull 1989). Equivalence statements are allowed only from the RCI.
   - Brownian spending is treated as a planning approximation, and the gates judge the simulated behaviour.
   - Monte Carlo p-value resolution is quantified (Hope 1968).
6. **Windows (§10)**
   - Your 0.761 is reproduced (0.868 / 0.963 / 0.501 / 0.713).
   - Under the revision-2 rule, display power at 180 days is 0.82–0.87 (Pocock-type), before bootstrap and refusal losses. G7 passes with probability 0.52 at a true power of 0.82, and 0.998 at 0.85. So P180 is marginal for W-like precision, and P365 is the likely outcome.
   - The universal claims about short windows are removed, and the 90-day look is a scope limit.
   - Qualification is global. Data-quality-specific adequacy is offered as an owner option.
7. **Sealing and compute (§11, §12)**
   - Inclusion, allocation, limits, seeds and the cap are frozen before sealing, and the permission to drop cells is removed.
   - The cost projection runs only on development generators, and nothing touches the sealed set before the reveal.
   - All overheads are budgeted: 36.1 CPU-h central and 44.9 pessimistic.
   - The run has a hard cap of 48 CPU-h; reaching it gives INCONCLUSIVE with no re-run.
   - The forecast is stated as conditional on W-like cost at B = 499.

## Questions for the final review

1. Is the safety/adequacy split, combined with fixed-sequence plan testing, a valid and complete answer to item 1? In particular, is it acceptable that a 180-day safety FAIL bars only P180?
2. Is the fixed-accepted-count construction a valid fixed population target for the pooled conditional rates? Are there selection issues in "first m\*_c accepted in seed order"?
3. Is the display procedure coherent? Are the derived bounds correct, specifically FDR_∪ ≤ Σ FDR_ℓ, and the per-domain ≤ q_ℓ step?
4. Is keeping 0.10 with q_total = 0.075 acceptable as the default?
5. Are any of the new gates (G6R, G12, G13) or their limits mis-specified?
6. Is the compute accounting now complete, and is the conditional-feasibility statement adequate?
7. Overall: accept, accept with minor revisions, or recommend P5?

## Requested output

- **Verdict.**
- **Findings,** each with the section it concerns and the correction it needs.
- **Any arithmetic error,** with the corrected value.

Please mark which findings can be fixed as minor edits without a new cycle, and which would require P5.
