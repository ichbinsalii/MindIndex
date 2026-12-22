# Response to the independent review of Phase 6 session 3

- **Review:** `S3-review.md`, recorded verbatim. Verdict: conditional approval for a revised target
  run and bounded P7 checks; the V2 pilot is deferred.
- **Response:** session 4, 2026-12-22, branch `claude/sleepy-dijkstra-63zq4h`.
- **Revised protocol:** `05_SIMULATION_PROTOCOL_v0.2.md`. Versions 0 and 0.1 are kept unchanged.

**Classification** follows the owner's standing rule: confirmed defect, methodological weakness,
unsupported assumption, ambiguous requirement, unnecessary complexity, legitimate disagreement,
optional improvement, or no substantive disagreement.

**What was run, within the authorisation:**
- the target run (51.7 CPU-min), after its specification and manifest were committed and pushed;
- Check 4a (29.9 CPU-min), Check 4b (28.9) and Check 4c (1.3), on development seeds.

**What was not run:** the pilot, the direct W run, and anything on confirmation seeds.

## 1. The two blocking findings

### 1a. P7's estimand

**Response.** The reviewer is right, and the problem is larger than the review states.
- The two coefficients coincide at the design null and in general nowhere else (Proposition 4:
  exposure error with persistence, which every non-null cell has).
- Measured at look 360 in C24: θ_E3 = 0.83β, OLS mean 0.82β, P7-REML mean 0.54β. P7-ML's 95%
  interval misses θ_E3 in 0.128 of analyses there and in 0.228 at r = 1.
- All three routes offered in item 6 were considered. Adopted: adapt the likelihood to the OLS target
  (P3R), and score P7 only where the targets coincide. A separate P7 target was rejected, because
  no displayed statement would use it.

**Classification.** *Confirmed defect in my v0.1.* Proposition 4 was in my own session 1 document and
already implied it.

### 1b. The Brownian boundary versus user-level error

**Response.** Specified, not resolved.
- One simultaneous interval now covers both statement types, and G4F measures the family event on the
  fitted methods.
- First evidence on the tail the display rule uses: at look 120, P3R exceeds the t-mapped boundary in
  11 of 1,976 design-null analyses (0.0056, nominal 0.0024). At looks 240 and 360 it is 2 and 4.
- The sequential error itself has not been measured. That needs the pilot.

**Classification.** No substantive disagreement.

## 2. The nine decisions

| Item | What was done | Classification |
|---|---|---|
| 1. m1, v0 sensitivity | Both targets computed. v0 − m1 is within ±0.002 in 34 cells, while rows fall 28% (18% under MNAR). v0.2 §2.1 | No disagreement. The result says nothing about real users, as the review notes |
| 2. G4 and a family endpoint | G4 per path, G4F per dataset. Mixed paths exist in every effect cell. Near-boundary cells B01–B04 added, crossing cell X01 proposed. v0.2 §5, §8.2 | No disagreement on substance. "Spanning all … exposures" cannot be simulated with a one-exposure generator; see §3, point 1 |
| 3. G5 inference and mixture | Justification replaced, exact test added, cellwise bounds published, mixture at four fixed null shares. v0.2 §8.3 | *Confirmed defect in my argument.* The rule itself survives for equal weights; see §3, point 2 |
| 4. Multiplicity | One interval θ̂ ± c·SE for both statement types, with c mapped to t(n − k). The TOST boundary is dropped. v0.2 §4.2 | No disagreement. *Methodological weakness in v0.1:* c was applied to t statistics without mapping |
| 5. Precision and magnitude | Gate and bands removed; "at look 360" and "by look 360" always reported separately. v0.2 §3, §10 | No disagreement. *Confirmed wording defect in v0.1* |
| 6. Method roles, flatQ | P2 and W historical, P8 secondary, P0 dropped, P1 deferred. flatQ: the code records a flag, and v0.1's text was wrong. v0.2 §6 | *Confirmed defect* (text and code disagreed) |
| 7. Stress grid | Unimplemented mechanisms are excluded from every claim; A-4 limited to perfect adherence. The review's condition on early saving is met (§4 below) | No disagreement |
| 8. P7 remedy | Run as specified on paired fine-grid fits. **No method passed the rule I wrote.** v0.2 §9 | See §3, point 3, and §5 |
| 9. β levels and strata | Strata on θ_E3. The core grid has **no** cell in [0.10, 0.15) at look 360, so B01–B04 are needed. r = 1 stays outside every gate | No disagreement. The check the reviewer asked for found a real gap |

**Target-run conditions.**
- Conditioning sets, per-cell budgets, MCSE rule and failure handling were pinned in the manifest
  before any target seed was used.
- The cut-off is 3.883 (0.001 under t(19)) instead of 3 (0.0074, as the review computed).
- The design-null check passed over 3,432 targets.
- Indeterminate targets are scored both ways.

**W run.** Deferred, as decided. The post hoc bound was reproduced: 0.0622 < 0.065. The preregistered
verdict stays "unresolved".

## 3. Critique of review S3

1. **"Family endpoint spanning all domains, exposures and both claim types."** *Ambiguous
   requirement.*
   - The generator has one exposure, and the review does not say how several should be simulated or
     how correlated they should be.
   - Proposed reading: the union bound over exposures with limits a/E and u/E. It holds under any
     dependence, and it needs no multi-exposure generator.
2. **G5: "Conditioning on the pooled number of displays does not make those errors i.i.d."** The
   criticism of the argument is *correct*. The implied conclusion, that the pooled interval must be
   replaced, is only partly right: *legitimate disagreement, narrow.*
   - For equal cell weights, the pooled exact bound is conservative rather than anti-conservative
     under heterogeneity: Var(ΣW) = binomial value − Σ(f_k − u·d_k)².
   - 400 random designs at R = u gave a largest false-pass probability of 0.045.
   - This is a variance argument plus a numerical search, not a finite-sample proof. So an exact test
     is reported next to it, and disagreement means INCONCLUSIVE.
3. **Item 8's remedy sequence.** *Methodological weakness, shared with me.*
   - "If that fails, test a refitted parametric bootstrap" sets no failure criterion and no precision
     for judging failure. My criterion then made failure almost certain (§5).
   - A bootstrap calibration check at 100 datasets and one look would cost 65–105 CPU-minutes and
     could not resolve the differences at issue. A powered check of P3R answers more for less.
4. **Item 9 relied on the size of θ_E3 I reported, and the error was not caught.** *Missed issue; the
   error is mine.*
   - v0.1 said β = 0.10 gives θ_E3 ≈ 0.096. The correct value is about 0.08.
   - The review's checks covered the arithmetic, not this input. A target-value sanity check against
     the attenuation formula would have found it.
5. **The review does not question whether the pilot is worth running at β ≤ 0.20.** *Missed issue,
   and mine first.* On the new projections, usefulness by look 360 is at most about 0.24 in every core
   cell (§4 below).

On everything else there is no substantive disagreement.

## 4. New findings that change the plan

- **Passive usefulness is much lower than v0.1 said [P].**
  - For θ_E3 = 0.16, the projected chance of having shown a correct direction by look 360 is
    0.06–0.23 across the core cells. For 0.30 it is 0.25–0.83.
  - Equivalence statements would need roughly 6–18 years of data at SESOI 0.10.
- **Early saving is in the product workflow [F].**
  - The daily log always opens on the current date and can be saved at any hour, and an earlier day
    cannot be corrected.
  - An informative under-recording sensitivity is therefore required. Cells U01–U04 are specified
    (v0.2 §5.2) and not yet implemented.
- **Associations can point the wrong way [T].** With β = +0.10 and feedback, θ_E3 = −0.04. A correct
  association statement can oppose the structural effect.

## 5. Self-critique of session 4 and of earlier work

1. *Confirmed defect:* rule K1 compared point estimates with fixed limits and made no allowance for
   Monte Carlo error. A calibrated method would fail it with probability about 0.82. The verdict
   stands as written; the replacement is a powered three-zone check.
2. *Confirmed defect:* K2's bias limit (0.1 SE) was about as large as its own Monte Carlo error at 160
   datasets.
3. *Confirmed defect:* the 4a shards were not balanced as the plan claimed, so the wall-clock stop
   removed 10 datasets from C04 and 1 from D01.
4. *Unsupported assumption, removed:* "reliability dominates usefulness" came from P7's SE, at one
   ρ_x, for another coefficient.
5. *Methodological weakness:* the first-look-120 proposal and the flatQ refusal were chosen after
   seeing the same development data. Both need new data before a freeze.
6. *Methodological weakness:* seven target cells ended slightly above the 0.005 MCSE aim (largest
   0.0058), because the size rule extends only once.
7. *Unresolved:* a positive P3R bias in R01 at looks 60 and 120 (+0.058 and +0.048). It is −0.003 at
   look 360. Chance is likely, not shown.
8. The corrections to v0.1 are listed in v0.2 §12.
