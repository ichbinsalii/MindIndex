# Response to the independent review of Phase 6 session 2

- **Review:** `S2-review.md`, recorded verbatim. Verdict: conditional approval for session 3.
- **Response:** session 3, 2026-12-21, branch `claude/sleepy-dijkstra-63zq4h`.
- **Revised protocol:** `05_SIMULATION_PROTOCOL_v0.1.md`. Version 0 is kept unchanged.

**Classification.** Each point is classified as the owner's standing rule asks:
- confirmed defect;
- methodological weakness;
- unsupported assumption;
- ambiguous requirement;
- unnecessary complexity;
- legitimate disagreement;
- optional improvement;
- no substantive disagreement.

## 1. Required revisions, point by point

### Item 1. Pooled exact-binomial guarantees with heterogeneous cells

**Response.**
- With independent datasets the pooled count is Poisson-binomial. Its tail is no heavier than
  the binomial with the same mean [Hoeffding 1956, Thm 4], checked numerically. So a pooled gate
  bounds only the **average** rate.
- One cell at 0.15 among eleven at 0.05 passes with probability 0.985, so the per-cell screen
  stays mandatory (power 0.884 at 0.1125 and 1.000 at 0.15).
- Correlated domains break the guarantee when pooled: P(PASS | p = u) is 0.091 at ρ 0.6.
- v0.1 gates are therefore per domain and reference look, or on dataset-level indicators.

Where: v0.1 §8.1–8.2; `gate_design_v01.out` A–B.

**Classification.** No disagreement. *Confirmed defect in my v0:* G2 and G3 pooled correlated
domains.

### Item 2. Monthly looks; multiplicity across time, domains and exposures

**Response.**
- Looks at days 30, …, 360. Look 30 is always below the 30-row minimum, so 11 looks are
  analysed.
- Across looks, a constant Pocock-type boundary on θ̂/SE (repeated confidence intervals).
  Across domains × exposures, Bonferroni.
- c = 2.535 per path and 3.03 for D = 4 (primary). Monte Carlo and exact integration agree within
  0.006.
- Unadjusted monthly testing has a path-wise error of 0.208.

Where: v0.1 §4; `boundary_check_v01.out`.

**Classification.** No substantive disagreement. "After day 30" is ambiguous (is day 30 a look?),
but it has no consequence because look 30 is refused. *Ambiguous requirement, minor.*

### Item 3. Usefulness floor in the reportable estimand

**Response.**
- U_dir and U_eq are defined on θ_E3 with decided signs, with a grey zone, and reported as
  surfaces over r, look, missingness and half-width.
- A planning projection from measured P7 SEs gives, for θ_E3 = 0.2 by day 360 under the primary
  multiplicity: 0.15 at r = 0.5 and 0.82 at r = 1.

Where: v0.1 §7.2, §11.4.

**Classification.** No disagreement. The projection shows that v0's U1 example is unattainable at
r = 0.5, which is a consequence for the owner, not a defect of the item.

### Item 4. Few displayed statements are INCONCLUSIVE, not a pass

**Response.**
- Adopted: INCONCLUSIVE counts as not passing.
- PASS is impossible below N = 59 (G4) and N = 29 (G5).
- See the critique (§3, point 1) for the interaction with G5's definition.

Where: v0.1 §8.3; `gate_design_v01.out` D.

**Classification.** No disagreement.

### Item 5. Target MC error; no approximately-zero target treated as an exact null without a rule

**Response.**
- MCSE ≤ 0.005 per target, which needs about 2,000–4,600 datasets per cell (measured cost under
  one CPU-minute per cell).
- Design-null rule, derived and then *checked* on every target (|θ̂| < 4·MCSE).
- 3·MCSE sign rule; equivalence-truth rule; unscored share reported.

Where: v0.1 §2.2.

**Classification.** No disagreement.

### Item 6. Directional versus equivalence wording

**Response.**
- Three mutually exclusive statements, with fixed precedence: equivalence, then directional, then
  abstain.
- Equivalence needs the RCI inside ±SESOI (TOST), so a non-significant result cannot become
  equivalence.
- v0's "No clear association" is withdrawn; magnitude bands are dropped.

Where: v0.1 §3.

**Classification.** No disagreement. *Confirmed defect in my v0 wording.*

### Item 7. S5 non-replication as exploratory evidence

**Response.**
- Restated in v0.1 §11.1, `04` §6 and the checkpoint.
- v0 §9's "best explained as a chance excess…" went beyond the evidence. v0 itself is preserved
  unchanged as the historical record; the correction is in v0.1 §13.

**Classification.** No disagreement. *Confirmed defect in my v0 wording.*

### Item 8. H-2 unresolved; targeted check

**Response.**
- Check 1 (W, R = 1,000): 0.061 [0.048, 0.078], **unresolved** by its pre-written rule.
- Check 1b (W's fit, HC3, R = 20,000): 0.0534 [0.0504, 0.0566], material excess **excluded** for
  HC3.
- H-2 stays unresolved for W. Closing it for W needs a direct measurement (see §3, point 5).

Where: v0.1 §11.2; `EXPLORATORY_S3_PLAN.md`.

**Classification.** No disagreement. *My expectation for Check 1 (0.05–0.055) did not hold as
stated; disclosed in the plan.*

### Item 9. Measured costs

**Response.**
- Every method was benchmarked at every look and domain, plus targets, B1 and R1.
- Totals: V1 104, V2 91, V3 57 CPU-hours.
- P2 at adjusted levels is unaffordable (about 200 CPU-hours).

Where: v0.1 §10; `budget_v01.out`.

**Classification.** No disagreement. *Confirmed defect in my v0:* 60–70 CPU-hours was an
underestimate (7 looks, about 14 s per dataset assumed).

## 2. Provisional decisions

All are adopted as stated: θ_E3 primary, θ_dyn secondary, SESOI 0.10 (provisional), G4 0.02/0.05,
G5 0.05/0.10, monthly looks, the full r × ψ grid, W as a historical benchmark, and Wald versus
profile on a subset. Two need a definition the review did not give (§3, points 1–2).

## 3. Critique of review S2

1. **G5 (C-WA among displayed) is not a method property as specified.**
   - By Bayes' identity, C-WA = π₀a_s / (π₀a_s + (1 − π₀)w). It depends on the share of null
     analyses π₀, which the design sets (2/3 to 0.75 in v0's grid) and which is [U] for real
     users.
   - In a null cell, or a null domain, every directional statement is false, so C-WA = 1 whenever
     anything is shown.
   - Combined with item 4 (small N counts as not passing), a per-cell or per-domain G5 would fail
     every method at the null cells regardless of its quality.
   - The review set G5's values without a unit. My v0 shared the defect ("every cell").
   - v0.1 proposes G5 on effect analyses only, with the mixture C-WA reported for several π₀
     without gating.
   - *Methodological weakness, shared (mine in v0; not caught in review).*
2. **G4's unit was not specified.**
   - Per analysis, per domain path-wise, or family-wise? The answer decides compatibility with
     α = 0.05. Per path at 0.05, the per-domain path-wise false rate at the design null equals
     u = 0.05, so G4 could not pass.
   - The review's values therefore imply Bonferroni-type control across domains, and with it low
     usefulness at r = 0.5 (§11.4).
   - *Ambiguous requirement.* Resolved by proposal (v0.1 §8.3), to be confirmed.
3. **SESOI and the β grid were accepted together without noticing the attenuation.**
   - With reporting-error ratio 0.2, β = 0.10 gives θ_E3 ≈ 0.096, below SESOI. That figure is a
     smoke-seed observation in one cell, to be re-measured by the target run.
   - If it holds, a third of the effect cells cannot inform the usefulness floor.
   - *Methodological weakness, minor, shared (my v0 did not see it either).* Kept for review as
     decision 9.
4. **The Wald-versus-profile comparison was well posed but narrow.**
   - Both intervals rest on the same ML plug-in variance. In Check 2b both were anti-conservative
     at about 70 rows (0.08–0.11), and their difference was small (≤ 0.014).
   - The informative comparison is with a small-sample remedy (REML, t reference, parametric
     bootstrap, Kenward–Roger).
   - *Optional improvement.*
5. **H-2 has no closing rule for W.**
   - The review asks to keep it unresolved, which v0.1 does. It does not say what would resolve
     it.
   - Proposal: a direct W measurement with a Wilson upper bound < 0.065 needs R ≈ 4,000–5,000,
     about 60–75 CPU-minutes at the measured 0.9 s per dataset. That is over the 30-minute
     limit, so it needs approval.
   - Alternatively, accept the paired-agreement inference.
   - *Ambiguous requirement.*
6. **The authorisation says "development-seed benchmarks".**
   - I ran the cost benchmark on smoke seeds, which the registry designates for cost.
   - I then cited some of its statistical by-products as design observations, against the
     registry's "never reported as results". This is disclosed as a deviation (v0.1 §9) and
     labelled [S].
   - *Not a review defect:* recorded here because it touches the authorisation's wording.

**No substantive disagreement** with required revisions 1–9 themselves. Each identified a real
defect or gap in v0.

## 4. Self-critique of session 3 (my own work)

| Point | Classification |
|---|---|
| I ran `npx prettier` with default settings on new files. One reformatted test file (double quotes) entered commit `692da22`. It was restored in the next commit; the repository has no Prettier config | Confirmed defect (minor; style churn in history) |
| The first R1 unit test used a 30-minute shift on one seed (power ≈ 0.8) and failed by chance. I changed the test to a 60-minute shift, not the code. The test is deterministic, so this is not p-hacking a result, but it was a weak test design | Methodological weakness (minor) |
| Check 1 expectation (0.05–0.055) did not hold (0.061) | Unsupported assumption, disclosed before Check 1b |
| v0 budget 60–70 CPU-hours: underestimate | Confirmed defect |
| v0 described MCAR as "20% of days"; the implemented scheme is 25% / 20% / 5% | Confirmed defect |
| v0 listed two stress mechanisms that were never implemented | Confirmed defect |
| v0 G5 "every cell" undefined at the null; G2/G3 pooled correlated domains | Confirmed defect |
| Smoke-seed by-products cited as observations (deviation from my own registry rule) | Confirmed defect (minor), disclosed and labelled |
| The usefulness projection uses a normal approximation, a single look and P7's SE from 90 datasets per cell. It is optimistic, because P7 is anti-conservative at 70 rows | Methodological weakness (stated as [P]) |
| The design-null rule is derived for the generator's structure and checked only in unit tests so far; the target run checks it for every cell | Unsupported assumption until checked |
