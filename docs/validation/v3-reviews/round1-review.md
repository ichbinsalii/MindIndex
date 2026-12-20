# Independent review of Track A, round 1 of 2 (verbatim, as received)

This review concerns revision 1 of the criteria draft, commit `5dc17f8`. The owner passed it on, and
it is reproduced as received. Revision 2 (`6ba2223`) answers it point by point in Appendix B of
`docs/STATISTICAL_VALIDATION_CRITERIA_V3_DRAFT.md`.

---

Independent review — Track A, round 1 of 2

Verdict: MAJOR REVISION. Do not recommend P5 yet.

Independent deterministic calculations reproduce the reported G1, G3 and G4 exact-power results, the R=200 veto threshold and power, and the three-look Brownian crossing probability and spending boundaries.

The main problems concern decision logic, endpoint definitions and feasibility rather than the basic arithmetic.

Required revisions

1. Qualification logic (§5, §6, §10)

- Resolve the contradiction between global failure on any FAIL and the expected failure of G7 at early observation windows.
- Insufficient early-window power should disqualify that window, not automatically the entire candidate.
- Distinguish global safety failures from window-specific inadequacy.
- Demonstrate false-qualification control under minimum-window selection.
- Freeze one candidate before evaluation, or explicitly account for candidate selection.
- Enumerate the exact number of fail and veto tests.

2. Pooled and conditional endpoints (§4–8)

- Provide an endpoint-by-cell allocation table with actual denominators.
- Distinguish generated trajectories from accepted trajectories.
- Recalculate conditional-gate operating characteristics using realistic acceptance assumptions.
- Define fixed population targets for pooled conditional rates. Hoeffding's fixed-N Poisson-binomial result alone does not resolve random acceptance weights.
- State that the Bernoulli-ized FDP observations need not be identically distributed across cells.
- Do not describe the partial independence-product calculation in §8.3 as the probability of passing the entire protocol.

3. Scenario-specific safeguards (§6, §11)

- Retain the narrower pooled-calibration claim.
- Give distributed contamination a dedicated cell-specific harm safeguard.
- Specify assessability requirements for Tier R and contamination.
- Ensure that refusal cannot conceal unacceptable scenario-specific performance.
- Explicitly identify the increase from the v2 FDR limit of 0.10 to 0.13 as a proposed new tolerance requiring owner approval.

4. Effect sizes and power (§3, §6)

- Retain 0.20 and 0.30 as provisional planning values, not validated meaningful-change thresholds.
- Define power against the common observational target, not merely the planted structural coefficient.
- Report correct-direction detection and wrong-sign findings.

5. Repeated looks (§9)

- The three-look Brownian arithmetic is correct.
- Specify one coherent display procedure integrating multiplicity across domains and scheduled looks.
- Distinguish per-domain error from the probability of any false display across the entire trajectory.
- Include mixed-null families in the relevant false-display assessment.
- Define the interpretation of intervals and practical-equivalence statements under repeated looks.
- Treat Brownian spending as a planning approximation, not a guarantee under irregular observational data and window-dependent estimands.

6. Observation windows (§10)

- The equal-weight W-like power forecast across the four stated data conditions at 180 days is approximately 0.761, before additional refusal or bootstrap power losses.
- Reconcile this with the pooled 0.80 power floor.
- Avoid universal impossibility claims about 30–90 day windows. The current evidence concerns W-like precision.
- Clarify whether qualification is global or data-quality-specific.

7. Sealing and compute (§11–12)

- Prevent runtime smoke tests from exposing sealed evaluation information to the method developer.
- Freeze scenario inclusion and allocation before sealing.
- Include all overhead, target estimation and qualification calculations in the compute budget.
- Treat the 48 CPU-hour forecast as conditional, not established feasibility.
- Do not reduce scientific requirements to fit the budget.

Decision and stopping rule

Prepare one revised criteria document and a point-by-point response for the second and final independent review.

If these issues cannot be resolved within the existing research allowance and compute constraint, recommend P5 rather than initiating another revision cycle.

No Track B, estimator implementation, simulation, pilot, confirmation, protocol-v2 change, production change or merge is authorised.

Phase 3.1 remains final and negative.
