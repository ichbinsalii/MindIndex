# Phase 6 session 3: exploratory checks, written before the runs

**Status:** exploratory, development seeds only. The limit is 30 CPU-minutes per check (review
S2). This file is committed before each run starts. Results are reported against it.

## Check 1. H-2: the unpredicted W excess at T = 365 with low exposure persistence

**Background.**
- Session 2 condition C3 (ψ 0.8, r 0.5, ρ_x 0.3, T = 365): W rejected 27/300 (0.090), against
  ≈ 0.05 predicted.
- On those same 300 datasets, before this plan was written, a descriptive look found that the
  normal-reference HC3 test on W's observed fit rejects 23/300. All 23 also reject under W.
- So the session 2 excess is mostly shared by the analytic HC3 test on the same data. The Python
  check (`prop5_check.out`, 4,000 replicates, NumPy generator) gave HC3 0.0535 at this condition.

**Design.**
- `runH2` in `tests/helpers/p6Explore.ts`: the C3 condition at T = 365, with fresh seeds
  `p6dev|h2|psi0.8|r0.5|rho0.3|T365|<rep>`, R = 1,000.
- On every dataset it records three paired results:
  - W's restricted-bootstrap p (pilot parameters);
  - the HC3 t-test p (t with n − 2 df) from W's observed fit;
  - the model-based GLS t-test p from the same fit.
- Estimated cost: 1,000 × 1.0–1.3 s ≈ 17–22 CPU-minutes.

**Reading rules.**
- **Primary: the W rejection rate, 95% Wilson interval.**
  - excess confirmed if the lower bound is > 0.065;
  - excess not confirmed if the upper bound is < 0.065;
  - unresolved otherwise.
- **Attribution, only if the excess is confirmed:**
  - W excess with HC3 near 0.05 (exact McNemar on the W/HC3 discordant pairs, p < 0.05): specific
    to the bootstrap;
  - both elevated: in the studentization or whitening. Then compare the HC3 rate with the NumPy
    value 0.0535. A clear difference points to a difference between the TypeScript and NumPy
    generators, which needs a moment check of `simulateH1`.

**Expectation written before the run.** From Proposition 5 and the NumPy check, W ≈ HC3 ≈
0.05–0.055, i.e. "excess not confirmed".

**Whatever the outcome, H-2 stays recorded.** If not confirmed, it is closed as a probable chance
excess. The session 2 records stay as they are.

### Check 1 result (run 2026-12-21, commit 7d3843c, written after the run)

Records `validation-runs/phase6/s3/h2-p6dev-shard{0,1}of2.jsonl`; aggregation
`docs/validation/phase6-calcs/aggregate_s3_h2.py` → `.out`. 1,000/1,000 datasets analysed, 15.1
CPU-minutes.

| Test | Rejections at 0.05 | Rate | Wilson 95% |
|---|---|---|---|
| W (restricted wild bootstrap) | 61/1,000 | 0.061 | [0.048, 0.078] |
| HC3 t(n − 2), W's fit | 61/1,000 | 0.061 | [0.048, 0.078] |
| GLS model t(n − 2), same fit | 62/1,000 | 0.062 | [0.049, 0.079] |

- **Primary rule: unresolved.** The lower bound 0.048 is below 0.065 and the upper bound 0.078 is
  above it. The expectation written before the run (0.05–0.055, "not confirmed") did not hold as
  stated: the point estimate is higher, but the interval contains both 0.05 and 0.065.
- The attribution step is not read, because the excess is not confirmed (rule above).
  Descriptively: W and HC3 agree on 998 of 1,000 datasets (60 both, 1 W only, 1 HC3 only).
  Whatever the true rate is, W and the analytic HC3 test share it at this condition.
- The HC3 rate (0.061) and the NumPy value (0.0535, 4,000 replicates) differ by 0.0075, about 0.9
  standard errors. No sign of a generator difference.
- Mean φ̂ = 0.392 (Proposition 5 pseudo-true rψ = 0.40; NumPy 0.388).
- H-2 stays **unresolved**. The session 2 records are unchanged. Session 2's 27/300 was the
  observation that raised H-2, so it is not pooled with this run (selection).

## Check 1b. H-2 follow-up with the analytic tests only (written before the run)

**Why.** Check 1 shows that W and the HC3 test reject on the same datasets at this condition
(998/1,000 agree). The HC3 test needs no bootstrap: 46 ms per dataset, against 0.9 s for W
(timed on 200 smoke seeds). A run of 20,000 datasets fits in the 30 CPU-minute limit and can
settle the primary question for the HC3 test. For W it settles it only through the agreement
measured in Check 1. That is an inference, and it is reported as one.

**Design.**
- `runH2b` in `tests/helpers/p6Explore.ts`: the same condition and generator as Check 1 (ψ 0.8,
  r 0.5, ρ_x 0.3, T = 365), fresh seeds `p6dev|h2b|psi0.8|r0.5|rho0.3|T365|<rep>`, R = 20,000.
- It records W's observed fit only: HC3 t(n − 2) p and model t(n − 2) p. No bootstrap.
- Estimated cost: 20,000 × 46 ms ≈ 15 CPU-minutes.

**Reading rules (thresholds unchanged from Check 1).**
- Primary: the HC3 rejection rate, Wilson 95%:
  - material excess confirmed if the lower bound is > 0.065;
  - material excess excluded if the upper bound is < 0.065;
  - unresolved otherwise.
- Secondary, descriptive: whether the lower bound is > 0.05 (some excess over nominal), and the
  difference from the NumPy value 0.0535 (two-sample z).
- For W: the conclusion carries over only as "W rejected on the same datasets as HC3 in 998 of
  1,000 paired cases in Check 1". It is not a measurement of W.

**Expectation written before the run.** HC3 ≈ 0.054–0.058, i.e. "material excess excluded", with
a small excess over 0.05 possible. If the result is "confirmed", the cause is in the
studentization or whitening shared by W and HC3 (not in the bootstrap), and the next step is a
moment check of `simulateH1` against the NumPy generator.

### Check 1b result (run 2026-12-21, commit 692da22, written after the run)

Records `validation-runs/phase6/s3/h2b-p6dev-shard{0,1}of2.jsonl`; aggregation
`docs/validation/phase6-calcs/aggregate_s3_h2b.py` → `.out`. 20,000/20,000 datasets, 15.7
CPU-minutes.

| Test | Rejections at 0.05 | Rate | Wilson 95% |
|---|---|---|---|
| HC3 t(n − 2), W's fit | 1,068/20,000 | 0.0534 | [0.0504, 0.0566] |
| GLS model t(n − 2), same fit | 1,056/20,000 | 0.0528 | [0.0498, 0.0560] |

- **Primary rule: material excess excluded** (upper bound 0.0566 < 0.065).
- Secondary: the lower bound 0.0504 is just above 0.05. A small excess over nominal remains,
  consistent with Proposition 5's variance ratio 1.0048 at this condition (predicted 0.051) plus
  the estimation of φ. The difference from the NumPy value is −0.0001 (z = −0.03).
- The expectation (0.054–0.058) held for the verdict; the point estimate fell just below the
  stated range.
- Check 1's 0.061 was about one standard error above this rate. Session 2's 0.090 (W) and 0.077
  (HC3) were the observations that raised H-2 (selection) and look like chance excesses.
- **For W this is an inference, not a measurement:** in Check 1, W and HC3 agreed on 998 of
  1,000 paired datasets, so W's rate at this condition is within about 0.002 of the HC3 rate,
  under the assumption that the agreement measured at R = 1,000 holds.
- **H-2 status:** for the analytic HC3 test, closed (material excess excluded). For W, the direct
  measurement (Check 1) is unresolved and the exclusion rests on the paired agreement. The
  reviewer decides whether that suffices. The session 2 records are unchanged.

## Check 2. Development benchmarks and the Wald versus profile comparison (written before the runs)

Code: `tests/helpers/p6/` (generator v3, rows, estimators P2/P3/P7, targets, B1/R1 prototypes,
`bench.ts`), unit tests `tests/research/phase6/p6-generator.test.ts` and `p6-estimators.test.ts`.
Both parts run at the same time on the 4-core container (2 + 2 shards). Timings are wall time
of single-threaded jobs under that load, recorded as such.

**What a smoke timing already showed (1 dataset per cell, before this section; not a result).**
A full set of analyses of one 365-day dataset (12 monthly looks × 4 domains) took 17–26 s,
mostly P2's 499 bootstrap refits, P7's 1,780-point (ψ, q) grid, P3's grid and R1's redraws.
That is well above what protocol v0 §10 assumed. Two changes followed before this section was
written. Both are tested to give the same results:
- P2 computes the calendar HAC on days already sorted, without `calendarHacSlope`'s validation
  and sort (equal to it to 10 digits in the unit test);
- P3 and P7 accept a coarse ψ grid (step 0.05, 37 values) followed by the same pattern search.
  On the unit-test dataset it reached the fine-grid optimum to 1e-3 log-likelihood units with
  one third of the evaluations or fewer.

### 2a. Cost benchmark (smoke seeds; cost only, never a statistical result)

- Jobs `bench`: cells B-mcar-v0, B-mcar-m1, B-none-m1 (T = 365, ψ 0.8, r 0.5, ρ_x 0.5, β 0.3),
  8 datasets each, seeds `p6smoke|bench|<cell>|<rep>`. Each dataset: every look × domain, P2
  (B = 499), P3 fine and coarse, P7 Wald fine and coarse, B1, and R1 (999 redraws) on a
  randomized twin (A_t ~ Bernoulli(0.5), 30-minute shift).
- Jobs `tbench`: pooled-moment targets at all looks and domains, 400 datasets per cell
  (20 batches), seeds `p6smoke|target-bench|…`.
- Estimated cost ≈ 24 × 25 s + 3 × 400 × 0.03 s ≈ 11 CPU-minutes.
- **Reported:** ms per analysis by method and number of rows; per-dataset totals; target cost per
  dataset and MCSE (extrapolated as 1/√M); complete-case rows under v0 versus m1 conditioning;
  coarse-versus-fine agreement.
- **Rule for the grid (written now):** the coarse grid is proposed for v0.1 only if, over every
  bench analysis, the coarse optimum is never more than 0.01 log-likelihood units below the fine
  one and |Δθ̂| / SE < 0.01 for P7 and |SE ratio − 1| < 0.01 for P3. Otherwise the fine grid stays.

### 2b. P7 Wald versus profile-likelihood intervals (development seeds; exploratory)

- Jobs `wvp`: three design-null cells, where θ_E3 = 0 exactly in every domain (target rule in
  `target.ts`): ψ 0.8 r 0.5; ψ 0.8 r 1 (q on the boundary); ψ 0.3 r 0.5; all ρ_x 0.5, MCAR,
  m1 conditioning. 90 datasets per cell, seeds `p6dev|wvp|<cell>|<rep>`. Looks 120 and 360,
  4 domains, P7 coarse grid, ML.
- Estimated cost: 270 × 5 s ≈ 22 CPU-minutes.
- **Measures, per cell × look:** non-coverage of 0 by the Wald and the profile 95% interval
  (= rejection rate at the null), with the dataset as the replicate unit (the 4 domains of a
  dataset are correlated, so the SE uses per-dataset counts); paired discordance with an exact
  McNemar test as a description; mean width ratio profile / Wald; profile failures.
- **Reading rules (written now):**
  - Wald is kept as the development interval if Wald and profile non-coverage differ by less
    than 0.01 in every cell × look;
  - the profile interval becomes a required P7 sensitivity analysis in v0.1 if, in some cell ×
    look, profile non-coverage is closer to 0.05 than Wald's by ≥ 0.02 and the paired McNemar
    p < 0.05;
  - otherwise unresolved: both intervals go into the pilot.
- **Expectation written before the run:** Wald somewhat anti-conservative at look 120
  (n ≈ 70 rows; non-coverage 0.06–0.08), profile closer to 0.05 (0.055–0.07); both 0.05–0.06 at
  look 360. The boundary cell (r 1) may differ most.

### Check 2 results (run 2026-12-21, commit 0f526ba, written after the runs)

Records `validation-runs/phase6/s3/{bench,tbench,wvp}-*.jsonl`, manifest `run-check2.json`;
aggregation `docs/validation/phase6-calcs/aggregate_s3_check2.py` → `.out`. CPU time: 2a
8.1 + 0.3 minutes, 2b 20.0 minutes. Each part stayed under 30 CPU-minutes.

**2a. Cost (smoke seeds; cost only).** One 365-day dataset, 12 monthly looks × 4 domains,
seconds per dataset (8 datasets per cell):

| Cell | rows at look 360 | P2 (B 499) | P3 fine | P3 coarse | P7 fine | P7 coarse | B1 | R1 (999) |
|---|---|---|---|---|---|---|---|---|
| B-mcar-v0 | 142 | 3.24 | 2.44 | 0.66 | 4.76 | 1.10 | 0.12 | 4.15 |
| B-mcar-m1 | 201 | 4.34 | 3.07 | 0.81 | 5.06 | 1.16 | 0.13 | 4.00 |
| B-none-m1 | 359 | 7.64 | 3.48 | 0.90 | 6.18 | 1.41 | 0.37 | 5.12 |

- Targets: 12.5–14.0 ms per dataset for all looks and domains. MCSE ≤ 0.005 at every look ≥ 60
  needs about 2,000 (no missingness) to 4,600 (MCAR, v0 set) datasets per cell, i.e. about one
  CPU-minute per cell.
- **Grid rule: the coarse grid does not meet it; the fine grid stays.** The log-likelihood
  shortfall was at most 6.3e-4 and P3's SE ratio within 0.2%, but P7's |Δθ̂|/SE reached 0.039
  (99th percentile 0.004) on flat likelihood ridges. The rule was joint, so it fails as a whole.
- No refusals in the 1,020 analyses with ≥ 30 rows. The v0 conditioning set (stress and work at
  t − 2) keeps 142 rows at look 360 under MCAR against 201 for the m1 set (−29%).
- Not planned, read after the run (descriptive, 16 null-domain estimates per cell × look).
  *Added later in session 3:* these come from smoke seeds, whose output the registry says is never
  reported as a result. They are kept as design observations only, labelled [S] in protocol v0.1,
  and are to be measured on development seeds. Recorded as a deviation (v0.1 §9). P2's
  HAC SE is far below the empirical spread of the OLS estimate (look 360, B-mcar-m1: median SE
  0.061 against SD 0.134), and its fixed-b bootstrap critical value (≈ 4.3) compensates. P2's
  intervals are the widest of the three (half-width 0.263 against P3 0.224 and P7 0.197).
  P7's SE matches its spread (0.101 against 0.103), and P7's estimate varies less than OLS
  (0.103 against 0.134).

**2b. P7 Wald versus profile (development seeds; exploratory).** Non-coverage of θ_E3 = 0 by the
95% interval, dataset as the unit (SE in brackets), 90 datasets × 4 domains per cell:

| Cell | Look (rows) | Wald | Profile | Wald only / profile only | McNemar p | Width profile/Wald |
|---|---|---|---|---|---|---|
| ψ 0.3, r 0.5 | 120 (68) | 0.086 (0.015) | 0.078 (0.014) | 3 / 0 | 0.25 | 1.040 |
| ψ 0.3, r 0.5 | 360 (204) | 0.053 (0.011) | 0.047 (0.010) | 2 / 0 | 0.50 | 1.013 |
| ψ 0.8, r 0.5 | 120 (69) | 0.111 (0.018) | 0.100 (0.017) | 4 / 0 | 0.13 | 1.040 |
| ψ 0.8, r 0.5 | 360 (204) | 0.050 (0.011) | 0.044 (0.010) | 2 / 0 | 0.50 | 1.014 |
| ψ 0.8, r 1 | 120 (68) | 0.092 (0.017) | 0.078 (0.016) | 5 / 0 | 0.06 | 1.029 |
| ψ 0.8, r 1 | 360 (204) | 0.083 (0.016) | 0.081 (0.015) | 1 / 0 | 1.00 | 1.009 |

- **Reading rule: unresolved.** Some differences reach 0.01, none is ≥ 0.02 closer to 0.05 with
  McNemar p < 0.05. Both intervals go into the pilot.
- **Expectation partly wrong.** At look 120 both intervals are more anti-conservative than
  expected (Wald 0.086–0.111 against 0.06–0.08; profile 0.078–0.100 against 0.055–0.07). At look
  360 both are near 0.05 when r = 0.5, but 0.08 in the boundary cell (r = 1; q̂ = 1 in 60% of
  fits), which the expectation flagged only as "may differ most".
- No profile interval failed. The profile interval costs about 4–6× a Wald fit.
- Consequence for v0.1: P7 with plug-in ML Wald (or profile) intervals is not calibrated at about
  70 rows. Candidate remedies (REML, a t reference, a parametric bootstrap, a Kenward–Roger-type
  correction) are development work, not decided here.

**Usefulness projection (planning approximation, `usefulness_projection_s3.py` → `.out`).** With
P7's median SE from 2b (ψ 0.8, r 0.5, MCAR, m1: 0.171 at look 120, 0.101 at look 360) and a normal
approximation:
- the 95% half-width is ≥ 0.198 at look 360 even without multiplicity adjustment. The v0 precision
  gate (half-width ≤ SESOI = 0.10) is never met, and neither is "≤ 2 SESOI" with any adjusted
  critical value. Equivalence statements (interval inside ±0.10) are impossible at this precision;
- P(correct directional statement at look 360) for θ_E3 = 0.2 is 0.51 unadjusted, 0.29 with a
  Pocock boundary over 12 looks, 0.15 with Bonferroni over 4 domains in addition, 0.08 with
  3 exposures.
