# Phase 6, deliverable 1: independent failure analysis of the Phase 1–3.2 statistical engine

**Status.** Research document, session 1 (2026-12-21), branch `claude/sleepy-dijkstra-63zq4h`.
It describes the evidence and draws conclusions from it. It changes no code, no score, no production
behaviour, no protocol and no historical artefact. No simulation was run. Every number below is
either read from a committed artefact, recomputed from committed raw records, or derived in closed
form by the scripts in `docs/validation/phase6-calcs/`. Their outputs are committed beside them.

**Scope of the audit.** I read the Phase 1–3.2 specifications, protocols, validation reports and
decision records on `claude/sharp-hawking-73lsex` (tip `7ca8e3f`, the base of this branch). I also
read the Phase 4 audit and the Phase 5 state on `claude/phase5-w1` (tip `294d84a`). I read the
calendar AR(1) GLS code (`src/core/statistics/calendar-ar1.ts`), the record format and the
aggregation rules of the Phase 3.1 runner. I recomputed the decisive Phase 3.1 numbers from the raw
pilot records (`validation-runs/p3v2/pilot/pilot-shard*of4.jsonl`, code `c133304`).
**Not done in this session:** a line-by-line audit of `calendar-wild.ts`, `multivariable-association-v2.ts`,
the target calculator and the generators. Where a conclusion depends on them, it says so.

## 0. Evidence labels

The directive asks every claim to be classified. The labels used here:

| Label | Meaning | Directive category |
|---|---|---|
| **[F]** | Fact read from the repository (file, commit, record), or an exact recomputation from committed data | Established fact |
| **[L]** | A published result. The DOI was resolved in Crossref on 2026-12-21 (`crossref_2026-12-21.tsv`). That confirms that the source exists, not that it supports the claim; the attribution is my reading | Established fact (literature) |
| **[M]** | A result of a pre-registered simulation in this repository. It describes the simulated generators only | Empirically supported finding |
| **[D]** | A derivation or exact arithmetic, shown here or in a committed script | Mathematical implication |
| **[H]** | A testable hypothesis, not yet tested | Research hypothesis |
| **[J]** | Engineering judgement | Engineering judgement |
| **[U]** | Not known, and not knowable from the current evidence | Unknown |

## 1. What was tried, and how each phase ended

| Phase | Method | Target | Validation | Outcome | Stop reason | Evidence |
|---|---|---|---|---|---|---|
| Production (`main`) | Detrended Spearman ρ, independence t p-value, BH over up to 44 tests, re-run on every data change | Same-day rank association | None before Phase 1 | Null rejected up to 0.195 at φ = 0.6 (Phase 2 check) | Replaced on screen by descriptive comparisons in Phase 5 (`compare-1.0.0`, D-057), on `claude/phase5-w1` only. **`main` still displays the inferential labels.** | [F] SPEC §1, §3.5; Phase 4 AN-1–AN-5; D-057 |
| 1 | Lagged windows (1, 3, 7 days), same statistic | Detrended rank association, lagged | Small calibration check | p-values not decision-grade under dependence | Moved to Phase 2 | [F] SPEC §2 |
| 2 | Fixed-b calendar HAC; calendar block bootstrap | θ (detrended Spearman) | Pre-registered dev/val, 400 reps per cell | 7/144 failing cells per method, mainly φ = 0.6 and multi-day windows | Targets not met | [F] SPEC §3.5; D-047 |
| 2.1 | C1 fixed-b HAC with fixed-dates bootstrap; C2 calendar AR(1) GLS with restricted parametric bootstrap | θ (C1); β per minute (C2) | Staged, fresh confirmation seeds, 500 reps | Both "qualify": no fail, 73/108 verdicts inconclusive; generator is C2's own model | Not activated; Phase 3 started | [F] SPEC §3.6.6; D-048 |
| 3 (v1) | M0/M1/M2 GLS + C2 bootstrap | β of X_{d−1}, adjusted | Pilot, 100–200 reps | R-hetero null rejection 0.164; single entry error escapes DFBETAS | No minimum selected | [F] VALIDATION_3; D-049 |
| 3.1 (v2) | W: whitening + HC3 + restricted/unrestricted wild bootstrap, leverage and validity refusals | τ_O (pseudo-true GLS coefficient) | Pilot, 200 reps, 8,650 jobs | Only S5 fails (BH FDR 0.145 in one complete-null family); distributed slips attenuate −84% (no verdict) | Stop rule: no v3 | [F] VALIDATION_3_1; D-050 |
| 3.2 | Desk study (robust estimators, FDR, criteria) | — | — | Identified F3 (distributed slips) and F4 (criteria defects) | Owner closed the route (P5) | [F] PHASE3_2_FEASIBILITY; D-051–D-054 |

## 2. Independent verification of the decisive claims

Every check below was run on committed data; scripts and outputs are in `docs/validation/phase6-calcs/`.

| # | Claim in the record | My check | Result |
|---|---|---|---|
| V1 | Phase 3.1 S5 family (P-null, 365 d, φ 0.3, MCAR, W:M1): BH FDR 29/200 = 0.145 [0.103, 0.200] | Own BH on raw p-values (`recompute_s5.py`) | **Reproduced exactly** with the aggregator's strict rule (`adjusted < q`, `p < α`). Under the textbook rule (p ≤ α, p_(k) ≤ kq/m) it is 30/200 = 0.150 [0.107, 0.206]. Fail either way. [F] |
| V2 | Pooled complete-null BH FDR 0.096 | Same script | 249/2,600 = 0.0958 (strict), 252/2,600 = 0.0969 (textbook). [F] |
| V3 | BY on the S5 family 0.080 | Same script, plus an IEEE-double emulation of `inference.ts` (`tie_float_emulation.py`) | 16/200 reproduced only because floating-point rounding makes BY ties land at 0.0999…, so **BY counts exact ties as discoveries while BH does not**. Strict exact comparison would give 10/200. [F] |
| V4 | No pre-registered verdict depends on the tie convention | `tie_convention.py`: 204 W:M1 null-rejection verdicts recomputed under both rules | **3 of 204 change, all from pass to inconclusive** (P-null 120 d none and P-effect 365 d none, processing speed, α 0.05; R-drift 365 d attention, α 0.10). No fail is created or removed. 0.35% of p-values sit exactly on 0.05 or 0.10. [F] |
| V5 | Production same-day p-values reject a true null up to 0.195 at φ = 0.6 | Bartlett (1935) large-n inflation (`identification_checks.py` §A) | 0.179 for same-day AR(1)×AR(1) at φ = 0.6; consistent once finite-n detrending and ranks are allowed for. [D][L] |
| V6 | Wilson verdict rules: pass ≈ 0.12 at R = 200 for a calibrated unit; per-family false fail 0.027; 0.44 over 21 families | Exact binomial (§B) | 0.124; 0.027; 0.438. **Reproduced.** [D] |
| V7 | Tier E identification gaps (E-meas-error −0.104; E-stress-confound null domains −0.12; E-unmeasured +0.043) belong to the target, not the estimator | Closed-form attenuation and omitted-variable formulas under GLS quasi-differencing (§C, §D) | Gaussian approximations give 0.193 (target 0.196), −0.115 (−0.120), +0.040 (+0.043). **The gaps are fully explained by textbook formulas.** [D] |
| V8 | (Not claimed before.) How often does W:M1 "find" an association where the structural effect is zero? | Pilot rows, E-stress-confound, 120 d | **0.22 and 0.26** in the two structurally null domains (attention, processing speed), at nominal α 0.05, with 95% coverage of τ_O at 0.93–0.98. [F] from `p3v2-pilot-rows.json` |

**V1–V4 are a minor confirmed implementation defect** (evaluation only): tie handling depends on
the comparison operator and on floating-point rounding, and it is inconsistent between BH and BY.
With bootstrap p-values on a 1/(B_ok + 1) grid, exact ties are not rare. The direction favours the
method (strict `<` makes a nominal test act at about 0.048). It changes no stop decision. Any
future engine must state its tie convention and compare against exact rational thresholds.

**V8 is the single most important number in this analysis** (§4.2).

## 3. Root-cause analysis by candidate cause

Each row separates three questions: (a) did it cause a pre-registered failure? (b) does it limit what
any engine could claim for users? (c) how strong is the evidence?

| Candidate cause | (a) Caused a recorded failure? | (b) Limits the product claim? | Status |
|---|---|---|---|
| Mathematical limitations | **Yes**: production and Phase 1 (independence t under autocorrelation); **probably** Phase 2 (fixed-b HAC and block bootstrap at strong persistence and with overlapping window means) | Yes: nonparametric long-run variance estimation needs n large relative to the dependence | Confirmed (production) [D][M]; plausible mechanism (Phase 2) [D][L][H] |
| Causal non-identifiability | No: the pilots judged estimators against τ_O, never against causal truth | **Yes, decisively** (§4.2) | Confirmed [D][M] |
| Model misspecification | **Yes**: v1 R-hetero (homoskedastic parametric bootstrap); unknown share of S5 | Yes: the AR(1)-only outcome model is unlikely to hold when daily scores carry session error (§4.4) | Confirmed (v1) [M]; ARMA risk is [D] + [H] |
| Insufficient effective sample size | Indirectly (refusals, inconclusive verdicts) | **Yes**: realistic effects are not detectable in 30–120 days (§4.3) | Confirmed under stated assumptions [D] |
| Autocorrelation | Yes (production, Phase 1, Phase 2) | Handled by model-based methods since 2.1, at the price of model dependence | Confirmed [D][M] |
| Measurement error | No verdict (Tier E had none) | **Yes**: attenuation, worse under GLS (§4.4); residual confounding through mismeasured covariates | Confirmed mechanism [D][M]; magnitudes [U] |
| Missing not at random | No verdict failure; R-informative gap +0.03 (mild by design) | Yes: not identifiable from the data (Rubin, 1976) | Mechanism [D][L]; real magnitude [U] |
| Practice effects | No (linear trend; R-practice gap ≈ 0 in the simulated design) | Yes, early in a history and when exposure also trends | Simulated case benign [M]; real curves [U] |
| Time-varying confounding | No verdict (Tier E) | **Yes** (V8) | Confirmed [M][D] |
| Reverse causality | No (lag-1 feedback handled under the AR model; R-feedback gap ≈ 0) | Partly: same-day order unknown, anticipatory behaviour untested | [M] for the simulated form; other forms [H] |
| Nonstationarity | No (random-walk drift passed) | Level shifts and breaks (illness, device change) never simulated | [F] untested; [H] |
| Outliers / influential observations | **Yes**: v1 single entry error escapes DFBETAS (masking); v2 distributed slips attenuate −84% | Yes: self-reported minutes contain slips; no plausibility rule catches in-range errors | Confirmed [M]; v2 leverage rule fixed single gross errors [M] |
| Implementation defects | v1 used the wrong truth (structural, not τ_O): a validation defect found at review; three pre-pilot aggregation defects; one Phase 2 reporting correction; **new**: tie convention (V1–V4) | No | Confirmed, minor, none outcome-reversing [F]; GLS likelihood code reviewed, no defect found [J] |
| Inadequate or overly permissive validation criteria | **Yes, the proximate cause of the Phase 3.1 stop** (S5 sits on its own boundary) and of the "qualified" Phase 2.1 label resting on 73/108 inconclusive verdicts | Yes, in the other direction: criteria never penalised confident wrong *interpretation* | Confirmed [D][F] |

### 3.1 Mathematical limitations

- **Production and Phase 1.** For two independent stationary series, the sample correlation has
  variance ≈ (1/n)·Σ_h ρ_x(h)ρ_y(h) (Bartlett, 1935) **[L]**. The independence t uses 1/n. At
  φ = 0.6 in both series the factor is 2.125 and a nominal 5% test rejects at 0.179 in large samples
  (§A) **[D]**. Granger & Newbold (1974) show the regression analogue **[L]**. This fully accounts
  for the production miscalibration; no implementation defect is needed to explain it.
- **Phase 2 (plausible mechanism, not proven).** The 3- and 7-day windows replace X_{d−1} by
  trailing means. A 7-day mean of an AR(1)(0.3) series combined with AR(1)(0.3) noise has Bartlett
  factor 1.73 (rejection 0.137 under independence); at φ = 0.6 it is 3.32 (0.282) **[D]**. Fixed-b
  critical values correct for the randomness of the HAC estimator, not for its finite-sample bias,
  which grows with persistence relative to the bandwidth (Kiefer & Vogelsang, 2005; Sun, Phillips &
  Jin, 2008) **[L]**. The fixed-b table was simulated for 200 equally spaced independent days
  **[F]**, not for 60–120 gapped, persistent days. Together these predict exactly where Phase 2
  failed: φ = 0.6, and multi-day windows at lower φ **[M]**. A targeted check (bias of the HAC
  variance at the actual n and persistence) would confirm or refute it **[H]**.

### 3.2 Causal non-identifiability (the decisive limitation)

The Phase 3/3.1 target is a conditional observational coefficient. Under the generators' own
structure, its probability limit differs from the structural effect whenever an omitted common
cause, measurement error or selection is present, and the difference is given by textbook formulas
(V7) **[D]**. Phase 3.1 recorded these gaps honestly but gave Tier E no verdict **[F]**. Section
4.2 shows what that means for users.

### 3.3 Model misspecification

- **v1 R-hetero (confirmed).** Exposure-dependent noise variance makes the model-based GLS variance
  and the homoskedastic parametric bootstrap inconsistent for the slope variance (White, 1980)
  **[L]**; v1 rejected at 0.164 **[M]**. W fixed it in the simulated cases (0.040–0.087) **[M]**.
- **AR(1)-only outcome noise (unverified risk, new).** See §4.4: session measurement error makes the
  daily outcome ARMA(1,1), which W's independent multipliers do not reproduce. The Tier P generators
  had no session error, so the pilots could not detect this **[F]**.

### 3.4 S5: chance or genuine weakness? (unresolved)

- **For chance:** the rule fails a family whose true error equals q with probability 0.027 per
  family, and complete nulls sit exactly at q under independence (V6) **[D]**. Pooled over the 13
  complete-null cells the BH FDR is 0.096–0.097 (V2) **[F]**.
- **For a genuine weakness at 365 days with MCAR:** in the failing cell the per-domain rejection is
  0.085 and 0.075–0.080 in two domains, the empirical SE exceeds the mean HC3 SE by 8% and 15%, and
  C2 fails coverage in the same cell on the same datasets **[F]** (VALIDATION_3_1 §5.3, V1).
- **Verdict:** not decidable from the pilot. It is a single family among many, so the multiplicity
  explanation is sufficient but not proven. A Phase 6 exploratory replication of that cell on the
  new development namespace (`docs/phase6/SEED_REGISTRY.md`) can decide it cheaply. It would be
  **exploratory**, it would not reverse the Phase 3.1 result, and it does not touch any sealed seed.

### 3.5 Validation criteria: too strict where it did not matter, too permissive where it did

- **Too strict (noise-dominated).**
  - A calibrated unit passes the per-unit rule with probability 0.124 at R = 200 (V6), so 72% of the
    Tier P verdicts were inconclusive **[D][F]**.
  - Hundreds of verdicts were combined by conjunction ("no fail anywhere") without any allowance for
    multiplicity. A single false fail stops a method; under independence and truth at the bound, 21
    families give 0.44 **[D]**.
  - This treated noise asymmetrically across phases: Phase 2.1's "qualified" label rests on the
    absence of fails with 73/108 verdicts inconclusive, while Phase 3.1 stopped on one fail whose
    interval lower bound was 0.103 against a bound of 0.10 **[F]**.
- **Too permissive (blind to interpretation errors).**
  - Tier E (confounding, mediation, measurement error) had no verdicts by design **[F]**, so a
    method that is perfectly calibrated for a confounded target passed everything (V8).
  - Contamination verdicts looked only at null domains and required m ≥ 100; distributed slips
    escaped (F3) **[F]**.
  - The simulated effect (0.3 baseline units per 30 minutes) is large (§4.3), so power claims
    describe a favourable world **[J]**.

### 3.6 Implementation defects

- **Confirmed earlier, all documented in the record:** the v1 "wrong estimand" (structural truth
  used as the calibration target), three pre-pilot aggregation defects (Phase 3.1 §13), and one
  Phase 2 reporting correction **[F]**.
- **New (this session):** the tie-handling inconsistency (V1–V4) **[F]**.
- **Reviewed, no defect found:** `calendar-ar1.ts` (exact Prais–Winsten with gaps; profile
  likelihood −(n/2)log(RSS/n) − ½Σlog(1 − φ^{2Δ}) is correct for Corr = φ^|Δ|; negative φ with even
  gaps handled correctly) **[J]**.
- **Known statistical (not coding) property:** profile ML of φ is biased towards 0 in short series
  with a trend; that makes model-based SEs slightly anti-conservative at small n **[L-general, H for
  the size here]**. The restricted bootstrap re-estimates φ, which mitigates but does not remove it.

## 4. Four mechanisms that the earlier phases did not quantify

### 4.1 Calibration is not interpretation

A calibrated estimator of τ_O gives honest uncertainty about a quantity that, under unmeasured
time-varying confounding, is not the effect the user will hear. Its rejection rate of
"no structural effect" therefore tends to 1 as the history grows whenever the omitted-variable term
is non-zero **[D]**: β̂ → τ_O = τ_S + bias, and SE → 0.

### 4.2 False confidence grows with data (V8)

- In E-stress-confound at 120 days, W:M1 rejects in **22–26%** of datasets in domains whose
  structural effect is zero, while covering τ_O at 0.93–0.98 **[F]**.
- With SE ∝ 1/√T (empirical SE 0.106 at 120 d, 0.052 at 365 d, §E), the same bias of −0.12 gives
  z ≈ 2.3 at 365 days, i.e. a rejection rate of roughly 0.6 **[D, normal approximation; not
  validated by simulation (review S1 item 9)]**.
- **Consequence for the product:** no amount of better variance estimation can make an adjusted
  observational coefficient safe to present as "what video does to you". Only design (randomization)
  or explicit sensitivity analysis addresses it.

### 4.3 Precision: Type S and Type M errors at plausible effect sizes

At the precision W achieved in the pilot (empirical SD of the per-30-minute estimate 0.161, 0.106
and 0.052 at 60, 120 and 365 days; P-effect, φ 0.3, no missingness), Gelman & Carlin's (2014)
calculation gives **[D]** (`identification_checks.py` §E):

| Days | True effect (per 30 min) | Power | Type S | Exaggeration of significant estimates |
|---|---|---|---|---|
| 60 | 0.05 | 0.06 | 0.19 | 7.6× |
| 60 | 0.10 | 0.10 | 0.05 | 3.9× |
| 120 | 0.10 | 0.16 | 0.01 | 2.6× |
| 120 | 0.20 | 0.47 | 0.00 | 1.4× |
| 365 | 0.10 | 0.49 | 0.00 | 1.4× |

- The outcome residual SD is about 1 in the generator, so these are roughly standardized
  within-person slopes. Which sizes are plausible for MindIndex is unknown **[U]**; no external
  figure is imported as a MindIndex property.
- **Implication [D, conditional]:** for effects of 0.1 per 30 minutes, a significant result before
  about a year of near-complete data is mostly an exaggeration. 80% power for 0.1 would need
  SE ≈ 0.036, i.e. roughly 750–1,050 complete days if SE scales as 1/√T from the 365-day or the
  120-day pilot point (SE·√T is 0.99 and 1.16 there).
- **This is the second structural constraint** after identification: even with a perfect
  identification strategy, passive data from one person in 30–120 days can only reveal large
  effects.

### 4.4 Measurement error: worse under GLS, and it breaks the AR(1) assumption

- **Exposure error and GLS [D, verified V7].** Write s² for the residual variance of the true
  exposure, σ_u² for the white reporting error, ρ_x for the exposure's lag-1 autocorrelation and φ
  for the GLS coefficient. Quasi-differencing gives the attenuation factor

  λ_GLS = s²(1 + φ² − 2φρ_x) / [s²(1 + φ² − 2φρ_x) + σ_u²(1 + φ²)]  versus  λ_OLS = s² / (s² + σ_u²).

  λ_GLS < λ_OLS exactly when φρ_x > 0. The efficiency argument for GLS therefore comes with stronger
  attenuation: differencing removes slow signal but not white error (cf. Griliches & Hausman, 1986,
  for panel differencing **[L]**). At reliability 0.5, φ = 0.6 and a habitual exposure (ρ_x = 0.9),
  GLS keeps 17% of the effect against OLS's 50% (§C). The reliability of daily self-reported
  video minutes is unknown **[U]**; logged and self-reported digital media use agree only
  moderately in between-person studies (Parry et al., 2021) **[L]**, which says nothing exact about
  within-person day-to-day error.
- **Outcome error makes the noise ARMA(1,1) [D][L].** If a daily score is a persistent state
  (AR(1), coefficient ψ) plus white session error (reliability r for the state), the observed series
  is ARMA(1,1) (Granger & Morris, 1976) **[L]**. An AR(1) fit converges to φ* = rψ, and the AR(1)-
  whitened residuals keep positive autocorrelation at lags ≥ 2 (§F). For a persistent exposure
  (ρ_x = 0.9) the slope variance exceeds what W's independent multipliers assume by 14–50% (ψ 0.6–0.8,
  r 0.5–0.7); for weakly persistent exposures (ρ_x ≤ 0.6, as in all Phase 3 generators) the effect is
  ≤ 3% **[D]**. Phase 4 established that the single-session measurement error of the four tasks has
  never been measured **[F]**. Schuurman et al. (2015) and Staudenmayer & Buonaccorsi (2005)
  address measurement error in autoregressive models **[L]**.
- **Hypothesis H-1:** under AR(1) + white session error and a habitual exposure, W undercovers.
  It is testable in simulation at low cost and decides whether a state-space formulation is needed.

## 5. Contradictions in the existing methodology

1. **Validated quantity versus displayed meaning.** The protocol validated calibration for τ_O, while
   the research question ("associated … after accounting for …") will be read causally by users.
   Tier E, where the two diverge, had no verdict (§3.5, §4.2).
2. **Asymmetric treatment of Monte Carlo noise** between Phase 2.1 (qualified on absence of fails)
   and Phase 3.1 (stopped on one borderline fail) (§3.5).
3. **The "assumptions hold" tier was not the realistic default.** Tier P used AR(1) outcome noise
   without session error, although Phase 4 shows session error is unmeasured; ARMA(1,1) was
   relegated to never-run confirmation scenarios (§4.4).
4. **Efficiency choice against robustness.** GLS was chosen for efficiency; under exposure error it
   attenuates more than OLS (§4.4).
5. **The working-model-dependent estimand.** τ_O is the pseudo-true GLS coefficient, so under
   misspecification its value depends on the estimator's working covariance: for E-stress-confound
   the OLS projection gives −0.160 and the GLS projection −0.115 (§D) **[D]**. Neither metric is right
   in general. Under lag-1 feedback with AR(1) errors, the GLS metric (true φ) recovers the structural
   coefficient because the transformed error is the innovation, while OLS does not; under an omitted
   common cause, neither does. The record presented τ_O as "the" target without saying that it is a
   metric-dependent projection whose meaning changes with the misspecification. The contrast between
   the OLS and GLS projections is a candidate misspecification diagnostic **[J]**.
6. **Production versus research.** `main` still shows ρ, q and strength labels whose p-values the
   research showed to be miscalibrated; the descriptive replacement lives on an unmerged branch
   (D-057) **[F]**. This is outside Phase 6's authority and is noted for the owner only.

## 6. Summary of root causes

**For the recorded pre-registered failures** (what stopped each phase):
1. Production / Phase 1: independence assumption under autocorrelation. Confirmed **[D][M]**.
2. Phase 2: finite-sample limits of nonparametric long-run variance estimation at strong persistence
   and with overlapping windows. Plausible, partly confirmed **[D][M]**, testable **[H]**.
3. Phase 3 v1: heteroskedasticity misspecification and influence masking. Confirmed **[M][L]**.
4. Phase 3.1 v2: a validation rule that cannot pass and fails at a fixed rate in complete nulls,
   compounded by uncorrected multiplicity. Confirmed as a sufficient explanation **[D]**; a genuine
   365-day weakness is not excluded **[U]**. Separately, a real unhandled weakness: distributed
   in-range entry errors attenuate the accepted estimates (F3) **[M]**.

**For the product question** (what any engine on passive data could claim):
1. **Identification:** unmeasured time-varying confounding and exposure measurement error. An
   adjusted coefficient converges to the wrong target, and confidence in it grows with data (V8,
   §4.2) **[D][M]**.
2. **Precision:** plausible effects are not detectable in 30–120 days, and significant estimates
   are then exaggerated (§4.3) **[D]**.
3. **Repeated looks:** about 36% chance that a null appears significant at least once under daily
   re-testing from 14 to 365 days (Track A draft revision 1, `looks.py`) **[D, from the record]**.
4. **Measurement model:** session error turns the outcome into ARMA(1,1) and interacts badly with
   whitening and with GLS (§4.4) **[D]**, magnitude **[U]**.

None of these four is fixable by a better variance estimator. That is the main conclusion of this
analysis, and it shapes the formulation in `docs/phase6/02_PROBLEM_FORMULATION.md`.

## 7. Open items that this analysis hands to the next sessions

| Item | Kind | How to resolve |
|---|---|---|
| S5: chance or genuine 365-day weakness | [U] | Exploratory replication on `p6dev` seeds (cheap; one cell) |
| H-1: W under AR(1) + session error with habitual exposure | [H] | Small simulation; closed form in §F gives the expected direction |
| Phase 2 HAC failure mechanism | [H] | Finite-sample HAC bias at n = 60–120 and the observed persistence |
| Real nuisance ranges (φ, session reliability, exposure persistence and reliability, missingness) | [U] | Only real longitudinal data can answer; needs owner decision and consent rules |
| Plausible effect sizes | [U] | Cannot come from MindIndex data before an experiment; external figures would be context only |
| Full code audit of `calendar-wild.ts`, targets and generators | Pending | Session 2 if those components are reused |

## References (DOIs resolved in Crossref on 2026-12-21; see `docs/validation/phase6-calcs/crossref_2026-12-21.tsv`)

- Bartlett, M. S. (1935). Some aspects of the time-correlation problem in regard to tests of significance. *JRSS*, 98(3), 536–543. https://doi.org/10.2307/2342284
- Gelman, A., & Carlin, J. (2014). Beyond power calculations: Assessing Type S (sign) and Type M (magnitude) errors. *Perspectives on Psychological Science*, 9(6), 641–651. https://doi.org/10.1177/1745691614551642
- Granger, C. W. J., & Morris, M. J. (1976). Time series modelling and interpretation. *JRSS A*, 139(2), 246–257. https://doi.org/10.2307/2345178
- Granger, C. W. J., & Newbold, P. (1974). Spurious regressions in econometrics. *Journal of Econometrics*, 2(2), 111–120. https://doi.org/10.1016/0304-4076(74)90034-7
- Griliches, Z., & Hausman, J. A. (1986). Errors in variables in panel data. *Journal of Econometrics*, 31(1), 93–118. https://doi.org/10.1016/0304-4076(86)90058-8
- Kiefer, N. M., & Vogelsang, T. J. (2005). A new asymptotic theory for heteroskedasticity-autocorrelation robust tests. *Econometric Theory*, 21(6). https://doi.org/10.1017/S0266466605050565
- Parry, D. A., et al. (2021). A systematic review and meta-analysis of discrepancies between logged and self-reported digital media use. *Nature Human Behaviour*, 5(11), 1535–1547. https://doi.org/10.1038/s41562-021-01117-5
- Rubin, D. B. (1976). Inference and missing data. *Biometrika*, 63(3), 581–592. https://doi.org/10.1093/biomet/63.3.581
- Schuurman, N. K., Houtveen, J. H., & Hamaker, E. L. (2015). Incorporating measurement error in n = 1 psychological autoregressive modeling. *Frontiers in Psychology*, 6. https://doi.org/10.3389/fpsyg.2015.01038
- Staudenmayer, J., & Buonaccorsi, J. P. (2005). Measurement error in linear autoregressive models. *JASA*, 100(471), 841–852. https://doi.org/10.1198/016214504000001871
- Sun, Y., Phillips, P. C. B., & Jin, S. (2008). Optimal bandwidth selection in heteroskedasticity–autocorrelation robust testing. *Econometrica*, 76(1), 175–194. https://doi.org/10.1111/j.0012-9682.2008.00822.x
- White, H. (1980). A heteroskedasticity-consistent covariance matrix estimator and a direct test for heteroskedasticity. *Econometrica*, 48(4), 817–838. https://doi.org/10.2307/1912934
