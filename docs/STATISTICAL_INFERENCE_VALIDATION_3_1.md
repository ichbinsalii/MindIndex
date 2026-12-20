# Statistical inference validation, Phase 3.1 (protocol v2 pilot and report)

**Scope.** This is the one pilot of the pre-registered protocol v2 in
`docs/STATISTICAL_ENGINE_PHASE3_1.md`. The protocol was committed in b734021, before any v2
simulation. Pre-pilot implementation fixes are listed in its §13, items 1–11.
- **Seeds and code.** Seeds `p3v2dev|…`. The run used code c1333048fd84a75cc92669a175199d9050051ba0,
  pinned in `validation-runs/p3v2/pilot/run.json`.
  - It ran on 2026-12-19 and 2026-12-20, 19:12–00:35 UTC, on 4 shards.
  - Later commits change only documents, checkpoints and reports.
  - `git diff c133304 HEAD -- src tests scripts package.json package-lock.json` is empty.
- **Not a confirmation run.** The seeds `p3v2confirm|…` and the v1 seeds `p3confirm|…` have never
  been used.
- **Production unchanged.** That covers associations (SCORING_SPEC §9.2), scores, calibration,
  assessment timing, the schema, demo coefficients and screens. `SCORING_VERSION` is not changed.
  `multivariable-0.2.0` is not imported by any screen, feature or service.
- **What the numbers describe.** They describe the simulated generators only, not people. Nothing
  here is a causal, clinical or diagnostic statement.
- **v1 evidence preserved.** The v1 protocol, `multivariable-0.1.0`, the v1 pilot results and the v1
  seeds are unchanged (`docs/STATISTICAL_INFERENCE_VALIDATION_3.md`).

## 1. Result under the pre-registered rules

**No minimum number of observations is selected for candidate W, primary M1** (§11).

| Minimum | S1 calibration | S2 bias | S3 robustness | S4 assessability | S5 FDR | Meets S1–S5 |
|---|---|---|---|---|---|---|
| 30 | 0 fails | 0 fails | 0 fails | 0 fails (share m ≥ 100: 1.000) | **1 fail** | no |
| 45 | 0 | 0 | 0 | 0 (1.000) | **1 fail** | no |
| 60 | 0 | 0 | 0 | 0 (1.000) | **1 fail** | no |
| 90 | 0 | 0 | **4 fails** (R-informative assessability (c), all four domains) | **2 fails** (P-null 120 d MCAR, φ 0.3 and 0.6, assessability (b)); share 0.833 | **1 fail** | no |

**The only failing criterion at minimums 30, 45 and 60 is S5.**
- The failing family is P-null, 365 days, φ 0.3, MCAR, W:M1 (model-complete sample). It is a
  complete null: all four domains have τ = 0.
- BH FDR at q 0.10 is 0.145, Wilson 95% [0.103, 0.200], from 29 of 200 replications with at least
  one rejection. Since L = 0.103 > 0.10, the verdict is a fail (§10).
- BY on the same family gives 0.080 [0.050, 0.126].

**Consequence under the stop rule (§12).**
- v2 is reported as a **negative result**, and **method development stops**.
- There is no v3 and no tuning against these scenarios.
- Confirmation is not proposed. The `p3v2confirm|…` seeds stay untouched.
- The threshold is not changed to make the method pass. Section 5 is post-hoc context for the
  reviewer, and it does not change this result.

## 2. Three separate questions

### 2.1 Implementation correctness: what the deterministic tests establish

These tests were written and passing before the pilot, at the pinned commit:
- **`calendar-wild.test.ts` (13 tests).** They check whitening and its inverse with calendar gaps,
  HC3, partial leverage, and the restricted and unrestricted wild bootstraps against an
  independent dense numpy reference (`scripts/validation/calendar_wild_reference.py` and its
  fixture).
- **`multivariable-v2.test.ts` (22 tests):**
  - the M1-complete primary sample and the common-complete comparison;
  - deterministic duplicate-date handling, invariant to input order: a conflict becomes missing
    and is listed;
  - D-041 entry validity and the leverage refusal;
  - every refusal stage;
  - the result contract, which separates computation from inference qualification;
  - BH and BY families;
  - the isolation guard.
- **Generator, targets and runner tests:**
  - `multivariable-v2-generator-pin.test.ts`: the v1 generator output is pinned by hash.
  - `multivariable-v2-generator.test.ts` (8 tests).
  - `multivariable-v2-targets.test.ts` (5 tests).
  - `multivariable-v2-runner.test.ts` (14 tests): checkpoint encoding, truncated-line repair, version
    and commit refusal, manifest integrity.

These tests establish that the arithmetic and data handling follow the specification. They do not
establish that the inference is calibrated. That is Section 2.2.

### 2.2 Simulation performance: what this pilot shows

Unless stated otherwise, the numbers are for W, primary M1, at minimum 30. That is the smallest
candidate; nothing was selected. Targets are τ_O, or τ_C for contamination, from
`docs/validation/p3v2-targets.json`.

#### Integrity and runtime

- **Integrity.** 8,650 jobs. Every manifest job appears exactly once. Versions and commit are
  verified by the aggregator.
- **CPU time.** Total analysis CPU time was 21.04 CPU-hours. The smoke projection was 19.2, so the
  pilot used 10% more.
- **Wall clock.** 5 h 23 min on 4 cores, against the 12-hour budget rule.
- **Runtime per dataset for W** (median / p90):

  | History | Median | p90 |
  |---|---|---|
  | 60 d | 4.0 s | 4.5 s |
  | 120 d | 5.7 s | 7.7 s |
  | 365 d | 13.4 s | 19.7 s |

  C2 takes 0.8–4.3 s per dataset.

#### Tier P (generators close to the model's assumptions)

| | W:M1 |
|---|---|
| Per-unit verdicts (96 units; 566 verdicts apply) | **0 fail**, 157 pass, 409 inconclusive, 0 insufficient data |
| Pooled conditional null rejection α 0.05 (clustered by dataset) | 0.049 [0.045, 0.053], **pass** |
| Pooled unconditional false alarm α 0.05 | 0.048 [0.045, 0.052], **pass** |
| Pooled 95% coverage | 0.944 [0.941, 0.948], **pass** |
| Comparison units (M0, M2 common-complete; M1 common-complete) | pooled measures all pass |
| Relative bias, P-effect (τ_O ≈ 0.29) | −3.8% to +6.1%; the bias verdict is pass or inconclusive, never fail |
| Relative bias, P-confound (M1 adjusts for the measured confounders) | −1.0% to −0.9% (pass) |
| P-mediator (M1 targets the total association) | −8.4% to +8.5% against τ_O |
| Assessability (a), 120 and 365 d, no missingness | 52/52 pass (refusal 0%) |
| Assessability (b), 120 and 365 d, MCAR | 16/16 pass |
| Refusal, 60 d MCAR | 13–14% (`insufficient_aligned_observations`; the common-complete sample would refuse 42–46%) |

- **Inconclusive verdicts.** 72% of the Tier P verdicts are inconclusive. With 200 replications,
  the Wilson half-width is about 0.03. A unit with a true rejection rate of 0.05 therefore has an
  upper bound near 0.08, which cannot satisfy the pass condition U ≤ 0.065. The absence of a fail is
  not evidence of calibration. The pooled passes are the strongest positive result.
- **Minimum 90** refuses most 60-day histories by construction. It adds the S3 and S4 fails above
  through refusals, not through miscalibration.

**Power (unconditional, α 0.05; reaction domain; W / C2 / OLS).** OLS is miscalibrated (Section
2.2, benchmarks), so its power is not comparable.

| Cell | τ_O | W | C2 | OLS |
|---|---|---|---|---|
| P-effect 60 d, φ 0.3 | 0.292 | 0.490 | 0.515 | 0.565 |
| P-effect 60 d, φ 0.6 | 0.289 | 0.620 | 0.635 | 0.525 |
| P-effect 120 d, φ 0.3 | 0.291 | 0.755 | 0.775 | 0.795 |
| P-effect 120 d, φ 0.6 | 0.291 | 0.945 | 0.960 | 0.795 |
| P-effect 365 d, φ 0.3 / 0.6 | 0.29 | 1.000 | 1.000 | 1.000 |
| P-confound 120 d | 0.287 | 0.760 | 0.780 | 0.730 |
| P-mediator 120 d | 0.147 | 0.250 | 0.275 | 0.310 |
| P-effect-c6 120 d | 0.291 | 0.780 | 0.770 | 0.800 |

- W loses about 1–3 points of power against C2 in most cells.
- Conditional and unconditional power are equal in Tier P, because W refuses nothing there except
  the 60-day MCAR cells.

#### Tier R (deviations from the model's assumptions)

| | W:M1 |
|---|---|
| Per-unit verdicts | **0 fail**: conditional null rejection 9 pass, 15 inconclusive, 20 insufficient data; unconditional false alarm 9 pass, 15 inconclusive; spurious findings 20 pass; coverage 63 pass, 5 inconclusive, 24 insufficient data; assessability (c) 68 pass |

**Heteroskedasticity (the v1 failure).** v1 C2 rejected a true null at 0.164 [0.107, 0.242] in
R-hetero 120 d (attention). Null rejection α 0.05 in the null domain (attention):

| Scenario | W | C2 | OLS |
|---|---|---|---|
| R-hetero 120 d | 0.067 | 0.140 | 0.173 (fail) |
| R-hetero2 120 d (new, U-shaped variance) | 0.040 (pass) | 0.121 | 0.153 (fail) |
| R-hetero-ar 120 d (new, heteroskedastic AR innovations) | 0.047 (pass) | 0.092 | 0.140 |
| R-hetero 365 d | 0.087 | 0.153 (fail) | 0.180 (fail) |
| R-hetero-ar 365 d | 0.040 (pass) | 0.127 | 0.173 (fail) |

- The W numbers are inconclusive unless marked. In all five cells W is closer to 0.05 than C2 or
  OLS, and W has no fail.
- The coverage of W in these cells is 0.907–0.953.
- **R-hetero 365 d (0.087) remains above 0.05.** It is the largest W rate among these cells, and
  its verdict is inconclusive, not pass.

**Other Tier R cells.**
- R-correlated, R-feedback, R-practice, R-informative, R-ar2, R-t3, R-drift and R-highexp have no W
  fail.
- In R-highexp, legitimate unusual days give W assessability 1.000 at 120 and 365 days. The null
  rejection is 0.047 and 0.040 (pass).
- At minimum 90, R-informative (c) fails on assessability.

#### Contamination: spurious findings against the clean target τ_C

Spurious findings are unconditional false alarms in the τ_C = 0 domains (attention shown). A refusal
counts as no finding. W reports the leverage and validity refusals. C2 keeps its v1 DFBETAS refusal.

| Scenario | W assessable | W spurious | C2 assessable | C2 spurious | OLS spurious |
|---|---|---|---|---|---|
| R-influential 60 d | 0.000 (leverage) | 0.000 (pass) | 0.367 | 0.347 (fail) | 0.920 (fail) |
| R-influential 120 d | 0.000 (leverage) | 0.000 (pass) | 0.320 | 0.313 (fail) | 0.867 (fail) |
| R-influential 365 d | 0.373 (leverage refuses 94) | 0.040 (pass) | 0.133 | 0.120 | 0.693 (fail) |
| R-influential-inconsistent 120 d | 0.000 (`invalid_exposure_entry`) | 0.000 (pass) | 0.320 | 0.307 (fail) | 0.853 (fail) |
| R-error-slip 120 d | 0.447 (leverage refuses 83) | 0.027 (pass) | 0.860 | 0.033 (pass) | 0.073 |
| R-error-multi 120 d | 0.627 (leverage refuses 56) | 0.007 (pass) | 0.793 | 0.033 (pass) | 0.073 |

- **Family FDR.** For W, family FDR in the contamination cells is 0.000–0.067 (pass or
  inconclusive). For C2 it is 0.37–0.70 (fail).
- **R-influential 365 d.** W accepts 56 of 150 datasets. Among them, conditional rejection is 0.107
  and the 95% coverage of τ_C is 0.875. The coverage verdict is "insufficient data" because m < 100.

**Weak point not covered by any verdict: attenuation under several entry errors.**
- **R-error-multi 120 d, non-null domains (τ_C 0.294).** W accepts 94 of 150 datasets. Relative
  bias against τ_C is −84%, the 95% coverage of τ_C is 0.096, and unconditional power is 0.073.
- **R-error-slip 120 d.** Relative bias is −25% and coverage is 0.925 (m = 67).
- **Why no verdict.** The coverage verdicts for these units are "insufficient data", because
  m < 100. Contamination has no assessability requirement (§10 d), and its spurious-finding rule
  looks only at null domains.
- **What this means.** The leverage refusal protects against false findings in these scenarios. It
  does not protect the estimate: three decimal slips that each stay below the leverage bound pull
  the slope towards zero, and the interval then covers the clean target in fewer than 10% of
  accepted datasets.
- This is an observation, not a pre-registered verdict.

#### Families: BH and BY (four domains, q 0.10; refused tests count as p = 1)

- **W:M1 Tier P families.** 1 fail, 6 pass, 14 inconclusive, 3 n/a (Tier P cells with no null
  domain).
- **W:M1 Tier R families.** 16 pass, 2 inconclusive, 0 fail.
  - The 2 inconclusive families are R-correlated 120 d (FDR 0.073 [0.044, 0.103]; FWER 0.160) and
    R-influential 365 d (0.067 [0.037, 0.118]).
- **Complete nulls.** FDR equals FWER, which is the share of replications with at least one
  rejection. The interval is Wilson.
- **Correlated domains (P-null-c6, P-effect-c6; cross-domain noise correlation 0.6).**
  - W BH FDR: 0.115 [0.078, 0.167] (inconclusive) and 0.043 [0.020, 0.065] (pass).
  - BY: 0.065 and 0.024.
- **Dependence assumptions.**
  - BH controls FDR under independence or PRDS. Two-sided tests of positively correlated statistics
    are not guaranteed to be PRDS, so BH control here is an empirical question.
  - BY controls FDR under arbitrary dependence. Its thresholds are those of BH divided by 2.083.
  - In every W:M1 family, BY has FDR ≤ 0.080 and lower power. In P-effect 120 d, φ 0.3, it finds 0.645
    of the non-null domains, against 0.750 for BH.
- **Robustness families.** W has no Tier R family fail.
  - OLS fails in R-hetero (120 and 365 d) and R-hetero-ar 365 d.
  - C2 is inconclusive in all heteroskedastic families (0.099–0.112) and fails in every
    R-influential and R-influential-inconsistent family.

#### Tier E (no verdicts; identification gap τ_O − τ_S, pre-registered expected directions)

| Scenario | Non-null domains: τ_S → τ_O (gap) | Null domains: τ_O | W bias against τ_O | Expected direction (v1 §10.2) |
|---|---|---|---|---|
| E-unmeasured | 0.30 → 0.337 (+0.037) | 0.043 | −0.003 to −0.011 | upward: matches |
| E-stress-confound | 0.30 → 0.171 (−0.129) | −0.12 | ≈ 0 | M1 downward: matches |
| E-stress-mediator (M1 total) | 0.12 → 0.109 (−0.011); −0.18 → −0.188 | – | ≈ 0 | M1 total association: matches |
| E-meas-error | 0.30 → 0.196 (−0.104) | 0.000 | ≈ 0 | attenuation: matches |

- W estimates τ_O without material bias in every Tier E cell.
- The gaps belong to the observational target, not to the estimator. With an unmeasured common
  factor, W reports an association of about 0.04 in domains whose structural truth is 0, and its
  intervals cover that nonzero τ_O.
- No model with these covariates can remove that gap.

#### Benchmarks (C2 and OLS; same datasets, not selectable)

- **C2 at minimum 30:**
  - S1 fails once: P-null 365 d, φ 0.3, MCAR, working memory, 95% coverage.
  - S3 has 14 fails: every R-influential and R-influential-inconsistent spurious-finding verdict,
    plus R-hetero 365 d attention.
  - S5 fails in 4 R-influential families.
- **OLS:** 80 S1 fails at minimum 30, and pooled Tier P fails on all three measures. Its pooled
  rejection is 0.078 and its pooled coverage 0.920.
- **The failing S5 family.** C2 on the same datasets has BH FDR 0.135 [0.094, 0.189]
  (inconclusive), and OLS has 0.170 (fail).

### 2.3 Real-world validity: not established

- The generators are linear Gaussian (with t₃, AR(2), drift, heteroskedastic and contamination
  variants) with known structure. Real logs may differ in ways that none of them covers.
- No real user data was used. Nothing here shows that the prototype's associations are meaningful
  for a person.
- `effectiveN` is a descriptive quantity, not a validated sample size. Practical thresholds remain
  experimental placeholders.

## 3. Failed and inconclusive criteria (complete account)

**Failed criteria for W, primary M1:**
- **S5:** P-null 365 d, φ 0.3, MCAR. BH FDR 0.145 [0.103, 0.200]. This holds at every minimum.
- **At minimum 90 only:**
  - S3: R-informative 120 d, assessability (c), four domains.
  - S4: P-null 120 d MCAR, φ 0.3 and 0.6, assessability (b).

**Failed criteria in W comparison units** (not part of the selection):
- W:M0 common-complete: P-effect 60 d, φ 0.6, processing speed, conditional rejection α 0.10 in a
  null domain.
- W:M1 common-complete: P-null 60 d, φ 0.6, MCAR, attention, 90% coverage.

**Inconclusive.**
- **Tier P, W:M1, by measure:**

  | Measure | Inconclusive | Applicable |
  |---|---|---|
  | Conditional rejection α 0.05 | 64 | 70 |
  | Conditional rejection α 0.10 | 60 | 70 |
  | Unconditional false alarm | 62 | 70 |
  | 95% coverage | 91 | 96 |
  | 90% coverage | 84 | 96 |
  | Bias | 48 | 96 |

- **Tier R, W:M1:**
  - conditional rejection: 15 inconclusive, 20 insufficient data;
  - unconditional false alarm: 15 inconclusive;
  - coverage: 5 inconclusive, 24 insufficient data.
- **Families, W:M1:** 14 Tier P and 2 Tier R families are inconclusive.
- **Where to find them.** Every unit, measure and verdict is listed in the generated report:
  `validation-runs/p3v2/pilot/pilot-report.md`, sections "Tier P, every unit", "Tier R, every unit"
  and "Families". The machine-readable rows are in `docs/validation/p3v2-pilot-rows.json`.

**Refusal rates and reasons (W:M1, reaction domain; every other cell refuses 0%):**

| Cell | Refused | Reasons |
|---|---|---|
| P-null 60 d MCAR, φ 0.3 / 0.6 | 13% / 14% | insufficient aligned observations 24 / 27; near-zero variance 2 / 1 |
| R-t3 120 d | 2% | exposure leverage 3 |
| R-influential 60 d / 120 d / 365 d | 100% / 100% / 63% | exposure leverage |
| R-influential-inconsistent 120 d | 100% | invalid exposure entry (D-041) |
| R-error-slip 120 d | 55% | exposure leverage |
| R-error-multi 120 d | 37% | exposure leverage |

- No dataset failed computationally: there was no fit failure, no bootstrap failure and no unstable
  AR estimate in any cell.
- C2's DFBETAS refusal removes 0.5–8.5% of Tier P datasets (most at 60 d MCAR) and 1–10% of the
  non-contaminated Tier R datasets.

## 4. What the numbers do not show

- **Per-unit calibration.** 72% of the Tier P verdicts are inconclusive. A method can have no fail
  and still be miscalibrated by a few points in individual cells.
- **Robustness to generators outside the grid.** Examples are non-linear dose–response, regime
  changes, longer gaps and correlated missingness across fields.
- **The confirmation-only scenarios (v1 §10.7: C-a to C-f).** They were never written or run.
- **That the leverage bound of 0.5 is optimal.** It was pre-specified, not tuned. The attenuation
  under several errors (Section 2.2) shows that a single-day bound cannot see errors that are spread
  over several days.
- **Anything about real people, or anything causal, clinical or diagnostic.**

## 5. Post-hoc context for the reviewer (not a verdict; does not change Section 1)

These computations were done after seeing the results. They are for the reviewer's judgement only.

1. **The S5 rule sits on its own boundary under a complete null.** With four independent two-sided
   p-values under the null, BH at q 0.10 rejects at least one hypothesis with probability exactly
   0.10. So in a complete null, BH FDR equals FWER equals q.
   - **Pass is out of reach.** It needs U ≤ 0.10, so a calibrated method cannot pass a complete-null
     family with 200 replications.
   - **Fail has a fixed rate.** It needs at least 29 of 200, and a binomial(200, 0.10) count reaches
     29 with probability 0.027.
   - **Across all families.** Over the 21 W:M1 Tier P families with a verdict, and assuming the
     nominal rate exactly, at least one fail would occur with probability about 0.44 (0.65 when the
     18 Tier R families are added).
   - The v1 report already noted that null families are expected to be inconclusive. The protocol
     did not add a multiplicity allowance across cells.
2. **Pooled over the 13 complete-null P-null cells** (2,600 replications), the W:M1 BH FDR is 0.096,
   C2's is 0.089 and OLS's is 0.146. BY gives 0.045, 0.047 and 0.079.
3. **Per-domain behaviour in the failing cell (W).**
   - Conditional rejection α 0.05: 0.045, 0.045, 0.085 and 0.075 (all inconclusive).
   - 95% coverage: 0.945, 0.930, 0.905 and 0.920.
   - In working memory and processing speed, the empirical SE exceeds the mean HC3 SE by 8% and 15%.
   - C2 fails 95% coverage in working memory in the same cell. The datasets are shared, so this
     cell may be a hard draw for every method or a genuine weakness at 365 days with MCAR. One pilot
     cannot tell these apart.
4. **This context cannot be used to reverse the result.** Adding a multiplicity allowance, pooling
   S5, or re-running the cell with new seeds would each be a protocol change made after seeing the
   results. Under §12 the stop rule applies. Any such change is for the owner and an independent
   reviewer to decide, and it would need a new protocol and untouched seeds.

## 6. Protocol deviations and run events

- **No deviation from protocol v2.** Thresholds, scenarios, replications, B, the grid, seeds, code
  and the aggregation rules were not changed after the pilot started. §13 items 1–11 were recorded
  before the launch.
- **Run event: container restart at about 21:10 UTC.**
  - The four shards stopped. The checkpoints were intact: 2,923 lines, and every last line was
    complete, so no truncation repair was needed.
  - `scripts/validation/p3v2-run.sh pilot` resumed at 21:11 UTC with the same pinned commit, seeds
    and shard count. The launcher verified that the code was unchanged.
  - Each job has its own deterministic seed, so the jobs re-run after the restart produce the same
    records.
  - **Limitation of §13 item 6:** detached shards survive the end of a session, but not a container
    restart. The periodic git snapshots cover that case.
- **Runtime.** 21.04 analysis CPU-hours against the 19.2 projected (+10%), and 5 h 23 min of wall
  clock, under the 12-hour rule.
- **Benchmark scope (§13 item 3).** OLS runs on the primary sample with φ = 0, as in v1. C2 keeps its
  v1 DFBETAS refusal, as §2.6 states.

## 7. Decisions for the reviewer and owner

Within this protocol, nothing remains to be decided: v2 is negative and method development stops.
Questions outside the protocol, which this report does not answer:
1. **Accept the negative result as final for the multivariable prototype.** Keep it unwired and
   documented.
2. **A v3 would be a new owner decision, with a new protocol.** Its rationale would be the S5
   boundary property (Section 5.1) and the attenuation weakness (Section 2.2). The stop rule in §12
   excludes a v3 within this cycle, so it needs explicit owner approval and new seeds. It must not
   be framed as a rescue of v2.
3. **Confirmation stays not proposed.** The `p3v2confirm|…` and `p3confirm|…` seeds stay untouched.

## 8. Reproduction

```bash
git checkout c1333048fd84a75cc92669a175199d9050051ba0   # code pinned in validation-runs/p3v2/pilot/run.json
scripts/validation/p3v2-run.sh pilot                   # 4 detached shards, resumable; ~21 CPU-h
cat validation-runs/p3v2/pilot/*-progress*.txt
C=c1333048fd84a75cc92669a175199d9050051ba0
P3V2_AGGREGATE=pilot P3V2_OUT=$PWD/validation-runs/p3v2/pilot P3V2_COMMIT=$C \
  P3V2_TARGETS=docs/validation/p3v2-targets.json \
  npx jest tests/unit/scoring/multivariable-v2-validation.test.ts -t aggregate
```

- **Checkpoints:** `validation-runs/p3v2/pilot/pilot-shard{0..3}of4.jsonl`, with the manifest
  `pilot-manifest.json`.
- **Generated report:** `validation-runs/p3v2/pilot/pilot-report.md`.
- **Rows:** `validation-runs/p3v2/pilot/pilot-rows.json`, with a copy in
  `docs/validation/p3v2-pilot-rows.json`.

## Appendix: generated output (excerpt; full report at `validation-runs/p3v2/pilot/pilot-report.md`)

The selection and pooled tables, verbatim from the generated report:

Integrity: 8650 jobs, every manifest job exactly once, versions and commit verified.

#### Runtime per dataset (seconds, one core)

| Days | datasets | W median | W p90 | C2 median | total median | total p90 |
|---|---|---|---|---|---|---|
| 60 | 1350 | 3.96 | 4.49 | 0.79 | 4.80 | 5.39 |
| 90 | 200 | 5.30 | 6.10 | 1.10 | 6.43 | 7.24 |
| 120 | 4650 | 5.72 | 7.73 | 1.49 | 6.79 | 9.44 |
| 365 | 2450 | 13.39 | 19.65 | 4.33 | 15.96 | 24.62 |

Total analysis CPU time: 21.04 h.

#### Minimum-observation selection (§11), W:M1:model_complete

| Minimum | S1 calibration fails | S2 bias fails | S3 robustness fails | S4 assessability fails | S4 share m ≥ 100 (≥ 90 d) | S5 FDR fails | meets S1–S5 |
|---|---|---|---|---|---|---|---|
| 30 | 0 | 0 | 0 | 0 | 1.000 | 1: P-null|d365|phi0.3|mcar·BH FDR | no |
| 45 | 0 | 0 | 0 | 0 | 1.000 | 1: P-null|d365|phi0.3|mcar·BH FDR | no |
| 60 | 0 | 0 | 0 | 0 | 1.000 | 1: P-null|d365|phi0.3|mcar·BH FDR | no |
| 90 | 0 | 0 | 4: R-informative|d120|phi0.3|informative·reaction·assess_c; R-informative|d120|phi0.3|informative·attention·assess_c; R-informative|d120|phi0.3|informative·working_memory·assess_c; R-informative|d120|phi0.3|informative·processing_speed·assess_c | 2: P-null|d120|phi0.3|mcar·assess_b; P-null|d120|phi0.6|mcar·assess_b | 0.833 | 1: P-null|d365|phi0.3|mcar·BH FDR | no |

#### Minimum-observation selection (§11), C2:M1:model_complete (benchmark, not selectable)

| Minimum | S1 calibration fails | S2 bias fails | S3 robustness fails | S4 assessability fails | S4 share m ≥ 100 (≥ 90 d) | S5 FDR fails | meets S1–S5 |
|---|---|---|---|---|---|---|---|
| 30 | 1: P-null|d365|phi0.3|mcar·working_memory·cov95 | 0 | 14: R-influential|d120|phi0.3|none·reaction·spurious05; R-influential|d120|phi0.3|none·attention·spurious05; R-influential|d120|phi0.3|none·working_memory·spurious05; R-influential|d120|phi0.3|none·processing_speed·spurious05; R-influential-inconsistent|d120|phi0.3|none·reaction·spurious05; R-influential-inconsistent|d120|phi0.3|none·attention·spurious05; R-influential-inconsistent|d120|phi0.3|none·working_memory·spurious05; R-influential-inconsistent|d120|phi0.3|none·processing_speed·spurious05; R-hetero|d365|phi0.3|none·attention·condRej05; R-hetero|d365|phi0.3|none·attention·uncondFa05; R-influential|d60|phi0.3|none·reaction·spurious05; R-influential|d60|phi0.3|none·attention·spurious05; R-influential|d60|phi0.3|none·working_memory·spurious05; R-influential|d60|phi0.3|none·processing_speed·spurious05 | 0 | 1.000 | 4: R-influential|d120|phi0.3|none·BH FDR; R-influential-inconsistent|d120|phi0.3|none·BH FDR; R-influential|d365|phi0.3|none·BH FDR; R-influential|d60|phi0.3|none·BH FDR | no |
| 45 | 1: P-null|d365|phi0.3|mcar·working_memory·cov95 | 0 | 14: R-influential|d120|phi0.3|none·reaction·spurious05; R-influential|d120|phi0.3|none·attention·spurious05; R-influential|d120|phi0.3|none·working_memory·spurious05; R-influential|d120|phi0.3|none·processing_speed·spurious05; R-influential-inconsistent|d120|phi0.3|none·reaction·spurious05; R-influential-inconsistent|d120|phi0.3|none·attention·spurious05; R-influential-inconsistent|d120|phi0.3|none·working_memory·spurious05; R-influential-inconsistent|d120|phi0.3|none·processing_speed·spurious05; R-hetero|d365|phi0.3|none·attention·condRej05; R-hetero|d365|phi0.3|none·attention·uncondFa05; R-influential|d60|phi0.3|none·reaction·spurious05; R-influential|d60|phi0.3|none·attention·spurious05; R-influential|d60|phi0.3|none·working_memory·spurious05; R-influential|d60|phi0.3|none·processing_speed·spurious05 | 0 | 1.000 | 4: R-influential|d120|phi0.3|none·BH FDR; R-influential-inconsistent|d120|phi0.3|none·BH FDR; R-influential|d365|phi0.3|none·BH FDR; R-influential|d60|phi0.3|none·BH FDR | no |
| 60 | 1: P-null|d365|phi0.3|mcar·working_memory·cov95 | 0 | 10: R-influential|d120|phi0.3|none·reaction·spurious05; R-influential|d120|phi0.3|none·attention·spurious05; R-influential|d120|phi0.3|none·working_memory·spurious05; R-influential|d120|phi0.3|none·processing_speed·spurious05; R-influential-inconsistent|d120|phi0.3|none·reaction·spurious05; R-influential-inconsistent|d120|phi0.3|none·attention·spurious05; R-influential-inconsistent|d120|phi0.3|none·working_memory·spurious05; R-influential-inconsistent|d120|phi0.3|none·processing_speed·spurious05; R-hetero|d365|phi0.3|none·attention·condRej05; R-hetero|d365|phi0.3|none·attention·uncondFa05 | 0 | 1.000 | 3: R-influential|d120|phi0.3|none·BH FDR; R-influential-inconsistent|d120|phi0.3|none·BH FDR; R-influential|d365|phi0.3|none·BH FDR | no |
| 90 | 1: P-null|d365|phi0.3|mcar·working_memory·cov95 | 0 | 14: R-informative|d120|phi0.3|informative·reaction·assess_c; R-informative|d120|phi0.3|informative·attention·assess_c; R-informative|d120|phi0.3|informative·working_memory·assess_c; R-informative|d120|phi0.3|informative·processing_speed·assess_c; R-influential|d120|phi0.3|none·reaction·spurious05; R-influential|d120|phi0.3|none·attention·spurious05; R-influential|d120|phi0.3|none·working_memory·spurious05; R-influential|d120|phi0.3|none·processing_speed·spurious05; R-influential-inconsistent|d120|phi0.3|none·reaction·spurious05; R-influential-inconsistent|d120|phi0.3|none·attention·spurious05; R-influential-inconsistent|d120|phi0.3|none·working_memory·spurious05; R-influential-inconsistent|d120|phi0.3|none·processing_speed·spurious05; R-hetero|d365|phi0.3|none·attention·condRej05; R-hetero|d365|phi0.3|none·attention·uncondFa05 | 2: P-null|d120|phi0.3|mcar·assess_b; P-null|d120|phi0.6|mcar·assess_b | 0.833 | 3: R-influential|d120|phi0.3|none·BH FDR; R-influential-inconsistent|d120|phi0.3|none·BH FDR; R-influential|d365|phi0.3|none·BH FDR | no |

#### Minimum-observation selection (§11), OLS:M1:model_complete (benchmark, not selectable)

| Minimum | S1 calibration fails | S2 bias fails | S3 robustness fails | S4 assessability fails | S4 share m ≥ 100 (≥ 90 d) | S5 FDR fails | meets S1–S5 |
|---|---|---|---|---|---|---|---|
| 30 | 80: P-null|d60|phi0.6|none·reaction·condRej05; P-null|d60|phi0.6|none·reaction·uncondFa05; P-null|d60|phi0.6|none·reaction·cov95; P-null|d60|phi0.6|none·attention·condRej05; P-null|d60|phi0.6|none·attention·condRej10; P-null|d60|phi0.6|none·attention·uncondFa05; P-null|d60|phi0.6|none·attention·cov95; P-null|d60|phi0.6|none·attention·cov90; P-null|d60|phi0.6|none·working_memory·condRej10; P-null|d60|phi0.6|none·working_memory·cov90; P-null|d60|phi0.6|none·processing_speed·condRej05; P-null|d60|phi0.6|none·processing_speed·condRej10; P-null|d60|phi0.6|none·processing_speed·uncondFa05; P-null|d60|phi0.6|none·processing_speed·cov95; P-null|d60|phi0.6|none·processing_speed·cov90; P-null|d60|phi0.6|mcar·attention·condRej05; P-null|d60|phi0.6|mcar·attention·condRej10; P-null|d60|phi0.6|mcar·attention·uncondFa05; P-null|d60|phi0.6|mcar·attention·cov95; P-null|d60|phi0.6|mcar·attention·cov90; P-null|d120|phi0.6|none·reaction·condRej10; P-null|d120|phi0.6|none·reaction·cov90; P-null|d120|phi0.6|none·processing_speed·condRej05; P-null|d120|phi0.6|none·processing_speed·condRej10; P-null|d120|phi0.6|none·processing_speed·uncondFa05; P-null|d120|phi0.6|none·processing_speed·cov95; P-null|d120|phi0.6|none·processing_speed·cov90; P-null|d120|phi0.6|mcar·processing_speed·condRej05; P-null|d120|phi0.6|mcar·processing_speed·uncondFa05; P-null|d120|phi0.6|mcar·processing_speed·cov95; P-null|d365|phi0.3|none·processing_speed·condRej05; P-null|d365|phi0.3|none·processing_speed·uncondFa05; P-null|d365|phi0.3|mcar·working_memory·condRej05; P-null|d365|phi0.3|mcar·working_memory·uncondFa05; P-null|d365|phi0.3|mcar·processing_speed·condRej05; P-null|d365|phi0.3|mcar·processing_speed·uncondFa05; P-null|d365|phi0.6|none·reaction·condRej05; P-null|d365|phi0.6|none·reaction·condRej10; P-null|d365|phi0.6|none·reaction·uncondFa05; P-null|d365|phi0.6|none·reaction·cov95; P-null|d365|phi0.6|none·reaction·cov90; P-null|d365|phi0.6|none·attention·condRej05; P-null|d365|phi0.6|none·attention·condRej10; P-null|d365|phi0.6|none·attention·uncondFa05; P-null|d365|phi0.6|none·attention·cov90; P-null|d365|phi0.6|none·working_memory·condRej10; P-null|d365|phi0.6|none·working_memory·cov90; P-effect|d60|phi0.6|none·reaction·cov95; P-effect|d60|phi0.6|none·reaction·cov90; P-effect|d60|phi0.6|none·working_memory·cov95; P-effect|d60|phi0.6|none·working_memory·cov90; P-effect|d60|phi0.6|none·processing_speed·condRej05; P-effect|d60|phi0.6|none·processing_speed·condRej10; P-effect|d60|phi0.6|none·processing_speed·uncondFa05; P-effect|d60|phi0.6|none·processing_speed·cov95; P-effect|d60|phi0.6|none·processing_speed·cov90; P-effect|d120|phi0.6|none·reaction·cov95; P-effect|d120|phi0.6|none·reaction·cov90; P-effect|d120|phi0.6|none·attention·condRej05; P-effect|d120|phi0.6|none·attention·uncondFa05; P-effect|d120|phi0.6|none·attention·cov95; P-effect|d120|phi0.6|none·processing_speed·condRej05; P-effect|d120|phi0.6|none·processing_speed·condRej10; P-effect|d120|phi0.6|none·processing_speed·uncondFa05; P-effect|d120|phi0.6|none·processing_speed·cov95; P-effect|d120|phi0.6|none·processing_speed·cov90; P-effect|d365|phi0.6|none·attention·condRej05; P-effect|d365|phi0.6|none·attention·condRej10; P-effect|d365|phi0.6|none·attention·uncondFa05; P-effect|d365|phi0.6|none·attention·cov90; P-effect|d365|phi0.6|none·processing_speed·condRej05; P-effect|d365|phi0.6|none·processing_speed·condRej10; P-effect|d365|phi0.6|none·processing_speed·uncondFa05; P-effect|d365|phi0.6|none·processing_speed·cov95; P-effect|d365|phi0.6|none·processing_speed·cov90; P-mediator|d120|phi0.3|none·attention·cov95; P-mediator|d120|phi0.3|none·processing_speed·cov90; pooled·condRej05; pooled·uncondFa05; pooled·cov95 | 0 | 68: R-hetero|d120|phi0.3|none·attention·condRej05; R-hetero|d120|phi0.3|none·attention·uncondFa05; R-hetero|d120|phi0.3|none·processing_speed·condRej05; R-hetero|d120|phi0.3|none·processing_speed·uncondFa05; R-hetero2|d120|phi0.3|none·attention·condRej05; R-hetero2|d120|phi0.3|none·attention·uncondFa05; R-hetero-ar|d120|phi0.3|none·processing_speed·condRej05; R-hetero-ar|d120|phi0.3|none·processing_speed·uncondFa05; R-influential|d120|phi0.3|none·reaction·condRej05; R-influential|d120|phi0.3|none·reaction·spurious05; R-influential|d120|phi0.3|none·reaction·cov95; R-influential|d120|phi0.3|none·attention·condRej05; R-influential|d120|phi0.3|none·attention·spurious05; R-influential|d120|phi0.3|none·attention·cov95; R-influential|d120|phi0.3|none·working_memory·condRej05; R-influential|d120|phi0.3|none·working_memory·spurious05; R-influential|d120|phi0.3|none·working_memory·cov95; R-influential|d120|phi0.3|none·processing_speed·condRej05; R-influential|d120|phi0.3|none·processing_speed·spurious05; R-influential|d120|phi0.3|none·processing_speed·cov95; R-influential-inconsistent|d120|phi0.3|none·reaction·condRej05; R-influential-inconsistent|d120|phi0.3|none·reaction·spurious05; R-influential-inconsistent|d120|phi0.3|none·reaction·cov95; R-influential-inconsistent|d120|phi0.3|none·attention·condRej05; R-influential-inconsistent|d120|phi0.3|none·attention·spurious05; R-influential-inconsistent|d120|phi0.3|none·attention·cov95; R-influential-inconsistent|d120|phi0.3|none·working_memory·condRej05; R-influential-inconsistent|d120|phi0.3|none·working_memory·spurious05; R-influential-inconsistent|d120|phi0.3|none·working_memory·cov95; R-influential-inconsistent|d120|phi0.3|none·processing_speed·condRej05; R-influential-inconsistent|d120|phi0.3|none·processing_speed·spurious05; R-influential-inconsistent|d120|phi0.3|none·processing_speed·cov95; R-error-slip|d120|phi0.3|none·reaction·cov95; R-error-slip|d120|phi0.3|none·working_memory·cov95; R-error-multi|d120|phi0.3|none·reaction·cov95; R-error-multi|d120|phi0.3|none·working_memory·cov95; R-hetero|d365|phi0.3|none·attention·condRej05; R-hetero|d365|phi0.3|none·attention·uncondFa05; R-hetero|d365|phi0.3|none·processing_speed·condRej05; R-hetero|d365|phi0.3|none·processing_speed·uncondFa05; R-hetero-ar|d365|phi0.3|none·attention·condRej05; R-hetero-ar|d365|phi0.3|none·attention·uncondFa05; R-hetero-ar|d365|phi0.3|none·processing_speed·condRej05; R-hetero-ar|d365|phi0.3|none·processing_speed·uncondFa05; R-influential|d365|phi0.3|none·reaction·condRej05; R-influential|d365|phi0.3|none·reaction·spurious05; R-influential|d365|phi0.3|none·reaction·cov95; R-influential|d365|phi0.3|none·attention·condRej05; R-influential|d365|phi0.3|none·attention·spurious05; R-influential|d365|phi0.3|none·attention·cov95; R-influential|d365|phi0.3|none·working_memory·condRej05; R-influential|d365|phi0.3|none·working_memory·spurious05; R-influential|d365|phi0.3|none·working_memory·cov95; R-influential|d365|phi0.3|none·processing_speed·condRej05; R-influential|d365|phi0.3|none·processing_speed·spurious05; R-influential|d365|phi0.3|none·processing_speed·cov95; R-influential|d60|phi0.3|none·reaction·condRej05; R-influential|d60|phi0.3|none·reaction·spurious05; R-influential|d60|phi0.3|none·reaction·cov95; R-influential|d60|phi0.3|none·attention·condRej05; R-influential|d60|phi0.3|none·attention·spurious05; R-influential|d60|phi0.3|none·attention·cov95; R-influential|d60|phi0.3|none·working_memory·condRej05; R-influential|d60|phi0.3|none·working_memory·spurious05; R-influential|d60|phi0.3|none·working_memory·cov95; R-influential|d60|phi0.3|none·processing_speed·condRej05; R-influential|d60|phi0.3|none·processing_speed·spurious05; R-influential|d60|phi0.3|none·processing_speed·cov95 | 0 | 1.000 | 13: P-null|d60|phi0.3|none·BH FDR; P-null|d60|phi0.6|none·BH FDR; P-null|d120|phi0.6|none·BH FDR; P-null|d365|phi0.3|none·BH FDR; P-null|d365|phi0.3|mcar·BH FDR; P-null|d365|phi0.6|none·BH FDR; R-hetero|d120|phi0.3|none·BH FDR; R-influential|d120|phi0.3|none·BH FDR; R-influential-inconsistent|d120|phi0.3|none·BH FDR; R-hetero|d365|phi0.3|none·BH FDR; R-hetero-ar|d365|phi0.3|none·BH FDR; R-influential|d365|phi0.3|none·BH FDR; R-influential|d60|phi0.3|none·BH FDR | no |
| 45 | 75: P-null|d60|phi0.6|none·reaction·condRej05; P-null|d60|phi0.6|none·reaction·uncondFa05; P-null|d60|phi0.6|none·reaction·cov95; P-null|d60|phi0.6|none·attention·condRej05; P-null|d60|phi0.6|none·attention·condRej10; P-null|d60|phi0.6|none·attention·uncondFa05; P-null|d60|phi0.6|none·attention·cov95; P-null|d60|phi0.6|none·attention·cov90; P-null|d60|phi0.6|none·working_memory·condRej10; P-null|d60|phi0.6|none·working_memory·cov90; P-null|d60|phi0.6|none·processing_speed·condRej05; P-null|d60|phi0.6|none·processing_speed·condRej10; P-null|d60|phi0.6|none·processing_speed·uncondFa05; P-null|d60|phi0.6|none·processing_speed·cov95; P-null|d60|phi0.6|none·processing_speed·cov90; P-null|d120|phi0.6|none·reaction·condRej10; P-null|d120|phi0.6|none·reaction·cov90; P-null|d120|phi0.6|none·processing_speed·condRej05; P-null|d120|phi0.6|none·processing_speed·condRej10; P-null|d120|phi0.6|none·processing_speed·uncondFa05; P-null|d120|phi0.6|none·processing_speed·cov95; P-null|d120|phi0.6|none·processing_speed·cov90; P-null|d120|phi0.6|mcar·processing_speed·condRej05; P-null|d120|phi0.6|mcar·processing_speed·uncondFa05; P-null|d120|phi0.6|mcar·processing_speed·cov95; P-null|d365|phi0.3|none·processing_speed·condRej05; P-null|d365|phi0.3|none·processing_speed·uncondFa05; P-null|d365|phi0.3|mcar·working_memory·condRej05; P-null|d365|phi0.3|mcar·working_memory·uncondFa05; P-null|d365|phi0.3|mcar·processing_speed·condRej05; P-null|d365|phi0.3|mcar·processing_speed·uncondFa05; P-null|d365|phi0.6|none·reaction·condRej05; P-null|d365|phi0.6|none·reaction·condRej10; P-null|d365|phi0.6|none·reaction·uncondFa05; P-null|d365|phi0.6|none·reaction·cov95; P-null|d365|phi0.6|none·reaction·cov90; P-null|d365|phi0.6|none·attention·condRej05; P-null|d365|phi0.6|none·attention·condRej10; P-null|d365|phi0.6|none·attention·uncondFa05; P-null|d365|phi0.6|none·attention·cov90; P-null|d365|phi0.6|none·working_memory·condRej10; P-null|d365|phi0.6|none·working_memory·cov90; P-effect|d60|phi0.6|none·reaction·cov95; P-effect|d60|phi0.6|none·reaction·cov90; P-effect|d60|phi0.6|none·working_memory·cov95; P-effect|d60|phi0.6|none·working_memory·cov90; P-effect|d60|phi0.6|none·processing_speed·condRej05; P-effect|d60|phi0.6|none·processing_speed·condRej10; P-effect|d60|phi0.6|none·processing_speed·uncondFa05; P-effect|d60|phi0.6|none·processing_speed·cov95; P-effect|d60|phi0.6|none·processing_speed·cov90; P-effect|d120|phi0.6|none·reaction·cov95; P-effect|d120|phi0.6|none·reaction·cov90; P-effect|d120|phi0.6|none·attention·condRej05; P-effect|d120|phi0.6|none·attention·uncondFa05; P-effect|d120|phi0.6|none·attention·cov95; P-effect|d120|phi0.6|none·processing_speed·condRej05; P-effect|d120|phi0.6|none·processing_speed·condRej10; P-effect|d120|phi0.6|none·processing_speed·uncondFa05; P-effect|d120|phi0.6|none·processing_speed·cov95; P-effect|d120|phi0.6|none·processing_speed·cov90; P-effect|d365|phi0.6|none·attention·condRej05; P-effect|d365|phi0.6|none·attention·condRej10; P-effect|d365|phi0.6|none·attention·uncondFa05; P-effect|d365|phi0.6|none·attention·cov90; P-effect|d365|phi0.6|none·processing_speed·condRej05; P-effect|d365|phi0.6|none·processing_speed·condRej10; P-effect|d365|phi0.6|none·processing_speed·uncondFa05; P-effect|d365|phi0.6|none·processing_speed·cov95; P-effect|d365|phi0.6|none·processing_speed·cov90; P-mediator|d120|phi0.3|none·attention·cov95; P-mediator|d120|phi0.3|none·processing_speed·cov90; pooled·condRej05; pooled·uncondFa05; pooled·cov95 | 0 | 68: R-hetero|d120|phi0.3|none·attention·condRej05; R-hetero|d120|phi0.3|none·attention·uncondFa05; R-hetero|d120|phi0.3|none·processing_speed·condRej05; R-hetero|d120|phi0.3|none·processing_speed·uncondFa05; R-hetero2|d120|phi0.3|none·attention·condRej05; R-hetero2|d120|phi0.3|none·attention·uncondFa05; R-hetero-ar|d120|phi0.3|none·processing_speed·condRej05; R-hetero-ar|d120|phi0.3|none·processing_speed·uncondFa05; R-influential|d120|phi0.3|none·reaction·condRej05; R-influential|d120|phi0.3|none·reaction·spurious05; R-influential|d120|phi0.3|none·reaction·cov95; R-influential|d120|phi0.3|none·attention·condRej05; R-influential|d120|phi0.3|none·attention·spurious05; R-influential|d120|phi0.3|none·attention·cov95; R-influential|d120|phi0.3|none·working_memory·condRej05; R-influential|d120|phi0.3|none·working_memory·spurious05; R-influential|d120|phi0.3|none·working_memory·cov95; R-influential|d120|phi0.3|none·processing_speed·condRej05; R-influential|d120|phi0.3|none·processing_speed·spurious05; R-influential|d120|phi0.3|none·processing_speed·cov95; R-influential-inconsistent|d120|phi0.3|none·reaction·condRej05; R-influential-inconsistent|d120|phi0.3|none·reaction·spurious05; R-influential-inconsistent|d120|phi0.3|none·reaction·cov95; R-influential-inconsistent|d120|phi0.3|none·attention·condRej05; R-influential-inconsistent|d120|phi0.3|none·attention·spurious05; R-influential-inconsistent|d120|phi0.3|none·attention·cov95; R-influential-inconsistent|d120|phi0.3|none·working_memory·condRej05; R-influential-inconsistent|d120|phi0.3|none·working_memory·spurious05; R-influential-inconsistent|d120|phi0.3|none·working_memory·cov95; R-influential-inconsistent|d120|phi0.3|none·processing_speed·condRej05; R-influential-inconsistent|d120|phi0.3|none·processing_speed·spurious05; R-influential-inconsistent|d120|phi0.3|none·processing_speed·cov95; R-error-slip|d120|phi0.3|none·reaction·cov95; R-error-slip|d120|phi0.3|none·working_memory·cov95; R-error-multi|d120|phi0.3|none·reaction·cov95; R-error-multi|d120|phi0.3|none·working_memory·cov95; R-hetero|d365|phi0.3|none·attention·condRej05; R-hetero|d365|phi0.3|none·attention·uncondFa05; R-hetero|d365|phi0.3|none·processing_speed·condRej05; R-hetero|d365|phi0.3|none·processing_speed·uncondFa05; R-hetero-ar|d365|phi0.3|none·attention·condRej05; R-hetero-ar|d365|phi0.3|none·attention·uncondFa05; R-hetero-ar|d365|phi0.3|none·processing_speed·condRej05; R-hetero-ar|d365|phi0.3|none·processing_speed·uncondFa05; R-influential|d365|phi0.3|none·reaction·condRej05; R-influential|d365|phi0.3|none·reaction·spurious05; R-influential|d365|phi0.3|none·reaction·cov95; R-influential|d365|phi0.3|none·attention·condRej05; R-influential|d365|phi0.3|none·attention·spurious05; R-influential|d365|phi0.3|none·attention·cov95; R-influential|d365|phi0.3|none·working_memory·condRej05; R-influential|d365|phi0.3|none·working_memory·spurious05; R-influential|d365|phi0.3|none·working_memory·cov95; R-influential|d365|phi0.3|none·processing_speed·condRej05; R-influential|d365|phi0.3|none·processing_speed·spurious05; R-influential|d365|phi0.3|none·processing_speed·cov95; R-influential|d60|phi0.3|none·reaction·condRej05; R-influential|d60|phi0.3|none·reaction·spurious05; R-influential|d60|phi0.3|none·reaction·cov95; R-influential|d60|phi0.3|none·attention·condRej05; R-influential|d60|phi0.3|none·attention·spurious05; R-influential|d60|phi0.3|none·attention·cov95; R-influential|d60|phi0.3|none·working_memory·condRej05; R-influential|d60|phi0.3|none·working_memory·spurious05; R-influential|d60|phi0.3|none·working_memory·cov95; R-influential|d60|phi0.3|none·processing_speed·condRej05; R-influential|d60|phi0.3|none·processing_speed·spurious05; R-influential|d60|phi0.3|none·processing_speed·cov95 | 0 | 1.000 | 13: P-null|d60|phi0.3|none·BH FDR; P-null|d60|phi0.6|none·BH FDR; P-null|d120|phi0.6|none·BH FDR; P-null|d365|phi0.3|none·BH FDR; P-null|d365|phi0.3|mcar·BH FDR; P-null|d365|phi0.6|none·BH FDR; R-hetero|d120|phi0.3|none·BH FDR; R-influential|d120|phi0.3|none·BH FDR; R-influential-inconsistent|d120|phi0.3|none·BH FDR; R-hetero|d365|phi0.3|none·BH FDR; R-hetero-ar|d365|phi0.3|none·BH FDR; R-influential|d365|phi0.3|none·BH FDR; R-influential|d60|phi0.3|none·BH FDR | no |
| 60 | 50: P-null|d120|phi0.6|none·reaction·condRej10; P-null|d120|phi0.6|none·reaction·cov90; P-null|d120|phi0.6|none·processing_speed·condRej05; P-null|d120|phi0.6|none·processing_speed·condRej10; P-null|d120|phi0.6|none·processing_speed·uncondFa05; P-null|d120|phi0.6|none·processing_speed·cov95; P-null|d120|phi0.6|none·processing_speed·cov90; P-null|d120|phi0.6|mcar·processing_speed·condRej05; P-null|d120|phi0.6|mcar·processing_speed·uncondFa05; P-null|d120|phi0.6|mcar·processing_speed·cov95; P-null|d365|phi0.3|none·processing_speed·condRej05; P-null|d365|phi0.3|none·processing_speed·uncondFa05; P-null|d365|phi0.3|mcar·working_memory·condRej05; P-null|d365|phi0.3|mcar·working_memory·uncondFa05; P-null|d365|phi0.3|mcar·processing_speed·condRej05; P-null|d365|phi0.3|mcar·processing_speed·uncondFa05; P-null|d365|phi0.6|none·reaction·condRej05; P-null|d365|phi0.6|none·reaction·condRej10; P-null|d365|phi0.6|none·reaction·uncondFa05; P-null|d365|phi0.6|none·reaction·cov95; P-null|d365|phi0.6|none·reaction·cov90; P-null|d365|phi0.6|none·attention·condRej05; P-null|d365|phi0.6|none·attention·condRej10; P-null|d365|phi0.6|none·attention·uncondFa05; P-null|d365|phi0.6|none·attention·cov90; P-null|d365|phi0.6|none·working_memory·condRej10; P-null|d365|phi0.6|none·working_memory·cov90; P-effect|d120|phi0.6|none·reaction·cov95; P-effect|d120|phi0.6|none·reaction·cov90; P-effect|d120|phi0.6|none·attention·condRej05; P-effect|d120|phi0.6|none·attention·uncondFa05; P-effect|d120|phi0.6|none·attention·cov95; P-effect|d120|phi0.6|none·processing_speed·condRej05; P-effect|d120|phi0.6|none·processing_speed·condRej10; P-effect|d120|phi0.6|none·processing_speed·uncondFa05; P-effect|d120|phi0.6|none·processing_speed·cov95; P-effect|d120|phi0.6|none·processing_speed·cov90; P-effect|d365|phi0.6|none·attention·condRej05; P-effect|d365|phi0.6|none·attention·condRej10; P-effect|d365|phi0.6|none·attention·uncondFa05; P-effect|d365|phi0.6|none·attention·cov90; P-effect|d365|phi0.6|none·processing_speed·condRej05; P-effect|d365|phi0.6|none·processing_speed·condRej10; P-effect|d365|phi0.6|none·processing_speed·uncondFa05; P-effect|d365|phi0.6|none·processing_speed·cov95; P-effect|d365|phi0.6|none·processing_speed·cov90; P-mediator|d120|phi0.3|none·attention·cov95; P-mediator|d120|phi0.3|none·processing_speed·cov90; pooled·condRej05; pooled·cov95 | 0 | 56: R-hetero|d120|phi0.3|none·attention·condRej05; R-hetero|d120|phi0.3|none·attention·uncondFa05; R-hetero|d120|phi0.3|none·processing_speed·condRej05; R-hetero|d120|phi0.3|none·processing_speed·uncondFa05; R-hetero2|d120|phi0.3|none·attention·condRej05; R-hetero2|d120|phi0.3|none·attention·uncondFa05; R-hetero-ar|d120|phi0.3|none·processing_speed·condRej05; R-hetero-ar|d120|phi0.3|none·processing_speed·uncondFa05; R-influential|d120|phi0.3|none·reaction·condRej05; R-influential|d120|phi0.3|none·reaction·spurious05; R-influential|d120|phi0.3|none·reaction·cov95; R-influential|d120|phi0.3|none·attention·condRej05; R-influential|d120|phi0.3|none·attention·spurious05; R-influential|d120|phi0.3|none·attention·cov95; R-influential|d120|phi0.3|none·working_memory·condRej05; R-influential|d120|phi0.3|none·working_memory·spurious05; R-influential|d120|phi0.3|none·working_memory·cov95; R-influential|d120|phi0.3|none·processing_speed·condRej05; R-influential|d120|phi0.3|none·processing_speed·spurious05; R-influential|d120|phi0.3|none·processing_speed·cov95; R-influential-inconsistent|d120|phi0.3|none·reaction·condRej05; R-influential-inconsistent|d120|phi0.3|none·reaction·spurious05; R-influential-inconsistent|d120|phi0.3|none·reaction·cov95; R-influential-inconsistent|d120|phi0.3|none·attention·condRej05; R-influential-inconsistent|d120|phi0.3|none·attention·spurious05; R-influential-inconsistent|d120|phi0.3|none·attention·cov95; R-influential-inconsistent|d120|phi0.3|none·working_memory·condRej05; R-influential-inconsistent|d120|phi0.3|none·working_memory·spurious05; R-influential-inconsistent|d120|phi0.3|none·working_memory·cov95; R-influential-inconsistent|d120|phi0.3|none·processing_speed·condRej05; R-influential-inconsistent|d120|phi0.3|none·processing_speed·spurious05; R-influential-inconsistent|d120|phi0.3|none·processing_speed·cov95; R-error-slip|d120|phi0.3|none·reaction·cov95; R-error-slip|d120|phi0.3|none·working_memory·cov95; R-error-multi|d120|phi0.3|none·reaction·cov95; R-error-multi|d120|phi0.3|none·working_memory·cov95; R-hetero|d365|phi0.3|none·attention·condRej05; R-hetero|d365|phi0.3|none·attention·uncondFa05; R-hetero|d365|phi0.3|none·processing_speed·condRej05; R-hetero|d365|phi0.3|none·processing_speed·uncondFa05; R-hetero-ar|d365|phi0.3|none·attention·condRej05; R-hetero-ar|d365|phi0.3|none·attention·uncondFa05; R-hetero-ar|d365|phi0.3|none·processing_speed·condRej05; R-hetero-ar|d365|phi0.3|none·processing_speed·uncondFa05; R-influential|d365|phi0.3|none·reaction·condRej05; R-influential|d365|phi0.3|none·reaction·spurious05; R-influential|d365|phi0.3|none·reaction·cov95; R-influential|d365|phi0.3|none·attention·condRej05; R-influential|d365|phi0.3|none·attention·spurious05; R-influential|d365|phi0.3|none·attention·cov95; R-influential|d365|phi0.3|none·working_memory·condRej05; R-influential|d365|phi0.3|none·working_memory·spurious05; R-influential|d365|phi0.3|none·working_memory·cov95; R-influential|d365|phi0.3|none·processing_speed·condRej05; R-influential|d365|phi0.3|none·processing_speed·spurious05; R-influential|d365|phi0.3|none·processing_speed·cov95 | 0 | 1.000 | 10: P-null|d120|phi0.6|none·BH FDR; P-null|d365|phi0.3|none·BH FDR; P-null|d365|phi0.3|mcar·BH FDR; P-null|d365|phi0.6|none·BH FDR; R-hetero|d120|phi0.3|none·BH FDR; R-influential|d120|phi0.3|none·BH FDR; R-influential-inconsistent|d120|phi0.3|none·BH FDR; R-hetero|d365|phi0.3|none·BH FDR; R-hetero-ar|d365|phi0.3|none·BH FDR; R-influential|d365|phi0.3|none·BH FDR | no |
| 90 | 47: P-null|d120|phi0.6|none·reaction·condRej10; P-null|d120|phi0.6|none·reaction·cov90; P-null|d120|phi0.6|none·processing_speed·condRej05; P-null|d120|phi0.6|none·processing_speed·condRej10; P-null|d120|phi0.6|none·processing_speed·uncondFa05; P-null|d120|phi0.6|none·processing_speed·cov95; P-null|d120|phi0.6|none·processing_speed·cov90; P-null|d365|phi0.3|none·processing_speed·condRej05; P-null|d365|phi0.3|none·processing_speed·uncondFa05; P-null|d365|phi0.3|mcar·working_memory·condRej05; P-null|d365|phi0.3|mcar·working_memory·uncondFa05; P-null|d365|phi0.3|mcar·processing_speed·condRej05; P-null|d365|phi0.3|mcar·processing_speed·uncondFa05; P-null|d365|phi0.6|none·reaction·condRej05; P-null|d365|phi0.6|none·reaction·condRej10; P-null|d365|phi0.6|none·reaction·uncondFa05; P-null|d365|phi0.6|none·reaction·cov95; P-null|d365|phi0.6|none·reaction·cov90; P-null|d365|phi0.6|none·attention·condRej05; P-null|d365|phi0.6|none·attention·condRej10; P-null|d365|phi0.6|none·attention·uncondFa05; P-null|d365|phi0.6|none·attention·cov90; P-null|d365|phi0.6|none·working_memory·condRej10; P-null|d365|phi0.6|none·working_memory·cov90; P-effect|d120|phi0.6|none·reaction·cov95; P-effect|d120|phi0.6|none·reaction·cov90; P-effect|d120|phi0.6|none·attention·condRej05; P-effect|d120|phi0.6|none·attention·uncondFa05; P-effect|d120|phi0.6|none·attention·cov95; P-effect|d120|phi0.6|none·processing_speed·condRej05; P-effect|d120|phi0.6|none·processing_speed·condRej10; P-effect|d120|phi0.6|none·processing_speed·uncondFa05; P-effect|d120|phi0.6|none·processing_speed·cov95; P-effect|d120|phi0.6|none·processing_speed·cov90; P-effect|d365|phi0.6|none·attention·condRej05; P-effect|d365|phi0.6|none·attention·condRej10; P-effect|d365|phi0.6|none·attention·uncondFa05; P-effect|d365|phi0.6|none·attention·cov90; P-effect|d365|phi0.6|none·processing_speed·condRej05; P-effect|d365|phi0.6|none·processing_speed·condRej10; P-effect|d365|phi0.6|none·processing_speed·uncondFa05; P-effect|d365|phi0.6|none·processing_speed·cov95; P-effect|d365|phi0.6|none·processing_speed·cov90; P-mediator|d120|phi0.3|none·attention·cov95; P-mediator|d120|phi0.3|none·processing_speed·cov90; pooled·condRej05; pooled·cov95 | 0 | 60: R-informative|d120|phi0.3|informative·reaction·assess_c; R-informative|d120|phi0.3|informative·attention·assess_c; R-informative|d120|phi0.3|informative·working_memory·assess_c; R-informative|d120|phi0.3|informative·processing_speed·assess_c; R-hetero|d120|phi0.3|none·attention·condRej05; R-hetero|d120|phi0.3|none·attention·uncondFa05; R-hetero|d120|phi0.3|none·processing_speed·condRej05; R-hetero|d120|phi0.3|none·processing_speed·uncondFa05; R-hetero2|d120|phi0.3|none·attention·condRej05; R-hetero2|d120|phi0.3|none·attention·uncondFa05; R-hetero-ar|d120|phi0.3|none·processing_speed·condRej05; R-hetero-ar|d120|phi0.3|none·processing_speed·uncondFa05; R-influential|d120|phi0.3|none·reaction·condRej05; R-influential|d120|phi0.3|none·reaction·spurious05; R-influential|d120|phi0.3|none·reaction·cov95; R-influential|d120|phi0.3|none·attention·condRej05; R-influential|d120|phi0.3|none·attention·spurious05; R-influential|d120|phi0.3|none·attention·cov95; R-influential|d120|phi0.3|none·working_memory·condRej05; R-influential|d120|phi0.3|none·working_memory·spurious05; R-influential|d120|phi0.3|none·working_memory·cov95; R-influential|d120|phi0.3|none·processing_speed·condRej05; R-influential|d120|phi0.3|none·processing_speed·spurious05; R-influential|d120|phi0.3|none·processing_speed·cov95; R-influential-inconsistent|d120|phi0.3|none·reaction·condRej05; R-influential-inconsistent|d120|phi0.3|none·reaction·spurious05; R-influential-inconsistent|d120|phi0.3|none·reaction·cov95; R-influential-inconsistent|d120|phi0.3|none·attention·condRej05; R-influential-inconsistent|d120|phi0.3|none·attention·spurious05; R-influential-inconsistent|d120|phi0.3|none·attention·cov95; R-influential-inconsistent|d120|phi0.3|none·working_memory·condRej05; R-influential-inconsistent|d120|phi0.3|none·working_memory·spurious05; R-influential-inconsistent|d120|phi0.3|none·working_memory·cov95; R-influential-inconsistent|d120|phi0.3|none·processing_speed·condRej05; R-influential-inconsistent|d120|phi0.3|none·processing_speed·spurious05; R-influential-inconsistent|d120|phi0.3|none·processing_speed·cov95; R-error-slip|d120|phi0.3|none·reaction·cov95; R-error-slip|d120|phi0.3|none·working_memory·cov95; R-error-multi|d120|phi0.3|none·reaction·cov95; R-error-multi|d120|phi0.3|none·working_memory·cov95; R-hetero|d365|phi0.3|none·attention·condRej05; R-hetero|d365|phi0.3|none·attention·uncondFa05; R-hetero|d365|phi0.3|none·processing_speed·condRej05; R-hetero|d365|phi0.3|none·processing_speed·uncondFa05; R-hetero-ar|d365|phi0.3|none·attention·condRej05; R-hetero-ar|d365|phi0.3|none·attention·uncondFa05; R-hetero-ar|d365|phi0.3|none·processing_speed·condRej05; R-hetero-ar|d365|phi0.3|none·processing_speed·uncondFa05; R-influential|d365|phi0.3|none·reaction·condRej05; R-influential|d365|phi0.3|none·reaction·spurious05; R-influential|d365|phi0.3|none·reaction·cov95; R-influential|d365|phi0.3|none·attention·condRej05; R-influential|d365|phi0.3|none·attention·spurious05; R-influential|d365|phi0.3|none·attention·cov95; R-influential|d365|phi0.3|none·working_memory·condRej05; R-influential|d365|phi0.3|none·working_memory·spurious05; R-influential|d365|phi0.3|none·working_memory·cov95; R-influential|d365|phi0.3|none·processing_speed·condRej05; R-influential|d365|phi0.3|none·processing_speed·spurious05; R-influential|d365|phi0.3|none·processing_speed·cov95 | 2: P-null|d120|phi0.3|mcar·assess_b; P-null|d120|phi0.6|mcar·assess_b | 0.833 | 10: P-null|d120|phi0.6|none·BH FDR; P-null|d365|phi0.3|none·BH FDR; P-null|d365|phi0.3|mcar·BH FDR; P-null|d365|phi0.6|none·BH FDR; R-hetero|d120|phi0.3|none·BH FDR; R-influential|d120|phi0.3|none·BH FDR; R-influential-inconsistent|d120|phi0.3|none·BH FDR; R-hetero|d365|phi0.3|none·BH FDR; R-hetero-ar|d365|phi0.3|none·BH FDR; R-influential|d365|phi0.3|none·BH FDR | no |

**Selection (W, primary M1):** none: no candidate meets S1–S5.

Tables below apply minimum 30 (smallest candidate; nothing selected).

#### Pooled Tier P calibration (clustered by dataset)

| Unit | cond. rejection α .05 | verdict | uncond. false alarm α .05 | verdict | 95% coverage | verdict |
|---|---|---|---|---|---|---|
| W:M1:model_complete | 0.049 [0.045, 0.053] (13783) | pass | 0.048 [0.045, 0.052] (14000) | pass | 0.944 [0.941, 0.948] (18983) | pass |
| W:M0:common_complete | 0.047 [0.044, 0.051] (13300) | pass | 0.045 [0.041, 0.049] (14000) | pass | 0.945 [0.941, 0.948] (18500) | pass |
| W:M2:common_complete | 0.048 [0.044, 0.051] (13286) | pass | 0.045 [0.042, 0.049] (14000) | pass | 0.946 [0.942, 0.949] (18486) | pass |
| C2:M1:model_complete | 0.047 [0.044, 0.051] (13645) | pass | 0.046 [0.043, 0.050] (14000) | pass | 0.947 [0.943, 0.950] (18831) | pass |
| OLS:M1:model_complete | 0.078 [0.073, 0.083] (13796) | fail | 0.077 [0.072, 0.082] (14000) | fail | 0.920 [0.915, 0.924] (18996) | fail |
| W:M1:common_complete | 0.046 [0.039, 0.053] (4088) | pass | 0.039 [0.033, 0.045] (4800) | pass | 0.946 [0.939, 0.953] (4088) | pass |
