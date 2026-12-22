# Phase 6, deliverable 4: method comparison

**Status:** draft for independent review (session 2, 2026-12-21; §7 added in session 3). Research only; nothing here is
wired into production.

**Evidence labels:**
- [F] fact from the repository record;
- [L] statement from a verified source (the claim-level reading status is in `03_LITERATURE.md`);
- [M] mathematical implication;
- [D] my derivation;
- [E] exploratory result on development seeds (session 2);
- [H] hypothesis;
- [J] engineering judgment;
- [U] unknown.

**Inputs:**
- formulation `02_PROBLEM_FORMULATION.md` (estimands E1–E6, Propositions 1–8, screening in §7);
- independent review S1 (`reviews/S1-review.md`), items 2, 3, 6, 8 and 10;
- exploratory checks of session 2 (`EXPLORATORY_S2_PLAN.md`, results in §6 below).

## 1. What every passive method is compared against: the reportable estimand

Review item 3 asks for one estimand before OLS, GLS and state-space estimators are compared. This
is my proposal. The protocol (`05_SIMULATION_PROTOCOL_v0.md` §2) makes it operational.

**Primary E3 estimand θ_E3 (OLS metric, fixed conditioning set) [D][J].**
- **Definition.** Fix a person's analysis window: the observed days O within a calendar span of T
  days. θ_E3 is the coefficient on X_{t−1} in the population least-squares projection of Y_t on
  z_t = (1, f(t), X_{t−1}, C_t), with expectations taken over the generating process and the
  observation pattern:

  θ_E3 = e_x' [E Σ_{t∈O} z_t z_t']⁻¹ E Σ_{t∈O} z_t Y_t.

- **Conditioning set.** C_t is fixed in advance and contains only items with established
  pre-exposure timing (formulation §1, timing table):
  - the weekdays of t − 1 and t;
  - sleep logged on t − 1;
  - work hours and stress logged on t − 2.

  f(t) is a **fixed analysis basis** for practice and drift, for example (log(1 + t), t), identical
  for every method. It is not the generator's true curve. Defining the estimand with the true curve
  would give a target that no analysis model can aim at. With a fixed basis, misspecified practice
  effects become part of what θ_E3 contains, the same for all methods (correction made during
  session 2, before any result used it).
- **Wording.** "Over these T days, on days after you logged 30 more minutes of short-form video,
  your [domain] score was on average θ points higher (or lower) than on comparable days (same
  weekdays, the previous night's sleep, work and stress two days earlier). This is an association.
  It does not show that the video caused the difference."
- **Why the OLS metric.**
  1. It is defined without a model for the error process, so it does not move when the analyst
     changes the error model. The GLS target τ_O of Phase 3.1 does move: in E-stress-confound it
     is −0.120, against an OLS-metric value of −0.160 (session 1, `identification_checks.out` D).
  2. It is what the wording says.
  3. Under strict exogeneity (E[e_t | X_s, C_s for all s] = 0) every estimator below that is
     consistent at all is consistent for it.
- **What the OLS metric costs.** Under lag-1 feedback (X_{t−1} responds to Y_{t−1}) with AR(1)
  errors, GLS with the true φ is consistent for the structural β while the OLS projection is not
  [D] (session 1, failure analysis §5). So θ_E3 can be an accurate association that points away
  from the effect of acting on it. Review item 5 is right that this is not a false causal claim. I
  therefore keep the structural value as a secondary diagnostic, never as the truth against which
  an association statement is scored (protocol §5).
- **Secondary estimands.**
  - θ_dyn: the same projection with Y_{t−1} added to z_t ("compared with days that started from
    similar performance"). It is closer to β under feedback, but it is attenuated by the session
    error in Y_{t−1} [L: Schuurman et al. 2015; Staudenmayer & Buonaccorsi 2005].
  - τ_O: the Phase 3.1 pseudo-true GLS coefficient, kept for continuity with the historical
    record only.

**Consequence for evaluation [J].** An efficient estimator (GLS, state-space) is scored by its
bias, coverage and error rates for θ_E3. Where it estimates something else under non-exogeneity,
that counts against it for this estimand. A divergence between the OLS and GLS estimates on real
data is itself a non-exogeneity diagnostic, not a refinement.

## 2. Criteria

| Code | Criterion |
|---|---|
| K1 | Target: which estimand the method is consistent for, and under which assumptions |
| K2 | Validity under serial dependence of the AR(1) + session-error kind (ARMA(1,1)); Proposition 5 |
| K3 | Calendar gaps and missing days, without interpolation (product guardrail) |
| K4 | Measurement error in the exposure (attenuation, Proposition 4) and in the outcome |
| K5 | Practice effects, drift, level shifts (non-stationarity) |
| K6 | Gross entry errors (slips): robustness or detection |
| K7 | Small samples: T = 30–120 calendar days with about 20% of days missing |
| K8 | Can abstain: explicit refusal conditions (leverage, weak identification, boundary estimates) |
| K9 | Interpretability of the output for a user, within the guardrails |
| K10 | Cost on a phone: pure TypeScript, no native library, about one second per analysis |
| K11 | Validation burden: what a simulation study must show, and whether historical evidence exists |
| K12 | Repeated looks: behaviour under the product's look schedule (Proposition 7) |

Scale: ✓ meets, ~ partly, ✗ fails, ? unknown. Each entry carries its evidence label in the notes.

## 3. Comparison

### 3.1 Passive data, estimand θ_E3 (axis A, levels A2–A3)

| ID | Method | K1 | K2 | K3 | K4 | K5 | K6 | K7 | K8 | K10 | K11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| P0 | Descriptive comparison (`compare-1.0.0` on `claude/phase5-w1`): no inference | n/a (E1) | n/a | ✓ | n/a | ~ | ~ | ✓ | ✓ | ✓ | low |
| P1 | Production Spearman + BH on `main` | ✗ | ✗ [F] | ~ | ✗ | ✗ | ~ | ✗ | ~ | ✓ | historical baseline only |
| P2 | OLS + fixed-b HAC, bootstrap critical values (Phase 2.1 C1 extended to the multivariable slope) | ✓ θ_E3 without an error model [M] | ~ [L: Kiefer & Vogelsang 2005] | ✓ amplitude-modulated kernel [F] | ✗ (no method here corrects attenuation) | ✓ with f(t) | ~ | ? (C1 qualified for a bivariate rank statistic, D-048; slope and n < 100 unvalidated) | ~ | ✓ ms | medium |
| P3 | OLS point + parametric sandwich (ARMA(1,1) or state-space error covariance fitted to OLS residuals) | ✓ θ_E3 [M] | ✓ if the error model is adequate [M] | ✓ | ✗ | ✓ | ~ | ? | ~ (weak MA identification) | ✓ tens of ms | medium |
| P4 | OLS + dependent wild bootstrap or block bootstrap | ✓ θ_E3 | ~ [L: Shao 2010; Künsch 1989; Politis & Romano 1994] | ~ (blocks across gaps) | ✗ | ✓ | ~ | ✗ likely (block length versus T ≤ 120) [J] | ~ | ~ B refits | medium |
| P5 | **W** (AR(1) GLS + HC3 + Rademacher wild bootstrap): incumbent benchmark | ~ τ_O; θ_E3 only under exogeneity [D] | ✗ when Σ_h ρ_x̃ρ_w > 1 [D][E] (§6) | ✓ [F] | ✗ (worse than OLS when φρ_x > 0, Proposition 4) | ✓ | ~ (leverage refusal) [F] | ✓ size in AR(1) scenarios [F] | ✓ [F] | ~ 0.4–0.9 s simple design, 3–12 s full v2 [F] | historical: Phase 3.1 pilot negative |
| P6 | C2 (AR(1) GLS + restricted parametric bootstrap) | as P5 | ✗ (same AR(1) error model) [D] | ✓ | ✗ | ✓ | ✗ (no leverage refusal) [F] | ✓ in AR(1) scenarios [F] | ~ | ~ 1–4 s [F] | historical: Phase 2.1 qualified, Phase 3.1 benchmark |
| P7 | **State-space regression**: latent AR(1) state + white session noise + regression on X_{t−1}, C_t; Kalman ML; Wald, profile or bootstrap intervals | ~ θ_E3 only under exogeneity [D] | ✓ the error model includes the noise [M][L: Durbin & Koopman 2012] | ✓ the Kalman filter skips missing days [L] | ~ outcome noise modelled; exposure error not | ✓ | ~ | ? weak identification of (ψ, r) at T ≤ 120 [J] | needs a rule for boundary or weak identification [J] | ~ grid over (ψ, r): tens of ms per fit, seconds with a bootstrap | high (new) |
| P8 | Dynamic regression with lagged outcome (ARDL): θ_dyn | ✓ θ_dyn | ~ | ~ (Y_{t−1} missing after a gap) | ✗ (Y_{t−1} error adds bias) [L] | ✓ | ~ | ~ | ~ | ✓ | medium |
| P9 | Finite distributed lag (lag-sum), constrained | ~ different estimand (cumulative) | ~ | ~ | ✗ | ✓ | ~ | ✗ (more parameters, weak effects) [J] | ~ | ✓ | medium |
| P10 | Robust (Huber or MM) variants of P2/P3 | ~ a different functional under contamination | ~ | ✓ | ✗ | ✓ | ✓ | ? | ~ | ✓ | medium; sensitivity layer only |

### 3.2 Methods screened out for passive data, with the assumption that fails

| Method | Decision | Reason |
|---|---|---|
| Bayesian DLM with a time-varying coefficient [L: West & Harrison 1997] | Not for E3 inference; possible on axis B | A time-varying β is a different estimand. Priors would carry the result at T ≤ 120 [J] |
| Gaussian-process regression | Trend component at most | Hyperparameters weakly identified at this T. Gives no estimand beyond θ_E3 with a flexible f(t) [J] |
| Bayesian hierarchical model across users | Rejected | No multi-user data or consent. Pooling across users brings population information into a person's result, against the no-population-norms guardrail [F][J] |
| Granger causality, PCMCI, convergent cross mapping | Rejected for causal claims | Causal sufficiency and correct timing fail (Proposition 1) [L: Granger 1969; Runge et al. 2019; Eichler 2012]. Granger-type predictive gain moves to axis B (B1) |
| Marginal structural models, IPTW, g-formula | Rejected | They need sequential exchangeability A2, which fails (formulation §3 E5) [L: Robins et al. 2000] |
| CausalImpact (BSTS), synthetic control | Rejected for passive data | No intervention time and no untreated control series for a continuous daily exposure [L: Brodersen et al. 2015] |
| E-value | Rejected for this outcome | Built for risk ratios. Conversions for continuous outcomes add assumptions [L: VanderWeele & Ding 2017] |

### 3.3 Layers that sit on top of an E3 method

| ID | Layer | Assessment |
|---|---|---|
| S1 | Partial-R² sensitivity bounds [L: Cinelli & Hazlett 2020] adapted to serial dependence | The bias bound for the point estimate is an algebraic property of the projection: \|bias\| = √(R²_{Y~U\|X,C} · R²_{X~U\|C} / (1 − R²_{X~U\|C})) · sd(Y⊥X,C) / sd(X⊥C). It holds whatever the error dependence [M]. The interval version must not use the classical OLS standard error and n − k df (review item 6). Proposal: [θ̂ − b_max − q·SE_dep, θ̂ + b_max + q·SE_dep], with SE_dep and q from the chosen dependence-aware method. Benchmarking R² against recorded covariates (e.g. "U as strong as work hours") is itself noisy at T ≤ 120 and must be reported as assumption-dependent [J] |
| S2 | Precision gate (formulation §6): no directional statement unless the interval half-width is below a pre-set fraction of the SESOI | Needed for the Type S and Type M risk (Proposition 6). The SESOI is an owner and product decision [J] |
| S3 | Look schedule: fixed monthly looks with α-spending, against anytime-valid confidence sequences [L: Howard et al. 2021; Ramdas et al. 2023] | Fixed looks are simple and testable. Off-the-shelf anytime-valid methods assume martingale structure that serially dependent regression residuals do not have, so they are a research option, not a v0 candidate [J] |
| S4 | Entry validity and slip screening (D-041) before any fit | Keep as historical behaviour [F] |

### 3.4 Axis B (predictive value) and axis A4 (randomized personal experiments)

| ID | Method | Assessment |
|---|---|---|
| B1 | Prequential comparison of one-day-ahead forecasts of Y_t with and without X_{t−1} [L: Dawid 1984], proper scoring rules [L: Gneiting & Raftery 2007], dependence-aware comparison of score differences [L: Diebold & Mariano 1995] | Adds no causal evidence by construction. Its target is forecast gain, not θ_E3. Needs a minimum evaluation window and abstention below it [J] |
| R1 | Randomized personal experiment, intention-to-treat effect of the assignment, Fisher randomization test with the stored assignment seed [L: Bojinov & Shephard 2019] | The only route to A4 (E6). Exact under the sharp null. Weekly blocks limit carryover. The ITT effect is the effect of the assignment, not of the exposure. Missing outcomes need a stated rule (complete-case under MCAR plus a worst-case bound) [J] |
| R2 | Exposure (dose) effect by instrumental variables, with the assignment as the instrument [L: Angrist et al. 1996] | Secondary (A4b). Needs exclusion (the assignment affects performance only through exposure) and monotonicity. Both are plausible but not testable. Adherence is self-reported, so dose has reporting error [J] |
| — | Constraint | No human-participant research is authorised. R1 and R2 are designed and simulated only (review item 10; D-P6-01) [F] |

## 4. Candidates proposed for protocol v0

| Role | Methods | Reason |
|---|---|---|
| Baselines | P0, P1 | Reference behaviour of what exists |
| Primary candidates for θ_E3 | P2, P3, P7 | Each attacks the failure Proposition 5 exposes: P2 and P3 without trusting an AR(1) error model, P7 by modelling the noise |
| Incumbent benchmark | P5 (W) | Review item 2. Benchmark, not presumptive architecture |
| Optional benchmark | P6 (C2) | Only if budget allows. Its error model is the same as W's |
| Secondary estimand | P8 for θ_dyn, inference as P2 | Feedback diagnostic |
| Layers | S1, S2, S3, S4 | Applied to every primary candidate identically |
| Axis B | B1 | Separate axis |
| Axis A4 | R1, R2 | Design simulation only |
| Deferred | P4, P9, P10 | Low expected value at T ≤ 120 [J]. P10 enters only as a sensitivity layer |

## 5. Weak points of this comparison (self-critique)

- Most K7 entries are "?" because no candidate except W and C2 has been run at T ≤ 120 in the
  multivariable design. The table ranks hypotheses, not evidence.
- P7's weak identification is a known property of ARMA(1,1) near root cancellation. Its practical
  size at T = 60–120 is unknown [U]. It may force P7 to abstain often, which counts against it on
  usefulness, not on safety.
- No method in the table corrects exposure measurement error (K4). Correction needs a validation
  sub-study, for example logged against reported screen time [L: Parry et al. 2021], which is
  human research and is not authorised. The protocol therefore treats attenuation as a known bias
  to be reported, not removed.
- The choice of the OLS metric is a judgment. A reviewer who prefers θ_dyn as primary would change
  which estimators are favoured under feedback scenarios.

## 6. Session 2 exploratory evidence that bears on the table

See `05_SIMULATION_PROTOCOL_v0.md` §9 and `EXPLORATORY_S2_PLAN.md` (written before the runs).
Results:
- **Proposition 5 [E].** `docs/validation/phase6-calcs/prop5_check.out`. Spectral and time-domain
  variance ratios agree to four decimals. A fixed-φ* Monte Carlo reproduces them (one condition at
  the edge of its 95% band). With φ estimated, the GLS model-based and HC3 tests reject at
  0.10–0.11 in the worst case (ψ 0.8, r 0.5, ρ_x 0.9), against 0.109 predicted, and near 0.05 in
  the controls.
- **H-1 (W itself) [E].** Supported. W rejects a true null at 0.097 (T = 120) and 0.133
  (T = 365) when the outcome carries session error (r 0.5) and the exposure is habitual (ρ_x 0.9).
  It stays near 0.05 when the AR(1) error model holds.
- **H-2 [E], new.** An unpredicted excess (0.090) at T = 365 with low exposure persistence.
  Unresolved; protocol §9.
- **S5 replication [E].** Not replicated: 0.0625 on new development seeds, against the pilot's
  0.145. *Wording corrected in session 3 (review S2 item 7):* exploratory evidence that the excess
  did not recur in one new sample. It is not a retrospective validation of Phase 3.1 or W.
- This supports P5's ✗ under K2 and keeps W as a benchmark only.

## 7. Session 3 evidence and changes (protocol v0.1)

Details: `05_SIMULATION_PROTOCOL_v0.1.md` §6 and §11, `EXPLORATORY_S3_PLAN.md`.
- **Implemented [F].** P2, P3 and P7 are implemented in `tests/helpers/p6/estimators.ts` and
  checked against dense-matrix oracles (23 tests). B1 and R1 exist as prototypes.
- **H-2 [E].** Unresolved for W by its pre-written rule (0.061, R = 1,000). For the analytic HC3
  test on W's fit, material excess is excluded (0.0534 [0.0504, 0.0566], R = 20,000).
- **P2.** Its bootstrap cannot reach multiplicity-adjusted levels at an affordable B (measured
  cost). **v0.1 demotes P2 to a comparator at looks 120 and 360.** A smoke-seed observation [S,
  not a result] adds that at 200 rows its HAC SE was less than half the spread of the OLS
  estimates, with the fixed-b critical value (≈ 4.3) compensating, and its intervals the widest;
  to be measured on development seeds.
- **P3 [E].** Cheapest model-based candidate (3.1 s per dataset for 12 looks × 4 domains). Its
  calibration has not been measured yet.
- **P7 [E].** At about 70 rows the Wald and profile intervals were anti-conservative
  (non-coverage 0.08–0.11, development seeds). A small-sample remedy is open. Smoke-seed
  observation [S]: its estimates varied less than OLS and its SE matched their spread at 200 rows.
- **K7 (cost) row, now measured:** P2 4.3 s, P3 3.1 s, P7 5.1 s, B1 0.13 s and R1 4.0 s per
  dataset (12 looks × 4 domains, MCAR); targets 14 ms.
- **Changes to §4:**
  - P0 is dropped;
  - P1 is to be wired or dropped;
  - P8 uses the P3 sandwich instead of P2's bootstrap;
  - P6 is dropped.
- **Consequence of honest multiplicity control [P].** With a Pocock-type boundary over monthly
  looks and Bonferroni over four domains, P7's projected probability of a correct directional
  statement by day 360 is 0.15 for θ_E3 = 0.2 at reliability 0.5, and 0.82 at reliability 1.
  Reliability, not the choice among P3 and P7, is the main driver of usefulness. Protocol v0.1
  §11.4.

## 8. Session 4 evidence and corrections (2026-12-22)

- **Correction to the last point of §7.** The projections 0.15 and 0.82 are for look 360 alone, not
  "by day 360". They used P7's SE, which belongs to another coefficient, at ρ_x 0.5. For θ_E3 with a
  persistent exposure and state, reliability barely changes precision (oracle SE at look 360: 0.146
  at r 0.5, 0.130 at 0.8, 0.126 at 1). Protocol v0.2 §10.
- **Correction to §7's cost statement.** On the fine grid the ML profile costs 12–27 times a Wald
  fit, not 4–6 times.
- **P3 [E]: removed.** Design-null non-coverage is 0.120 at look 120 and 0.070 at look 360 (pooled,
  five cells, nominal 0.05).
- **P3R [E]: new, the only remaining θ_E3 candidate, not qualified.** OLS point with a joint state and
  noise REML covariance, a residual-df scale and t(n − k). Pooled design-null non-coverage is 0.068,
  0.054, 0.053 and 0.044 at looks 60, 120, 240 and 360. It narrowly failed the pre-written rule.
- **P7 [D][E]: design-null calibration only.** Its GLS coefficient differs from θ_E3 in every non-null
  cell (0.54β against 0.83β in C24 at look 360).
- **P1:** deferred. **P2 and W:** historical comparators, outside the pilot.
- Full record: `EXPLORATORY_S4_PLAN.md`; protocol v0.2 §6 and §9.

## 9. Session 5 evidence and corrections (2026-12-22)

- **P3R [E]: calibrated for one interval, not for the sequence.** Unadjusted non-coverage is 0.044–0.061 in four design-null cells
  (8,000 new datasets, Check 5 PASS). Over nine looks one cell (C04) has 0.076 of datasets with a false statement, outside the limits.
- **Reference distribution [E]:** t(n − k) stays. A Satterthwaite-type df is often undefined and too wide. An integrated reference is a recorded
  alternative.
- **flatQ [E]:** neither the flag nor the refusal meets the pre-written rule. It stays a flag.
- **K7 (cost), P3R:** 0.13 s per dataset for nine looks and four domains, in process CPU. The older cost figures are elapsed time.
- **Correction to the R1 row in §3 and to 02 (Proposition 8, §5):** the weekly blocks named there and the independent daily assignment in the code are
  different designs. Daily assignment is now the reference (`A4_DESIGN_SPEC_v0.1.md` §2).
- **R1 [E]:** the test holds its size. Power at day 120 for one domain: 0.44 (β 0.20) and 0.87 (β 0.40) with daily "no video" days, 0.18 and 0.47 with
  "30 minutes less". The estimate is taken from OLS, because GLS does not keep the target under carryover.
- Full record: `EXPLORATORY_S5_PLAN.md`; protocol v0.3.

## 10. Session 6 evidence and corrections (2026-12-22)

- **R1, randomized personal experiment.** One estimator now gives estimate, test and interval. The proposed one filters each outcome with earlier outcomes only and
  uses the assignment as it is (`A4_DESIGN_SPEC_v0.3.md` §4). Against OLS it gains 0.07–0.08 of power at day 120 when the state persists and nothing when it
  does not. GLS keeps only the role of a test of the sharp null [E].
- **Correction:** §9 quotes GLS power for the randomized design. Those figures answer "is there any effect", not "how large is the effect of
  yesterday's assignment".
- **All methods.** A family error of 0.05 per person does not make displayed statements reliable when most people have no association
  (`05_SIMULATION_PROTOCOL_v0.4.md` §8.4) [M]. That is a property of the decision rule and of the population, not of a method in this table.

## References

DOIs resolved in Crossref on 2026-12-21: `docs/validation/phase6-calcs/crossref_2026-12-21.tsv`,
and `crossref_2026-12-21_s2.tsv` for the five added in session 2.

- Angrist, Imbens & Rubin (1996), 10.1080/01621459.1996.10476902
- Bojinov & Shephard (2019), 10.1080/01621459.2018.1527225
- Brodersen et al. (2015), 10.1214/14-AOAS788
- Cinelli & Hazlett (2020), 10.1111/rssb.12348
- Dawid (1984), 10.2307/2981683
- Diebold & Mariano (1995), 10.1080/07350015.1995.10524599 (new)
- Durbin & Koopman (2012), 10.1093/acprof:oso/9780199641178.001.0001
- Eichler (2012), 10.1002/9781119945710.ch22
- Gneiting & Raftery (2007), 10.1198/016214506000001437
- Granger (1969), 10.2307/1912791
- Howard et al. (2021), 10.1214/20-AOS1991
- Kiefer & Vogelsang (2005), 10.1017/S0266466605050565
- Künsch (1989), 10.1214/aos/1176347265 (new)
- Parry et al. (2021), 10.1038/s41562-021-01117-5
- Politis & Romano (1994), 10.1080/01621459.1994.10476870 (new)
- Ramdas et al. (2023), 10.1214/23-STS894
- Robins, Hernán & Brumback (2000), 10.1097/00001648-200009000-00011
- Runge et al. (2019), 10.1038/s41467-019-10105-3
- Schuurman et al. (2015), 10.3389/fpsyg.2015.01038
- Shao (2010), 10.1198/jasa.2009.tm08744
- Staudenmayer & Buonaccorsi (2005), 10.1198/016214504000001871
- VanderWeele & Ding (2017), 10.7326/M16-2607
- West & Harrison (1997), 10.1007/b98971
