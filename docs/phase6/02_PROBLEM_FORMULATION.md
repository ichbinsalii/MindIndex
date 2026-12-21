# Phase 6, deliverable 2: mathematical formulation of the research problem

**Status.** Research document, session 1 (2026-12-21). It fixes notation, the observation process,
the estimand hierarchy and what each level needs for identification. Sections 6–8 are provisional
and are meant to be challenged by the independent review before any simulation protocol is frozen.
Evidence labels as in `01_FAILURE_ANALYSIS.md` §0: [F] fact, [L] literature (DOI verified),
[M] repository simulation, [D] derivation, [H] hypothesis, [J] engineering judgement, [U] unknown.

**Research question (from the directive).** What is the strongest scientifically defensible
inference that MindIndex can extract from one person's longitudinal measurements of task
performance and self-reported behavioural or environmental exposures?

**Short answer (argued below).**
- From **passive** data: descriptive summaries, and model-based adjusted temporal associations with
  honest uncertainty, precision-gated and always accompanied by a sensitivity statement. Separately,
  and on a different axis, out-of-sample predictive value. **Not** causal effects **[D]**.
- **Causal** effects for one person are reachable only by **design**: randomized personal
  experiments, whose intention-to-treat effect is identified by the randomization itself **[D][L]**.

## 1. Observation process (what MindIndex actually records)

Facts from the code and the Phase 3 timing audit (`docs/STATISTICAL_ENGINE_PHASE3.md` §2) **[F]**:

| Symbol | Meaning |
|---|---|
| t ∈ {1, …, T} | Local calendar day (`localDateToDayNumber`); gaps are elapsed time |
| Y_{k,t} | Domain z of the first eligible session on day t, k ∈ {reaction, attention, working memory, processing speed}; relative to a frozen personal baseline, sign-adjusted, clamped to [−4, 4], rounded to 2 dp; exists only after calibration |
| h_t | Local hour of that session (stored, not modelled) |
| L_t | Log row for day t: short-form video minutes (15-min steps), screen minutes (contains video), sleep "last night" (the night ending on the morning of t), work hours, stress (0–10), ratings |
| R^Y_{k,t}, R^L_t | Observation indicators (session taken and eligible; log saved). 0 is a value, null is missing |
| — | One `updatedAtUtc` per log row; **no within-day order** between log fields and the session |
| — | The log screen writes only today; other dates arrive only via restore |

Consequences **[D]**: the same-day order of exposure and test is unknown, so temporal claims must use
X_{t−ℓ}, ℓ ≥ 1; covariates logged on the exposure day have ambiguous order; ratings on t may be
descendants of Y_t.

**Timing metadata and its analytical roles (erratum, session 2, after review item 7) [F][J].**
Session 1 wrote in places that no workload, mood state or within-day timing is recorded. That
overstated it. What is recorded, and what each item can and cannot do:

| Recorded item | Source | Role in an analysis of X_{t−1} → Y_t |
|---|---|---|
| Work hours W_d (self-report, 30-min steps, describes day d) | `lifestyle_logs.work_hours` | W_{t−2}: pre-exposure proxy for a persistent load. W_{t−1}: same day as the exposure, order unknown: confounder (load reduces free time and raises fatigue), competing use of time, or both. W_t: on the test day, may precede or follow the test. Measures hours, not intensity |
| Stress, fatigue, mood, energy, focus ratings (0–10, day d) | log row, check-in | Day t−2: pre-exposure proxies. Day t−1: ambiguous (confounder or mediator). Day t: possible descendants of Y_t |
| Session start time (`started_at_utc`, `utc_offset_min`), local hour h_t | `assessment_sessions` | Outcome-side covariate (time-of-day performance differences, precision). It is also a possible confounder if test time depends on the previous day's use (for example later tests after heavy-use days) |
| Device descriptor per session (`device_json`) | `assessment_sessions` | Outcome-side covariate: device changes shift reaction-time measures. A device change is a known structural break, not a confounder of daily exposure unless the device is also the viewing device |
| Last save of the log row (`updated_at_utc`) | `lifestyle_logs` | (i) A row last saved before the evening may under-record that day's exposure: an indicator of reporting error. (ii) If the last save of day t's row precedes day t's session, the logged values were reported before the test. That fixes the order of the report, not of all the exposure, and it is a behaviour-dependent selection |
| Not recorded | — | Illness, load beyond hours worked, caffeine (`caffeineCups` is retired: kept, not collected), test context (place, distraction), per-field entry times |

**Consequence for identification [J].** Work hours and the ratings let an analysis adjust for part
of the load and state that session 1 listed as unmeasured, with the timing roles above. They do not
make A2 (§3, E5) defensible. Same-day items have unknown order, earlier-day items are proxies,
illness and context stay unrecorded, and conditioning on a possible mediator can add bias. Session
time and save time are useful for sensitivity analyses and reporting-error indicators. They are not
a basis for identification.

## 2. A generative model class (the working truth for simulation, not a claim about people)

For one person, write for each domain k (index k dropped where clear):

- **Latent performance state:** η_t = μ(t) + s_t + Σ_{ℓ≥1} β_ℓ X*_{t−ℓ} + γ'C_t + δ U_t, where
  - μ(t) is practice and drift (a saturating learning curve plus slow drift; possibly level shifts),
  - s_t is persistent state (AR(1) with coefficient ψ, or AR(p)),
  - X*_t is the **true** exposure, C_t measured covariates, U_t **unmeasured** common causes
    (illness, load and state not captured by the recorded work hours and ratings, caffeine, test
    context; see the timing table in §1).
- **Measured score:** Y_t = clamp(η_t + m_t), with session measurement error m_t (variance σ_m²,
  possibly depending on device, hour, or exposure).
- **Exposure process:** X*_t = g(X*_{t−1}, U_t, C_t, Y_{t−1}, weekday) + ν_t (habit persistence,
  confounding, feedback).
- **Reported exposure:** X_t = round15(max(0, X*_t + u_t)) with reporting error u_t (recall,
  early save), possibly slips (decimal or unit errors).
- **Observation:** P(R^Y_t = 1, R^L_t = 1 | ·) may depend on X*, η, U (MNAR).

**Implication [D][L].** With m_t white, Y − μ is AR(1) + white noise, i.e. ARMA(1,1) (Granger &
Morris, 1976). The Phase 3/3.1 "assumptions hold" tier had σ_m² = 0 (`01_FAILURE_ANALYSIS.md` §4.4).
Any Phase 6 simulation must treat σ_m² > 0 as the default, with the single-session reliability
r = Var(s)/(Var(s) + σ_m²) spanning a range, because it is unmeasured **[F][U]**.

## 3. The six inferential categories, as estimands

The directive asks to keep six categories apart. Each is defined as a target, with what is needed to
identify it and what can be estimated.

### E1. Descriptive statistics
- **Target:** a functional of the realized, observed days, e.g. Δ̂ = med{Y_t : X_{t−1} ∈ B_hi} −
  med{Y_t : X_{t−1} ∈ B_lo}, with counts and missingness.
- **Identification:** none needed; it is a statistic of the sample.
- **What it cannot say:** anything about days not observed, about "typical" days, or about why.
  An interval would require a model of the day process (E2).
- **Status in the product:** this is `compare-1.0.0` on `claude/phase5-w1` (D-057) **[F]**.

### E2. Temporal association
- **Target:** for the detrended day process, θ_ℓ = Cov(Ỹ_t, X̃_{t−ℓ}) / Var(X̃_{t−ℓ}) (or a rank
  analogue), a property of a stochastic process, not of the sample.
- **Identification:** second-order stationarity of the detrended process; ergodicity (so that one
  person's time average converges); observation independent of (Y, X) given the included terms
  (MAR-type) for complete-case consistency (Rubin, 1976) **[L]**.
- **Inference:** must account for serial dependence (Bartlett, 1935) **[L]**.

### E3. Adjusted association
- **Target:** the coefficient of X_{t−1} in a stated linear projection of Y_t on
  {1, f(t), X_{t−1}, W_t} (W_t: covariates with established pre-exposure timing).
- **Metric caveat [D].** Under misspecification the projection depends on the metric (OLS versus the
  GLS working covariance): E-stress-confound gives −0.160 versus −0.115 (failure analysis §5.5).
  E3 must therefore be stated together with its working model, and the OLS/GLS contrast reported as
  a diagnostic.
- **Identification:** as E2, plus correct timing of W.
- **Interpretation:** an association "after accounting for W". Nothing more.

### E4. Predictive relationship
- **Target:** the expected out-of-sample improvement in one-step-ahead forecasts of Y_t when X's
  history is added to a reference information set:
  Δ_pred = E[ℓ(Y_t, Ŷ_t^{ref})] − E[ℓ(Y_t, Ŷ_t^{ref+X})], with a proper scoring rule ℓ (Gneiting &
  Raftery, 2007) **[L]**, evaluated prequentially (Dawid, 1984) **[L]**.
- **Identification:** stationarity of the predictive relation over the evaluation window.
- **Key property:** it is **checkable on the user's own future days** without any causal assumption.
  It is Granger's (1969) notion **[L]**, which is predictive, not causal: confounding and reverse
  causation predict well.
- **It is a different axis, not a higher rung** than E3 (§6).

### E5. Within-person effect under specified assumptions (observational)
- **Potential outcomes:** Y_t(x̄_{t−1}) for exposure histories. The lag-1 effect of +30 minutes,
  holding the earlier history at its observed value ("excursion" effect, cf. Boruvka et al., 2018
  **[L]**):
  τ = (1/T) Σ_t E[Y_t(X̄_{t−2}, X_{t−1} + 30) − Y_t(X̄_{t−2}, X_{t−1})].
- **Identification conditions:**
  - A1 consistency (the recorded exposure is the exposure that acted; no reporting error);
  - A2 sequential exchangeability: X_{t−1} ⊥ Y_t(·) | H_{t−1}, the measured history;
  - A3 positivity;
  - A4 correct temporal ordering of every adjusted variable;
  - A5 ignorable observation given H_{t−1};
  - A6 a correct outcome model (or a nonparametric estimator with enough data).
  Under A1–A6 and a linear model, τ equals the E3 coefficient with W = H.
- **Assessment [F][J]:** A2 fails whenever unrecorded states (illness, load beyond hours worked,
  test context) drive both video use and performance. Work hours and the stress and mood ratings are
  recorded, but on the exposure day their order relative to the exposure is unknown, and earlier
  days give only proxies (§1, timing table; corrected in session 2). A1 fails by reporting error. A4 is unknowable for same-day stress
  and work. So E5 is **not point-identified** from MindIndex's passive data. It can be reported only
  as a **sensitivity statement** (Proposition 2).

### E6. Causally identified effect (by design)
- **Design:** an assignment A_b ∈ {0, 1} (e.g. "keep short-form video under 30 minutes this week")
  randomized over blocks b from a seed fixed before the first block; washout days excluded.
- **Target (finite population, the person's own days):**
  τ_ITT = (1/|D|) Σ_{t∈D} [Y_t(a = 1) − Y_t(a = 0)] over the non-washout days D.
- **Identification:** by the randomization, given consistency and carryover shorter than the washout
  (Bojinov & Shephard, 2019, for time-series potential outcomes; Duan et al., 2013; Vohra et al.,
  2015) **[L]**. Fisher's sharp null is testable exactly by the randomization distribution; missing
  outcomes need bounds (Phase 4 audit §5.B) **[F]**.
- **Effect of actual exposure (dose), E6b:** the assignment is an encouragement. The effect of video
  minutes themselves needs instrumental-variable assumptions (exclusion: assignment affects
  performance only through video; monotonicity) (Angrist, Imbens & Rubin, 1996) **[L]**. Exclusion is
  doubtful because of expectancy; E6b stays an assumption-labelled secondary estimand.

## 4. Identification results

**Proposition 1 (non-identification under unmeasured confounding) [D].** Let the data follow §2
with δ ≠ 0 and U unmeasured, and let the analyst fit E3 with W = measured history. For any value of
the structural lag-1 effect β₁ there is an (U, δ, loading of U on X*) that yields the same law of the
observed (Y, X, W, R). In the linear Gaussian case,
plim β̂ = β₁ + δ·κ_U, κ_U = Cov(X̃*, Ũ)/Var(X̃*) in the estimator's metric (tildes: residualized on the
model's other columns), so (β₁, δκ_U) is identified only through their sum.
*Verified numerically for the repository's generators* (failure analysis V7): E-stress-confound
−0.115 versus target −0.120; E-unmeasured +0.040 versus +0.043.

**Proposition 2 (sensitivity as partial identification) [D][L].** With bounds on the confounding
strength, β₁ is partially identified. For linear models, Cinelli & Hazlett (2020) express the bias
through the partial R² of U with the exposure and with the outcome and define a robustness value
(the strength that would move the estimate to 0, or its interval to include 0) **[L]**. This is the
honest form of E5: "an unmeasured factor that explains at least x% of the residual variation of both
your video minutes and your scores would be enough to explain this association away".

**Proposition 3 (consistency to the wrong target; confidence grows with data) [D][M].** If
δκ_U ≠ 0, then β̂ → β₁ + δκ_U and SE → 0, so P(reject β₁ = 0) → 1 even when β₁ = 0. In the Phase 3.1
pilot, W:M1 rejected in 22–26% of E-stress-confound null-domain datasets at 120 days. A normal
approximation gives about 0.6 at 365 days (failure analysis V8, §4.2). **That figure is an
approximation, not validated by simulation (review S1 item 9).**

**Proposition 4 (measurement error under quasi-differencing) [D].** With exposure residual variance
s², lag-1 autocorrelation ρ_x, white reporting error σ_u² and working coefficient φ,
λ_GLS = s²(1 + φ² − 2φρ_x) / [s²(1 + φ² − 2φρ_x) + σ_u²(1 + φ²)] < λ_OLS = s²/(s² + σ_u²) iff φρ_x > 0.
Habitual (persistent) exposures are therefore attenuated much more under GLS or any differencing
(failure analysis §4.4; cf. Griliches & Hausman, 1986 **[L]**).

**Proposition 5 (residual dependence after AR(1) whitening) [D]; exploratory Monte Carlo support
[E] in session 2 (`prop5_check.out`; protocol v0 §9).** Assumptions: x and (s, m) are independent
stationary processes, i.e. strict exogeneity with factorising fourth moments. φ is at its
pseudo-true value, and T → ∞. Feedback from Y to x, or error variance that depends on x, breaks the
factorisation. If Y − μ = s + m, s AR(1)(ψ),
m white, reliability r, and Var(Y − μ) is normalized to 1, then a Gaussian AR(1) fit converges to
φ* = rψ, and the whitened residuals
w_t = Y_t − φ*Y_{t−1} have ρ_w(1) = φ*²(φ* − ψ)/γ_w(0) < 0 and
γ_w(h) = φ*ψ^{h−2}(ψ − φ*)(1 − ψφ*) > 0 for h ≥ 2. Their dependence is ignored by independent wild
multipliers; the variance ratio for a whitened AR(1)(ρ_x) regressor is Σ_h ρ_x*(h)ρ_w(h), up to
1.50 in the grid computed (ψ 0.8, r 0.5, ρ_x 0.9) and ≤ 1.03 for ρ_x ≤ 0.6
(`identification_checks.py` §F).

**Proposition 6 (precision) [D].** At the precision the Phase 3.1 pilot achieved, standardized
effects of 0.1 per 30 minutes have power 0.16 at 120 days and significant estimates are exaggerated
2.6-fold; 80% power needs roughly 750–1,050 complete days (failure analysis §4.3). Reporting by
statistical significance is therefore structurally misleading for small effects (Gelman & Carlin,
2014; Button et al., 2013) **[L]**.

**Proposition 7 (repeated looks) [D, from the record].** Daily re-analysis from 14 to 365 days gives
a null about a 36% chance of appearing significant at least once (Track A draft revision 1,
`docs/validation/v3-criteria-calcs/looks.py`) **[F]**. Time-uniform confidence sequences control this
by construction (Howard et al., 2021; Ramdas et al., 2023) **[L]**, at the cost of width.

**Proposition 8 (randomization) [D][L].** Under block randomization with a stored seed and the
conditions of E6, the randomization distribution of the difference in means is known exactly under
the sharp null, whatever the serial dependence, practice curve or unmeasured U, because those are
fixed under the sharp null and only the assignment varies (Fisher's argument; Bojinov & Shephard,
2019). Power, by contrast, depends on the number of randomization units: with weekly blocks over
28–42 days no two-sided p < 0.05 is even attainable (Phase 4 audit §5.B) **[F]**.

## 5. Consequences for the research question

1. **E5 from passive data is not defensible** as a point claim (Propositions 1, 3) **[D]**. The
   directive's Tier 5 for observational data should therefore be removed, not developed.
2. **E3 is the ceiling of passive inference**, and only with: an explicit working model; precision
   gating instead of significance labels (Proposition 6); a sensitivity statement (Proposition 2);
   a defined look schedule or a time-uniform method (Proposition 7); and a measurement model that
   admits session error (Propositions 4–5) **[D][J]**.
3. **E4 is independently valuable** because the user's own future data can falsify it, but it must
   never be worded as influence **[J]**.
4. **E6 is the only route to a causal statement**, and it needs 8–12 weeks of weekly blocks even for
   large effects (Phase 4 §5.B) **[F]**. It answers a different question ("does following this plan
   change my scores?") than E3 ("are my scores lower after high-video days?") **[D]**.

## 6. Provisional capability architecture (to be revised after review)

The directive proposes one ladder (Tier 0–5). **Legitimate disagreement:** a predictive
relationship is not stronger causal evidence than an adjusted association; it answers another
question, and a confounded association can predict very well. I propose **two axes** plus a
sensitivity layer **[J]**:

**Axis A, causal evidence.**

| Level | Claim | Source | Minimum conditions (provisional) |
|---|---|---|---|
| A0 | "Not enough information yet" (abstain) | — | Default |
| A1 | Descriptive: "on your days after …, scores were …" | E1 | Fixed bands, minimum days per group, counts and missingness shown |
| A2 | Temporal association with uncertainty | E2/E3 without covariates | Model-based interval; precision gate; diagnostics pass; fixed look schedule |
| A3 | Adjusted association with sensitivity statement | E3 + Prop. 2 | A2 conditions; pre-exposure covariates only; robustness value shown; OLS/GLS contrast within tolerance |
| A4 | Effect of following a plan (randomized) | E6 | Pre-registered personal experiment; stored seed; washout; one primary outcome; fixed horizon; bounds for missing days |
| A4b | Effect of the behaviour itself | E6b | A4 plus explicit IV assumptions, labelled |

**Axis B, predictive value.**

| Level | Claim | Source | Minimum conditions (provisional) |
|---|---|---|---|
| B0 | None shown | — | Default |
| B1 | "Knowing your … helps predict tomorrow's score by …" | E4 | Prequential gain with a dependence-aware interval excluding 0 over a held-out forward window; never worded as influence |

**Abstention (A0/B0) is the default** and is triggered by any failed gate: too few complete days,
precision gate not met, φ̂ near the unit root, concentrated leverage, implausible entries, a
detected structural break, residual dependence beyond tolerance, or a look outside the schedule.
The gates and their thresholds must be fixed **before** formal validation and validated as part of
the method (abstention rate is a reported measure, §8).

**Precision gate (proposal).** Show an A2/A3 estimate only if its 95% interval half-width is at most
a pre-specified multiple of the smallest effect of interest (SESOI) (cf. Lakens, Scheel & Isager,
2018 **[L]**). The SESOI is an owner/expert decision; the Phase 3 placeholder (0.2 baseline units per
30 minutes) is not a validated value **[F]**.

## 7. Method screening (preliminary; the full comparison is deliverable 4)

Screening only: which methods deserve the full evaluation of the directive's §5 criteria. Rejections
state the assumption MindIndex cannot meet.

| Method | Estimand | Decisive assumption | Screening decision |
|---|---|---|---|
| Dynamic regression / GLS-AR(p) with wild bootstrap (W, Phase 3.1) | E3 | Whitened innovations uncorrelated (Prop. 5) | **Keep** as the incumbent baseline |
| State-space / Bayesian dynamic linear model with observation noise (West & Harrison, 1997; Durbin & Koopman, 2012) | E3, E4 | Correct state and observation equations; priors | **Evaluate**: models session error (Prop. 5), gaps (Kalman filter) and slowly varying levels natively |
| Gaussian process regression | E3 (trend-adjusted) | Kernel hyperparameters identifiable at n ≤ 365 | **Evaluate only as a trend-sensitivity analysis**: a flexible time trend can absorb exposure signal (confounding by time) |
| Generalized least squares (static) | E3 | As W | Subsumed by dynamic regression |
| Robust regression (MM, GM, x-weighted) | E3 | Contamination model; inference with AR errors unresolved (Phase 3.2) | **Evaluate** for distributed slips (F3) |
| Distributed lag models, incl. constrained/non-linear lags (Gasparrini et al., 2010) | E2/E3 over lags | Enough data for the lag basis | **Evaluate** with ≤ 2–3 basis parameters |
| Bayesian hierarchical across users | Population-informed E3 | Multi-user data and consent; conflicts with local-first design and "no population norms" for scores | **Reject now** (infeasible); revisit for nuisance parameters only, after a consented study |
| Hierarchical within person (across the 4 domains / exposures) | E3 with partial pooling | Exchangeability across domains | **Evaluate** as an alternative to BH multiplicity (Gelman, Hill & Yajima, 2012) |
| Observational N-of-1 frameworks (McDonald et al., 2017; Daza, 2018) | E3/E5 | A2 sequential exchangeability | Same as dynamic regression for estimation; **E5 claims rejected** (§5) |
| Experimental N-of-1 / randomized personal experiments (Duan et al., 2013; Vohra et al., 2015) | E6 | Carryover < washout; adherence measurable | **Keep**: the only causal route |
| Micro-randomized designs (Klasnja et al., 2015; Liao et al., 2016) | Proximal E6 | Daily randomizable, short-acting exposure | **Evaluate** only for short-acting exposures; habits carry over |
| Granger-type predictive tests, prequential evaluation | E4 | Stationarity of the predictive relation | **Keep** on axis B |
| Bayesian structural time series / CausalImpact (Brodersen et al., 2015) | Effect of an intervention date | Control series unaffected by the intervention | **Reject for passive data** (no unaffected control series); a randomized design dominates for experiments |
| Time-series causal discovery (e.g. PCMCI; Runge et al., 2019) | Causal graph | Causal sufficiency, faithfulness, many observations | **Reject**: unmeasured U and n ≤ 365 |
| Marginal structural models (Robins, Hernán & Brumback, 2000) | E5 for exposure histories | Sequential exchangeability given measured confounders, positivity | **Reject for production**: A2 not defensible; IPW unstable at small n |
| Sensitivity analysis for unmeasured confounding (Cinelli & Hazlett, 2020; VanderWeele & Ding, 2017; Ding & VanderWeele, 2016) | Bounds on E5 | Interpretable sensitivity parameters | **Keep** as a mandatory layer of A3 |
| Time-uniform confidence sequences (Howard et al., 2021) | Any monitored estimate | Martingale structure; serial dependence handling for regression is an open question here | **Evaluate** for repeated looks |
| Randomization inference | E6 | Design | **Keep** |

## 8. Requirements for the Phase 6 simulation protocol (to be frozen before any formal run)

Not the protocol itself (deliverable 6); the constraints it must meet, derived from the failure
analysis.

1. **Targets.** Report τ_S (structural), τ_O (in a stated metric) and the gap for every scenario.
   Interpretation errors are judged against τ_S, calibration against τ_O. **Tier E must have
   verdicts**: the rate at which a method plus its wording would assert an effect where τ_S = 0.
2. **Realistic default noise.** Session error (r < 1) in the default tier; exposure persistence
   spanning weak to habitual (ρ_x up to 0.9); exposure reporting error; slips; level shifts.
3. **Effect sizes.** Include small effects (0.05–0.1 standardized per 30 minutes) and report Type S
   and Type M errors, not power alone.
4. **Decision rules with known operating characteristics.** Monte Carlo sizes chosen so that a
   method at nominal passes with probability ≥ 0.8 per gate; an explicit multiplicity allowance
   across cells (or a pooled/hierarchical criterion); safety and adequacy gates separated (as the
   Track A draft began to do) **[F]**.
5. **Refusal-aware measures.** Unconditional harm (assertions that are wrong) as a primary measure;
   abstention rate reported with its reasons; no measure that refusals can escape.
6. **Repeated looks.** Evaluate the product's actual look schedule, not a single final look.
7. **Ties.** Exact rational comparisons for bootstrap p-values; one stated convention.
8. **Seeds.** New development namespace only; confirmation namespace sealed until the protocol and
   code are frozen (`docs/phase6/SEED_REGISTRY.md`).
9. **Cost.** On-device feasibility measured (JavaScript, one core), alongside the container cost.

## References (DOIs resolved in Crossref on 2026-12-21; see `docs/validation/phase6-calcs/crossref_2026-12-21.tsv`)

- Angrist, J. D., Imbens, G. W., & Rubin, D. B. (1996). Identification of causal effects using instrumental variables. *JASA*, 91(434), 444–455. https://doi.org/10.1080/01621459.1996.10476902
- Bartlett, M. S. (1935). *JRSS*, 98(3), 536–543. https://doi.org/10.2307/2342284
- Bojinov, I., & Shephard, N. (2019). Time series experiments and causal estimands: Exact randomization tests and trading. *JASA*, 114(528), 1665–1682. https://doi.org/10.1080/01621459.2018.1527225
- Boruvka, A., Almirall, D., Witkiewitz, K., & Murphy, S. A. (2018). Assessing time-varying causal effect moderation in mobile health. *JASA*, 113(523), 1112–1121. https://doi.org/10.1080/01621459.2017.1305274
- Brodersen, K. H., et al. (2015). Inferring causal impact using Bayesian structural time-series models. *Annals of Applied Statistics*, 9(1), 247–274. https://doi.org/10.1214/14-AOAS788
- Button, K. S., et al. (2013). Power failure: Why small sample size undermines the reliability of neuroscience. *Nature Reviews Neuroscience*, 14(5), 365–376. https://doi.org/10.1038/nrn3475
- Cinelli, C., & Hazlett, C. (2020). Making sense of sensitivity: Extending omitted variable bias. *JRSS B*, 82(1), 39–67. https://doi.org/10.1111/rssb.12348
- Daza, E. J. (2018). Causal analysis of self-tracked time series data using a counterfactual framework for N-of-1 trials. *Methods of Information in Medicine*, 57(S 01), e10–e21. https://doi.org/10.3414/ME16-02-0044
- Dawid, A. P. (1984). Statistical theory: The prequential approach. *JRSS A*, 147(2), 278–292. https://doi.org/10.2307/2981683
- Ding, P., & VanderWeele, T. J. (2016). Sensitivity analysis without assumptions. *Epidemiology*, 27(3), 368–377. https://doi.org/10.1097/EDE.0000000000000457
- Duan, N., Kravitz, R. L., & Schmid, C. H. (2013). Single-patient (n-of-1) trials. *Journal of Clinical Epidemiology*, 66(8), S21–S28. https://doi.org/10.1016/j.jclinepi.2013.04.006
- Durbin, J., & Koopman, S. J. (2012). *Time Series Analysis by State Space Methods* (2nd ed.). Oxford University Press. https://doi.org/10.1093/acprof:oso/9780199641178.001.0001
- Gasparrini, A., Armstrong, B., & Kenward, M. G. (2010). Distributed lag non-linear models. *Statistics in Medicine*, 29(21), 2224–2234. https://doi.org/10.1002/sim.3940
- Gelman, A., & Carlin, J. (2014). *Perspectives on Psychological Science*, 9(6), 641–651. https://doi.org/10.1177/1745691614551642
- Gelman, A., Hill, J., & Yajima, M. (2012). Why we (usually) don't have to worry about multiple comparisons. *Journal of Research on Educational Effectiveness*, 5(2), 189–211. https://doi.org/10.1080/19345747.2011.618213
- Gneiting, T., & Raftery, A. E. (2007). Strictly proper scoring rules, prediction, and estimation. *JASA*, 102(477), 359–378. https://doi.org/10.1198/016214506000001437
- Granger, C. W. J. (1969). Investigating causal relations by econometric models and cross-spectral methods. *Econometrica*, 37(3), 424–438. https://doi.org/10.2307/1912791
- Granger, C. W. J., & Morris, M. J. (1976). *JRSS A*, 139(2), 246–257. https://doi.org/10.2307/2345178
- Griliches, Z., & Hausman, J. A. (1986). *Journal of Econometrics*, 31(1), 93–118. https://doi.org/10.1016/0304-4076(86)90058-8
- Howard, S. R., Ramdas, A., McAuliffe, J., & Sekhon, J. (2021). Time-uniform, nonparametric, nonasymptotic confidence sequences. *Annals of Statistics*, 49(2), 1055–1080. https://doi.org/10.1214/20-AOS1991
- Klasnja, P., et al. (2015). Microrandomized trials: An experimental design for developing just-in-time adaptive interventions. *Health Psychology*, 34(Suppl), 1220–1228. https://doi.org/10.1037/hea0000305
- Lakens, D., Scheel, A. M., & Isager, P. M. (2018). Equivalence testing for psychological research: A tutorial. *AMPPS*, 1(2), 259–269. https://doi.org/10.1177/2515245918770963
- Liao, P., Klasnja, P., Tewari, A., & Murphy, S. A. (2016). Sample size calculations for micro-randomized trials in mHealth. *Statistics in Medicine*, 35(12), 1944–1971. https://doi.org/10.1002/sim.6847
- McDonald, S., et al. (2017). The state of the art and future opportunities for using longitudinal n-of-1 methods in health behaviour research. *Health Psychology Review*, 11(4), 307–323. https://doi.org/10.1080/17437199.2017.1316672
- Ramdas, A., Grünwald, P., Vovk, V., & Shafer, G. (2023). Game-theoretic statistics and safe anytime-valid inference. *Statistical Science*, 38(4), 576–601. https://doi.org/10.1214/23-STS894
- Robins, J. M., Hernán, M. Á., & Brumback, B. (2000). Marginal structural models and causal inference in epidemiology. *Epidemiology*, 11(5), 550–560. https://doi.org/10.1097/00001648-200009000-00011
- Rubin, D. B. (1976). *Biometrika*, 63(3), 581–592. https://doi.org/10.1093/biomet/63.3.581
- Runge, J., et al. (2019). Inferring causation from time series in Earth system sciences. *Nature Communications*, 10(1). https://doi.org/10.1038/s41467-019-10105-3
- VanderWeele, T. J., & Ding, P. (2017). Sensitivity analysis in observational research: Introducing the E-value. *Annals of Internal Medicine*, 167(4), 268–274. https://doi.org/10.7326/M16-2607
- Vohra, S., et al. (2015). CONSORT extension for reporting N-of-1 trials (CENT) 2015 statement. *BMJ*, 350, h1738. https://doi.org/10.1136/bmj.h1738
- West, M., & Harrison, J. (1997). *Bayesian Forecasting and Dynamic Models* (2nd ed.). Springer. https://doi.org/10.1007/b98971
