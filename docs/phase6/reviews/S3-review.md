# Independent review of Phase 6 session 3 (recorded verbatim)

- **Received:** 2026-12-21, relayed by the owner in the session. The reviewer's identity was not
  stated.
- **Reviewed commit:** `dabeb14b4a366927957b070503b72a083325e6f9` (as stated in the review).
- **Response:** `docs/phase6/reviews/S3-response.md`.
- The text below is unchanged apart from Markdown line breaks, table layout and list markers. The
  relayed text contained link labels without addresses ("Review package · Protocol v0.1",
  "Boundary calculations", "Gate calculations", "Benchmark code · Budget", "Estimator code · Target
  code", "H‑2 design and records"); they are kept as plain text.

---

Independent review — MindIndex Phase 6, Session 3

Verdict: conditional approval for a revised target run and bounded P7 development checks. Defer the
V2 pilot. I reviewed dabeb14b4a366927957b070503b72a083325e6f9. Before opening the target seeds,
resolve how P7 will be evaluated against the stated estimand, fix the procedure for uncertain
targets, and freeze the target manifest. Before the pilot, revise G5 and specify how the display
rule will be evaluated across the full sequence of monthly looks. Review package · Protocol v0.1

Verification

I independently recomputed the Brownian crossing probabilities, selected gate calculations, and the
H‑2 bound below. I also recalculated the P7 noncoverage rates and budget totals from the committed
benchmark records. I did not rerun the exploratory simulations or npm run check.

- Multiplicity: 0.208 is the probability of at least one crossing on one path with 12 equally
  spaced, unadjusted looks in the Brownian reference model. For the 11 row-based looks it is 0.183.
  For those 11 looks, I recovered directional critical values of approximately 3.032 for four
  domains and one exposure, and 3.373 for four domains and three exposures. These numbers establish
  the reference-model calculation. The actual sequential error of the fitted methods still needs to
  be measured. Boundary calculations
- Gates: I reproduced the 0.985 pooled pass probability with one cell at 15% error, and the minimum
  of 29 eligible displays for a zero-error G5 pass. At R = 400, the individual-cell screen flags a
  cell at the stated unacceptable rate of 0.075 only 8.1% of the time. The pooled gate supports a
  claim about the design-weighted average. A claim about every cell would need a stronger screen or
  a narrower qualification claim. Gate calculations
- P7 and cost: The raw benchmark records reproduce the reported P7 noncoverage rates and totals of
  104.4, 90.7 and 56.8 CPU-hours under the budget script's assumptions. The Wald/profile comparison
  used the coarse grid. The proposed pilot uses the fine grid, so repeat the comparison on a small
  paired fine-grid subset and update the profile cost before committing to the pilot. Benchmark
  code · Budget

Decisions on the nine proposals

| Item | Decision |
|---|---|
| 1. m1 conditioning | Accept m1 as the primary specification for the adjusted association, with v0 as a prespecified sensitivity analysis. Compute both targets and report how much the association changes alongside the change in retained rows. Tier P's generator design supports the comparison within the simulation. The choice of adjustment variables for real users still needs its own justification. |
| 2. G4 unit | Accept one dataset indicator per domain × exposure path, recording any false displayed statement over the looks. Also require a dataset-level family endpoint spanning all domains, exposures and both claim types. G3 assesses the global design-null directional case. Add configurations with mixed null and non-null paths and equivalence-boundary targets to assess the broader user-facing claim. |
| 3. G5 definition | Accept effect-only G5 in principle. Revise its inference. Within a homogeneous cell, conditioning on eligible displays can justify a binomial analysis. Across heterogeneous cells, both the chance of a display and the conditional error rate can differ. Conditioning on the pooled number of displays does not make those errors i.i.d. Use cellwise intervals with prespecified aggregation, or a justified stratified interval for the ratio. For the mixture metric, use all wrong displays divided by all displays at a common unit, including correct equivalence displays at zero and wrong displays in effect strata. Report several fixed mixture weights. The package gives no basis for a single real-user null prevalence. |
| 4. Multiplicity | Accept Bonferroni × Pocock as a candidate to test. Bonferroni across paths requires valid error bounds for each path and allows dependence between paths. The within-path Brownian calculation assumes a joint score process that may differ from the fitted statistics under missingness, small samples, covariance estimation and changing look-specific targets. A common simultaneous interval for both statement types is the cleanest starting point. If keeping the less stringent TOST boundary, calibrate the one-sided crossing directly and validate the combined false-statement event, including paths whose true association moves across thresholds. |
| 5. Precision and magnitude | Accept removing magnitude bands and the half-width ≤ SESOI requirement for direction in the pilot. Keep equivalence tied to the full adjusted interval lying within the margin. Use wording that conveys an estimated adjusted direction without implying a meaningful size. Report widths, abstention and reversals with usefulness. The reported 0.15 and 0.82 are projections at day 360. The probability of having shown a correct statement by day 360 requires the full path. |
| 6. Method roles | Accept P2 and W as historical comparators, P8 as secondary, and dropping P0. Wire P1 only if its role is an explicit product-baseline comparison with separately defined scoring. The blocker is P7's estimand: the code returns the fitted GLS coefficient, while the target runner computes a complete-case OLS projection. These can differ under misspecification. Establish where they coincide, adapt P7 to estimate the OLS target, or give P7 a separately labelled target. Wider intervals alone cannot fix this mismatch. Also reconcile the protocol's flatQ refusal with the prototype, which currently records a flag and returns an estimate. Estimator code · Target code |
| 7. Stress grid | Keep the two unimplemented mechanisms out of the core run. Limit the qualification claim to the mechanisms actually tested. If early saving is part of the intended product workflow, add an informative under-recording sensitivity before making a robustness claim for that workflow. The A‑4 results should remain explicitly limited to perfect adherence. |
| 8. P7 remedy | Start with REML plus residual degrees-of-freedom scaling and a t reference as a low-cost candidate. Compare it on paired fine-grid fits with the existing ML Wald and a small profile subset. Include small row counts, the q = 1 boundary, and null and non-null targets. Compare coverage, bias, width, refusal and runtime using datasets as replicates. If that fails, test a refitted parametric bootstrap on a bounded subset and measure its cost. The ML profile implementation reoptimizes nuisance parameters; its small-sample approximation can still fail. |
| 9. β levels | Keep {0, 0.10, 0.20} for continuity and safety assessment. Prespecify usefulness strata on actual θ_E3, and verify that the resulting grid contains enough cells around and above the intended usefulness threshold. Keep r = 1 as a boundary diagnostic. It is outside the core reliability grid and cannot establish usefulness at r = 0.8. Set U1 to a product-relevant minimum before seeing pilot results. |

What I would authorize

| Work | Recommendation |
|---|---|
| Target run, about 1 CPU-hour | Approve after the target specification is fixed. Pin the conditioning sets, per-cell budgets, MCSE checks, and failure handling. A failed design-null check should trigger investigation of the generator, row builder, or derivation before any reclassification. Keep failed or near-boundary targets explicitly indeterminate and show how counting their displays as potentially false changes safety results. The 3 × MCSE rule is a screening convention. Under an ideal t reference with 20 independent normal batch estimates, a two-sided cutoff of 3 has a tail probability around 0.0074, compared with 0.0027 under a known-SE normal reference. |
| P7 remedy checks, ≤30 CPU-minutes each | Approve the bounded comparison above on development seeds, once the target for each estimator and the comparison criteria are written down. |
| Direct W run, 60–75 CPU-minutes | Defer. Keep the preregistered verdict unresolved and use the agreement evidence for prioritization. As a post hoc check, p_W ≤ p_HC3 + P(W only rejects). The one-sided 97.5% exact upper bounds from 1068/20000 and 1/1000 sum to 0.0622, giving a conservative 95% joint upper bound below 0.065 for this matched condition. That is enough to deprioritize more W compute while it remains a historical comparator. H‑2 design and records |
| V2 development pilot, about 19 CPU-hours | Defer. Reconsider once target results show that the intended usefulness strata are represented, G5 inference and family-wise scoring are specified, the fine-grid P7 check identifies a worthwhile candidate, and U1 and the product's exposure count are set. Update the cost for that design. The V2 estimate assumes one exposure and excludes the cost of the selected small-sample remedy. |

The two findings that most affect the pilot are the P7 estimand mismatch and the gap between the
Brownian reference boundary and actual user-level error control. Resolve those before spending the
pilot budget.
