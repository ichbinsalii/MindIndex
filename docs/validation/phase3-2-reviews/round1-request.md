# Independent review request — MindIndex PR #17 (Phase 3.2 feasibility report)

**PR:** https://github.com/ichbinsalii/MindIndex/pull/17
**Base:** `improve/statistical-engine-phase-3-1` (head of PR #16, `276c719`)
**Head:** `claude/sharp-hawking-73lsex` @ `84cea913d48a367768da27c4509231607cdf6bf6`
**Type:** Documentation only. CI is green. Not merged.

## Context

- **Phase 3.1 (PR #16) is final and negative under protocol v2.**
  - No minimum window was selected for candidate W: Prais–Winsten whitening, HC3, and a wild bootstrap test and interval.
  - The only fail at minimums 30, 45 and 60 was S5: BH FDR 0.145, Wilson [0.103, 0.200] (29/200), in the P-null 365 d, φ 0.3, MCAR cell.
  - A weak point that no verdict covered: attenuation of −84% under several decimal-slip entry errors (R-error-multi 120 d).
- **The owner then authorised Phase 3.2 as research only.** This means a literature review and desk analysis, with:
  - no new engine;
  - no simulations;
  - no change to protocol v2;
  - no confirmation runs;
  - no production change.

  This PR is that report.

## Changed files

All changes are additions only.

- `docs/STATISTICAL_ENGINE_PHASE3_2_FEASIBILITY.md` (new, +837)
- `docs/DECISIONS.md` (+18): D-051 only. D-050 and earlier entries are untouched.
- `PROGRESS.md` (+48)
- `AGENT_BOARD.md` (+6)

## Evidence labels used in the report

- **[E]** Established literature, cited with a DOI. All DOIs were resolved in Crossref.
- **[M]** MindIndex pilot evidence.
- **[D]** Derived here: deterministic arithmetic or a short analytic argument.
- **[C]** Conjecture. It needs proof or simulation before anyone relies on it.

The report opens with a claim register that lists the label of each key claim.

## What to review

1. **BH under a complete null (§5.1–5.2).**
   - The report states that FDR = FWER = q exactly only if the null p-values are mutually independent **and** exactly Uniform(0,1).
   - Under PRDS, or with discrete bootstrap p-values, q is only an upper bound. Anti-conservative p-values can exceed it.
   - The v2 generator correlates the domains: 0.3 in P-null and 0.6 in P-null-c6. The tests are two-sided, so PRDS is not guaranteed.
   - Pooled W evidence over 13 P-null cells: 0.096 [0.085, 0.108].
   - **Questions:**
     - Is this characterisation correct and complete?
     - Is there a defensible argument for PRDS, or a Simes-type inequality, for two-sided tests across positively correlated domains with m = 4?
2. **S5 false-fail derivation (§6.2.1).**
   - Assumptions:
     - X ~ Bin(R, p);
     - Wilson bounds at 95%;
     - k* = min{k : L(k, R) > T};
     - P(fail | p) = P(X ≥ k*).
   - Results:
     - At R = 200 and T = 0.10: k* = 29, and P(fail | p = 0.10) = 0.0271.
     - The fail probability tends to about 0.025 as R grows (0.0256, 0.0278, 0.0262 at R = 150, 1,000, 5,000).
     - Tail by p from 0.08 to 0.13: 0.0014, 0.0073, 0.0271, 0.0749, 0.1632, 0.2931.
     - Across cells: 1 − ∏(1 − P_i) gives 0.30 for 13 independent cells and 0.44 for 21.
   - **Questions:**
     - Are the arithmetic and assumptions correct?
     - Is it fair to say the v2 rule cannot separate "slightly above q" from "at q, with bad luck" at R = 200?
     - Does the report keep the v2 verdict final, rather than explaining it away?
3. **Monte Carlo sample size (§6.4).**
   - It uses the normal approximation for a one-sided test of H₀: θ ≥ θ_m, at α_MC = 0.05 and power 1 − β.
   - Worked example: θ₁ = 0.05, θ_m = 0.065, power 0.80 → R ≈ 1,541.
   - Caveats it states:
     - Wald versus Wilson;
     - per-unit multiplicity raises R;
     - for conditional measures, R counts accepted datasets.
   - **Question:** Should exact binomial power replace this table before any protocol v3?
4. **Coverage under refusal (§6.5).**
   - Definitions:
     - conditional coverage CC = P(I ∧ C | A);
     - unconditional non-coverage H2 = P(A ∧ ¬(I ∧ C)) = P(A)·(1 − CC).
   - Claims:
     - Refused datasets count toward neither.
     - Refusal that is independent of coverage leaves CC unbiased and scales H2 by P(A).
     - Outcome-dependent refusal makes CC selective.
     - "Refuse everything" gives H2 = 0, so H2 needs an assessability floor.
   - Post hoc illustrations, which are not verdicts:
     - R-error-multi: H2 ≈ 0.627 × 0.904 ≈ 0.57;
     - R-error-slip: ≈ 0.034.
   - **Questions:**
     - Is this framing correct?
     - Are H1–H3 and the lexicographic decision rule in §6.3 a sound basis for a future criteria draft?
5. **Robust estimators (§3, §3.1, §7.1, §8).**
   - MM is no longer described as uniquely able to handle bad leverage. S, LTS, τ, and one-step GM from a high-breakdown start share that property. MM is proposed for its efficiency.
   - Stated conditions:
     - casewise contamination below breakdown;
     - a good starting estimate;
     - bias that grows with contamination;
     - after whitening, one bad cell contaminates about two rows.
   - **Questions:**
     - Are these qualifications adequate?
     - Is the P1 (MM pipeline) versus P2 (Mallows x-weighted WLS on whitened data) desk comparison the right next step?
     - Is the §3.2 caveat on MM's estimand under heteroskedastic, asymmetric errors correct?
6. **Identification limit (§2.4–2.5).**
   - An analytic attenuation and masking illustration reproduces the −84%. This is labelled [D].
   - The claim that no estimator can remove slip attenuation for small effects is labelled [C].
   - **Question:** Is the labelling appropriate, and is the argument sound?
7. **Labelling discipline.** Check whether any claim is labelled more strongly than its support: [E] where it should be [D] or [C], or [D] where it should be [C].
8. **Recommendation (§8).**
   - Track A: repair the validation criteria first. That means equivalence margins, cross-cell multiplicity control, H1–H3, assessability and power floors, sealed held-out generators, and Monte Carlo sizes.
   - Track B: a desk comparison of P1 versus P2, before any code.
   - Separately, for the owner, entry-time confirmation of unusual values (P4).
   - **Question:** Is this ordering defensible, or should Phase 3 close (P5)?

## Constraints for the reviewer

- **Treat the Phase 3.1 negative result as final.** Do not propose re-scoring it, relaxing thresholds or re-running v2.
- **This review cannot authorise implementation, simulation, protocol changes or merges.** Those need explicit owner approval after review.

## Requested output

1. A verdict on each of items 1–8: **correct / needs revision / incorrect**, with the specific section and reason.
2. Any mathematical error, with a corrected statement.
3. Any mislabelled claim: its current label and the correct one.
4. Missing literature, cited with a DOI only if you are certain it exists.
5. An overall recommendation:
   - accept the report for owner decision;
   - accept with minor revisions;
   - or major revision.
