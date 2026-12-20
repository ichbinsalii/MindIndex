# Independent review request (round 1 of 2): MindIndex Phase 3 Track A, protocol-v3 criteria draft

**Document:** `docs/STATISTICAL_VALIDATION_CRITERIA_V3_DRAFT.md`
**Commit:** `5dc17f805bf26c3ad650617bdc6d26123f9a3aca` on branch `claude/sharp-hawking-73lsex`. This branch is the head of PR #17: https://github.com/ichbinsalii/MindIndex/pull/17
**Reproduction scripts:** `docs/validation/v3-criteria-calcs/`. They use Python with numpy, are deterministic, and run no simulation.
**Authority:** Owner decision D-052, which authorises Option A only. That means:
- desk work only;
- no estimator, simulation or pilot;
- no change to protocol v2;
- no production change;
- no merges.

Phase 3.1 remains final and negative. Protocol v2's "no v3" rule and D-050 are unchanged. The draft exists only because of the later owner decision, and v2 data can never qualify a method under v3.

## Summary of the draft

1. **Common estimand τ★.** This is the v2 pooled reference projection on clean data, computed per look. Every candidate is judged against it. A method-specific target is never used.
2. **Effect sizes, in units of the user's baseline spread per +30 min.**
   - δ_min = 0.20, the minimum practically meaningful effect. It sets the harm tolerance and the disclosure of what can be missed.
   - δ_design = 0.30. It sets the power floor.
   - Both are planning assumptions, because no reliability data exist yet.
3. **Units and decisions.**
   - The independent unit is a trajectory: 365 days, analysed cumulatively at looks 90, 180 and 365. Each endpoint uses one primary domain per trajectory.
   - Endpoint states: PASS is an exact one-sided test at α = 0.05; it needs no multiplicity correction, because qualification is an intersection–union test (Berger 1982). FAIL is an exact test at a Bonferroni level over about 207 fail and veto tests. Anything else is INCONCLUSIVE.
   - Pooled tests are valid for the average rate (Hoeffding 1956).
   - There is no sample extension. Insufficient data counts as inconclusive, which blocks qualification.
4. **Gates G1–G11.** Inherited v2 tolerances are kept:
   - Tier P pooled: rejection 0.065, coverage 0.93;
   - complete-null FWER and mixed-null FDR: ≤ 0.13;
   - assessability floors;
   - power floor: 0.80 at δ_design;
   - Tier R pooled: ≤ 0.10, coverage ≥ 0.85;
   - three critical cells with per-cell passes;
   - contamination: H1 ≤ 0.10, H2 ≤ 0.15, H3 ≤ 0.10 at looks ≥ 180;
   - trajectory false display: ≤ 0.065;
   - per-cell gross vetoes.
5. **Mixed-null FDR.** The decision uses a Bernoulli-ized exact binomial test on the FDP, with a seeded auxiliary stream. A Hoeffding bound is the alternative. t and bootstrap intervals are reported but not used for decisions.
6. **Repeated looks**, by numerical integration, checked against the known Armitage–McPherson–Rowe values.
   - Daily re-testing from day 14 to 365 gives P(ever falsely significant) = 0.364. Daily from 90 gives 0.228. Three looks give 0.114.
   - Proposal: a fixed look schedule with Lan–DeMets O'Brien–Fleming-type spending. Boundaries: |Z| ≥ 3.947, 2.793 and 1.978.
7. **Minimum windows**, forecast from W's pilot standard errors.
   - With spending, power at δ = 0.30 is about 0.87–0.96 at 180 days with complete data, but only 0.50–0.71 under MCAR, which reaches 0.98–1.00 only at 365 days.
   - Windows of 30–60 days are not defensible for inference.
8. **Sealed evaluation generators**, with these elements:
   - families are fixed in the draft, and parameters are sealed;
   - the generators are written by someone other than the method developer;
   - a SHA-256 commitment is made, and the file is revealed at launch;
   - there is one run.
9. **Compute.** 23 cells and 4,650 trajectories need 38.5 CPU-hours (central) to 48.0 (pessimistic) for a W-like candidate. A smoke projection above 48 CPU-hours means the pilot is not launched. R, B, the looks and the gates are never reduced.

## Exact-power results to verify (§8)

- **G1:** limit 0.065 against a true 0.05. Smallest N for power 0.80 is 1,508; power stays ≥ 0.80 for every N from 1,625 up to 5,000, the checked range. Power at N = 1,800 is 0.848.
- **G3:** non-coverage 0.07 against 0.05. Smallest N 882, stable from 961. Power 0.968 at 1,800.
- **G4/G5:** limit 0.13 against 0.10. Smallest N 708, stable from 767. Power 0.842 at 800.
- **Vetoes:** with α_fail = 2.4 × 10⁻⁴ and R = 200, the null-rejection veto fires at an observed rate ≥ 0.185. Its power is 0.73 at a true 0.20 and 0.99 at 0.25.
- **Operating characteristic:** a method exactly at the nominal rates qualifies with probability about 0.43–0.51, under an independence approximation. A harmful method at any limit qualifies with probability ≤ 0.05.

## Questions for the reviewer

1. Is the **intersection–union and Bonferroni structure** sound? In particular:
   - the claim that the pass tests need no multiplicity correction;
   - Hoeffding (1956) as the justification for pooled binomial tests on the average rate.
2. Is the **Bernoulli-ized exact FDR test** acceptable, or should the deterministic Hoeffding bound be the primary rule despite its width?
3. Is **gross-only per-cell detection** outside the three critical cells scientifically defensible for the narrower claim in §1?
   - Per-cell detection of 0.16 against 0.10 in every cell would need about 107 CPU-hours.
4. Are the **critical cells** (heteroskedasticity, heteroskedasticity with AR errors, error dependence beyond AR(1)) the right ones?
5. Are **δ_min = 0.20 and δ_design = 0.30** defensible as planning values? Is the decision to power at δ_design rather than δ_min acceptable, given that it is disclosed?
6. Is the **repeated-look analysis** adequate, given that it idealises the data as Brownian? Is the fixed 90/180/365 schedule with O'Brien–Fleming-type spending a sound requirement?
7. Are the **minimum-window forecasts** reasonable, given that they come from W's pilot standard errors and a Wald approximation, which overstates W's power by about 0.05–0.10 at 120 days?
8. Is the **sealing procedure** sufficient to prevent tuning to the evaluation set?
9. Is the **compute estimate** credible, and is the budget rule sound?
10. Applying the stopping criteria (§15): should the owner continue, conditional on the three product-level questions, or is P5 already indicated?

## Requested output

- **Verdict:** accept / accept with minor revisions / major revision / recommend P5.
- **Point-by-point findings,** each with its section and the correction it needs.
- **Any arithmetic error,** with the corrected value. The scripts reproduce every table.

**Remaining review allowance:** this is round 1 of at most 2.
