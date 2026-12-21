# Independent review of Phase 6 session 1 (recorded verbatim)

- **Received:** 2026-12-21, relayed by the owner in the session. The reviewer's identity was not
  stated.
- **Reviewed commit:** `aca1209` (as stated in the review).
- **Response:** `docs/phase6/reviews/S1-response.md`.
- The text below is unchanged apart from Markdown line breaks.

---

Independent Review — Phase 6, Session 1

Verdict: CONDITIONAL APPROVAL TO PROCEED TO SESSION 2

The reviewer independently inspected commit `aca1209`, the mathematical formulation, failure
analysis, review package, and calculation scripts.

The principal findings concerning causal non-identification, the distinction between calibration
and interpretation, measurement error, and the separation of predictive and causal evidence are
accepted in substance.

Required revisions and additional investigations:

1. Redesign Monte Carlo acceptance gates. Independent calculation confirms a pass probability of
   approximately 0.124 at R=200 when the true rejection rate is 0.05 and the acceptance ceiling is
   0.065. Approximately 2,000 repetitions yield a pass probability of 0.809 under the same rule.
   However, requiring 80% passage when the true rate equals the acceptance boundary is
   mathematically inappropriate. Define separate nominal targets, tolerances, unacceptable rates,
   and inconclusive regions.
2. Retain W as an incumbent benchmark, not as the presumptive production architecture. Evaluate a
   state-space model with explicit observation noise, alongside simpler alternatives and
   dependence-aware inference.
3. Define a common reportable estimand before comparing OLS, GLS, and state-space models. Different
   projection metrics must not be treated as interchangeable estimates of the same quantity under
   misspecification.
4. Accept the two-axis architecture separating evidential strength from predictive performance.
   Remove unsupported observational causal claims.
5. Preserve the distinction between structural truth and observational targets. Wrong-assertion
   metrics must evaluate the actual wording presented to users. An accurately described association
   must not automatically be classified as a false causal claim.
6. Treat sensitivity analysis as assumption-dependent. Do not apply classical independent-error
   confidence formulas directly to serially dependent time series.
7. Investigate whether existing work-hour records and session-hour metadata partly address the
   stated missing-confounder limitations. Their existence does not establish causal identification,
   but their timing and analytical roles require clarification.
8. Report both unconditional wrong-assertion rates and conditional error rates among displayed
   results, alongside abstention. A method that always abstains is safe but not useful.
9. Keep Proposition 5 and the 365-day extrapolation explicitly hypothesis- or
   approximation-labelled until validated. Verify the variance derivation under its required
   exogeneity assumptions and inspect finite-sample behavior.
10. For randomized personal experiments, distinguish assignment effects from actual exposure
    effects, account for carryover and missing outcomes, and respect the existing prohibition on
    launching human research.

Proceed with Deliverable 4, draft simulation protocol v0, and the authorized inexpensive
exploratory checks using development seeds only.

Do not freeze the protocol or initiate expensive simulation runs before presenting the revised
design and computational budget for independent review.

No production integration, confirmation seed access, or phase closure is authorized.
