# Phase 6: corrections of session 9 (D1 to D6 of review S8)

> **Amended in session 10 (2026-12-22, review S9):** sign mapping, test convention, simpler clock step and the approximation argument in §3. Record: `reviews/S9-response.md`.

**Status.** 2026-12-22, after review S8. **Amends** `STATISTICAL_CORRECTIONS_S8.md` §1 and §2, `08_TASK_MEASUREMENT_PRECISION.md` (replaced by `08_TASK_MEASUREMENT_v0.2.md`) and `09_EFFECT_PLAUSIBILITY.md` (replaced by `09_EFFECT_PLAUSIBILITY_v0.2.md`). The old files stay as records.
Exact enumeration, integration and formulas only: `docs/validation/phase6-calcs/corrections_s9.py`, `.out` (letters below are its sections). No simulation, no seed, no data from people.
Labels: [M] calculation, [D] derivation, [L] source, [E] exploratory, [P] planning approximation, [J] judgment, [U] unknown.

## Summary

| Point | Verdict on the review | Consequence |
|---|---|---|
| D1 paired effect sizes | **Right. Confirmed defect, mine** | "Lower value" withdrawn. √2·d_z is neither a lower nor an upper bound |
| D2 sleep loss | **Right as mathematics.** The method section could not be opened from here | "2.2 to 2.7 SD" withdrawn, no replacement number |
| D3 size bound | **Right.** The counterexample is reproduced exactly | Bound restated as a limit theorem with conditions and a proof. It is sharp *in that limit* |
| D4 d′ differences | **Right. Confirmed defect, mine** | All 18 rows recomputed. Three quantities kept apart |
| D5 double √2 | **Right. Confirmed defect, mine** | Formula corrected (the Phase 4 audit had it right) |
| D6 state variance | **Right. Confirmed defect, mine** | Renamed. **And the subtraction is biased** for d′, which the review did not mention (§6) |

## 1. D1: from d_z to SDs of one daily score

**Identity** [D]: E[Δ]/σ = d_z · SD(Δ)/σ, with Var(Δ) = 2σ²(1 − ρ) + Var(τ) + 2 Cov(τ, ε₁ − ε₀). For d_z 0.23 [M, A]:

| ρ of the two residuals | Equal effects | Effects differ, SD 1 σ | Effects differ, SD 0.5 σ, correlated −0.5 with the residual difference |
|---|---|---|---|
| 0 | 0.325 | 0.398 | 0.286 |
| 0.25 | 0.282 | 0.364 | 0.245 |
| 0.50 | 0.230 | 0.325 | 0.199 |
| 0.80 | 0.145 | 0.272 | 0.133 |

- My sentence "if people react differently this is a lower value" assumed ρ = 0 and no covariance and did not say so. Withdrawn.
- σ is the **within-person** SD of one daily score. SDs between people contain stable differences and are a third unit.
- **No useful bound follows from the publication** [D]. ρ, Var(τ) and the covariance are not identified by two tests per person.

**A second problem, not in the review** [M, B]: I had converted the *before-after* change (pooled d_z 0.23). The randomized evidence is the **contrast between the two groups**. From the printed means, t and n of Castelo et al. (2025):

| d′ of the attention task | Estimate | About 95% |
|---|---|---|
| Blocked group, before-after | +0.16 | d_z 0.24 |
| Waiting group, before-after | −0.04 | |
| **Randomized contrast** | **+0.20** | 0.03 to 0.37 |
| In SDs of the change (0.67) | 0.30 | 0.05 to 0.55 |
| In SDs of one session, **only if** effects are equal and ρ = 0 | 0.42 | 0.07 to 0.78 |
| The same with ρ = 0.5 | 0.30 | 0.05 to 0.55 |

- So 0.33 and 0.46 are conditional scenarios. The randomized contrast allows larger and much smaller values. **The study does not show that 0.63 or 0.78 is impossible after two weeks without mobile internet.** The argument against the 120-day design now rests on other grounds (`09` v0.2 §1).

## 2. D2: sleep loss

- The review reports that Basner & Dinges (2011) compared the average of 7 alert with that of 10 sleep-deprived test bouts per person. **I could not open the methods** (the open copy blocks automated text access; only the abstract is readable from here). The correction does not depend on it: for averages of n₁ and n₀ tests
  Var(Δ̄) = σ²(1/n₁ + 1/n₀) plus covariances within and between the two sets, plus Var(τ). With serial dependence the covariances do not vanish, and they are not reported [D].
- **Withdrawn:** "a night without sleep gives 2.2 to 2.7 SD of one daily session, partial loss 1.2 to 1.7". No other number replaces it.
- **Stays** [L]: sleep loss worsens the 10-minute reaction test, with d_z 1.59 to 1.94 (total) and 0.88 to 1.21 (partial) for the measures built on lapses and speed. Mean and median response time had low to moderate effects.

## 3. D3: the size bound

**Crossing probabilities** [M, C]. A second method (eigenvalues of the Ornstein–Uhlenbeck generator) gives the reviewer's ten values to four digits: 0.0844 / 0.0190 at ρ 1.10 up to 0.2448 / 0.0681 at ρ 4.

**The 17-observation example is correct** [M]: 46/512, 1152/32768, together **0.0625** at level 0.05, with V = 6 on every path and no effect on any day. It is kept as an assertion in the script.
- **It refutes:** "ratio 1 means exact level at every sample size", and any reading of the bound table as a finite-sample guarantee.
- **It does not refute** the limit statement. One step carries 1/6 of V. If every observation is split into 4, 16 or 64 smaller ones, the size is 0.046, 0.047, 0.047 [M].
- Its rule needs a design in which the *size* of the residual reacts to earlier assignments. Under the sharp null this cannot happen, and the redraw test stays exact.

**The statement that replaces S8 §2** [D]. Let S = Σ s_t b_t with fair signs s_t, independent of the past, and b_t ≥ 0 fixed by the past. (For PRED: s_t = 2h_t · sign(μ_t), b_t = |μ_t|/2, with sign(0) = 1; multiplying a fair sign by a sign fixed by the past leaves it fair and independent of the past; no lag-1 effect on any day; predictions use earlier days only; whether a day is observed does not depend on that day's assignment.) Assume

1. 0 < v₀ ≤ V ≤ ρ v₀ on every path, with v₀ not depending on the assignments;
2. max b_t² ≤ δ v₀ on every path.

Then for every e in (0, ½) the size at level α is at most

P( |B_v| ≥ c\* √v for some v between 1 − e and ρ + e ) + 2δρ / (3e²), with c\* = Φ⁻¹(1 − (α + 1.12√δ)/2) / √(1 + e).
The test: full enumeration of all sign patterns with the b_t held fixed, two-sided, p = share of patterns with a statistic **at least as large** in absolute value (ties count), rejection if p ≤ α. With a finite number of random redraws, p = (1 + count)/(1 + redraws), and its extra random error is not part of the bound.

*Proof.*
- **Embedding.** Take a Brownian motion B and let T_t be the first time after T_{t−1} at which B has moved by b_t. The exits give fair independent signs, so S = B_T in law. The exit time has conditional mean b_t² and conditional variance 2b_t⁴/3.
- **Clock.** T − V is a martingale with Var ≤ ⅔ E Σ b_t⁴ ≤ ⅔ δρ v₀². By Chebyshev P(|T − V| > e v₀) ≤ 2δρ/(3e²).
- **Critical value.** The redraw distribution is a sum of independent signs with fixed sizes. By Berry–Esseen it differs from the normal one by at most 0.56 · max b/√V ≤ 0.56√δ, so its critical value is at least Φ⁻¹(1 − (α + 1.12√δ)/2)·√V.
- **Together.** If |T − V| ≤ e v₀, then T ≤ V + e v₀ ≤ (1 + e)V. If the test also rejects, |B_T| ≥ c\*√T with T/v₀ between 1 − e and ρ + e. ∎ (Session 9 used the weaker factor √((1 − 2e)/(1 − e)). Its bound was valid and slightly larger; the figures below still use it.)

- **Uniform, not only pointwise:** the bound depends on ρ and δ alone. With δ → 0 and e = δ^¼ it tends to the table value for ρ.
- **Extremality in the limit** [D]. Rejection at the final V implies a crossing between v₀ and ρv₀, so no process exceeds the table. It is approached as follows: on a grid of equal steps, stop collecting information at the first grid point where the path is above c + η (η > 0), so that the final test still rejects in the limit. With finer steps the size tends to the crossing probability for c + η, and η → 0 gives the table value, because that probability is continuous in the boundary. **So "worst case" is justified for the limit class (conditions 1 and 2, δ → 0) and for nothing else.** For finite samples no worst case is known.
- **The finite-sample version is useless at our sizes** [M]. At ρ = 1 it gives 0.64 for δ = 0.01 and 0.07 only for δ = 10⁻⁶. With 90 to 120 days δ is about 0.05 to 0.1 for normal residuals.
- **Correction to S8 §1:** the column "worst case" is the process that stops at its first significant day from day 10. It is one bad process and not a proven maximum at 120 days.

**Exponential test** [D]. The qualifications are accepted: λ fixed in advance, mixed over a fixed distribution, or predictable; no tuning afterwards; observation and prediction must not depend on the assignment of the same day; it covers "no lag-1 effect on any day" and not a zero *average* of different effects. The factors 1.61 (level 0.05) and 1.44 (0.01) hold for the
best λ, which nobody knows in advance [P]. Not developed further.

## 4. D4: differences between two observed sessions

**What was wrong.** 1.96√2·SD/slope answers "which change of the *true* d′ would move the average score by one critical distance, if the relation were linear". I called it the difference that two unchanged sessions exceed in 5% of the cases. Exact joint distributions, daily forms [M, D]:

| Task | Hits / false alarms | SD of the score | **95% of unchanged pairs differ by at most** | Old value | How often the old value is exceeded |
|---|---|---|---|---|---|
| Attention | 0.99 / 0.30 | 0.46 | **1.27** | 1.75 | 0.8% |
| | 0.97 / 0.10 | 0.51 | **1.39** | 1.75 | 1.5% |
| | 0.99 / 0.10 | 0.48 | **1.35** | 2.10 | 0.03% |
| 2-back | 0.95 / 0.05 | 0.49 | **1.45** | 2.39 | **0.0084%** |
| | 0.85 / 0.10 | 0.58 | **1.60** | 1.90 | 1.7% |
| | 0.70 / 0.15 | 0.58 | **1.60** | 1.67 | 4.2% |

All five values of the review agree. The other twelve rows (rebalanced and full forms) are in the output. 1.96√2·SD is within 0.08 of the exact quantile everywhere, so the plain normal approximation of the *observed* difference is good; my division by the slope was the error.

**Three quantities, three names:**

| Quantity | Question it answers |
|---|---|
| Sampling SD of the observed score | How much does one score scatter? |
| Quantile of the observed difference | How large a difference is unremarkable for an unchanged person? |
| Sensitivity to a change of the true value | What change of the person would be noticed, and how often? |

**Sensitivity to finite changes** [M]. Chance that two sessions differ by more than the quantile above if the true d′ changed by:

| Task, start | −1.5 | −1.0 | −0.5 | +0.5 | +1.0 |
|---|---|---|---|---|---|
| Attention 0.97 / 0.10 | 51% | 25% | 10% | 7% | 12% |
| 2-back 0.85 / 0.10 | 40% | 20% | 9% | 7% | 13% |
| 2-back 0.95 / 0.05 | 36% | 17% | 6% | **3%** | **4%** |

- **A person near the ceiling cannot be seen to improve:** a gain of a whole d′ unit raises the average score by 0.41 and is noticed in 4% of the pairs. The local slope hides this asymmetry.
- **One pair of single sessions hardly shows even large changes** in either direction.
- **All of this assumes independent trials.** With a correlation of 0.05 between the trials of one session the quantile rises from 1.39 to 1.77 (attention) and from 1.60 to 1.86 (2-back).

**The same distinction for the other tasks** [M, E, F]:

| Task, illustrative person | 95% of unchanged pairs differ by at most | Remark |
|---|---|---|
| Reaction, median of 15, ex-Gaussian 250 / 25 / 30 | 31 ms | The old values 31 and 78 ms were quantiles of the observed difference. They stay |
| 290 / 40 / 100 | 78 ms | For a shift of all responses the slope is 1, so here both readings agree |
| Symbol match, 45 s | 6 answers = 8.0 per min | The score moves in steps of 1.33; exceedance is 2 to 5% |

## 5. D5: minimal detectable change

Corrected: **MDC95 = 1.96 · SD(differences)**, or 1.96 · √2 · SEM of one session. The old formula was 41% too large; its limit is exceeded in 0.56% of the cases and not in 5% [M, G]. The Phase 4 audit §6.2 has the correct form.

| Term | Meaning | What is needed to estimate it |
|---|---|---|
| Trial-sampling error | Scatter from the finite number of trials, person and session unchanged | Trials of one session and a model of their dependence |
| Measurement error (SEM) | Trial sampling **plus** everything a session adds that is not the construct: form, device, setting, inattention | Repeated sessions close in time, and the assumption that the person is unchanged between them |
| Day-to-day variation of performance | What the app would like to show | Variance between days minus SEM², under the same assumption |
| Prediction range | Where the next observed score of an unchanged pattern falls | Daily scores alone. **No separation of error and state is needed** |
| Minimal detectable change | Difference that error alone rarely exceeds | SEM |
| Smallest meaningful change | Difference that matters to a person | An external criterion. No reliability study gives it |

Differences between neighbouring days contain real change. Their SD gives a *prediction range* and is no estimate of the MDC.

## 6. D6: what is left after subtracting trial sampling

- New name: **residual variance beyond estimated trial-sampling variance.** It contains real daily variation, errors shared by a session, device, setting and interruptions, form effects, error of the practice model, and trial dependence that the sampling model misses. This agrees with `07` §3: one session a day never separates C from e.
- A stronger reading needs repeated sessions with a defended assumption of no change between them, known form and device effects, and a checked practice curve.
- **New, my own defect, not in the review** [M]. `08` §6 item 1 estimates the sampling variance of d′ from the rates of the same session. That estimate is too large, by a factor of 1.16 to **2.84** in the daily forms, most near the ceiling (2-back 0.95 / 0.05). The subtraction would then report "nothing beyond trial sampling" although there is something.
  **Simpler and better** [D][J]: ask the question on the *counts*. Do hits and false alarms vary more between days than binomial counts with one rate can? That is a standard overdispersion question and needs no d′ and no correction for the ceiling. The protocol uses it (`10_FIRST_DATA_PROTOCOL_v0.1.md` §4).
- `08` §6 said "one session a day is enough for items 1 to 4". Withdrawn. It is enough for the prediction range and for the size of the residual variance, and for no statement about its cause.

## References

Shevtsova (2010) for the constant 0.56 and the exit-time moments of Brownian motion are used from memory; any other universal constant changes only the finite-sample line. Castelo et al. (2025), 10.1093/pnasnexus/pgaf017, results read. Basner & Dinges (2011), 10.1093/sleep/34.5.581, abstract only.
