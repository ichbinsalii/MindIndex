# Statistical engine, Phase 3.2: research-only feasibility study

**Status.** Research only. This document is a literature review and a desk analysis. No engine was
implemented and no simulation was run for it. Protocol v2 is unchanged, and no confirmation was
started. PR #16 is not merged, and production is unchanged: associations, scores,
`SCORING_VERSION`, schema, assessment timing, demo and screens.

**Owner decision (2026-12-20).**
- The negative Phase 3.1 result is accepted as final under protocol v2. Its evidence is preserved
  unchanged: `docs/STATISTICAL_INFERENCE_VALIDATION_3_1.md`, D-050, `validation-runs/p3v2/` and
  `docs/validation/p3v2-*.json`.
- Phase 3.2 is authorised as a feasibility study only.
- Implementation needs independent review and explicit owner approval.

**Evidence labels used throughout.**

| Label | Meaning |
|---|---|
| **[E]** | Established: a theorem or a result in peer-reviewed literature, cited with DOI. Applies under that paper's assumptions. |
| **[M]** | MindIndex evidence: from this project's own pre-registered pilots (Phases 2–3.1). Applies to those generators only. |
| **[D]** | Derived here: deterministic arithmetic or a short analytic argument in this document. It is not peer-reviewed and not simulated. |
| **[C]** | Conjecture: a methodological proposal or an extrapolation beyond the cited assumptions. It needs proof or simulation before anyone relies on it. |

Every DOI below was resolved in the Crossref API on 2026-12-20. Books without a DOI are not cited.

---

## 1. What the negative evidence says, and what Phase 3.2 must answer

The pre-registered pilots isolate four separate problems **[M]**:

| # | Problem | Where it showed | Status after v2 |
|---|---|---|---|
| F1 | Inference under exposure-dependent noise together with AR(1) errors | v1 C2: R-hetero null rejection 0.164 [0.107, 0.242] | W gave 0.040–0.087 on three heteroskedastic generators. Not proven in general. |
| F2 | One bad high-leverage entry produces a confident false finding | v1: DFBETAS refusal let 22–48% through, then 81–97% rejection | W's leverage and validity refusals gave 0–4% spurious findings |
| F3 | **Distributed contamination**: several plausible-looking entry errors attenuate the accepted estimates | v2 R-error-multi: bias −84% against τ_C, coverage 0.096, m = 94 | **Open.** No verdict covered it, because m < 100. |
| F4 | **The validation criteria themselves**: an unreachable pass, uncorrected multiplicity across cells, and refusal-heavy cells escaping the conditional rules | v2 S5 fail at BH FDR 0.145. 72% of the Tier P verdicts were inconclusive. | **Open.** This is a design defect of the protocol, not of any method. |

**The questions for this study:**
- Is there a method class that addresses F3 without losing F1 and F2?
- Can the validation framework be repaired (F4), so that any future candidate can be judged
  fairly?
- Is either feasible on 30–365 daily observations with gaps, MCAR and informative missingness, four
  domains, about six regression columns, and deterministic, on-device JavaScript computation?

---

## 2. Mathematical framing

### 2.1 Model

For one domain, with day index t and calendar gap Δ_t:

y_t = x_tᵀβ + u_t,  u_t = a_t u_{t−1} + σ_t ε_t,  a_t = φ^{Δ_t}.

- The regression columns are intercept, trend, exposure (previous-day video) and the M1 covariates,
  so p ≈ 6. The AR(1) form with gaps is the exact calendar formulation **[E]** (Jones, 1980).
- σ_t may depend on the exposure. This is the heteroskedasticity of F1.
- The exposure coefficient β_X is the target.
- **Whitening.** Calendar Prais–Winsten whitening gives ỹ_t = (y_t − a_t y_{t−1})/r_t with
  r_t = √(1 − a_t²) for the gap-adjusted innovation scale, and likewise x̃_t.

### 2.2 Three contamination models, which call for different defences

1. **Casewise (Tukey–Huber) ε-contamination.** A fraction ε of whole rows comes from an arbitrary
   distribution. The breakdown point and the influence function are defined for this model **[E]**
   (Hampel, 1974; Huber, 1964).
2. **Cellwise contamination.** Each cell is contaminated independently. With p contaminated-prone
   cells, the share of rows that stay clean is (1 − ε)^p, so casewise high-breakdown estimators can
   break down even at small ε **[E]** (Alqallaf, Van Aelst, Yohai & Zamar, 2009). MindIndex's entry
   errors are cellwise: they hit the exposure cell, not the outcome.
3. **Errors in the regressor.** These are measurement errors in X. Under classical additive error,
   least squares is attenuated by the reliability ratio **[E]** (Carroll, Ruppert, Stefanski &
   Crainiceanu, 2006).

### 2.3 Whitening spreads one bad cell over two rows

x̃_t = (x_t − a_t x_{t−1})/r_t, so one erroneous x_j contaminates the whitened rows j and j + 1
(**[D]**, by construction).
- k isolated errors therefore contaminate up to 2k whitened rows.
- A related property is known for time series: additive outliers propagate through
  autoregressive filtering. Robust ARMA estimators must therefore bound their influence through the
  filter, not only through the residual **[E]** (Martin & Yohai, 1986; Bustos & Yohai, 1986; Muler,
  Peña & Yohai, 2009).
- **Consequence [D]:** a robust regression applied after naive whitening faces a contamination
  fraction of about 2k/n rather than k/n. The estimate of φ is contaminated too, unless it is itself
  robust.

### 2.4 Why the v2 leverage bound misses distributed slips: attenuation and masking [D]

Let the true exposure have mean μ ≈ 45 and SD s ≈ 30.8 minutes. These are the generator's
parameters (`tests/helpers/multivariableSim.ts`, x = max(0, 45 + 30·x̃)). A decimal slip records
10x, so the error is d_j = 9x_j on k random days.

**The slope ratio.** Ignoring the nuisance columns and whitening, the large-n least-squares slope
ratio is:

b/β ≈ (Var x + Cov(d, x)) / (Var x + 2Cov(d, x) + Var d),

with Var d ≈ (k/n)·81·E[x²] − ((k/n)·9μ)² and Cov(d, x) ≈ (k/n)·9·Var x.

**Partial leverage of a typical slip.** λ ≈ (9μ)² / (n·Var x*), where x* = x + d is the recorded
exposure.

| n | k | Slope ratio b/β | Bias | Typical slip λ | Refused by λ > 0.5? |
|---|---|---|---|---|---|
| 60 | 3 | 0.10 | −90% | 0.20 | no |
| 120 | 1 | 0.33 | −67% | 0.44 | borderline (larger slips yes) |
| 120 | 3 | 0.16 | −84% | 0.19 | **no** |
| 365 | 1 | 0.59 | −41% | 0.27 | no |
| 365 | 3 | 0.33 | −67% | 0.15 | no |

**What the table shows:**
- **Attenuation.** Three slips at n = 120 attenuate the slope by about 84%. That matches the pilot's
  −84% in R-error-multi **[M]**.
  - In R-error-slip (k = 1), the pilot's accepted datasets show −25% rather than −67%. The leverage
    refusal removes the larger slips, so the accepted datasets carry the milder ones (55% were
    refused) **[M]**.
- **Masking.** With three slips, each carries only about 1/3 of the adjusted exposure variation, so
  no single day exceeds λ > 0.5. Single-case diagnostics are known to fail this way when several
  outliers are present **[E]** (Hadi & Simonoff, 1993; Rousseeuw & van Zomeren, 1990).
- **Scaling with n.** At n = 365, one slip has λ ≈ 0.27 and is not refused. This matches
  R-influential at 365 d, where 37% of datasets were accepted **[M]**.

### 2.5 An identification limit for small effects [D/C]

**Where the information is.** On a slipped day the outcome follows the true exposure. Relative to
the true line, its residual is about β·(9x_j)/30 outcome-SD units, where β is in SD units per 30
minutes.
- At β = 0.3 and x_j = 45, that is about −4σ, so the day is clearly discordant.
- At β = 0.1 it is about −1.35σ, which is indistinguishable from noise.

**The limit.**
- From the exposure alone, a slipped day (450 minutes) is indistinguishable from a legitimate
  high-exposure day: D-041 allows up to 720 minutes. Only the outcome carries the information.
- So no estimator can remove slip-induced attenuation uniformly over β. When the effect is small,
  the slipped days cannot be detected, and the relative attenuation persists.
- This is a heuristic power argument. It is not a formal minimax bound, and that is why it is
  labelled [C].
- **Consequence.** Any robust estimator protects the estimate mainly when the effect is large. For
  small effects, only better data can help, for example entry-time confirmation of unusual values
  (Section 7, P4).

---

## 3. Robust estimators: a mathematical comparison

The breakdown point is casewise. The efficiency is asymptotic relative efficiency at the Gaussian
linear model.

| Estimator | Bounded influence in residual / in x | Breakdown | Gaussian efficiency | Notes for MindIndex | Refs |
|---|---|---|---|---|---|
| OLS / GLS (status quo W) | no / no | 1/n | 100% | F2 and F3 vulnerable without refusals | [E] |
| **Huber M** | yes / **no** | 1/n (to bad leverage points) | about 95% (c = 1.345) | Protects against outcome outliers only. Slips are leverage points, so it does not address F3. | Huber 1964, 1973 [E] |
| **GM (Mallows, Schweppe)** | yes / yes (x-weights) | ≤ 1/(p+1) (≈ 14% at p = 6) | tunable, below M | The weights depend on x only: outcome-independent like the v2 bound, but continuous. It also down-weights legitimate high days. | Simpson, Ruppert & Carroll 1992; Maronna et al. 2018 [E] |
| LMS / LTS | yes / yes | 50% | low (LMS rate n^{−1/3}; LTS ≈ 7%) | Only useful as a starting point | Rousseeuw 1984; Rousseeuw & Van Driessen 2006 [E] |
| S-estimator | yes / yes | 50% | ≈ 28.7% at 50% breakdown (bisquare) | Starting point for MM | Rousseeuw & Yohai 1984; Salibian-Barrera & Yohai 2006 [E] |
| **MM** | yes / yes (via residual scale) | 50% | tunable, typically 85–95% | Down-weights bad leverage points and keeps good ones, such as legitimate high days that follow the line | Yohai 1987; Maronna et al. 2018 [E] |
| τ-estimator | yes / yes | 50% | tunable, high | Similar trade-off to MM, heavier to compute | Yohai & Zamar 1988 [E] |
| Rank-based (Jaeckel R, Theil–Sen) | yes / **no** | Theil–Sen ≈ 29% (simple regression) | high | Robust to outcome outliers but not to x-leverage. The multiple-regression forms are awkward. | Jaeckel 1972; Sen 1968 [E] |
| Cellwise three-step (filter, GSE, S/MM) | yes / cellwise | designed for cellwise contamination | high | Assumes roughly elliptical X. MindIndex X has a trend and a binary weekend column. | Leung, Zhang & Zamar 2016; Alqallaf et al. 2009 [E] |
| Shooting S | yes / cellwise | cellwise | moderate | Coordinate-wise; intended for many predictors | Öllerer, Alfons & Croux 2015 [E] |
| Outlier detection with impulse indicators | detection, then OLS | depends on the cutoff | high under the null | The false-detection rate ("gauge") has asymptotic theory. Inference after detection is inference after selection. | Johansen & Nielsen 2016; Chen & Liu 1993; Fox 1972 [E] |

### 3.1 Which classes address F3

- **Huber M and rank-based methods** cannot, by construction: their influence is unbounded in x
  **[E]**.
- **GM (Mallows)** bounds the influence in x.
  - **Mechanism.** It works without the outcome, so it treats a slip and a legitimate high day
    alike. A slip at 10x lies far from the bulk and receives a small weight, which reduces the
    attenuation. A legitimate +120 to +300-minute day receives a reduced weight as well, which costs
    power in R-highexp-type data **[D/C]**.
  - **Breakdown.** Its breakdown is at most 1/(p+1) **[E]**. That is enough for 3 slips in 120 days
    (2.5%, or up to 5% after whitening per §2.3).
- **MM** is the only class here that rejects bad leverage points and keeps good ones.
  - **What its weights use.** It uses the outcome residual, so its protection follows §2.5: strong
    when β·Δx/σ is large, weak when β is small **[D/C]**.
  - **Example.** With the bisquare at c = 4.685 (95% efficiency), a −4σ slip gets weight
    (1 − (4/4.685)²)² ≈ 0.07. At c = 3.44 (85% efficiency) the weight is 0 **[D]**.
  - **Attenuation.** Under β = 0.3 at n = 120, MM would remove most of the −84% attenuation. This is
    the bisquare arithmetic applied to §2.4, not a simulation **[C]**.
- **Cellwise filters** detect outlying exposure cells against the user's own robust scale.
  - **Mechanism.** They are outcome-independent. Without the outcome they cannot separate slips from
    legitimate high days (§2.5).
  - **Risk.** Setting flagged cells to missing deletes data, which the owner's rules forbid unless it
    is visible and reversible **[C]**.

### 3.2 Known caveats of MM that matter at 30–365 days [E unless marked]

1. **Small-sample inference.**
   - The asymptotic sandwich standard errors of MM are anticonservative in small samples.
   - Koller & Stahel (2011) propose a design-adaptive scale and a corrected covariance ("KS2011"),
     which improve Wald-type inference in small samples.
   - Whether they suffice at the smallest MindIndex windows is not established **[C]**.
   - For MindIndex, n/p is about 5 at 30 days and 20 at 120 days.
2. **Singular subsamples with binary covariates.**
   - S-estimation draws p-point subsamples. With a weekend indicator, many subsamples are singular.
   - Koller & Stahel (2016) give nonsingular subsampling for categorical predictors.
3. **Non-convexity.**
   - S and MM need random subsampling and local refinement. Results depend on the subsampling seeds
     and on the starting point.
   - Determinism is achievable by passing seeds in, which the `src/core` rules require.
   - The global optimum is not guaranteed (Salibian-Barrera & Yohai, 2006).
4. **Bias–efficiency trade-off.**
   - Higher Gaussian efficiency (c = 4.685) means a larger maximum bias under contamination than
     lower efficiency (c = 3.44).
   - A pre-specified compromise is needed (Maronna et al., 2018).
5. **Robust estimation of φ.**
   - If φ is estimated from least-squares residuals, it inherits the contamination.
   - **Established options:** a highly robust autocovariance (Ma & Genton, 2000); robust ARMA
     estimators (Bustos & Yohai, 1986; Muler, Peña & Yohai, 2009); joint robust estimation of the
     regression and the AR errors (Sinha, Field & Smith, 2003, for nonlinear regression; Rosadi &
     Filzmoser, 2016, for a robust second-order least squares).
   - **Not established:** none of these covers calendar gaps with φ^Δ, or n as small as 30. Their
     use here is **[C]**.
6. **The MM slope can target a different quantity.**
   - **Established:** with errors independent of x, MM and least squares estimate the same slope.
     The intercept absorbs any asymmetry (Maronna et al., 2018).
   - **What could change:** when the error distribution changes with x (heteroskedastic) and is
     asymmetric, the MM slope and the least-squares projection can differ.
   - **Consequence [D/C]:** the τ_O targets of `docs/validation/p3v2-targets.json` are least-squares
     targets, so validating an MM pipeline needs targets recomputed for the MM functional. The
     difference from the least-squares targets would be reported as part of the estimand.
7. **Casewise versus cellwise.** MM's 50% breakdown is casewise. Under cellwise contamination in a
   few columns, casewise estimators can lose robustness (Alqallaf et al., 2009). With one
   contaminated column (exposure) this is not a binding limit **[D]**, but whitening (§2.3) doubles
   the affected rows.

---

## 4. Inference under autocorrelation and heteroskedasticity together

### 4.1 Building blocks [E]

- **HC covariance:**
  - White (1980);
  - HC2 and HC3 (MacKinnon & White, 1985);
  - HC4 (Cribari-Neto, 2004);
  - the downward bias at high leverage (Chesher & Jewitt, 1987);
  - a robustified HC estimator (Furno, 1997).
- **HAC covariance:**
  - Newey & West (1987); Andrews (1991);
  - fixed-b asymptotics (Kiefer & Vogelsang, 2005);
  - practice recommendations (Lazarus, Lewis, Stock & Watson, 2018);
  - strongly autocorrelated series (Müller, 2014).
  - **[M]** MindIndex Phase 2: fixed-b HAC did not meet its targets at φ = 0.6 with short series.
- **Wild and dependent bootstraps:**
  - the wild bootstrap (Liu, 1988; Mammen, 1993; Davidson & Flachaire, 2008), and wild versus pairs
    bootstrap under heteroskedasticity (Flachaire, 2005);
  - the dependent wild bootstrap (Shao, 2010);
  - block and stationary bootstraps (Künsch, 1989; Politis & Romano, 1994; Lahiri, 2003);
  - autoregressions with conditional heteroskedasticity (Gonçalves & Kilian, 2004).
- **Weighted least squares plus HC** (Romano & Wolf, 2017): efficiency under heteroskedasticity with
  valid inference.
- **Bootstraps for robust estimators:**
  - the fast and robust bootstrap (FRB), which avoids refitting the MM estimator in every replicate
    (Salibian-Barrera & Zamar, 2002; Salibian-Barrera, Van Aelst & Willems, 2008). Both are
    developed for independent observations.
  - **Score or estimating-function bootstraps:** they perturb the score contributions with
    multipliers and solve a linearised equation instead of refitting (Hu & Zidek, 1995; Hu &
    Kalbfleisch, 2000; Kline & Santos, 2012). They are valid under heteroskedasticity of unknown form
    for independent data.

### 4.2 What is established for the MindIndex combination, and what is not

| Component combination | Status |
|---|---|
| Gap-aware GLS whitening + HC3 + restricted wild bootstrap with φ re-estimated (W) | **[M]**: passed the pooled Tier P measures, no Tier R fail. Its theory is approximate, because whitening uses an estimated φ. |
| MM on independent data + KS2011 covariance | **[E]** for independent, symmetric errors |
| MM + FRB | **[E]** for independent data. Validity under AR errors with gaps is **[C]**. |
| MM + score wild bootstrap (multipliers on ψ(r̃_t/σ̂)·x̃_t) | **[E]** for independent heteroskedastic data (Kline & Santos, 2012). On whitened residuals with estimated φ it is **[C]**. |
| MM + dependent-wild multipliers on unwhitened scores | **[C]**: combines Shao (2010) with score bootstraps. No result covers bounded-ψ estimators with gaps. |
| Robust φ (Ma–Genton type) with calendar gaps | **[C]** |

### 4.3 Score bootstrap for an MM estimate [D for the algebra, C for validity]

**The estimate.** The MM estimate solves Σ_t ψ(r̃_t/σ̂)·x̃_t = 0 with a fixed S-scale σ̂.

**A one-step linear replicate:**

β* = β̂ + Â⁻¹ Σ_t v_t·ψ(r̃_t/σ̂)·x̃_t,  with Â = σ̂⁻¹ Σ_t ψ′(r̃_t/σ̂)·x̃_t x̃_tᵀ,

where v_t are Rademacher multipliers.
- **Restricted test.** Use the residuals and ψ of the fit under β_X = 0.
- **Studentization.** Use the sandwich Â⁻¹ B̂ Â⁻¹ with B̂ = Σ ψ²·x̃ x̃ᵀ. This is HC-type, and the
  KS2011 corrections apply.

**Cost.** O(B·n·p) per dataset, with no refit **[D]**.

**What it leaves out.** It ignores the uncertainty in φ and in σ̂.
- **[M]** In Phase 2.1, re-estimating φ inside the bootstrap was part of the qualifying design (C2).
- Dropping it is therefore a substantive change. It would need its own validation **[C]**.

---

## 5. FDR control for four dependent domain tests

### 5.1 Established facts [E]

- **Independence.** BH at level q gives FDR = π₀·q **exactly**, where π₀ is the share of true nulls
  (Benjamini & Hochberg, 1995; Benjamini & Yekutieli, 2001). Under a complete null (π₀ = 1), FDR =
  FWER = q.
- **PRDS.** Under positive regression dependence on the true nulls, FDR ≤ π₀·q (Benjamini &
  Yekutieli, 2001; Sarkar, 2002). Blanchard & Roquain (2008) give two simple sufficient conditions.
- **Two-sided tests.** Two-sided tests of positively correlated Gaussian statistics are not PRDS in
  general. Yekutieli (2008) gives conditions under which BH still controls FDR.
- **Arbitrary dependence.**
  - BY divides the BH thresholds by Σ_{i≤m} 1/i, which is 2.083 for m = 4.
  - Guo & Rao (2008) show that, for step-up procedures under arbitrary dependence, such a correction
    factor cannot be substantially improved.
- **Resampling-based control** uses the joint dependence of the tests: stepdown FWER (Romano & Wolf,
  2005) and FDR (Romano, Shaikh & Wolf, 2008).
- **Adaptive procedures** estimate π₀ (Storey, 2002; Benjamini, Krieger & Yekutieli, 2006). Efron
  (2007) discusses correlation in large-scale testing. Both settings assume many hypotheses.

### 5.2 Consequences for MindIndex [D]

1. **Complete nulls.** BH FDR equals q exactly, so FDR ≈ q is the **correct** behaviour of a
   calibrated method, not a failure. A validation rule that requires the upper Monte Carlo bound to
   be ≤ q can never be passed by a calibrated method. A rule that fails when the lower bound exceeds
   q fails a calibrated method about 2.7% of the time per cell, at any R (Section 6).
2. **Adaptive procedures are not useful at m = 4**: estimating π₀ from four p-values is unstable
   **[C]**.
3. **FWER versus FDR at m = 4.** The difference is small.
   - Holm's stepdown thresholds are q/4, q/3, q/2, q. BH's are q/4, q/2, 3q/4, q. They share the
     first step.
   - Stepdown FWER control could replace FDR control with little loss of power. Whether it does is
     an empirical question **[C]**.
   - Holm (1979) has no DOI and is not cited. Romano & Wolf (2005) cover stepdown procedures.
4. **Joint multipliers.** All four domains share the same days. A joint wild or score bootstrap that
   uses **the same multipliers v_t for every domain** preserves the cross-domain dependence. That
   enables a Romano–Wolf maxT stepdown, which needs no PRDS assumption.
   - That is established for the bootstrap framework of Romano & Wolf (2005).
   - Its application to MM scores with AR errors is **[C]**.
5. **BY stays the conservative benchmark.** **[M]** In the v2 pilot, BY kept FDR ≤ 0.080 in every
   W:M1 family, at a loss of about 10 points of power for the non-null domains.

---

## 6. Simulation validation criteria aware of multiplicity

### 6.1 Established practice [E]

- **Planning:**
  - ADEMP planning, Monte Carlo SEs and reporting (Morris, White & Crowther, 2019);
  - the design of simulation studies (Burton et al., 2006);
  - Monte Carlo error (Koehler, Brown & Haneuse, 2009);
  - binomial intervals (Brown, Cai & DasGupta, 2001; Wilson, 1927).
- **Neutrality and selective reporting:**
  - neutral comparison studies (Boulesteix, Lauer & Eugster, 2013);
  - questionable research practices that let any method look superior (Pawel, Kook & Reeve, 2024);
  - a pre-registration template (Siepe et al., 2024).
- **Equivalence testing:** two one-sided tests, with a margin around the target (Schuirmann, 1987).

### 6.2 Defects of the v1/v2 verdict rules [D]

**Pass is nearly unreachable at R = 200.**
- For a calibrated unit (true rejection 0.05), the pass condition is Wilson U ≤ 0.065.
- At R = 200 it holds with probability 0.12, and at R = 2,000 with probability 0.81 (exact binomial
  computation).

**False fails occur at a fixed rate when the truth equals the bound.**
- The rule "fail if L > T" fails a unit whose true rate equals T with probability:

  | T | R | Per-cell false-fail rate |
  |---|---|---|
  | 0.10 | 200 | 0.027 |
  | 0.10 | 1,000 | 0.028 |
  | 0.065 | 200 | 0.037 |

- More replications do not remove this.
- Over K cells, with independent cells and every truth equal to the bound, the chance of at least
  one false fail at T = 0.10 is:

  | K | 13 | 21 | 39 | 100 |
  |---|---|---|---|---|
  | P(≥ 1 false fail) | 0.30 | 0.44 | 0.66 | 0.94 |

- For S5 in complete nulls the true rate equals the bound exactly (§5.2), so S5 is close to a coin
  flip over the grid.

**Conditional verdicts needed m ≥ 100.** So when a method refused most of a cell's datasets, the
estimates it did accept escaped judgement. This is how F3 went unjudged.

**The same generators served development and evaluation.** That invites unintended tuning
(Boulesteix et al., 2013; Pawel et al., 2024) **[E]**.

### 6.3 Proposed criteria for any future protocol [C]

1. **Equivalence margins, not bounds placed at the target.**
   - For each measure, set a target θ₀ and a pre-specified margin δ.
   - Declare a pass when the one-sided Monte Carlo test rejects |θ − θ₀| ≥ δ.
   - Choose R per cell from the power needed (§6.4).
   - For a complete-null family, state the target as FWER = q, with a tolerance on both sides.
2. **Control false-fail claims across cells.**
   - Run the per-cell "gross failure" screens at a Bonferroni or Holm level across cells, for
     example a family-wise 5% false-fail rate.
   - Make the primary qualification rest on **pooled** measures with adequate power.
3. **Unconditional harm metrics.** They are refusal-proof and need no m ≥ 100:
   - H1 = P(accepted ∧ a true null is rejected): the current unconditional false alarm.
   - H2 = P(accepted ∧ the CI excludes τ): unconditional non-coverage.
   - H3 = P(accepted ∧ |β̂ − τ| > Δ): unconditional estimation harm, with Δ pre-specified on the
     effect scale.
   - **What this would have caught.** In the v2 pilot, R-error-multi gives H2 = (94/150) × (1 −
     0.096) ≈ 0.57 **[M, computed post hoc from pilot rows; not a verdict]**. A bound on H2 would
     have caught F3.
4. **Assessability and power floors** per tier, so that a method cannot qualify by refusing (Chow,
   1970, on the reject trade-off) **[E]**.
5. **Selection effects stated explicitly.** Refusal rules that depend on the outcome make
   conditional inference selective (Leeb & Pötscher, 2005; Berk et al., 2013) **[E]**. Every rule
   should be classed as outcome-independent or outcome-dependent, and the outcome-dependent ones
   judged on the unconditional metrics.
6. **Held-out generators.**
   - Split the scenario library into a development set and a sealed evaluation set.
   - The sealed set should include contamination and dependence forms not used in development: for
     example a different slip size, transposed digits, duplicated days, regime changes, and
     missingness that depends on the exposure.
   - Seal it before any method work (Siepe et al., 2024) **[E for the principle]**.
7. **A lexicographic decision rule, not a weighted score.** Ordered tiers are easier to pre-register
   and harder to game:
   1. harm metrics;
   2. pooled calibration;
   3. assessability;
   4. power.

### 6.4 Monte Carlo sizes for the equivalence-type rules [D]

These are normal approximations for a one-sided Monte Carlo test at 5%. The true rejection rate is
0.05; for coverage the true value is 0.95, which gives the same numbers.

| Margin (rejection ≤ / coverage ≥) | R per unit, power 0.80 | R per unit, power 0.90 |
|---|---|---|
| 0.060 / 0.940 | 3,295 | 4,488 |
| 0.065 / 0.935 | 1,541 | 2,084 |
| 0.070 / 0.930 | 909 | 1,221 |
| 0.075 / 0.925 | 608 | 812 |
| Complete-null FWER ≤ 0.12 (true 0.10) | 1,548 | 2,111 |
| Complete-null FWER ≤ 0.13 | 721 | 977 |

- **Implication.** Per-cell passes at the v1/v2 tolerances need about 1,500–2,100 replications per
  cell, against 150–200 now.
- **A feasible design [C]:**
  - Per-unit gross-failure screens at R ≈ 300–600 with wider margins, corrected for multiplicity.
  - Pooled primary criteria that reach their power through pooling over cells.

---

## 7. Candidate research directions

| Id | Pipeline | Addresses | Main risk | Status |
|---|---|---|---|---|
| P0 | W (v2) as is | F1, F2 | F3 open. It failed S5 under the old criteria. | **[M]** negative under v2 (final) |
| **P1** | Robust φ (Ma–Genton type with gaps) → gap-aware whitening → MM (S start, bisquare, nonsingular subsampling) → KS2011 sandwich → restricted score wild bootstrap with joint multipliers → Romano–Wolf stepdown or BH plus BY | F1, F2, F3 (large effects) | Whitening propagation; theory for φ estimated with gaps; protection only for large effects (§2.5); non-convexity | **[C]** |
| P2 | Mallows-type x-weights on the partial leverage of the exposure (weighted least squares, ψ = identity; a GM variant without residual down-weighting) on whitened data + HC3 + wild bootstrap (the v2 machinery) | F2, part of F3 | Down-weights legitimate high days (power); breakdown ≤ 1/(p+1) | **[C]**, convex and deterministic |
| P3 | A pre-specified univariate robust screen of exposure cells. Flagged days are shown to the user and confirmed or corrected, never deleted silently. Then W. | F3, through better data | Cannot separate slips from legitimate days without user input. Product and UX scope. | **[C]** |
| P4 | Product-side entry validation (confirmation prompt for values far above the user's own robust range) | F3 at the source, including small effects | Outside the statistical engine; needs owner and design approval | out of Phase 3 scope |
| P5 | Close Phase 3. Keep the exploratory associations descriptive, with the known limits documented. | – | Leaves F1–F3 unresolved for inference | always available |

### 7.1 Assumptions, limitations and costs

| | P1 (MM pipeline) | P2 (GM pipeline) |
|---|---|---|
| Key assumptions | Errors independent of x, or symmetric, so that MM's slope equals the least-squares projection **[E]**; otherwise an MM-specific estimand is needed (§3.2 item 6). Robust φ is consistent under gaps **[C]**. The score bootstrap is valid after whitening **[C]**. | A correctly specified linear mean. Then any fixed x-weights give a consistent slope, and errors may be asymmetric and heteroskedastic **[E]**. Under misspecification, the weighted projection differs from τ_O. Validity of HC with these weights is **[E for WLS + HC; C for this weighting]**. |
| Contamination handled | Bad leverage points up to about 25–50% casewise, and cellwise in one column; large effects only (§2.5) | Exposure outliers regardless of outcome, up to about 14% |
| Legitimate high days | Kept when they follow the line | Down-weighted, so power is lost |
| Small-n behaviour (30–60 d) | Uncertain: n/p ≈ 5–10. KS2011 needed; subsampling with a binary column. | Close to the v2 W behaviour **[M for W]** |
| Missing data | Complete-case under MCAR. Gaps through φ^Δ. Informative missingness is not addressed by any estimator in this study (Rubin, 1976; Little & Rubin, 2019) **[E]**. | same |
| Determinism | Needs seeded subsampling. The results depend on the seeds. | Fully deterministic apart from the bootstrap seeds |
| Compute per model × domain **(forecast, not measured)** | One S + MM fit ≈ 100× a GLS fit. The score bootstrap is O(B·n·p), so the total is probably below W's current 4–13 s **if φ is not re-estimated per replicate**. With φ re-estimated on the 178-point grid by refitting MM, the cost would be minutes per dataset, which is infeasible on a phone. | About W's current cost **[M: W 4–13 s per dataset across the grid, Node, one core]** |
| Code complexity | High: S-start, MM IRLS, robust φ, score bootstrap | Low: a weighting step on top of the existing W |

Both pipelines inherit the Tier E limits: unmeasured confounding, mediators and measurement error
in a covariate. Those are properties of the observational target, not of the estimator **[M]**.

### 7.2 Comparison with the owner's constraints

| Constraint | P1 | P2 | P3 / P4 |
|---|---|---|---|
| 30–365-day windows | weakest at 30–60 d | acceptable | independent of n |
| On-device JS, deterministic | feasible with seeded subsampling; cost depends on the φ handling | feasible | feasible |
| No silent deletion | yes (down-weighting, reported) | yes | yes only with user confirmation |
| No arbitrary cutoffs | the tuning constant c is pre-specified (efficiency-based) | the weight function needs a pre-specified scale | the screen needs a pre-specified robust range |
| No tuning against the scenarios | needs held-out generators (§6.3) | same | same |

---

## 8. Recommended research direction

**The recommendation has two tracks, in order. Neither includes implementation without approval.**

**Track A: repair the validation framework first (F4). This is methodology only, with no engine
work.**
- Write a protocol-v3 *criteria* draft with:
  - equivalence margins;
  - cross-cell multiplicity control;
  - the unconditional harm metrics H1–H3;
  - assessability and power floors;
  - a sealed held-out generator set;
  - a lexicographic decision rule;
  - Monte Carlo sizes derived from §6.4, and a compute budget.
- **Why first.** It is a precondition for judging any method fairly. Under the v2 rules even a
  perfectly calibrated method fails S5 often (§6.2). It also costs no simulation to design.

**Track B: a desk-level comparison of P1 and P2, before any code.**
- **Deliverables:**
  - the influence functions and maximum-bias curves of MM and GM under one-column cellwise
    contamination with AR(1) whitening propagation (§2.3), at n ∈ {30, 60, 120, 365} and p ≈ 6;
  - the asymptotic efficiency at the Gaussian AR(1) model;
  - a written argument for or against dropping φ re-estimation from the bootstrap (§4.3).
- **Where to start [C].** MM (P1) is the more promising class for F3 when effects are large. GM (P2)
  is the safer, cheaper, convex fallback. The §2.5 limit means neither solves F3 for small effects.

**Separately, for the owner, outside Phase 3:** P4 (entry-time confirmation of unusual values) is
the only lever this review found that addresses small-effect attenuation at the source. It is a
product and design decision.

### 8.1 What would change this recommendation

| Finding | Change |
|---|---|
| Track B shows that MM's maximum bias under two-row whitening propagation at n ≤ 60 exceeds that of GM at matched Gaussian efficiency | Prefer P2 |
| Robust φ with gaps cannot be made consistent, or φ re-estimation proves necessary for calibration at small n (as Phase 2.1 suggests **[M]**) and stays too costly with MM | Drop P1 |
| Track A's Monte Carlo sizes make even a pooled pilot exceed the 12-hour budget on 4 cores | Reduce the scope of the scenarios before any method work, or choose P5 |
| The owner adopts P4 | The statistical case for P1 weakens, because the main F3 driver is handled at the source; P2 or P5 may suffice |

### 8.2 Explicitly not done

- No new engine.
- No simulation for this report. Every number labelled [D] is deterministic arithmetic, and every
  [M] number comes from existing pilots.
- No change to protocol v2. No confirmation run. No merge of PR #16. No production change.
- All negative evidence from v1 and v2 is preserved.

---

## References (DOIs resolved in Crossref on 2026-12-20)

**Robust regression and contamination**
- Alqallaf, F., Van Aelst, S., Yohai, V. J., & Zamar, R. H. (2009). Propagation of outliers in multivariate data. *Annals of Statistics*, 37(1), 311–331. https://doi.org/10.1214/07-AOS588
- Carroll, R. J., Ruppert, D., Stefanski, L. A., & Crainiceanu, C. M. (2006). *Measurement Error in Nonlinear Models* (2nd ed.). Chapman & Hall/CRC. https://doi.org/10.1201/9781420010138
- Hadi, A. S., & Simonoff, J. S. (1993). Procedures for the identification of multiple outliers in linear models. *JASA*, 88(424), 1264–1272. https://doi.org/10.1080/01621459.1993.10476407
- Hampel, F. R. (1974). The influence curve and its role in robust estimation. *JASA*, 69(346), 383–393. https://doi.org/10.1080/01621459.1974.10482962
- Huber, P. J. (1964). Robust estimation of a location parameter. *Annals of Mathematical Statistics*, 35(1), 73–101. https://doi.org/10.1214/aoms/1177703732
- Huber, P. J. (1973). Robust regression: asymptotics, conjectures and Monte Carlo. *Annals of Statistics*, 1(5), 799–821. https://doi.org/10.1214/aos/1176342503
- Jaeckel, L. A. (1972). Estimating regression coefficients by minimizing the dispersion of the residuals. *Annals of Mathematical Statistics*, 43(5), 1449–1458. https://doi.org/10.1214/aoms/1177692377
- Koller, M., & Stahel, W. A. (2011). Sharpening Wald-type inference in robust regression for small samples. *Computational Statistics & Data Analysis*, 55(8), 2504–2515. https://doi.org/10.1016/j.csda.2011.02.014
- Koller, M., & Stahel, W. A. (2017). Nonsingular subsampling for regression S estimators with categorical predictors. *Computational Statistics*, 32(2), 631–646. https://doi.org/10.1007/s00180-016-0679-x
- Leung, A., Zhang, H., & Zamar, R. (2016). Robust regression estimation and inference in the presence of cellwise and casewise contamination. *Computational Statistics & Data Analysis*, 99, 1–11. https://doi.org/10.1016/j.csda.2016.01.004
- Maronna, R. A., Martin, R. D., Yohai, V. J., & Salibián-Barrera, M. (2018). *Robust Statistics: Theory and Methods (with R)* (2nd ed.). Wiley. https://doi.org/10.1002/9781119214656
- Öllerer, V., Alfons, A., & Croux, C. (2016). The shooting S-estimator for robust regression. *Computational Statistics*, 31(3), 829–844. https://doi.org/10.1007/s00180-015-0593-7
- Rousseeuw, P. J. (1984). Least median of squares regression. *JASA*, 79(388), 871–880. https://doi.org/10.1080/01621459.1984.10477105
- Rousseeuw, P., & Yohai, V. (1984). Robust regression by means of S-estimators. In *Robust and Nonlinear Time Series Analysis*, Lecture Notes in Statistics 26, 256–272. https://doi.org/10.1007/978-1-4615-7821-5_15
- Rousseeuw, P. J., & van Zomeren, B. C. (1990). Unmasking multivariate outliers and leverage points. *JASA*, 85(411), 633–639. https://doi.org/10.1080/01621459.1990.10474920
- Rousseeuw, P. J., & Van Driessen, K. (2006). Computing LTS regression for large data sets. *Data Mining and Knowledge Discovery*, 12, 29–45. https://doi.org/10.1007/s10618-005-0024-4
- Salibian-Barrera, M., & Yohai, V. J. (2006). A fast algorithm for S-regression estimates. *Journal of Computational and Graphical Statistics*, 15(2), 414–427. https://doi.org/10.1198/106186006X113629
- Sen, P. K. (1968). Estimates of the regression coefficient based on Kendall's tau. *JASA*, 63(324), 1379–1389. https://doi.org/10.1080/01621459.1968.10480934
- Simpson, D. G., Ruppert, D., & Carroll, R. J. (1992). On one-step GM estimates and stability of inferences in linear regression. *JASA*, 87(418), 439–450. https://doi.org/10.1080/01621459.1992.10475224
- Yohai, V. J. (1987). High breakdown-point and high efficiency robust estimates for regression. *Annals of Statistics*, 15(2), 642–656. https://doi.org/10.1214/aos/1176350366
- Yohai, V. J., & Zamar, R. H. (1988). High breakdown-point estimates of regression by means of the minimization of an efficient scale. *JASA*, 83(402), 406–413. https://doi.org/10.1080/01621459.1988.10478611

**Robust time-series estimation and outliers**
- Bustos, O. H., & Yohai, V. J. (1986). Robust estimates for ARMA models. *JASA*, 81(393), 155–168. https://doi.org/10.1080/01621459.1986.10478253
- Chen, C., & Liu, L.-M. (1993). Joint estimation of model parameters and outlier effects in time series. *JASA*, 88(421), 284–297. https://doi.org/10.1080/01621459.1993.10594321
- Fox, A. J. (1972). Outliers in time series. *JRSS B*, 34(3), 350–363. https://doi.org/10.1111/j.2517-6161.1972.tb00912.x
- Johansen, S., & Nielsen, B. (2016). Asymptotic theory of outlier detection algorithms for linear time series regression models. *Scandinavian Journal of Statistics*, 43(2), 321–348. https://doi.org/10.1111/sjos.12174
- Jones, R. H. (1980). Maximum likelihood fitting of ARMA models to time series with missing observations. *Technometrics*, 22(3), 389–395. https://doi.org/10.1080/00401706.1980.10486171
- Ma, Y., & Genton, M. G. (2000). Highly robust estimation of the autocovariance function. *Journal of Time Series Analysis*, 21(6), 663–684. https://doi.org/10.1111/1467-9892.00203
- Martin, R. D., & Yohai, V. J. (1986). Influence functionals for time series. *Annals of Statistics*, 14(3), 781–818. https://doi.org/10.1214/aos/1176350027
- Muler, N., Peña, D., & Yohai, V. J. (2009). Robust estimation for ARMA models. *Annals of Statistics*, 37(2), 816–840. https://doi.org/10.1214/07-AOS570
- Rosadi, D., & Filzmoser, P. (2019). Robust second-order least-squares estimation for regression models with autoregressive errors. *Statistical Papers*, 60(1), 105–122. https://doi.org/10.1007/s00362-016-0829-9
- Sinha, S. K., Field, C. A., & Smith, B. (2003). Robust estimation of nonlinear regression with autoregressive errors. *Statistics & Probability Letters*, 63(1), 49–59. https://doi.org/10.1016/S0167-7152(03)00052-X

**Inference under heteroskedasticity and autocorrelation; bootstraps**
- Andrews, D. W. K. (1991). Heteroskedasticity and autocorrelation consistent covariance matrix estimation. *Econometrica*, 59(3), 817–858. https://doi.org/10.2307/2938229
- Chesher, A., & Jewitt, I. (1987). The bias of a heteroskedasticity consistent covariance matrix estimator. *Econometrica*, 55(5), 1217. https://doi.org/10.2307/1911269
- Cribari-Neto, F. (2004). Asymptotic inference under heteroskedasticity of unknown form. *Computational Statistics & Data Analysis*, 45(2), 215–233. https://doi.org/10.1016/S0167-9473(02)00366-3
- Davidson, R., & Flachaire, E. (2008). The wild bootstrap, tamed at last. *Journal of Econometrics*, 146(1), 162–169. https://doi.org/10.1016/j.jeconom.2008.08.003
- Flachaire, E. (2005). Bootstrapping heteroskedastic regression models: wild bootstrap vs. pairs bootstrap. *Computational Statistics & Data Analysis*, 49(2), 361–376. https://doi.org/10.1016/j.csda.2004.05.018
- Furno, M. (1997). A robust heteroskedasticity consistent covariance matrix estimator. *Statistics*, 30(3), 201–219. https://doi.org/10.1080/02331889708802610
- Gonçalves, S., & Kilian, L. (2004). Bootstrapping autoregressions with conditional heteroskedasticity of unknown form. *Journal of Econometrics*, 123(1), 89–120. https://doi.org/10.1016/j.jeconom.2003.10.030
- Hu, F., & Kalbfleisch, J. D. (2000). The estimating function bootstrap. *Canadian Journal of Statistics*, 28(3), 449–481. https://doi.org/10.2307/3315958
- Hu, F., & Zidek, J. V. (1995). A bootstrap based on the estimating equations of the linear model. *Biometrika*, 82(2), 263–275. https://doi.org/10.1093/biomet/82.2.263
- Kiefer, N. M., & Vogelsang, T. J. (2005). A new asymptotic theory for heteroskedasticity-autocorrelation robust tests. *Econometric Theory*, 21(6), 1130–1164. https://doi.org/10.1017/S0266466605050565
- Kline, P., & Santos, A. (2012). A score based approach to wild bootstrap inference. *Journal of Econometric Methods*, 1(1), 23–41. https://doi.org/10.1515/2156-6674.1006
- Künsch, H. R. (1989). The jackknife and the bootstrap for general stationary observations. *Annals of Statistics*, 17(3), 1217–1241. https://doi.org/10.1214/aos/1176347265
- Lahiri, S. N. (2003). *Resampling Methods for Dependent Data*. Springer. https://doi.org/10.1007/978-1-4757-3803-2
- Lazarus, E., Lewis, D. J., Stock, J. H., & Watson, M. W. (2018). HAR inference: recommendations for practice. *Journal of Business & Economic Statistics*, 36(4), 541–559. https://doi.org/10.1080/07350015.2018.1506926
- Liu, R. Y. (1988). Bootstrap procedures under some non-i.i.d. models. *Annals of Statistics*, 16(4), 1696–1708. https://doi.org/10.1214/aos/1176351062
- MacKinnon, J. G., & White, H. (1985). Some heteroskedasticity-consistent covariance matrix estimators with improved finite sample properties. *Journal of Econometrics*, 29(3), 305–325. https://doi.org/10.1016/0304-4076(85)90158-7
- Mammen, E. (1993). Bootstrap and wild bootstrap for high dimensional linear models. *Annals of Statistics*, 21(1), 255–285. https://doi.org/10.1214/aos/1176349025
- Müller, U. K. (2014). HAC corrections for strongly autocorrelated time series. *Journal of Business & Economic Statistics*, 32(3), 311–322. https://doi.org/10.1080/07350015.2014.931238
- Newey, W. K., & West, K. D. (1987). A simple, positive semi-definite, heteroskedasticity and autocorrelation consistent covariance matrix. *Econometrica*, 55(3), 703–708. https://doi.org/10.2307/1913610
- Politis, D. N., & Romano, J. P. (1994). The stationary bootstrap. *JASA*, 89(428), 1303–1313. https://doi.org/10.1080/01621459.1994.10476870
- Romano, J. P., & Wolf, M. (2017). Resurrecting weighted least squares. *Journal of Econometrics*, 197(1), 1–19. https://doi.org/10.1016/j.jeconom.2016.10.003
- Salibian-Barrera, M., & Zamar, R. H. (2002). Bootstrapping robust estimates of regression. *Annals of Statistics*, 30(2), 556–582. https://doi.org/10.1214/aos/1021379865
- Salibián-Barrera, M., Van Aelst, S., & Willems, G. (2008). Fast and robust bootstrap. *Statistical Methods and Applications*, 17, 41–71. https://doi.org/10.1007/s10260-007-0048-6
- Shao, X. (2010). The dependent wild bootstrap. *JASA*, 105(489), 218–235. https://doi.org/10.1198/jasa.2009.tm08744
- White, H. (1980). A heteroskedasticity-consistent covariance matrix estimator and a direct test for heteroskedasticity. *Econometrica*, 48(4), 817–838. https://doi.org/10.2307/1912934

**Multiple testing under dependence**
- Benjamini, Y., & Hochberg, Y. (1995). Controlling the false discovery rate: a practical and powerful approach to multiple testing. *JRSS B*, 57(1), 289–300. https://doi.org/10.1111/j.2517-6161.1995.tb02031.x
- Benjamini, Y., Krieger, A. M., & Yekutieli, D. (2006). Adaptive linear step-up procedures that control the false discovery rate. *Biometrika*, 93(3), 491–507. https://doi.org/10.1093/biomet/93.3.491
- Benjamini, Y., & Yekutieli, D. (2001). The control of the false discovery rate in multiple testing under dependency. *Annals of Statistics*, 29(4), 1165–1188. https://doi.org/10.1214/aos/1013699998
- Blanchard, G., & Roquain, É. (2008). Two simple sufficient conditions for FDR control. *Electronic Journal of Statistics*, 2, 963–992. https://doi.org/10.1214/08-EJS180
- Efron, B. (2007). Correlation and large-scale simultaneous significance testing. *JASA*, 102(477), 93–103. https://doi.org/10.1198/016214506000001211
- Guo, W., & Rao, M. B. (2008). On control of the false discovery rate under no assumption of dependency. *Journal of Statistical Planning and Inference*, 138(10), 3176–3188. https://doi.org/10.1016/j.jspi.2008.01.003
- Romano, J. P., & Wolf, M. (2005). Stepwise multiple testing as formalized data snooping. *Econometrica*, 73(4), 1237–1282. https://doi.org/10.1111/j.1468-0262.2005.00615.x
- Romano, J. P., Shaikh, A. M., & Wolf, M. (2008). Control of the false discovery rate under dependence using the bootstrap and subsampling. *TEST*, 17, 417–442. https://doi.org/10.1007/s11749-008-0126-6
- Sarkar, S. K. (2002). Some results on false discovery rate in stepwise multiple testing procedures. *Annals of Statistics*, 30(1), 239–257. https://doi.org/10.1214/aos/1015362192
- Simes, R. J. (1986). An improved Bonferroni procedure for multiple tests of significance. *Biometrika*, 73(3), 751–754. https://doi.org/10.1093/biomet/73.3.751
- Storey, J. D. (2002). A direct approach to false discovery rates. *JRSS B*, 64(3), 479–498. https://doi.org/10.1111/1467-9868.00346
- Yekutieli, D. (2008). False discovery rate control for non-positively regression dependent test statistics. *Journal of Statistical Planning and Inference*, 138(2), 405–415. https://doi.org/10.1016/j.jspi.2007.06.006

**Simulation methodology, selection and refusal**
- Berk, R., Brown, L., Buja, A., Zhang, K., & Zhao, L. (2013). Valid post-selection inference. *Annals of Statistics*, 41(2), 802–837. https://doi.org/10.1214/12-AOS1077
- Boulesteix, A.-L., Lauer, S., & Eugster, M. J. A. (2013). A plea for neutral comparison studies in computational sciences. *PLoS ONE*, 8(4), e61562. https://doi.org/10.1371/journal.pone.0061562
- Brown, L. D., Cai, T. T., & DasGupta, A. (2001). Interval estimation for a binomial proportion. *Statistical Science*, 16(2), 101–133. https://doi.org/10.1214/ss/1009213286
- Burton, A., Altman, D. G., Royston, P., & Holder, R. L. (2006). The design of simulation studies in medical statistics. *Statistics in Medicine*, 25(24), 4279–4292. https://doi.org/10.1002/sim.2673
- Chow, C. K. (1970). On optimum recognition error and reject tradeoff. *IEEE Transactions on Information Theory*, 16(1), 41–46. https://doi.org/10.1109/TIT.1970.1054406
- Koehler, E., Brown, E., & Haneuse, S. J.-P. A. (2009). On the assessment of Monte Carlo error in simulation-based statistical analyses. *The American Statistician*, 63(2), 155–162. https://doi.org/10.1198/tast.2009.0030
- Leeb, H., & Pötscher, B. M. (2005). Model selection and inference: facts and fiction. *Econometric Theory*, 21(1), 21–59. https://doi.org/10.1017/S0266466605050036
- Morris, T. P., White, I. R., & Crowther, M. J. (2019). Using simulation studies to evaluate statistical methods. *Statistics in Medicine*, 38(11), 2074–2102. https://doi.org/10.1002/sim.8086
- Pawel, S., Kook, L., & Reeve, K. (2024). Pitfalls and potentials in simulation studies: questionable research practices in comparative simulation studies allow for spurious claims of superiority of any method. *Biometrical Journal*, 66(1). https://doi.org/10.1002/bimj.202200091
- Schuirmann, D. J. (1987). A comparison of the two one-sided tests procedure and the power approach for assessing the equivalence of average bioavailability. *Journal of Pharmacokinetics and Biopharmaceutics*, 15(6), 657–680. https://doi.org/10.1007/BF01068419
- Siepe, B. S., Bartoš, F., Morris, T. P., Boulesteix, A.-L., Heck, D. W., & Pawel, S. (2024). Simulation studies for methodological research in psychology: a standardized template for planning, preregistration, and reporting. *Psychological Methods*. https://doi.org/10.1037/met0000695
- Wilson, E. B. (1927). Probable inference, the law of succession, and statistical inference. *JASA*, 22(158), 209–212. https://doi.org/10.1080/01621459.1927.10502953

**Missing data and single-person time series**
- Hamaker, E. L., Asparouhov, T., Brose, A., Schmiedek, F., & Muthén, B. (2018). At the frontiers of modeling intensive longitudinal data: dynamic structural equation models for the affective measurements from the COGITO study. *Multivariate Behavioral Research*, 53(6), 820–841. https://doi.org/10.1080/00273171.2018.1446819
- Little, R. J. A., & Rubin, D. B. (2019). *Statistical Analysis with Missing Data* (3rd ed.). Wiley. https://doi.org/10.1002/9781119482260
- Rubin, D. B. (1976). Inference and missing data. *Biometrika*, 63(3), 581–592. https://doi.org/10.1093/biomet/63.3.581
- Schork, N. J. (2015). Personalized medicine: time for one-person trials. *Nature*, 520, 609–611. https://doi.org/10.1038/520609a
