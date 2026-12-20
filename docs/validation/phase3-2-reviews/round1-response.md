# Response to independent review — MindIndex PR #17 (Phase 3.2 feasibility report)

**PR:** https://github.com/ichbinsalii/MindIndex/pull/17
**Updated head:** `a9a85642449823b133b58c7f1b30dddb0b440cf6` on `claude/sharp-hawking-73lsex`.
**Previous head:** `84cea91`. Base unchanged: `improve/statistical-engine-phase-3-1` @ `276c719`.
**What changed in this revision:** only `docs/STATISTICAL_ENGINE_PHASE3_2_FEASIBILITY.md` (+385 / −141).
- The coordination board row was claimed and then released, so the board has no net change.
- PROGRESS.md and DECISIONS.md were not touched in this revision.
- The Phase 3.1 report, D-050 and earlier decisions, protocol v2, the validation artefacts and production code are all unchanged.
- No estimator was implemented and no simulation was run. Nothing was merged.

The diff against the base still adds lines only.

## Point-by-point

### 1. BH and dependence (§5.1–5.2) — revised
- **Equality conditions.** Independence and exact uniformity are now stated as **sufficient, not necessary**, conditions for FDR = (m₀/m)·q.
- **Plus-one p-values.** New paragraph: (1 + #)/(1 + B) guarantees super-uniformity only under exchangeability, as in exact permutation tests (Phipson & Smyth, 2010). For W's bootstrap the formula alone establishes nothing, and calibration is an empirical property [M].
- **Correlation and PRDS.** New [D] consequence: positive cross-domain correlation does not establish PRDS or a Simes inequality for W's two-sided bootstrap tests. Sarkar (1998, MTP2) is cited for the Simes inequality.
- **§5.2 conditional.** The "at most q" statement now requires **both** PRDS or a Simes inequality **and** super-uniform p-values. It states that neither is established.
- **Benchmarks.** BY and Holm are retained explicitly as dependence-free benchmarks.

### 2. S5 arithmetic (§6.2.1) — revised
- **"Whatever R is" removed** from the claim register and the text.
- **New finite-R/asymptotic table** at p = T = 0.10:

  | R | 150 | 200 | 1,000 | 5,000 | 20,000 |
  |---|---|---|---|---|---|
  | P(fail) | 0.0256 | 0.0271 | 0.0278 | 0.0262 | 0.0250 |
  | P(pass) | 0.0140 | 0.0168 | 0.0231 | 0.0241 | 0.0240 |

  - For 150 ≤ R ≤ 5,000: fail 0.023–0.038 (maximum at R = 156), pass 0.012–0.026, inconclusive 0.94–0.96.
  - Asymptotically, both fail and pass tend to 1 − Φ(1.96) ≈ 0.025.
  - The earlier "pass unreachable in the limit" was wrong. It is corrected in §5.2 as well.
- **Complete-null restriction.** A new scope paragraph limits the binomial model to complete-null cells, where FDP ∈ {0, 1}, and points mixed-null cells to an FDP treatment (§6.4).
- **Independent cells versus general bounds.** The 1 − ∏(1 − P_i) figures are labelled independent-cell calculations. The general bounds max_i P_i ≤ P(≥ 1) ≤ min(1, Σ P_i) are given.
- **Interpretation.** "Evidence against p ≤ 0.10 at about the 2.5% level" became "at most 0.027 for every p ≤ 0.10", which uses monotonicity in p.
- **v2 verdict.** It is explicitly preserved as final.

### 3. Monte Carlo design (§6.3–6.4) — revised
- **Exact binomial power** is added, and the report now says future Bernoulli endpoints must use it.
  - Your R = 1,508 is reproduced: c = 82, power 0.801.
  - We add that power is non-monotone in R: 1,510 → 0.797 and 1,550 → 0.794.
  - Power stays ≥ 0.80 for every R ≥ 1,625 (checked to 3,000). At 0.90 the first R is 2,073, and power stays above 0.90 from R ≥ 2,188.
  - A protocol should fix an R in the stable region, or report the exact power at its R.
- **Mixed-null FDR.** Its section treats FDR as E[FDP], estimated by the replicate mean, with SE = SD(FDP)/√R and a bounded-mean interval. It is not binomial.
- **§6.3 item 1 rewritten.** For false-positive rates it now uses one-sided upper harm limits with separate power floors; the symmetric equivalence margins are gone. Conservativeness is judged through power.
- **No concealment by pooling.** New per-cell hard screens have a veto: pooling can add calibration evidence but never offset a cell-level harm. The same rule is repeated in §6.4 and §8.

### 4. Refusal and coverage (§6.3–6.5) — revised
- **Wording.** "Refusal-proof" is replaced by "all-generated-dataset denominator".
- **Refusal improves every harm metric.** New text says H1–H3 all improve with refusal, and refuse-all gives H1 = H2 = H3 = 0.
- **Mandatory joint gates** (§6.3 item 4): assessability, conditional calibration, unconditional harm and power. No gate compensates for another. The lexicographic order is kept only for **ranking** qualified candidates.
- **H2 harmonised.** §6.3 now uses the §6.5 definition, H2 = P(A ∧ ¬(I ∧ C)), with interval-computation failures counted as non-covering, as in v2.
- **CC at zero acceptance.** CC is defined only when P(A) > 0. When m = 0 it is reported as undefined, never as 0 or 1. The identity is stated with the P(A) = 0 case.

### 5. Robust estimators (§2–4, §7–8) — revised
- **Influence-function classification corrected.**
  - New paragraph: IF ∝ ψ(r/σ)·M⁻¹x. Redescending ψ bounds the residual direction, but influence in x is unbounded for moderate residuals.
  - The table now marks S, LTS, MM and τ as "yes / **no**".
  - Zero weight for large-residual bad leverage is distinguished from bounded influence.
  - §3.1 adds that a slip whose residual stays below c keeps its full leverage, which is the small-effect case.
- **GM breakdown.** The 1/(p+1) result is stated as an upper bound for monotone GM. Adequacy at 2.5–5% contaminated rows is relabelled **[C]** and assigned to Track B.
- **Mallows GM, Schweppe GM and x-weighted LS** are distinguished in a new table of scores, influence and outcome-outlier protection.
  - P2 is now explicitly x-weighted LS (ψ = identity), not GM. It has breakdown 1/n against outcome outliers.
  - §7 and §7.1 are relabelled to match.
- **Whitening under heteroskedasticity (§2.1).**
  - The model is corrected to u_t = a_t u_{t−1} + r_t σ_t ε_t, matching the code's √(1 − a²) scaling.
  - With σ_t varying it is a working model: gap aggregation of daily variances is unobserved, so the r_t scale is only approximate. Whitened errors stay heteroskedastic, hence HC3 and the wild bootstrap. φ estimators are affected.
  - W's calibration is evidence for its generators only [M].
- **Propagation.** Two-row propagation is labelled [D] **for a fixed φ**. With φ estimated from contaminated data, the effect reaches every row, and its size is [C].
- **Common estimand first.** §3.2 item 6 and a new §8 precondition fix τ_O or τ_C as the common target for every candidate. A method-specific functional may be reported but never substitutes, and any difference counts as bias. The earlier "recompute targets for the MM functional" is withdrawn.
- **Unresolved questions.** A new §4.2 paragraph marks small-sample robust inference and joint dependent-bootstrap validity as unresolved for this setting.

### 6. Identification and attenuation (§2.4–2.5) — revised
- **Scope paragraph.** The −84% is a simplified population calculation: no covariates, no whitening, no φ estimation, no refusal. Its agreement with the adjusted, whitened, selectively accepted pilot estimate is a consistency check, not a reproduction.
- **Impossibility claim narrowed.** Without identifying assumptions or auxiliary information, uniform correction is **not guaranteed** [C]. A known error model, replicate measurements or validation data can restore identification [E, Carroll et al. 2006]. MindIndex examples are given: the known factor-10 mechanism, a second exposure source, and user confirmation.
- **MM improvements** stay [C].

### 7. Evidence labels — revised
- The claim register gains rows for:
  - unbounded influence in x [E];
  - the GM breakdown bound [E, as an upper bound];
  - GM or x-weighted LS adequacy at 2.5–5% [C];
  - fixed-φ versus estimated-φ propagation [D]/[C];
  - joint multipliers with Romano–Wolf for MindIndex [C];
  - the unresolved inference questions [C];
  - the bootstrap p-value and PRDS qualifications [D].
- The S5, attenuation and identification rows are rewritten.
- **DOI caveat.** A note after the register, and in the references header, says Crossref resolution confirms existence and metadata only, not support for a particular claim. The reviewer is asked to spot-check the [E] claims the recommendation depends on.

### 8. Research direction (§8) — revised
- **Order kept.** Track A before Track B. The Track A list is updated to match items 3–4: harm limits, power floors, joint gates, FDP-based FDR, exact power and per-cell vetoes.
- **Track B** now compares MM (or τ), GM and x-weighted LS against the common target, under both fixed-φ and estimated-φ propagation.
- **Budget and stopping criteria** (proposed; the owner sets the final values) [C].
  - Budget per track: one deliverable and at most two independent-review rounds.
  - No code or simulation in either track. Any pilot needs separate approval and a fixed compute budget.
  - Stop and recommend P5 if:
    - Track A's sizes exceed the compute budget;
    - no candidate keeps the maximum bias acceptable at n ≤ 60;
    - no credible small-sample inference approach exists;
    - review rounds are exhausted.
- **P5** is stated as a legitimate outcome, not a failure. Entry-time confirmation (P4) stays a separate product decision.

## Literature
- **Phipson & Smyth (2010), 10.2202/1544-6115.1585.** Added. Crossref confirms it.
- **Sarkar (1998).** Added, but **the DOI given in the review (10.1214/aos/1030563995) does not resolve in Crossref (HTTP 404).** Crossref's bibliographic search gives Sarkar, S. K. (1998), "Some probability inequalities for ordered MTP2 random variables: a proof of the Simes conjecture", *Annals of Statistics* 26(2), 494–504, **10.1214/aos/1028144846**. The report cites that DOI. Please confirm it is the paper you intended.

## Verification
- **Arithmetic.** All new numbers were recomputed with exact binomial arithmetic, without simulation:
  - the finite-R fail and pass ranges over R = 150–5,000;
  - the inconclusive range;
  - exact power and its stability thresholds.
- **Checks.** `npm run check` passes: 84 suites, 1,457 tests.

## Requested re-review
Please re-review head `a9a8564`, focusing on:
1. §3: the influence-function table and the Mallows, Schweppe and x-weighted LS distinction.
2. §6.2.1 and §6.4: the finite-R and asymptotic S5 characterisation, exact power, and the FDP treatment.
3. §6.3 item 4 and §6.5: the joint gates and the H2/CC harmonisation.
4. §2.1 and §2.3: the whitening model under heteroskedasticity, and propagation with an estimated φ.
5. §8: the common-estimand precondition, budget and stopping criteria.

This revision does not request authorisation for implementation, simulation, protocol changes, confirmation runs or merges.
