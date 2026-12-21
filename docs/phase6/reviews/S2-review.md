# Independent review of Phase 6 session 2 (recorded verbatim)

- **Received:** 2026-12-21, relayed by the owner in the session. The reviewer's identity was not
  stated.
- **Reviewed commit:** `014e11a` (as stated in the review).
- **Response:** `docs/phase6/reviews/S2-response.md`.
- The text below is unchanged apart from Markdown line breaks and list markers.

---

Independent Review — Phase 6, Session 2

VERDICT: CONDITIONAL APPROVAL FOR SESSION 3

The reviewer inspected commit `014e11a`, the S2 review package, protocol v0, method comparison,
gate-design implementation, and exploratory aggregation outputs.

Independent calculations reproduce the proposed G1 pass probability of 0.90562 at R=860, the G3
pass probability of 0.91634 at R=410, and the reported H-2 and S5 binomial tail probabilities.

Provisional decisions

- Accept θ_E3 as the primary passive estimand.
- Retain θ_dyn as a secondary, separately labelled estimand.
- Accept SESOI = 0.10 SD per 30 minutes as a provisional research threshold, not an empirically
  established meaningful difference.
- G4: tolerance 0.02, unacceptable rate 0.05.
- G5: tolerance 0.05, unacceptable rate 0.10.
- Evaluate monthly product looks after day 30.
- Retain the full reliability and persistence grid.
- Keep W as a historical benchmark, not a preferred estimator.
- Use Wald intervals during development and compare them against profile-likelihood intervals on a
  representative subset.

Required revisions

1. Reassess pooled exact-binomial guarantees when heterogeneous simulation cells have different
   underlying error probabilities. Do not treat correlated domains or repeated looks from the same
   dataset as independent replicates.
2. Align the simulated look schedule with the proposed monthly product schedule. Define
   multiplicity control across time, domains, and exposures.
3. Express the usefulness floor using the actual reportable estimand rather than the latent
   structural coefficient β. Evaluate usefulness against reliability, observation duration,
   missingness, and interval precision.
4. An insufficient number of displayed statements must produce an INCONCLUSIVE conditional-error
   assessment, not an automatic safety pass.
5. Quantify target-generation Monte Carlo error. Avoid classifying approximately zero numerical
   targets as exact nulls without an explicit rule.
6. Resolve overlapping directional and equivalence wording rules. Ensure that a non-significant
   result is never presented as evidence of equivalence.
7. Report S5 non-replication as exploratory evidence, not retrospective validation of Phase 3.1.
8. Preserve H-2 as an unresolved hypothesis and conduct the proposed targeted development check.
9. Benchmark actual computational costs, including target estimation across all looks,
   prediction, and randomized-design simulations. The current 60–70 CPU-hour estimate is
   provisional.

Authorization

Proceed with:

- Generator v3 implementation and continuity tests.
- Experimental implementation of P2, P3, and P7.
- Targeted H-2 investigation.
- Small development-seed benchmarks.
- Protocol v0.1 revision.

Limit each exploratory check to 30 CPU-minutes without further approval.

The full simulation budget, protocol freeze, confirmation run, and production integration remain
unauthorized.

Return a measured computational budget and the revised protocol for independent review.
