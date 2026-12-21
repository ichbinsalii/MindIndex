# Phase 6 target run: specification v0.2

Status: **frozen before any `p6target|v0.2|` seed is used.** Research only. It changes no production code.

Context:
- Review S3 approved the target run "after the target specification is fixed. Pin the conditioning
  sets, per-cell budgets, MCSE checks, and failure handling" (`reviews/S3-review.md`).
- The manifest is `docs/phase6/target-manifest-v0.2.json`, SHA-256
  `9ebbb75461262110e68cf72ff7de0dccb8b721b3cb154d017458c9a894830bfe` at the freeze. This document and the manifest are
  committed together, and the run starts from a later commit. Every output line records the code
  commit and the manifest's SHA-256.
- Code: `tests/helpers/p6/target.ts` (`accumulateTargetBlocks`, `finalizeTargets`,
  `stageTwoDatasets`) and `tests/helpers/p6/targetRun.ts`. The runner is
  `tests/research/phase6/p6-targets.test.ts`.
- Constants: `docs/validation/phase6-calcs/target_manifest_v02.py` (`.out`) computes them and
  writes them into the manifest.

Evidence labels: [F] fact (code, files); [D] derivation; [M] calculation; [J] judgement;
[S] smoke-seed observation, used for cost only.

## 1. What is computed

For every cell × look × domain, three population projections are computed from pooled moments.
Rows are built exactly as the analysis builds them (`rows.ts`); a look's rows are a prefix of the
full rows. The three specs:

| Spec | Definition | Role |
|---|---|---|
| m1 | θ_E3: OLS of Y_t on (1, log(1 + d), d/100, X_{t−1}, sleep_{t−1}, weekend_{t−1}, weekend_t) | **Primary** (review S3 item 1) |
| v0 | m1 + stress and work at t − 2 | Pre-specified sensitivity. Reported as the change in θ alongside the change in rows (review S3 item 1) |
| dyn | m1 + Y_{t−1} (θ_dyn) | Secondary (P8) |

- Looks: 30, 60, …, 360. Look 30 is computed but never analysed (fewer than 30 rows).
- Domains: all four. reaction and working_memory carry β; attention and processing_speed have
  β = 0.

## 2. Cells (47)

| Group | Cells | Definition | Why |
|---|---|---|---|
| Core | C01–C24 | r ∈ {0.5, 0.8} × ψ ∈ {0.3, 0.8} × ρ_x ∈ {0.3, 0.9} × β ∈ {0, 0.10, 0.20}; T 365, MCAR, reportRatio 0.2 | Protocol v0.1 §5 |
| Stress | S01–S16 | Reference cell (r 0.8, ψ 0.8, ρ_x 0.9) × β ∈ {0, 0.10} × {weak confounding, strong confounding, feedback, MNAR, slip, level shift, reportRatio 0.5, t(5)} | Protocol v0.1 §5 |
| Near-boundary | B01–B04 | β 0.16 at ψ 0.8, r ∈ {0.5, 0.8} × ρ_x ∈ {0.3, 0.9} | Equivalence-boundary targets (review S3 item 2) |
| Boundary diagnostics | D01, D02 | r = 1 (no session noise, so the fitted q is at its boundary 1); ψ 0.8, ρ_x 0.9; β 0 and 0.20 | q = 1 boundary (review S3 items 8 and 9). A diagnostic only, never in a gate |
| Remedy check | R01 | Reference cell with β 0.20 and reportRatio 0: the only exposure error left is 15-minute rounding | Non-null check with little estimand mismatch (§8) |

**Choice of β = 0.16 for B01–B04 [D].**
- The derivation in `target_manifest_v02.py` §C gives θ_E3 ≈ λβ with λ_OLS = s²/(s² + σ_u²).
  Here s² ≈ 1 is the residual variance of the true exposure and σ_u² = 0.2·VX + rounding
  variance = 0.231. So λ ≈ 0.81 and β 0.16 gives θ_E3 ≈ 0.13 ≈ 1.3 × SESOI.
- That is close enough to the margin to probe false equivalence. It is also far enough that its
  equivalence truth should be decidable at most looks (§4).
- The derivation ignores the clamp of the true exposure at 0. The run measures λ in every cell.
- β was **not** chosen from the smoke observations; smoke seeds were used only to time the run.

**Correction found while writing this spec.** Protocol v0.1 §2.2 said that β = 0.10 gives
θ_E3 ≈ 0.096 in the core cells. That factor (0.96) came from the cost run's cells, which had
reportRatio 0. With reportRatio 0.2 the derivation gives λ ≈ 0.81, so θ_E3 ≈ 0.081 at β 0.10 and
≈ 0.162 at β 0.20. The correction goes to protocol v0.2 and the S3 response.

## 3. Size, batches and MCSE

- **Stage 1.** M₁ = 1,000 datasets per cell, seeds `p6target|v0.2|<cell key>|ds|<i>` for
  i = 0…999, in blocks of 50 consecutive datasets.
- **MCSE.** Batch means over 20 batches of consecutive datasets. With M datasets, each batch
  holds M/20, so 20 batches of 50 in stage 1.
- **Size rule** (`stageTwoDatasets`):
  - MCSE_max is the largest MCSE over specs m1 and v0, looks ≥ 120 and all four domains.
  - M = min(4,000, max(1,000, ⌈1,000 · (MCSE_max/0.005)² / 1,000⌉ · 1,000)).
  - Stage 2 continues the same seed sequence (i = 1,000 … M − 1). Final batches are regrouped
    into 20 batches of M/20.
- **Expected MCSE at the cap [S, cost run].**
  - Looks 60–90: about 0.005–0.008. Their targets are more often indeterminate (§4), which is
    accepted.
  - Looks ≥ 120: at most about 0.005.
- **Adaptive size [D].** M depends on stage-1 MCSE, a variance estimate, and not on θ̂. With
  approximately normal batch means, the batch variance is independent of the batch mean. So the
  rule does not select on the target's value.
- **No extension beyond the cap.** A cell whose final MCSE is still above 0.005 at looks ≥ 120 is
  reported with its MCSE, and its targets are classified with that MCSE.

**Budget [S, cost only].**
- Measured: 21.5 CPU-s per 1,000 datasets per cell for the three specs.
- Projection: all 47 cells at M = 3,000 take 50.5 CPU-min; at the 4,000 cap, 67.4 CPU-min.
  Review S3 approved "about 1 CPU-hour".
- **Hard stop:** if cumulative CPU time passes 90 CPU-min, the run stops and is reported as
  incomplete.

## 4. Classification of each target (fixes "uncertain targets", review S3)

c = **3.883**, the two-sided 0.001 quantile of t(19). MCSE comes from 20 independent batch
estimates, so (θ̂ − θ)/MCSE is approximately t(19). The review showed that the v0.1 cut-off 3 has
tail 0.0074 under t(19), not 0.0027.

| Class | Rule | Use |
|---|---|---|
| Design null | `isDesignNull`: the domain's β is 0, no confounding or feedback stress, missingness none or MCAR. Truth = 0 exactly [D] | Scored with truth 0 |
| Design-null check | Over all 3,432 design-null targets (104 cell × domain pairs × 11 analysed looks × 3 specs): \|θ̂\|/MCSE < **6.539**, the Bonferroni t(19) cut-off at family α 0.01 | A failure blocks the cell (below) |
| Sign decided | Not design null and \|θ̂\| ≥ c·MCSE | Directional statements scored |
| Sign indeterminate | Not design null and \|θ̂\| < c·MCSE | Directional statements **unscored** |
| Equivalence: inside | θ̂ ± c·MCSE ⊂ (−0.10, 0.10) | Equivalence statements true |
| Equivalence: outside | \|θ̂\| − c·MCSE ≥ 0.10 | Equivalence statements false |
| Equivalence indeterminate | otherwise | Equivalence statements **unscored** |
| Failed | MCSE not finite, a cell error, or a cell blocked by the design-null check | Every statement unscored |

**Indeterminate and failed targets (review S3).**
- In the primary scoring, displays on them are unscored, and their share is reported per cell ×
  look × domain.
- A pre-specified **worst-case sensitivity** counts every directional or equivalence display on
  them as false. G3, G4 and G5 are reported both ways.
- "Near-boundary" in the review's sense means within c·MCSE of 0 or of ±SESOI, which these rules
  already make indeterminate.

**Design-null check failure.**
- The cell's targets are all marked failed, and the cell is not scored in any later run.
- First the generator, the row builder and the derivation of §2.2 (protocol v0.1) are
  investigated.
- A reclassification needs a documented cause. It is reported as a deviation and shown to the
  reviewer before use.
- Descriptive companion: the number of design-null targets with |θ̂|/MCSE ≥ 3.883, against the
  3.4 expected under independence (targets are correlated across looks and specs, so this is not
  a test).

**Usefulness strata (review S3 item 9), on decided m1 targets.**
- Strata: design null; 0 < |θ| < 0.05; grey zone 0.05 ≤ |θ| < 0.10; A1 0.10 ≤ |θ| < 0.15;
  A2 |θ| ≥ 0.15.
- A target is in a stratum only if θ̂ ± c·MCSE lies inside it; otherwise it is reported as
  "between strata".
- The aggregate reports cells per stratum and look. The pilot needs the strata above the
  threshold represented (review S3, V2 deferral).

## 5. Failure handling

- **A cell throws.** The line records `status: error`. After a committed fix the cell is re-run
  with the same seeds, and the fix is recorded as a deviation. No new seeds are drawn.
- **Non-finite batch θ (singular moments).** MCSE is NaN; the stage-2 size goes to the cap; the
  target is failed.
- **Determinism.** Same commit, manifest and seeds give the same bytes. A resumed shard refuses
  lines from another commit or manifest.
- **The manifest is not edited after the run starts.** A needed change means a new manifest
  version and new seeds (`p6target|v0.3|`), and it is reported.

## 6. Seeds

- This run opens the namespace `p6target|v0.2|` and uses only
  `p6target|v0.2|<cell key>|ds|<i>`.
- It is recorded in `SEED_REGISTRY.md` with the commit, the manifest hash and the dataset counts.
- `p6confirm|` stays sealed: the generator refuses it, and a test checks that.

## 7. Outputs

- `docs/validation/phase6-targets-v0.2/targets-p6target-shard<k>of<n>.jsonl`: one line per cell
  with θ̂, MCSE and mean rows per spec × look × domain, the batch estimates, M, and the
  design-null check.
- `docs/validation/phase6-calcs/aggregate_targets_v02.py` (`.out`) reports:
  - the design-null check;
  - λ per cell against the derivation;
  - the change from m1 to v0 in θ and rows;
  - strata counts;
  - indeterminate shares by look;
  - cost.

## 8. P7 and the estimand (review S3 item 6, blocker)

**Where P7's GLS coefficient and θ_E3 coincide [D].**
- **Design-null targets:** both are exactly 0. Y is independent of the exposure and covariate
  processes given the calendar, and the exposure's calendar mean lies in the span of z. So any
  linear filter of the rows gives a zero population coefficient.
- **Everywhere else in this generator they differ.**
  - Every non-null cell has classical error in the recorded exposure: reportRatio 0.2, or at
    least 15-minute rounding with variance 18.75 min².
  - Proposition 4 then gives λ_GLS < λ_OLS for a persistent exposure.
  - The AR(1) illustration (`target_manifest_v02.py` §C) gives λ_GLS ≈ 0.44 against
    λ_OLS ≈ 0.81 at ψ 0.8, r 0.8, ρ_x 0.9, and 0.76 against 0.81 at ρ_x 0.3.
  - This is not a rare misspecification: it holds in every core effect cell by construction.

**Decision [J].**
1. θ_E3 (m1) stays the only primary estimand.
2. **P7-GLS** (ML Wald, or REML with df-scaled SE and a t reference) is labelled "design-null
   calibration only":
   - it is scored for false statements at design-null targets;
   - in non-null cells it is not scored for usefulness, bias or coverage against θ_E3;
   - Check 4b reports its bias against θ_E3 only to measure the mismatch.
3. **P3R is P7's likelihood adapted to θ_E3.**
   - The point estimate is OLS, consistent for θ_E3 under any error model.
   - The variance is x̃'Σ̂x̃/(x̃'x̃)², with Σ̂ from the joint REML state + noise fit.
   - It uses the residual-df scale RSS/(n − k) and a t(n − k) reference (`p3Reml`, tested
     against a dense oracle).
   - P3 (ML fit to OLS residuals) stays the other θ_E3 candidate.
4. P7 gets no separately labelled target.
   - Its probability limit is that of a feasible GLS with estimated (ψ, q), which has no closed
     form here.
   - The product's claim is about θ_E3.
   - A second estimand would double the claim types the gates must cover.

## 9. flatQ (review S3 item 6)

- Protocol v0.1 listed "q profile flat within 2 log-likelihood units" as a refusal; the code
  records a flag and returns an estimate.
- v0.2 reconciles them by changing the protocol: **flatQ is a recorded flag, not a refusal**,
  until Check 4 measures coverage conditional on it.
- The decision rule is pre-specified in `EXPLORATORY_S4_PLAN.md` §4.

## 10. Not in this run

- No estimator runs on target seeds.
- Nothing about the pilot, gates or G5 is decided here (protocol v0.2).
