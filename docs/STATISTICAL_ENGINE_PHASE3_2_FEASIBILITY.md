# Statistical engine, Phase 3.2: research-only feasibility study

**Status.** Research only. This document is a literature review and a desk analysis. No engine was
implemented and no simulation was run for it. Protocol v2 is unchanged, and no confirmation was
started. PR #16 is not merged, and production is unchanged: associations, scores,
`SCORING_VERSION`, schema, assessment timing, demo and screens.

**Revision 3 (2026-12-20). Ready for owner decision.** The second independent review accepted the
report with minor revisions. This revision makes them:
- the exact-power stability claim is restricted to the numerically checked range (§6.4);
- intervals for replicate-level FDP means are stated to be approximate (§6.4);
- the weight-function conditions for bounded influence in Mallows and Schweppe GM are given (§3);
- the Sarkar (1998) DOI 10.1214/aos/1028144846 is confirmed by the reviewer.

Track A and Track B have not started and need owner approval. No implementation, simulation,
protocol change, confirmation run, production change or merge is authorised.

**Revision 2 (2026-12-20).** Revised after an independent review that asked for major revision.
Changes:
- BH conditions are now stated as sufficient; bootstrap p-values and PRDS are qualified.
- S5 now has its finite-R and asymptotic behaviour, and is restricted to complete nulls.
- Monte Carlo sizes now use exact binomial power, and mixed-null FDR is treated through the FDP.
- New criteria: harm limits with power floors, joint gates, and per-cell vetoes.
- The influence-function classification is corrected, and Mallows GM, Schweppe GM and x-weighted LS
  are distinguished.
- Whitening under heteroskedasticity, propagation with an estimated φ, and the common estimand are
  now addressed.
- The identification claim is narrowed.
- The labels are updated.
- §8 now has a research budget and stopping criteria.

The review does not authorise implementation. The Phase 3.1 evidence and decision records are
unchanged.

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
Resolution confirms existence and metadata, not support for a particular claim (see the note after
the claim register).

**Preserved record.** This report adds analysis only. It does not alter, reinterpret or supersede
any Phase 3.1 result, D-050 or any earlier decision record. Where it refines a remark in the Phase
3.1 report (that report's §5 item 1; see §5.2 item 1 below), that report stays unchanged as part of
the record.

### Claim register (the main claims and their evidential status)

| Claim | Status | Where |
|---|---|---|
| BH gives FDR = π₀q under independence with exactly uniform null p-values (sufficient, not necessary, conditions), and ≤ π₀q under PRDS with super-uniform null p-values | **[E]** | §5.1 |
| The plus-one bootstrap p-value formula alone does not make W's p-values super-uniform; positive cross-domain correlation alone does not establish PRDS for two-sided tests | **[D]**, from [E] results | §5.1 |
| In a complete-null cell whose true family error equals q, the S5 rule fails with probability 0.027 at R = 200, between 0.023 and 0.038 for 150 ≤ R ≤ 5,000, and about 0.025 asymptotically; the pass probability tends to about 0.025 as well | **[D]** (exact binomial arithmetic and the normal limit, under the assumptions of §6.2.1) | §6.2.1 |
| Whether MindIndex's family error actually equals q | **[M]** pooled W 0.096 [0.085, 0.108]; not established in general | §5.2 |
| Monte Carlo sizes of about 1,500–2,100 per unit for pass at the v1/v2 tolerances | **[D]** (normal approximation; exact binomial for the 0.05 vs 0.065 example: R = 1,508 smallest, power ≥ 0.80 for every R from 1,625 to 3,000, the range checked) | §6.4 |
| Unconditional non-coverage H2 = P(A)·(1 − conditional coverage) | **[D]** (an identity) | §6.5 |
| The v2 leverage bound misses distributed slips through masking; a simplified population calculation (no covariates, no whitening, no refusal) gives about −84% at n = 120, k = 3 | **[D]**; its agreement with the pilot's adjusted, whitened, selectively accepted −84% **[M]** is a consistency check, not a reproduction | §2.4 |
| Without identifying assumptions or auxiliary information, uniform correction of slip attenuation over β is not guaranteed; a known error model or validation data may restore identification | **[C]** for the first part (heuristic, not a formal bound); **[E]** for the general measurement-error principle | §2.5 |
| One bad exposure cell contaminates two whitened rows | **[D]** for a fixed φ; with an estimated φ the effect reaches every row, size **[C]** | §2.3 |
| High-breakdown residual-based estimators (S, LTS, MM, τ) can down-weight bad leverage points with large residuals below their breakdown point | **[E]** under casewise contamination | §3 |
| These estimators have unbounded influence in x; bounded influence in x needs x-weights (GM) | **[E]** | §3 |
| A monotone GM estimator's breakdown is at most 1/(p+1) | **[E]** (an upper bound) | §3 |
| GM or x-weighted LS keeps the bias acceptable at 2.5–5% contaminated rows | **[C]** | §3.1 |
| BH with joint (same-day) multipliers and Romano–Wolf stepdown is valid for MindIndex's four domains | **[C]** (established only under Romano & Wolf's conditions) | §5.2 |
| Small-sample robust inference and joint dependent-bootstrap validity for this setting | unresolved **[C]** | §4.2 |
| An MM pipeline would remove most of the slip attenuation at β = 0.3 | **[C]** | §3.1 |
| Validity of score or fast-robust bootstraps for MM with AR errors and gaps | **[C]** | §4.2 |
| Every method-level recommendation in §7–§8 | **[C]** | §7–§8 |

**What the [E] label does and does not verify.** Every DOI was resolved in Crossref, which confirms
that each reference exists and that its bibliographic data are right. Resolution does not show that
a source supports the specific claim attached to it. The attributions rest on the author's reading
of the cited results, and the independent reviewer is asked to check the [E] claims that matter for
the recommendation.

---

## 1. What the negative evidence says, and what Phase 3.2 must answer

The pre-registered pilots isolate four separate problems **[M]**:

| # | Problem | Where it showed | Status after v2 |
|---|---|---|---|
| F1 | Inference under exposure-dependent noise together with AR(1) errors | v1 C2: R-hetero null rejection 0.164 [0.107, 0.242] | W gave 0.040–0.087 on three heteroskedastic generators. Not proven in general. |
| F2 | One bad high-leverage entry produces a confident false finding | v1: DFBETAS refusal let 22–48% through, then 81–97% rejection | W's leverage and validity refusals gave 0–4% spurious findings |
| F3 | **Distributed contamination**: several plausible-looking entry errors attenuate the accepted estimates | v2 R-error-multi: bias −84% against τ_C, coverage 0.096, m = 94 | **Open.** No verdict covered it, because m < 100. |
| F4 | **The validation criteria themselves**: a pass that is nearly unreachable at R = 200, uncorrected multiplicity across cells, and refusal-heavy cells escaping the conditional rules | v2 S5 fail at BH FDR 0.145. 72% of the Tier P verdicts were inconclusive. | **Open.** This is a design defect of the protocol, not of any method. |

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

y_t = x_tᵀβ + u_t,  u_t = a_t u_{t−1} + r_t σ_t ε_t,  a_t = φ^{Δ_t},  r_t = √(1 − a_t²).

- The regression columns are intercept, trend, exposure (previous-day video) and the M1 covariates,
  so p ≈ 6.
- With σ_t ≡ σ, this is the exact calendar AR(1): a daily AR(1) observed with gaps, with marginal
  variance σ² **[E]** (Jones, 1980).
- σ_t may depend on the exposure. This is the heteroskedasticity of F1.
- The exposure coefficient β_X is the target.
- **Whitening.** Calendar Prais–Winsten whitening gives ỹ_t = (y_t − a_t y_{t−1})/r_t, and likewise
  x̃_t. This is what `src/core/statistics/calendar-gls.ts` computes.
- **Whitening under heteroskedasticity [D/C].** With σ_t varying, the model above is a working
  model, not the exact calendar AR(1).
  - Over a gap of Δ days, the true innovation aggregates Δ daily innovations whose variances are
    not observed. So r_t is the right scale only if the variance is constant within the gap.
  - The whitened errors σ_t ε_t remain heteroskedastic. That is why W adds HC3 and a wild bootstrap
    after whitening.
  - Estimators of φ built on residual autocorrelation are affected by heteroskedasticity.
  - W's calibration under these conditions is evidence for its generators only **[M]**. It is not a
    general result.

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
(**[D]**, by construction, **for a fixed φ**).
- k isolated errors therefore contaminate up to 2k whitened rows, again for a fixed φ.
- **When φ is estimated from contaminated data.** The error also shifts φ̂, and through a_t = φ̂^Δ
  it changes **every** whitened row, not only rows j and j + 1. The propagation is then global,
  although usually small per row. How large it is depends on the φ estimator **[D/C]**.
- A related property is known for time series: additive outliers propagate through
  autoregressive filtering. Robust ARMA estimators must therefore bound their influence through the
  filter, not only through the residual **[E]** (Martin & Yohai, 1986; Bustos & Yohai, 1986; Muler,
  Peña & Yohai, 2009).
- **Consequence [D for fixed φ; C otherwise]:** a robust regression applied after naive whitening
  faces a contamination fraction of about 2k/n rather than k/n. If φ is estimated non-robustly, all
  rows are perturbed in addition.

### 2.4 Why the v2 leverage bound misses distributed slips: attenuation and masking [D]

Let the true exposure have mean μ ≈ 45 and SD s ≈ 30.8 minutes. These are the generator's
parameters (`tests/helpers/multivariableSim.ts`, x = max(0, 45 + 30·x̃)). A decimal slip records
10x, so the error is d_j = 9x_j on k random days.

**Scope of this calculation.** This is a simplified population calculation:
- simple regression of y on the recorded exposure;
- no nuisance columns, no whitening, no φ estimation;
- slip days a random fraction k/n;
- large n, and no refusal.

The pilot's estimates differ in every one of these respects: they are adjusted for the M1
covariates, whitened at an estimated φ, and computed only on the datasets that W accepted. The
agreement with the pilot's −84% below is therefore a consistency check, not a reproduction of the
pilot estimator.

**The slope ratio.** Under these simplifications, the large-n least-squares slope ratio is:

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
- **Attenuation.** Three slips at n = 120 attenuate the population slope by about 84% **[D]**.
  The pilot's adjusted, whitened, selectively accepted estimates show −84% in R-error-multi **[M]**.
  The numerical agreement supports the mechanism. It should not be read as exact, given the scope
  above.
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

**The limit (narrowed).**
- From the exposure alone, a slipped day (450 minutes) is indistinguishable from a legitimate
  high-exposure day: D-041 allows up to 720 minutes. Within the observed data, only the outcome
  carries the information.
- **Claim [C].** Without identifying assumptions or auxiliary information, uniform correction of
  slip-induced attenuation over β is not guaranteed: when the effect is small, slipped days cannot
  be told apart from legitimate days by their residuals, and the relative attenuation persists.
- **What could change identifiability [E for the general principle].** The measurement-error
  literature shows that a known error model, replicate measurements or a validation subsample can
  restore identification of the slope (Carroll et al., 2006). For MindIndex, examples are a known
  slip mechanism (a factor of 10), a second source of the exposure (device screen-time data), or
  user confirmation of flagged values. Whether any of these is available or acceptable is a product
  question.
- This is a heuristic power argument. It is not a formal minimax bound, and that is why it is
  labelled [C].
- **Consequence [C].** A robust estimator using only the observed data protects the estimate mainly
  when the effect is large. For small effects, auxiliary information is needed, for example
  entry-time confirmation of unusual values (Section 7, P4).

---

## 3. Robust estimators: a mathematical comparison

The breakdown point is casewise. The efficiency is asymptotic relative efficiency at the Gaussian
linear model.

**Influence versus breakdown [E].** These are different properties (Hampel, 1974; Maronna et al.,
2018).
- **Breakdown** is the largest contamination fraction an estimator tolerates before its bias can
  become arbitrarily large.
- **Bounded influence** means the influence function IF(x, y) is bounded over all (x, y).
- For an M-type regression estimator with a fixed scale, IF ∝ ψ(r/σ)·M⁻¹x:
  - A bounded or redescending ψ bounds the influence **in the residual**.
  - The factor x is still unbounded: a point with large x and a moderate residual (|r/σ| < c) has
    influence growing with x.
  - S, LTS, MM and τ therefore have **high breakdown but unbounded influence in x**.
  - A redescending ψ gives a bad leverage point with a **large** residual zero weight. That is a
    different property from bounded influence.
- Bounded influence in x requires x-weights, as in GM estimators.

**Three different x-weighted estimators.** They are often grouped together but differ (Maronna et
al., 2018) **[E]**. Each solves Σ_t (weighted score)·x_t = 0 with a weight w(x_t) that falls with
the leverage of x_t:

| Estimator | Score | Bounded influence | Outcome outliers |
|---|---|---|---|
| Mallows GM | w(x_t)·ψ(r_t/σ) | in both x and r, under the conditions below | down-weighted by ψ |
| Schweppe GM | w(x_t)·ψ(r_t/(σ·w(x_t))) | in both, under the conditions below | a high-leverage point is down-weighted only if its standardised residual is large |
| x-weighted least squares (WLS) | w(x_t)·r_t | in x only if w(x)·‖x‖ is bounded; unbounded in r | **not** protected: breakdown 1/n against outcome outliers |

**Conditions for bounded influence in the GM estimators [E, under the standard GM setting of Maronna
et al., 2018; D for the MindIndex remarks].**
- **The two conditions.** For both Mallows and Schweppe GM, the influence function has the form
  IF ∝ w(x)·ψ(·)·M⁻¹x. It is bounded over all (x, y) when both of the following hold:
  1. ψ is bounded, |ψ| ≤ k. For Schweppe, the bound applies to ψ(r/(σ·w(x))), so the score term is
     at most k·w(x).
  2. sup_x w(x)·‖x‖ < ∞. That means the weight must decay at least as fast as 1/‖x‖ in the
     direction of large leverage, for example w(x) = min{1, c/d(x)}, where d(x) is a Mahalanobis
     distance of x.
- **A monotone ψ is not enough.** With ψ unbounded (ψ = identity), condition 1 fails. That is the
  x-weighted LS row: bounded in x, unbounded in r.
- **Estimated weights.** When the center and scatter in d(x) are estimated, their own influence
  enters the IF. It stays bounded only if those estimates are robust. Non-robust distances can also
  be masked by several leverage points (§2.4).
- **MindIndex [D].**
  - If the weights depend only on the partial leverage of the exposure, the bound holds in the
    exposure direction only.
  - The trend and the weekend column are bounded by design within a window, so they do not break
    condition 2 there.
| Estimator | Bounded influence: residual / x | Breakdown | Gaussian efficiency | Notes for MindIndex | Refs |
|---|---|---|---|---|---|
| OLS / GLS (status quo W) | no / no | 1/n | 100% | F2 and F3 vulnerable without refusals | [E] |
| **Huber M** | yes / **no** | 1/n (to bad leverage points) | about 95% (c = 1.345) | Protects against outcome outliers only. Slips are leverage points, so it does not address F3. | Huber 1964, 1973 [E] |
| **GM (Mallows, Schweppe)** | yes / yes (x-weights) | at most 1/(p+1) for monotone GM (≈ 14% at p = 6); an upper bound, not a guarantee of protection at lower fractions | tunable, below M | The weights depend on x: continuous, unlike the v2 bound. They also down-weight legitimate high days. | Simpson, Ruppert & Carroll 1992; Maronna et al. 2018 [E] |
| x-weighted LS (ψ = identity) | **no** / yes, if w(x)·‖x‖ is bounded | 1/n (outcome outliers) | below OLS | Convex and closed-form. Robust to exposure outliers only. This is the P2 candidate. | Maronna et al. 2018 [E for the properties] |
| LMS / LTS | LTS: yes / **no**; LMS: IF not well defined | 50% | low (LMS rate n^{−1/3}; LTS ≈ 7%) | Only useful as a starting point | Rousseeuw 1984; Rousseeuw & Van Driessen 2006 [E] |
| S-estimator | yes / **no** | 50% | ≈ 28.7% at 50% breakdown (bisquare) | Starting point for MM | Rousseeuw & Yohai 1984; Salibian-Barrera & Yohai 2006 [E] |
| **MM** | yes / **no** (a redescending ψ gives zero weight to points with large residuals, whatever their x; influence still grows with x when the residual is moderate) | 50% | tunable, typically 85–95% | Below its breakdown point and from a high-breakdown start, it can down-weight bad leverage points with large residuals and keep good leverage points that follow the line. It shares this with S, LTS, τ and one-step GM from a high-breakdown start; it differs in combining it with high efficiency. | Yohai 1987; Maronna et al. 2018 [E] |
| τ-estimator | yes / **no** | 50% | tunable, high | Similar trade-off to MM, heavier to compute | Yohai & Zamar 1988 [E] |
| Rank-based (Jaeckel R, Theil–Sen) | yes / **no** | Theil–Sen ≈ 29% (simple regression) | high | Robust to outcome outliers but not to x-leverage. The multiple-regression forms are awkward. | Jaeckel 1972; Sen 1968 [E] |
| Cellwise three-step (filter, GSE, S/MM) | yes / cellwise | designed for cellwise contamination | high | Assumes roughly elliptical X. MindIndex X has a trend and a binary weekend column. | Leung, Zhang & Zamar 2016; Alqallaf et al. 2009 [E] |
| Shooting S | yes / cellwise | cellwise | moderate | Coordinate-wise; intended for many predictors | Öllerer, Alfons & Croux 2015 [E] |
| Outlier detection with impulse indicators | detection, then OLS | depends on the cutoff | high under the null | The false-detection rate ("gauge") has asymptotic theory. Inference after detection is inference after selection. | Johansen & Nielsen 2016; Chen & Liu 1993; Fox 1972 [E] |

### 3.1 Which classes address F3

- **Huber M and rank-based methods** cannot, by construction: their influence is unbounded in x
  **[E]**.
- **x-weighted estimators (GM, x-weighted LS)** bound the influence in x.
  - **Mechanism.** The x-weight works without the outcome, so it treats a slip and a legitimate high
    day alike. A slip at 10x lies far from the bulk and receives a small weight, which reduces the
    attenuation. A legitimate +120 to +300-minute day receives a reduced weight as well, which costs
    power in R-highexp-type data **[D/C]**.
  - **Breakdown.** The breakdown of monotone GM estimators is at most 1/(p+1) **[E]**. That is an
    upper bound. It does not show that GM keeps the bias small at a lower fraction, such as 3 slips
    in 120 days (2.5%, or up to 5% of whitened rows per §2.3). Whether it does at these fractions,
    with the weight functions available, is **[C]** and is part of the Track B desk comparison.
  - **x-weighted LS (P2)** has no outcome robustness at all (breakdown 1/n against outcome
    outliers). It relies on the D-041 validity checks for those **[D]**.
- **High-breakdown residual-based estimators** can down-weight bad leverage points with large
  residuals while keeping good ones **[E]** (Rousseeuw 1984; Rousseeuw & Yohai 1984; Yohai 1987; Yohai & Zamar 1988). These
  are S, LTS, MM and τ, and also one-step GM estimators started from a high-breakdown fit (Simpson,
  Ruppert & Carroll, 1992).
  - **MM and τ** add high Gaussian efficiency. That is why MM is examined here. It is not uniquely
    capable.
  - **Qualifications [E]:**
    - casewise contamination below the breakdown point;
    - a good high-breakdown starting estimate (subsampling may miss it: Salibian-Barrera & Yohai,
      2006);
    - a bias that grows with the contamination even below breakdown (Maronna et al., 2018).
  - **Qualifications [D/C]:**
    - after whitening, the effective contamination roughly doubles for a fixed φ, and an estimated
      φ spreads it further (§2.3);
    - none of these results was derived for AR errors with calendar gaps;
    - their influence in x is unbounded (§3): a slip whose residual stays below c keeps a weight
      near one and its full leverage. This is exactly the small-effect case of §2.5.
  - The points below concern MM.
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
     asymmetric, the MM slope and the least-squares projection can differ. The same holds for any
     estimator with a bounded ψ, and for x-weighted estimators under a misspecified mean.
   - **Consequence [D].** The scientific estimand must be fixed **before** estimators are compared.
     It should be one common target for every candidate: τ_O, the least-squares projection on clean
     data, or τ_C under contamination, as in `docs/validation/p3v2-targets.json`. A method-specific
     functional (the MM slope, a weighted projection) must not replace it. Where a candidate's
     functional differs from the common target, the difference counts as bias against that target.
     It can be reported separately, but it is not a new estimand.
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

**Unresolved, whichever estimator is chosen [C].**
- **Small-sample robust inference.** KS2011 improves Wald-type MM inference in small samples, but no
  result covers n/p ≈ 5 with AR errors, gaps and heteroskedasticity together. Any robust pipeline
  would start with this question open.
- **Joint dependent bootstrap validity.** No result covers a bootstrap that is valid at once
  across four domains (joint multipliers), under AR errors with gaps, after whitening at an
  estimated φ, and for a bounded-ψ estimator.
- Both questions are part of the reason the recommendation (§8) puts the validation framework
  first, and keeps closing Phase 3 (P5) as a legitimate outcome.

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

- **Independence.** BH at level q gives FDR = (m₀/m)·q **exactly** (Benjamini & Hochberg, 1995;
  Benjamini & Yekutieli, 2001) when both of the following hold:
  1. the m₀ true-null p-values are mutually independent and independent of the non-null p-values;
  2. each null p-value is exactly Uniform(0, 1), that is, continuous and exactly calibrated.

  These conditions are **sufficient, not necessary**, for equality. Other joint distributions can
  also give equality.

  Two departures lead to the inequality FDR ≤ (m₀/m)·q instead of equality:
  - **Super-uniform null p-values** (P(p ≤ u) ≤ u for all u).
  - **Positive dependence** (next items).

  If the null p-values are anti-conservative (P(p ≤ u) > u for some u, which means miscalibrated
  tests), the FDR can exceed q.
- **Plus-one resampling p-values.** The form (1 + #)/(1 + B) guarantees a super-uniform p-value
  when the resampled statistics are exchangeable with the observed one under the null, as in exact
  permutation tests (Phipson & Smyth, 2010).
  - A bootstrap only approximates the null distribution. So the plus-one formula **alone does not
    establish super-uniformity** for W's bootstrap p-values.
  - Their finite-sample calibration is an empirical property **[M]**, not a theorem **[D]**.
- **Complete null (m₀ = m).** Every rejection is false, so FDR = FWER = P(at least one rejection).
  - BH rejects at least one hypothesis exactly when the Simes test rejects (Simes, 1986).
  - Under the two conditions above, that probability is exactly q.
  - Under PRDS, or more specifically under the MTP2 condition for which Sarkar (1998) proved the
    Simes inequality, it is at most q.
- **PRDS.** Under positive regression dependence on the true nulls, FDR ≤ π₀·q (Benjamini &
  Yekutieli, 2001; Sarkar, 2002). Blanchard & Roquain (2008) give two simple sufficient conditions.
- **Two-sided tests.** Two-sided tests of positively correlated Gaussian statistics are not PRDS in
  general. Yekutieli (2008) gives conditions under which BH still controls FDR.
  - **Consequence [D].** Positive correlation between the domain statistics does not by itself
    establish PRDS, or a Simes inequality, for W's two-sided bootstrap tests. Whether either holds
    there is not known.
- **Theoretical benchmarks retained.** These need no assumption on the dependence, and stay the
  reference points against which any BH result is read:
  - BY, for FDR under arbitrary dependence (next item);
  - Holm's stepdown, for FWER under arbitrary dependence (§5.2 item 3).
- **Arbitrary dependence.**
  - BY divides the BH thresholds by Σ_{i≤m} 1/i, which is 2.083 for m = 4.
  - Guo & Rao (2008) show that, for step-up procedures under arbitrary dependence, such a correction
    factor cannot be substantially improved.
- **Resampling-based control** uses the joint dependence of the tests: stepdown FWER (Romano & Wolf,
  2005) and FDR (Romano, Shaikh & Wolf, 2008).
- **Adaptive procedures** estimate π₀ (Storey, 2002; Benjamini, Krieger & Yekutieli, 2006). Efron
  (2007) discusses correlation in large-scale testing. Both settings assume many hypotheses.

### 5.2 Consequences for MindIndex [D]

1. **Complete nulls.**
   - **Where the boundary is exact.** With independent domains and exactly uniform null p-values,
     the family error of BH equals q. A calibrated method then sits on the S5 boundary. At R = 200
     the fail condition (L > q) triggers with probability 0.027 and the pass condition (U ≤ q) with
     0.017. For 150 ≤ R ≤ 5,000 these vary between 0.023 and 0.038 (fail) and between 0.012 and
     0.026 (pass), and both tend to about 0.025 as R grows. A calibrated unit is inconclusive with
     probability 0.94–0.96 for 150 ≤ R ≤ 5,000, and about 0.95 asymptotically (§6.2.1).
   - **Where it is not exact.** In the v2 generator the four domains are not independent: their
     day-level noise has a shared component, with cross-domain correlation 0.3 in P-null and 0.6 in
     P-null-c6. Real users' domains are expected to correlate too **[C]**. W's p-values are
     discrete bootstrap p-values whose finite-sample calibration is approximate (§5.1).
     - **If** PRDS or a Simes-type inequality holds for W's tests, **and** the null p-values are
       super-uniform, the family error is at most q. Neither is established (§5.1). Then the per-cell false-fail rate is below 0.027 (§6.2.1 gives it as a function of
       the true rate).
     - Two-sided tests are not guaranteed to be PRDS (§5.1). So whether the true MindIndex rate is
       at, below or above q is an empirical question.
   - **[M]** Pooled over the 13 complete-null P-null cells, W's BH family error was 0.096 [Wilson
     0.085, 0.108] (2,600 replications). That is compatible with q = 0.10, and also with somewhat
     less.
   - **The Phase 3.1 report.** Its §5 item 1 (post-hoc context) described the complete-null BH
     error as "exactly 0.10" for four independent two-sided null p-values. The present item
     states the assumptions that statement needs (exact uniformity as well as independence), and
     notes that the v2 generator's domains are correlated. That report stays unchanged, as part of
     the preserved record.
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
   - That is established for the bootstrap framework of Romano & Wolf (2005), under its conditions
     for bootstrap validity.
   - Its application to MindIndex is **[C]**. That covers W's whitened multipliers, MM scores, AR
     errors with gaps, and n as small as 30. No joint dependent-bootstrap validity result covers
     this setting.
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

**False fails do not vanish with R when the truth equals the bound.**
- The rule "fail if L > T" fails a unit whose true rate equals T with probability:

  | T | R | Per-cell false-fail rate |
  |---|---|---|
  | 0.10 | 200 | 0.027 |
  | 0.10 | 1,000 | 0.028 |
  | 0.065 | 200 | 0.037 |

- More replications do not remove this. It tends to about 0.025 as R grows, with a finite-R
  sawtooth (§6.2.1).
- **Independent-cell calculation only.** Over K cells, if the cells are independent and every
  truth equals the bound, the chance of at least one false fail at T = 0.10 is:

  | K | 13 | 21 | 39 | 100 |
  |---|---|---|---|---|
  | P(≥ 1 false fail) | 0.30 | 0.44 | 0.66 | 0.94 |

  - This is a calculation under independence and equality to the bound, not a general
    multiplicity bound. Without independence, the union bound K·P gives an upper limit, and the
    true probability can be anywhere between max_i P_i and min(1, Σ P_i).
- **For S5 in complete nulls.** The true rate equals the bound when the domains are independent
  and the p-values exactly uniform (§5.1). Then S5 alone gives at least one false fail with
  probability 0.30 over 13 cells. These are the complete-null P-null cells of the v2 pilot; with
  P-null-c6 there are 14, giving 0.32.
  - The Phase 3.1 report's figure of 0.44 uses K = 21, all W:M1 Tier P families with a verdict.
  - If the true rates are below the bound, these figures are upper bounds for a calibrated method.
    That needs PRDS or a Simes inequality plus super-uniform p-values (§5.1), and neither is
    established for W. See §6.2.1.

**Conditional verdicts needed m ≥ 100.** So when a method refused most of a cell's datasets, the
estimates it did accept escaped judgement. This is how F3 went unjudged.

**The same generators served development and evaluation.** That invites unintended tuning
(Boulesteix et al., 2013; Pawel et al., 2024) **[E]**.

#### 6.2.1 Derivation of the S5 false-fail probability [D]

**Scope: complete-null cells only.**
- In a complete null, every rejection is false. The false discovery proportion of one replicate
  (FDP) is therefore 0 or 1, FDR = FWER = P(at least one rejection), and the count of replicates
  with a rejection is binomial.
- In a mixed-null cell, FDP takes values such as 0, 1/4, 1/3 or 1/2. There the FDR is E[FDP], and
  its Monte Carlo estimate is a mean of bounded variables, not a binomial proportion (§6.4). The
  derivation below does not apply to mixed-null cells.

**Assumptions:**
1. Each cell's R replications are independent and identically distributed. Then X, the number of
   replications with at least one BH rejection, satisfies X ~ Bin(R, p), where p is the true
   family error rate in that cell.
2. The verdict uses the Wilson score interval at 95% (z = 1.96), as in protocol v2. The rule is:
   fail if L > T; pass if U ≤ T_pass; inconclusive otherwise.
3. For the multi-cell figures, the cells are mutually independent. In the pilot they use disjoint
   seed streams.

**Wilson bounds.** With p̂ = X/R and z = 1.96 (Wilson, 1927; Brown, Cai & DasGupta, 2001):

  L, U = [p̂ + z²/(2R) ∓ z·√(p̂(1 − p̂)/R + z²/(4R²))] / (1 + z²/R).

**False-fail probability.** L is increasing in X. Let k* = min{k : L(k, R) > T}. Then

  P(fail | p) = P(X ≥ k*) = Σ_{k=k*}^{R} C(R, k) p^k (1 − p)^{R−k}.

**Worked case: R = 200, T = 0.10.**
- L(28, 200) = 0.0987 and L(29, 200) = 0.1029, so k* = 29 (an observed rate of 14.5%).
- Exact binomial tail by true rate p:

  | p | 0.08 | 0.09 | 0.10 | 0.11 | 0.12 | 0.13 |
  |---|---|---|---|---|---|---|
  | P(fail) | 0.0014 | 0.0073 | **0.0271** | 0.0749 | 0.1632 | 0.2931 |

**Finite-R and asymptotic behaviour at the boundary p = T = 0.10.**

| R | 150 | 200 | 1,000 | 5,000 | 20,000 |
|---|---|---|---|---|---|
| k* (fail) | 23 | 29 | 119 | 542 | 2,084 |
| P(fail \| p = 0.10) | 0.0256 | 0.0271 | 0.0278 | 0.0262 | 0.0250 |
| largest X that passes (U ≤ 0.10) | 7 | 11 | 81 | 458 | 1,916 |
| P(pass \| p = 0.10) | 0.0140 | 0.0168 | 0.0231 | 0.0241 | 0.0240 |

- **Finite R.** Over every R from 150 to 5,000, P(fail | p = T) lies between 0.023 and 0.038
  (largest at R = 156), and P(pass | p = T) between 0.012 and 0.026. Both rates follow a sawtooth in
  R because X is discrete. So "0.027" describes R = 200, not every R.
- **Asymptotically.** By the normal approximation, both rates tend to 1 − Φ(1.96) ≈ 0.025 as R
  grows. At the boundary the rule behaves like two one-sided tests at level 0.025 each, so an
  exactly calibrated cell is inconclusive with probability tending to about 0.95 (0.94–0.96 for
  150 ≤ R ≤ 5,000).
- More replications therefore neither remove false fails nor make a pass likely at the boundary.

**Across cells (independent-cell calculation).** With K independent cells and per-cell false-fail
probabilities P_i, the chance of at least one false fail is 1 − ∏ᵢ (1 − P_i). For P_i = 0.0271
that gives the K table above (0.30 at K = 13).
- This needs independence. Without it, the only general bounds are max_i P_i ≤ P(≥ 1) ≤ min(1, Σ
  P_i): the Bonferroni union bound above, the largest single cell below.
- Disjoint seed streams make the pilot's cells independent by design. A future protocol may pool
  or share data across cells, and then the union bound applies.

**What the observed S5 failure means.**
- **[M]** The observed S5 failure was 29 of 200, Wilson [0.103, 0.200].
- Under the assumptions above, a cell whose true rate is exactly 0.10 produces such a result with
  probability 0.027.
- P(fail | p) increases with p, so for every p ≤ 0.10 the probability is at most 0.027. The failure
  is therefore evidence against p ≤ 0.10 in that cell, at about the one-sided 2.7% level.
- With 13 complete-null P-null cells, independent cells and no correction across them, at least
  one such failure has probability 0.30 if every cell sits exactly at the boundary, and less if the
  true rates are lower.
- **This does not reverse the v2 verdict, which is final under the pre-registered rule.** The
  analysis only shows that the v2 rule does not separate "slightly above q" from "at q, with bad
  luck" at R = 200.

**Pass side, for comparison.** For a unit whose true rejection rate is 0.05, against T_pass =
0.065:
- At R = 200, U ≤ 0.065 needs X ≤ 6 (U(6, 200) = 0.0639). P(X ≤ 6 | p = 0.05) = 0.124.
- At R = 2,000 it needs X ≤ 108. The probability is 0.810.

### 6.3 Proposed criteria for any future protocol [C]

1. **One-sided harm limits, with separate power floors, for false-positive rates.**
   - For null rejection, unconditional false alarm and family error (FWER, FDR), set a
     pre-specified upper harm limit θ_max above the nominal level. Declare a pass when a one-sided
     Monte Carlo test rejects θ ≥ θ_max.
   - Do not use symmetric equivalence margins for these rates. Conservativeness (a rate well below
     nominal) is not a harm in itself. Its cost is lost power, which a separate power floor judges
     (item 4).
   - For coverage, set a lower limit in the same way. Excess width is again judged through power.
   - For a complete-null family, the limit applies to FWER = P(at least one rejection). For a
     mixed-null family, it applies to FDR = E[FDP], estimated as the replicate mean of FDP (§6.4).
   - Choose R per cell from the power needed (§6.4).
2. **Control false-fail claims across cells, and do not let pooling hide failures.**
   - Run the per-cell "gross failure" screens at a Bonferroni or Holm level across cells, for
     example a family-wise 5% false-fail rate.
   - Pooled measures with adequate power can carry the primary calibration claim.
   - **Pooled success must not conceal a scenario-specific failure.** Every cell keeps its own hard
     harm screen. A cell that fails it blocks qualification, whatever the pooled result. Pooling
     can only add evidence for calibration, never offset a cell-level harm.
3. **Unconditional harm metrics** (all-generated-dataset denominator). They need no m ≥ 100 and
   stay defined when most datasets are refused. They are defined as in §6.5:
   - H1 = P(A ∧ a true null is rejected): the unconditional false alarm.
   - H2 = P(A ∧ ¬(I ∧ C)): unconditional non-coverage. An accepted dataset whose interval
     computation fails counts as non-covering, as in protocol v2.
   - H3 = P(A ∧ |β̂ − τ| > Δ): unconditional estimation harm, with Δ pre-specified on the effect
     scale.
   - **Every one of these metrics can be improved by refusing more.** A method that refuses every
     dataset has H1 = H2 = H3 = 0. They are not refusal-proof, and they are never sufficient alone
     (item 4).
   - **What this would have caught.** In the v2 pilot, R-error-multi gives H2 = (94/150) × (1 −
     0.096) ≈ 0.57 **[M, computed post hoc from pilot rows; not a verdict]**. A bound on H2 would
     have caught F3. §6.5 defines H2 against conditional coverage and shows how refusal affects
     each.
4. **Mandatory joint gates.** A unit qualifies only if it passes all four gates. No gate can
   compensate for another.
   1. **Assessability floor** per tier, so that a method cannot qualify by refusing (Chow, 1970, on
      the reject trade-off) **[E]**.
   2. **Conditional calibration**: conditional rejection and coverage among accepted datasets, judged
      where m is large enough and reported with its m otherwise.
   3. **Unconditional harm limits** (H1–H3).
   4. **Power floor** for the non-null domains.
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
7. **Joint gates for qualification, then a lexicographic order for ranking, not a weighted score.**
   - Qualification is the joint pass of item 4.
   - Among candidates that qualify, rank in a pre-registered order, which is easier to pre-register
     and harder to game than a weighted score:
     1. harm metrics;
     2. pooled calibration;
     3. assessability;
     4. power.

### 6.4 Monte Carlo sizes for one-sided harm-limit rules [D]

**Formula and its assumptions.**
- **Setting:**
  - a one-sided Monte Carlo test of H₀: θ ≥ θ_m (a fail-level rate) against H₁: θ < θ_m;
  - level α_MC = 0.05 and power 1 − β, at a true value θ₁ < θ_m;
  - X ~ Bin(R, θ), with the normal approximation to the binomial.
- **Sample size:**

  R = [ (z_{1−α}·√(θ_m(1 − θ_m)) + z_{1−β}·√(θ₁(1 − θ₁))) / (θ_m − θ₁) ]²

  with z_{0.95} = 1.6449, z_{0.80} = 0.8416 and z_{0.90} = 1.2816.
- **Worked example.** θ₁ = 0.05, θ_m = 0.065, power 0.80:
  [(1.6449·0.2465 + 0.8416·0.2179)/0.015]² = [(0.4055 + 0.1834)/0.015]² = 39.26² ≈ 1,541.
- **Coverage.** For coverage, write θ = 1 − coverage. A true coverage of 0.95 against a margin of
  0.935 gives the same numbers.
- **Caveats [D]:**
  - The verdict in v1/v2 uses Wilson bounds, not this Wald-type test. **For future Bernoulli
    endpoints, R should come from exact binomial power, not from this table.** The table is a
    first approximation only.
  - These sizes are per unit. Multiplicity control across units (§6.3 item 2) lowers α_MC per
    unit and raises R.
  - For conditional measures, R means accepted datasets m, not generated datasets. When the
    assessability is a, the generated count must be about R/a.

| Margin (rejection ≤ / coverage ≥) | R per unit, power 0.80 | R per unit, power 0.90 |
|---|---|---|
| 0.060 / 0.940 | 3,295 | 4,488 |
| 0.065 / 0.935 | 1,541 | 2,084 |
| 0.070 / 0.930 | 909 | 1,221 |
| 0.075 / 0.925 | 608 | 812 |
| Complete-null FWER ≤ 0.12 (true 0.10) | 1,548 | 2,111 |
| Complete-null FWER ≤ 0.13 | 721 | 977 |

The normal-approximation table above is numerically correct as an approximation (independent
review). Exact binomial power differs, as follows.

**Exact binomial power (worked example) [D].**
- **The exact test.** Reject H₀: θ ≥ 0.065 when X ≤ c, where c is the largest value with
  P(X ≤ c | θ = 0.065) ≤ 0.05. Power is P(X ≤ c | θ = 0.05).
- **Smallest R.** The smallest R that attains power 0.80 is **1,508** (c = 82, power 0.801). That
  agrees with the independent review. For power 0.90 it is 2,073.
- **Power is not monotone in R** because X is discrete: R = 1,510 gives 0.797 and R = 1,550 gives
  0.794.
- **Numerically checked range only.** Power was evaluated exactly at every R from 1,400 to 3,000.
  - Within that range, power is at or above 0.80 for every R from 1,625 to 3,000.
  - It is at or above 0.90 for every R from 2,188 to 3,000.
  - No claim is made for R above 3,000: stability beyond the checked range is not proven.
- **What a protocol should specify.** The exact power at the R it fixes, computed directly, rather
  than relying on a stability threshold.

**Mixed-null FDR is not binomial [D].**
- In a mixed-null family, the FDP of one replicate takes values in {0, 1/4, 1/3, 1/2, …}.
- FDR = E[FDP] is estimated by the replicate mean of FDP. Its Monte Carlo standard error is
  SD(FDP)/√R, and its distribution is not binomial.
- R for an FDR limit should be planned from a pilot estimate of SD(FDP).
- **Verdict interval.** A t-interval or a bootstrap interval over the replicate FDP values is
  approximate. Neither gives an exact finite-sample coverage guarantee. That matters most when
  FDR is near 0, where FDP has many zeros and a skewed distribution.
- **If a guaranteed bound is required,** use one derived from a finite-sample concentration bound
  for variables in [0, 1]. It is valid for any distribution of FDP, but wider.
- The protocol should state in advance which kind it uses.
- The binomial formulas above apply only to complete-null families (FWER) and to per-dataset
  Bernoulli events (rejection, coverage, H1–H3).

- **Implication.** Per-cell passes at the v1/v2 tolerances need about 1,500–2,100 replications per
  cell (normal approximation; exact values similar), against 150–200 now.
- **A feasible design [C]:**
  - Per-unit gross-failure screens at R ≈ 300–600 with wider margins, corrected for multiplicity.
  - Pooled primary criteria that reach their power through pooling over cells.
  - The per-cell hard screens of §6.3 item 2 keep their veto, so pooling cannot hide a cell-level
    failure.

### 6.5 Conditional coverage, unconditional non-coverage and refusal [D]

**Definitions.** For one generated dataset, define three events:
- A: the method accepts the dataset and returns an estimate;
- I: an interval is computed;
- C: the interval contains the target τ (τ_O, or τ_C under contamination).

Under protocol v2, an accepted dataset whose interval computation fails counts as non-covering
(Phase 3.1 spec §9). So "covers" means A ∧ I ∧ C. Two probabilities follow:
- **Conditional coverage:** CC = P(I ∧ C | A), defined only when P(A) > 0. This is what v1/v2
  judged. Its Monte Carlo denominator is m, the number of accepted datasets. When m = 0, the Monte
  Carlo estimate is undefined. It must then be reported as undefined, never as 0 or 1.
- **Unconditional non-coverage:** H2 = P(A ∧ ¬(I ∧ C)). Its denominator is all R generated
  datasets.

**The identity.** H2 = P(A) · (1 − CC) when P(A) > 0, and H2 = 0 when P(A) = 0. This follows from
the definition of conditional probability; no model is involved. The same definition is used in
§6.3 item 3.

**How refusal affects each.**
1. **Refused datasets produce no interval.** They count as neither coverage nor non-coverage. They
   leave CC's denominator and do not count in H2's numerator.
2. **If refusal is independent of whether the interval would have covered:**
   - CC is unchanged in expectation, but estimated from fewer datasets, so with more Monte Carlo
     error;
   - H2 shrinks in proportion to P(A).
3. **If refusal depends on the data in a way related to coverage:** CC is a selective quantity
   (Leeb & Pötscher, 2005; Berk et al., 2013) **[E]**.
   - It can be higher than the coverage the method would have without the rule. This is the
     intended effect when refusal removes datasets the method cannot handle.
   - It can also be lower.
   - In both cases CC describes only the accepted subpopulation.
4. **Refusal can lower H2 trivially, and the same holds for H1 and H3.** A method that refuses
   everything has H1 = H2 = H3 = 0 and CC undefined. So the harm metrics must always be read
   together with the assessability floor, conditional calibration and the power floor: the joint
   gates of §6.3 item 4. No one number is sufficient alone.
5. **What each quantity answers:**
   - CC answers: "when the app shows an interval, how often is it right?";
   - H2 answers: "over all users in this situation, how often does the app show a wrong interval?";
   - P(A) answers: "how often does the app show anything?".

   A protocol should bound all three, jointly (§6.3 item 4), together with power.

**Pilot examples [M, computed post hoc from the Phase 3.1 report rows; not verdicts].**

| Unit | P(A) | CC (95% nominal) | H2 = P(A)·(1 − CC) | v2 verdict on CC |
|---|---|---|---|---|
| R-error-multi 120 d, non-null domains | 94/150 = 0.627 | 0.096 | 0.627 × 0.904 ≈ 0.57 | insufficient data (m < 100) |
| R-error-slip 120 d | 67/150 = 0.447 | 0.925 | 0.447 × 0.075 ≈ 0.034 | insufficient data (m < 100) |

- **R-error-multi.** The leverage refusal removed 37% of datasets, but the accepted 63% mostly gave
  wrong intervals. H2 makes that visible without requiring m ≥ 100.
- **R-error-slip.** CC is near nominal, and H2 is small because both refusal and non-coverage are
  moderate.
- **Caveat.** These are illustrations of the metric only. They are not new verdicts and do not
  change any Phase 3.1 result.

---

## 7. Candidate research directions

| Id | Pipeline | Addresses | Main risk | Status |
|---|---|---|---|---|
| P0 | W (v2) as is | F1, F2 | F3 open. It failed S5 under the old criteria. | **[M]** negative under v2 (final) |
| **P1** | Robust φ (Ma–Genton type with gaps) → gap-aware whitening → MM (S start, bisquare, nonsingular subsampling) → KS2011 sandwich → restricted score wild bootstrap with joint multipliers → Romano–Wolf stepdown or BH plus BY | F1, F2, F3 (large effects) | Whitening propagation; theory for φ estimated with gaps; protection only for large effects (§2.5); non-convexity | **[C]** |
| P2 | x-weighted least squares: weights on the partial leverage of the exposure, ψ = identity. It is not a Mallows or Schweppe GM estimator, because it has no residual down-weighting (§3). Applied on whitened data, with HC3 and the wild bootstrap of the v2 machinery. | F2, part of F3 | Down-weights legitimate high days (power). No outcome robustness (breakdown 1/n against outcome outliers). Adequacy at 2.5–5% contaminated rows **[C]**. | **[C]**, convex and deterministic |
| P3 | A pre-specified univariate robust screen of exposure cells. Flagged days are shown to the user and confirmed or corrected, never deleted silently. Then W. | F3, through better data | Cannot separate slips from legitimate days without user input. Product and UX scope. | **[C]** |
| P4 | Product-side entry validation (confirmation prompt for values far above the user's own robust range) | F3 at the source, including small effects | Outside the statistical engine; needs owner and design approval | out of Phase 3 scope |
| P5 | Close Phase 3. Keep the exploratory associations descriptive, with the known limits documented. | – | Leaves F1–F3 unresolved for inference | always available |

### 7.1 Assumptions, limitations and costs

| | P1 (MM pipeline) | P2 (x-weighted LS pipeline) |
|---|---|---|
| Key assumptions | Errors independent of x, or symmetric, so that MM's slope equals the least-squares projection **[E]**; otherwise an MM-specific estimand is needed (§3.2 item 6). Robust φ is consistent under gaps **[C]**. The score bootstrap is valid after whitening **[C]**. | A correctly specified linear mean. Then any fixed x-weights give a consistent slope, and errors may be asymmetric and heteroskedastic **[E]**. Under misspecification, the weighted projection differs from τ_O. Validity of HC with these weights is **[E for WLS + HC; C for this weighting]**. |
| Contamination handled | Bad leverage points with large residuals, below the breakdown point (up to 50% casewise in theory; in practice limited by efficiency tuning, the starting estimate and bias that grows with contamination), and cellwise in one column after whitening doubles it **[E for casewise; C for this setting]**; large effects only (§2.5). Other high-breakdown classes (S, LTS, τ, one-step GM from a high-breakdown start) share this property **[E]**; MM is chosen for its efficiency, not for uniqueness. | Exposure outliers regardless of outcome. The fraction at which the bias stays acceptable is **[C]**; the 1/(p+1) bound applies to monotone GM and is an upper bound only. No protection against outcome outliers. |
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

**The recommendation has two tracks, in order. Neither includes implementation without approval.
All of §8 is [C].**

**A precondition for both tracks: fix the common scientific estimand.** τ_O for clean data, and τ_C
under contamination, as defined for protocol v2. Every candidate is judged against these same
targets (§3.2 item 6). A method-specific functional may be reported, but it never replaces the
common target.

**Track A: repair the validation framework first (F4). This is methodology only, with no engine
work.**
- Write a protocol-v3 *criteria* draft with:
  - one-sided harm limits with separate power floors (§6.3 item 1);
  - cross-cell multiplicity control, and per-cell hard screens that pooling cannot override;
  - the unconditional harm metrics H1–H3;
  - mandatory joint gates: assessability, conditional calibration, unconditional harm and power;
  - FDP-based Monte Carlo treatment of mixed-null FDR;
  - a sealed held-out generator set;
  - qualification by joint gates, then lexicographic ranking;
  - Monte Carlo sizes from exact binomial power (§6.4), and a compute budget.
- **Why first.** It is a precondition for judging any method fairly. Under the v2 rules even a
  perfectly calibrated method fails S5 often (§6.2). It also costs no simulation to design.

**Track B: a desk-level comparison of P1 and P2, before any code.**
- **Deliverables:**
  - the influence functions and maximum-bias curves of MM (or τ), Mallows or Schweppe GM, and
    x-weighted LS under one-column cellwise contamination with AR(1) whitening propagation, at
    n ∈ {30, 60, 120, 365} and p ≈ 6;
  - the propagation analysed both for a fixed φ and for an estimated φ (§2.3);
  - bias measured against the common target, not each method's own functional;
  - the asymptotic efficiency at the Gaussian AR(1) model;
  - a written argument for or against dropping φ re-estimation from the bootstrap (§4.3).
- **Where to start [C].** Among the high-breakdown, high-efficiency classes, MM (P1) is the best
  documented and is the proposed representative for F3 when effects are large. τ-estimators are a
  credible alternative with similar properties, and could replace MM in the desk comparison.
  x-weighted LS (P2) is the cheaper, convex fallback, with no outcome robustness. None of these has
  bounded influence in x except through x-weights (§3). Without auxiliary information (§2.5), none
  is expected to solve F3 for small effects.

**Research budget and stopping criteria (proposed; the owner sets the final values) [C].**
- **Budget:**
  - Track A: one criteria draft and at most two rounds of independent review.
  - Track B: one desk memo and at most two rounds of independent review.
  - No code and no simulation in either track.
  - Any later pilot needs its own owner approval, with a compute budget fixed in advance.
- **Stop and recommend P5 if any of the following holds:**
  - Track A cannot produce criteria whose Monte Carlo sizes fit the compute budget the owner sets
    (§8.1).
  - Track B finds that no candidate keeps the maximum bias against the common target acceptable
    at n ≤ 60 under whitening propagation.
  - No credible small-sample inference approach exists for the selected estimator with AR errors
    and gaps (§4.2).
  - The review rounds are exhausted without the open issues being resolved.
- **Closing Phase 3 (P5) is a legitimate outcome, not a failure.** The exploratory associations
  stay descriptive, with their known limits documented.

**Separately, for the owner, outside Phase 3:** P4 (entry-time confirmation of unusual values) is
the only lever this review found that addresses small-effect attenuation at the source. It is a
product and design decision.

### 8.1 What would change this recommendation

| Finding | Change |
|---|---|
| Track B shows that MM's maximum bias against the common target, under whitening propagation at n ≤ 60, exceeds that of an x-weighted alternative (GM or x-weighted LS) at matched Gaussian efficiency | Prefer the x-weighted alternative |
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
- Sarkar, S. K. (1998). Some probability inequalities for ordered MTP2 random variables: a proof of the Simes conjecture. *Annals of Statistics*, 26(2), 494–504. https://doi.org/10.1214/aos/1028144846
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
- Phipson, B., & Smyth, G. K. (2010). Permutation p-values should never be zero: calculating exact p-values when permutations are randomly drawn. *Statistical Applications in Genetics and Molecular Biology*, 9(1). https://doi.org/10.2202/1544-6115.1585
- Pawel, S., Kook, L., & Reeve, K. (2024). Pitfalls and potentials in simulation studies: questionable research practices in comparative simulation studies allow for spurious claims of superiority of any method. *Biometrical Journal*, 66(1). https://doi.org/10.1002/bimj.202200091
- Schuirmann, D. J. (1987). A comparison of the two one-sided tests procedure and the power approach for assessing the equivalence of average bioavailability. *Journal of Pharmacokinetics and Biopharmaceutics*, 15(6), 657–680. https://doi.org/10.1007/BF01068419
- Siepe, B. S., Bartoš, F., Morris, T. P., Boulesteix, A.-L., Heck, D. W., & Pawel, S. (2024). Simulation studies for methodological research in psychology: a standardized template for planning, preregistration, and reporting. *Psychological Methods*. https://doi.org/10.1037/met0000695
- Wilson, E. B. (1927). Probable inference, the law of succession, and statistical inference. *JASA*, 22(158), 209–212. https://doi.org/10.1080/01621459.1927.10502953

**Missing data and single-person time series**
- Hamaker, E. L., Asparouhov, T., Brose, A., Schmiedek, F., & Muthén, B. (2018). At the frontiers of modeling intensive longitudinal data: dynamic structural equation models for the affective measurements from the COGITO study. *Multivariate Behavioral Research*, 53(6), 820–841. https://doi.org/10.1080/00273171.2018.1446819
- Little, R. J. A., & Rubin, D. B. (2019). *Statistical Analysis with Missing Data* (3rd ed.). Wiley. https://doi.org/10.1002/9781119482260
- Rubin, D. B. (1976). Inference and missing data. *Biometrika*, 63(3), 581–592. https://doi.org/10.1093/biomet/63.3.581
- Schork, N. J. (2015). Personalized medicine: time for one-person trials. *Nature*, 520, 609–611. https://doi.org/10.1038/520609a
