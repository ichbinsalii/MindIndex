# PHASE6_CHECKPOINT — Statistical Inference Engine Research (research track)

Resume file for Phase 6. Read `AGENTS.md`, then this file, then `PROGRESS.md`. Technical
documentation is in English; checkpoint reports to the owner are in Turkish.

## Status (end of session 9, 2026-12-22)

- **Track:** independent research track authorised by the owner's Phase 6 directive (2026-12-21),
  recorded as D-P6-01 in `docs/DECISIONS.md`. Review S1 gave conditional approval (D-P6-02);
  review S2 gave conditional approval for session 3 (D-P6-03); review S3 gave conditional approval
  for the target run and bounded P7 checks, and deferred the pilot (D-P6-04); review S4 gave conditional
  approval for session 5 and put the randomized design before the pilot (D-P6-05); review S5 gave conditional approval for limited
  development and dropped the pilot (D-P6-06); review S6 gave conditional approval for corrective development (D-P6-07);
  review S7 gave conditional approval for corrective and measurement work and paused the individual randomized design (D-P6-08);
  review S8 gave conditional approval for a paper-only, measurement-focused stage, and the owner retired the individual design from active work (D-P6-09).
- **Session 1:** root-cause analysis and identification, with no simulation.
- **Session 2:**
  - errata on recorded covariates;
  - method comparison (deliverable 4);
  - draft protocol v0, **not frozen**;
  - gate design;
  - exploratory checks on `p6dev|` seeds only (59.6 CPU-minutes): Proposition 5, H-1, S5
    replication;
  - review package S2.
- **Session 3:**
  - generator v3 with continuity tests (bit-for-bit equal to generator 2 without session error);
  - experimental P2, P3 and P7, plus B1 and R1 prototypes, as research code in
    `tests/helpers/p6/`, with 92 unit tests;
  - H-2 Checks 1 and 1b;
  - Check 2: the cost benchmark and P7 Wald versus profile;
  - gate, multiplicity and usefulness calculations;
  - protocol v0.1 (not frozen);
  - review package S3.
  - CPU time in exploratory runs: 15.1 + 15.7 + 8.4 + 20.0 minutes, each check under 30.
- **Session 4:**
  - target-run specification and 47-cell manifest, committed and pushed before any target seed;
  - target run v0.2 (51.7 CPU-min, 144,000 datasets; the design-null check passed);
  - Checks 4a and 4b, the P7 remedy (29.9 + 28.9 CPU-min): **no method passed the pre-written rule**;
  - Check 4c, the oracle precision map (1.3 CPU-min);
  - new estimator P3R;
  - revised gates, boundary, usefulness projection and budget;
  - protocol v0.2 (not frozen), response to review S3, review package S4.
- **Session 5:**
  - Checks 5–9 on development seeds: 17.7, 16.2, 9.0, 15.8 and 19.9 minutes of **process CPU**. Plan and code were pushed first;
  - a fast P3R engine, identical to the old one on all 10,732 stored fits and about 35 times cheaper for the full look schedule;
  - generator 3.1 (early saving, carryover, assignment designs) with continuity tests;
  - draft manifest v0.3 and its specification, **not executed**;
  - betting gate for G5 on both sides; updated budget;
  - randomized-design specification v0.1 (before the benchmark) and v0.2 (after it);
  - protocol v0.3 (not frozen), response to review S4, review package S5.
  - The CPU figures of sessions 2–4 above are elapsed time.
- **Session 6:**
  - the reviewer's figures recomputed; confirmed defects corrected (ITT sign, test and estimate from different estimators, missingness description,
    assignment wording, target runner);
  - joint requirement on usefulness and display reliability (protocol v0.4 §8.4);
  - Check 11, a paired re-analysis of Check 9 datasets: 10.9 minutes of process CPU, **no new seed**, plan pushed first;
  - randomized-design specification v0.3; target-run amendment v0.3.1 with execution switched off in the code;
  - measurement strategy (paper only);
  - protocol v0.4 (changes to v0.3, not frozen), response to review S5, review package S6.
- **Session 7** (no simulation, no development seed):
  - defects D1 to D4 of review S6 confirmed and corrected, with regression tests;
  - finite-sample bias traced by complete enumeration; weak null defined; randomized-design specification v0.4;
  - certification rule and lower bound for w* (protocol v0.5, changes to v0.4);
  - measurement analysis specification; proposal for a Check 12 (not authorised, not recommended now);
  - response to review S6, review package S7.
- **Session 8** (no simulation, no development seed):
  - weak-null claim withdrawn and replaced by conditions, a bound and a condition-free test (`STATISTICAL_CORRECTIONS_S8.md`);
  - certification state machine, shard-limit validation, complete interval tests, `statedDirection`;
  - precision of the four tasks from their specification, evidence matrix, analysis specification (`08_TASK_MEASUREMENT_PRECISION.md`);
  - literature on plausible effects; recommendation to stop the individual experiment (`09_EFFECT_PLAUSIBILITY.md`);
  - response to review S7, review package S8.
- **Session 9** (paper only; no simulation, no seed, no change under `src/` or `tests/`):
  - corrections D1 to D6 of review S8 (`STATISTICAL_CORRECTIONS_S9.md`);
  - `08_TASK_MEASUREMENT_v0.2.md` and `09_EFFECT_PLAUSIBILITY_v0.2.md` replace the first versions, which stay as records;
  - `10_FIRST_DATA_PROTOCOL_v0.1.md` (draft, not frozen, no data);
  - `11_LIMITATIONS_AND_NEGATIVE_FINDINGS.md`, `12_REPORTING_AND_CLAIMS.md`, `13_INTEGRATION_AND_ROADMAP.md`;
  - response to review S8, review package S9.
- No production code, scoring, analytics, configuration or user data was changed. No confirmation
  seed was used.
- **Phase gates:** Phase 5 stays open (its state is on `claude/phase5-w1`, tip `294d84a`, decisions
  to D-066). Phase 6 closes no gate and reinterprets no earlier decision. Production integration of
  anything from Phase 6 needs a separate owner approval.
- **Deliverables:**

  | # | Deliverable | Status |
  |---|---|---|
  | 1 | Failure analysis | Draft, reviewed (S1); errata applied |
  | 2 | Formulation | Draft, reviewed (S1); errata applied |
  | 3 | Literature | Partial; effect sizes in `09_EFFECT_PLAUSIBILITY_v0.2.md` (S9), focused and not systematic |
  | 4 | Method comparison | Draft (S2), §7 added (S3), §8 added with corrections (S4) |
  | 6 | Protocol | v0 to v0.2, historical; v0.3 (S5) with the changes of v0.4 (S6) and v0.5 (S7), draft |
  | 7 | Implementation | Research code: generator v3, P2, P3, P7, targets, B1/R1 prototypes (S3); P3R, target runner, remedy jobs (S4); fast engine, generator 3.1, randomized analysis (S5); coherent randomized analysis, target-run safeguards (S6); corrected inversion, hard run limits (S7); validation of run limits, direction rule (S8) |
  | 8 | Validation results | Targets v0.2 (S4). Everything else is exploratory (S2–S6) |
  | 9 | Computational feasibility | Measured budget, updated in protocol v0.3 §11 |
  | 13 | Review packages | S1 to S9 |
  | 10 | Limitations and negative findings | Draft `11` (S9), awaiting review |
  | 5 | Architecture that describes and abstains, claim matrix | Draft `12` (S9), awaiting review |
  | 11, 12 | Integration proposal, roadmap | Draft `13` (S9), awaiting review; nothing implemented |

- **Waiting for:** the owner's decisions (`reviews/S8-response.md` §6) and the independent review of session 9
  (`REVIEW_PACKAGE_S9.md`). No simulation, freeze, data collection or production change before them.

## Branch and commits

| Item | Value |
|---|---|
| Research branch | `claude/sleepy-dijkstra-63zq4h` (never merge into `main` without owner approval) |
| Base | `7ca8e3f` = tip of `claude/sharp-hawking-73lsex` (Phases 2.1–4, all research code and artefacts) |
| Board claim | `719ef66` |
| Session 1 deliverables | `aca1209` |
| Session 2 board claim | `faf319c` |
| Session 2 runner and Proposition 5 check | `7b8fcb3` |
| Exploratory plan, committed before the runs | `a9147b3` (also the code commit of the runs) |
| Session 2 results and documents | the commit after `a9147b3` (see `git log`) |
| Session 3 board claim | `f34158f` |
| Session 3 review record, H-2 job and plan | `7d3843c` |
| H-2 result, Check 1b plan, generator v3 | `692da22` |
| Estimators, targets, prototypes; Check 2 plan (code commit of Check 2) | `0f526ba` |
| Check 2 results and calculations | `0e5bc57` |
| Protocol v0.1, response, review package S3 | the commit after `0e5bc57` (see `git log`) |
| Session 4 board claim | `b14b580` |
| Review S3 record, P3R, target code | `ff422d8` |
| Frozen target specification, manifest and Check 4 plan (code commit of the target run) | `3b86a83` |
| Aggregation scripts, before reading results | `c059524` |
| Target results, gate design v0.2 | `95c98b7` |
| Check 4a/4b results; Check 4c plan and code | `f4e68af` |
| Protocol v0.2, response, review package S4 | the commit after `f4e68af` (see `git log`) |
| Session 5 board claim, review S4 record, check of its numbers | `3419dc7` |
| Session 5 plan, A-4 specification, code and aggregation scripts | `7756414` |
| Code commit of Checks 5–9 | `1a91069` |
| Records and aggregates of Checks 5–9, manifest v0.3 | `8e9bdb1` |
| Protocol v0.3, response, review package S5 | the commit after `8e9bdb1` (see `git log`) |
| Session 6 board claim, review S5 record | `6fb4309` |
| Check 11 plan and code (code commit of the run) | `913a709` |
| Check 11 results, protocol v0.4, response, review package S6 | `3241eb1` |
| Session 7 board claim, review S6 record | `0783d9e` |
| Session 7 corrections, protocol v0.5, response, review package S7 | `b3487db` |
| Session 8 board claim, review S7 record | `fb0bf10` |
| Session 8 corrections, measurement and literature documents, response, review package S8 | `e70c45d` |
| Session 9 board claim, review S8 record | `233f0cd` |
| Session 9 documents and calculations | `0656955` |
| Review package S9 and tracking files | the commit after `0656955` (see `git log`) |
| Production baseline | `origin/main` `49d6ddf` (PR stack #14–#17 unmerged) |
| Phase 5 reference | `claude/phase5-w1` `294d84a` (read-only reference; not merged here) |

Why this base: it carries every Phase 1–4 protocol, raw pilot record and research module (W, C2,
generators, runners) that Phase 6 must reproduce or compare against, and it keeps Phase 6 research
code off the Phase 5 branch. Phase 5 decisions D-056 to D-066 are not on this branch; read them on
`claude/phase5-w1`.

## Files

| File | Content |
|---|---|
| `docs/phase6/01_FAILURE_ANALYSIS.md` | Deliverable 1. Chronology, verification V1–V8 against raw records, 14 candidate causes classified, S5 analysis, criteria analysis, defects, four unquantified mechanisms, contradictions |
| `docs/phase6/02_PROBLEM_FORMULATION.md` | Deliverable 2. Observation process, generative model class, estimands E1–E6, Propositions 1–8, consequences, two-axis architecture, method screening, simulation-protocol requirements |
| `docs/phase6/03_LITERATURE.md` | Deliverable 3 (partial). Verified reading list; rows marked R need claim-level checks |
| `docs/phase6/SEED_REGISTRY.md` | Historical seed namespaces and the Phase 6 namespaces (`p6dev|`, `p6target|`, `p6smoke|`, `p6confirm|` sealed) |
| `docs/phase6/REVIEW_PACKAGE_S1.md` | Deliverable 13 for session 1: what to check, how to reproduce, critique of the directive and of earlier reviews, self-critique, questions |
| `docs/validation/phase6-calcs/identification_checks.py` (+`.out`) | Closed forms A–F: Bartlett inflation, Wilson rule probabilities, attenuation, OVB, Type S/M, ARMA residual dependence |
| `docs/validation/phase6-calcs/recompute_s5.py` (+`.out`) | S5 recomputed from the committed pilot records under both tie conventions |
| `docs/validation/phase6-calcs/tie_convention.py`, `tie_float_emulation.py` (+`.out`) | Effect of the strict `<` convention; BH/BY tie handling in IEEE doubles |
| `docs/validation/phase6-calcs/crossref_2026-12-21.tsv`, `crossref_2026-12-21_s2.tsv` | 52 + 5 DOIs resolved in Crossref on 2026-12-21 |
| `docs/phase6/reviews/S1-review.md`, `S1-response.md` | Review S1 verbatim; point-by-point response with classified critique |
| `docs/phase6/04_METHOD_COMPARISON.md` | Deliverable 4. Common estimand θ_E3 (§1), criteria K1–K12, comparison, screened-out methods, layers, v0 candidates |
| `docs/phase6/05_SIMULATION_PROTOCOL_v0.md` | Draft protocol, not frozen: ADEMP, wording table, generator v3 grid, three-zone gates, stages, exploratory results (§9), budget (§10), open decisions (§12) |
| `docs/phase6/EXPLORATORY_S2_PLAN.md` | Exploratory plan and reading rules, committed before the runs |
| `docs/phase6/REVIEW_PACKAGE_S2.md` | Package for the next independent review, with a critique of review S1 |
| `docs/validation/phase6-calcs/gate_design.py` (+`.out`) | Exact operating characteristics of three-zone gates |
| `docs/validation/phase6-calcs/prop5_check.py` (+`.out`) | Proposition 5: two derivations, fixed-φ Monte Carlo, finite-sample tests (`p6dev|` seeds, numpy) |
| `docs/validation/phase6-calcs/aggregate_s2.py` (+`.out`) | H-1 and S5 replication aggregated against the pre-written rules |
| `tests/helpers/p6Explore.ts`, `tests/research/phase6/p6-explore.test.ts` | Opt-in exploratory runner (`P6_EXPLORE`); refuses every namespace except `p6dev|`, `p6smoke|` |
| `validation-runs/phase6/smoke/`, `validation-runs/phase6/s2/` | Raw records of the smoke and session 2 runs (commit `7b8fcb3` and `a9147b3`) |
| `docs/phase6/reviews/S2-review.md`, `S2-response.md` | Review S2 verbatim; response with classified critique and self-critique |
| `docs/phase6/05_SIMULATION_PROTOCOL_v0.1.md` | Revised draft protocol (not frozen); §0 maps review S2 items, §12 open decisions, §13 corrections to v0 |
| `docs/phase6/EXPLORATORY_S3_PLAN.md` | Plans written before each session 3 run; results appended after |
| `docs/phase6/REVIEW_PACKAGE_S3.md` | Package for the next independent review, with a critique of review S2 |
| `tests/helpers/p6/` | Generator v3, row builder, estimators P2/P3/P7, targets, B1/R1 prototypes, benchmark jobs |
| `tests/research/phase6/p6-generator.test.ts`, `p6-estimators.test.ts` | 69 + 23 unit tests |
| `docs/validation/phase6-calcs/aggregate_s3_h2*.py`, `aggregate_s3_check2.py`, `gate_design_v01.py`, `boundary_check_v01.py`, `usefulness_projection_s3.py`, `budget_v01.py` (+`.out`) | Session 3 aggregations and calculations; all reproduce their committed outputs |
| `docs/validation/phase6-calcs/crossref_2026-12-21_s3.tsv` | 10 DOIs resolved in session 3; Holm (1979) not registered |
| `validation-runs/phase6/s3/` | Raw records and manifests of the session 3 runs |
| `docs/phase6/reviews/S3-review.md`, `S3-response.md` | Review S3 verbatim; response with classified critique and self-critique |
| `docs/phase6/TARGET_RUN_SPEC_v0.2.md`, `target-manifest-v0.2.json` | Frozen target specification and cells. Do not edit |
| `docs/validation/phase6-targets-v0.2/` | Raw target records and `truth-v0.2.json` |
| `docs/phase6/EXPLORATORY_S4_PLAN.md` | Plans for Checks 4a–4c, with results appended after the runs |
| `docs/phase6/05_SIMULATION_PROTOCOL_v0.2.md` | Earlier draft (historical); §0 maps review S3, §11 open decisions, §12 corrections to v0.1 |
| `docs/phase6/REVIEW_PACKAGE_S4.md` | Package for the next independent review |
| `docs/validation/phase6-calcs/aggregate_targets_v02.py`, `aggregate_s4_remedy.py`, `k1_rule_check_s4.py`, `gate_design_v02.py`, `boundary_v02.py`, `path_usefulness_v02.py`, `budget_v02.py`, `review_s3_checks.py`, `target_manifest_v02.py` (+`.out`) | Session 4 aggregations and calculations |
| `docs/validation/phase6-calcs/crossref_2026-12-22_s4.tsv` | 2 DOIs resolved in session 4 |
| `validation-runs/phase6/s4/` | Raw records of Checks 4a–4c |
| `docs/phase6/reviews/S4-review.md`, `S4-response.md` | Review S4 verbatim; response with classified critique and self-critique |
| `docs/phase6/EXPLORATORY_S5_PLAN.md` | Plan and rules for Checks 5–9, with results appended |
| `docs/phase6/A4_DESIGN_SPEC_v0.1.md`, `A4_DESIGN_SPEC_v0.2.md` | Randomized design before and after its benchmark |
| `docs/phase6/TARGET_RUN_SPEC_v0.3.md`, `target-manifest-v0.3.json` | **Draft, not executed.** Early-saving mechanism, 13 new cells |
| `docs/phase6/05_SIMULATION_PROTOCOL_v0.3.md` | Draft protocol (not frozen), **still the base text**; read it together with v0.4 and v0.5 |
| `docs/phase6/REVIEW_PACKAGE_S5.md` | Package for the next independent review |
| `tests/helpers/p6/fast.ts`, `randomized.ts`, `checks5.ts`; `tests/research/phase6/p6-session5.test.ts`, `p6-checks-s5.test.ts` | Session 5 research code, unit tests and opt-in runner (`P6_S5`) |
| `docs/validation/phase6-calcs/s5_common.py`, `aggregate_s5_check5..9.py`, `check5_oc_s5.py`, `a4_precision_s5.py`, `review_s4_checks.py`, `gate_design_v03.py`, `target_manifest_v03.py`, `posthoc_s5.py`, `posthoc_s5b.py`, `budget_v03.py` (+`.out`) | Session 5 aggregations and calculations |
| `validation-runs/phase6/s5/` | Raw records of Checks 5–9 (gzip) and the fast-engine comparison |
| `docs/phase6/05_SIMULATION_PROTOCOL_v0.5.md` | **Current draft:** changes to v0.4; §8.3 certification, §8.4 w* with uncertainty, §11 decisions, §12 corrections |
| `docs/phase6/05_SIMULATION_PROTOCOL_v0.4.md` | Changes to v0.3, still valid where v0.5 is silent; §0 maps review S5, §8.4 joint requirement, §11 decisions, §12 corrections |
| `docs/phase6/A4_DESIGN_SPEC_v0.4.md` | **Current randomized-design specification;** replaces v0.1 to v0.3 |
| `docs/phase6/STATISTICAL_CORRECTIONS_S9.md` | **Current.** D1 to D6 of review S8; restates the size bound with a proof |
| `docs/phase6/08_TASK_MEASUREMENT_v0.2.md` | **Current.** Error of one session, evidence for the four tasks, timing and missed signals, labels of the app |
| `docs/phase6/09_EFFECT_PLAUSIBILITY_v0.2.md` | **Current.** Literature, planning table, reopening conditions of the individual experiment |
| `docs/phase6/10_FIRST_DATA_PROTOCOL_v0.1.md` | **Current draft, not frozen, no data.** Analysis protocol for P1-R |
| `docs/phase6/11_LIMITATIONS_AND_NEGATIVE_FINDINGS.md` | What failed, why, what was corrected, what is not pursued |
| `docs/phase6/12_REPORTING_AND_CLAIMS.md` | Reporting architecture, abstention, claim matrix, wording EN/TR, proposed conclusion |
| `docs/phase6/13_INTEGRATION_AND_ROADMAP.md` | Integration proposal and order of work. Nothing implemented |
| `docs/phase6/reviews/S8-review.md`, `S8-response.md`; `docs/phase6/REVIEW_PACKAGE_S9.md` | Review S8 verbatim, response, next package |
| `docs/validation/phase6-calcs/corrections_s9.py` (+`.out`), `crossref_2026-12-22_s9.tsv` | Session 9 calculations and reference check |
| `docs/phase6/STATISTICAL_CORRECTIONS_S8.md` | Current except §1 (one column) and §2, see S9. Amends A-4 v0.4 (weak null, missing scores, tuning) and protocol v0.5 §8.3, §8.4 (certification) |
| `docs/phase6/08_TASK_MEASUREMENT_PRECISION.md` | Superseded by v0.2; kept as a record |
| `docs/phase6/09_EFFECT_PLAUSIBILITY.md` | Superseded by v0.2; kept as a record |
| `docs/phase6/reviews/S7-review.md`, `S7-response.md`; `docs/phase6/REVIEW_PACKAGE_S8.md` | Review S7 verbatim, response, next package |
| `docs/validation/phase6-calcs/review_s7_checks.py`, `corrections_s8.py`, `certification_s8.py`, `measurement_s8.py` (+`.out`), `crossref_2026-12-22_s8.tsv` | Session 8 calculations and reference check |
| `docs/phase6/07_MEASUREMENT_ANALYSIS_SPEC.md` | **Current, except §9** (see `08` §7). What can be identified, effective sizes, requests to P1-R, decision table. Paper only |
| `docs/phase6/06_MEASUREMENT_STRATEGY.md` | First draft; §2 (first table), §3 and §4 are replaced by `07` |
| `docs/phase6/PROPOSAL_CHECK12.md` | Weak-null comparison OLS / PRED. **Not authorised, not run** |
| `docs/phase6/reviews/S6-review.md`, `S6-response.md`; `docs/phase6/REVIEW_PACKAGE_S7.md` | Review S6 verbatim, response, next package |
| `tests/research/phase6/p6-session7.test.ts` | Inversion against its definition, common test cases with Python |
| `docs/validation/phase6-calcs/estimators_s7.py` (+`.json`), `review_s6_checks.py`, `fwd_bias_s7.py`, `planning_s7.py`, `certification_s7.py`, `measurement_design_s7.py` (+`.out`) | Session 7 calculations. They replace `a4_estimators_s6.py` and `measurement_requirements_s6.py`, which evaluated other estimators |
| `docs/phase6/EXPLORATORY_S6_PLAN.md` | Check 11: plan and rules before the run, results after |
| `docs/phase6/TARGET_RUN_SPEC_v0.3.1.md`, `v0.3.2.md` | Safeguards for the target run v0.3. **Not executed** |
| `docs/phase6/reviews/S5-review.md`, `S5-response.md`; `docs/phase6/REVIEW_PACKAGE_S6.md` | Review S5 verbatim, response, next package |
| `tests/helpers/p6/randomizedPrimary.ts`, `checks6.ts`, `targetRunV03.ts`; `tests/research/phase6/p6-checks-s6.test.ts`, `p6-targets-v03.test.ts` | Session 6 research code, unit tests, opt-in runners (`P6_S6`, `P6_TARGETS03`) |
| `docs/validation/phase6-calcs/review_s5_checks.py`, `a4_estimators_s6.py`, `aggregate_s6_check11.py`, `posthoc_s6.py`, `joint_requirements_v04.py`, `measurement_requirements_s6.py` (+`.out`) | Session 6 calculations |
| `validation-runs/phase6/s6/` | Raw records of Check 11 (gzip) |

The closed-form scripts are deterministic and run in seconds: `python3 -I <script> <repo root>`.
`prop5_check.py` uses seeded Monte Carlo and takes about 1.5 minutes.

## Key findings (labels as in the documents: [F] fact from the record, [M] mathematical implication, [D] derivation, [E] exploratory result, [P] planning approximation, [S] smoke-seed observation, [H] hypothesis, [J] engineering judgment)

1. **The decisive limitation is identification, not estimation [D].** From passive MindIndex data
   the observational within-person effect (E5) is not point-identified: illness, load beyond hours
   worked and test context are not recorded, the recorded work hours and ratings have unknown order
   on the exposure day, and reported exposures carry error (wording corrected in session 2). The strongest defensible
   passive output is an adjusted association (E3) with a sensitivity statement and precision gating.
   Causal claims need randomized personal experiments (E6).
2. **Calibration is not interpretation [F][M].** In E-stress-confound at 120 days, W:M1 rejects in
   22–26% of structurally null domains while covering τ_O at 0.93–0.98 (V8). Under a normal
   approximation this grows to about 0.6 at 365 days (Proposition 3). Phase 3.1 Tier E had no verdict
   that could catch it.
3. **S5 failure [F][M].** Recomputed from raw records: BH FDR 29/200 = 0.145 (strict convention) or
   30/200 = 0.150 (textbook). At R = 200 a calibrated unit passes the Wilson rule with probability
   0.124; the failure is consistent with a validation-rule artefact but does not prove calibration.
   Undecidable from the pilot (§3.4).
4. **New minor defect [F].** The aggregator uses strict `p < α` and `adj < q`; BY ties pass through
   floating-point rounding while BH exact ties do not. Three of 204 verdicts change
   (pass → inconclusive); no negative decision reverses.
5. **Precision [M].** At the pilot's precision, effects of 0.1 SD have power about 0.16 at 120 days
   and a significant estimate exaggerates by about 2.6×; 80% power needs about 750–1,050 complete
   days (Proposition 6).
6. **Measurement error [D][H].** Exposure error attenuates more under GLS than OLS when φρ_x > 0
   (Proposition 4). AR(1) state plus white session error is ARMA(1,1); after AR(1) whitening, the
   variance ratio reaches 1.50 for habitual exposures (Proposition 5, assumptions now stated).
   **Session 2 [E]:**
   - Proposition 5 confirmed by two derivations and Monte Carlo.
   - H-1 supported: W rejects a true null at 0.097 (T = 120) and 0.133 (T = 365) in the worst case,
     and near 0.05 when AR(1) holds.
   - New H-2: an unpredicted 0.090 at T = 365 with ρ_x 0.3.
8. **S5 not replicated (session 2) [E].** On new development seeds, 25/400 = 0.0625
   [0.043, 0.091]. Primary-only analysis reproduces the pilot records exactly. *Corrected in
   session 3 (review S2 item 7):* this is exploratory evidence that the pilot's excess did not
   recur in one new sample. It is not a retrospective validation of Phase 3.1, and it does not
   establish why the pilot exceeded. (The session 2 wording, "chance … is the best explanation",
   went beyond the evidence.) D-050 stands.
9. **Gates (session 2) [M].** Three-zone exact rule. A calibrated method passes the α = 0.05 size
   gate with probability 0.90 at R = 860 (a = 0.06, u = 0.075), and the q = 0.10 family gate at
   R = 410.
7. **Architecture [J].** Two axes instead of one ladder: A (causal evidence: abstain, descriptive,
   temporal association, adjusted association with sensitivity, randomized ITT, IV dose) and
   B (predictive value: prequential gain). Abstention is the default.
10. **Session 3 [E][M][P].**
    - H-2 is unresolved for W (0.061, R = 1,000). Material excess is excluded for HC3 on W's fit
      (0.0534 [0.0504, 0.0566], R = 20,000).
    - The P7 Wald and profile intervals are both anti-conservative at about 70 rows (0.08–0.11);
      their comparison is unresolved.
    - Measured budget: V2 91 CPU-hours (v0: 60–70, an underestimate).
    - Unadjusted monthly testing has a path-wise error of 0.208 for 12 equally spaced looks and 0.183
      for the 11 analysed ones (*corrected in session 4*). Pocock-type constant 3.03 with Bonferroni
      over 4 domains.
    - C-WA among displayed is prior-dependent (Bayes), so G5 is redefined on effect analyses.
    - Usefulness projection [P], *superseded in session 4*: 0.15 and 0.82 for θ_E3 = 0.2 at
      reliability 0.5 and 1. They were for look 360 alone, not "by day 360", and used P7's SE, which
      belongs to another coefficient.
11. **Session 4 [T][E][P][F].**
    - **P7 does not estimate θ_E3** away from the design null: 0.54β against 0.83β in C24 at look
      360. It is now used for design-null calibration only.
    - **P3 is anti-conservative** (0.120 at look 120, nominal 0.05) and is removed. **P3R** is the only
      θ_E3 candidate left. It narrowly failed the pre-written rule, and that rule would also fail a
      calibrated method with probability about 0.82. Pooled, P3R is at 0.054, 0.053 and 0.044 at
      looks 120, 240 and 360.
    - **Usefulness is low.** For θ_E3 = 0.16, the projected chance of a correct direction by look 360
      is 0.06–0.23 across the core cells. Equivalence at SESOI 0.10 needs roughly 6–18 years.
    - **Associations can oppose effects.** With β = +0.10 and feedback, θ_E3 = −0.04.
    - v0.1's "β 0.10 → θ_E3 ≈ 0.096" was wrong. It is 0.077–0.084.
    - **Early saving is in the product workflow:** the daily log can be saved at any hour and an
      earlier day cannot be corrected. An under-recording sensitivity is required (cells U01–U04,
      not implemented).
12. **Session 5 [E][M].**
    - **The single interval is calibrated in the four null cells tested** (Check 5 PASS, 0.044–0.061). **The nine-look sequence is not:** 0.076
      [0.067, 0.087] datasets with a false statement in C04.
    - *Causes:* less information at early looks than the boundary assumes, and a tail 1.34 × nominal at look 120. Post hoc, a first look at
      day 180 with c = 2.948 repairs it at a cost of about 5% of the correct statements.
    - **Measured passive usefulness:** 0.08–0.23 by day 360 at θ_E3 about 0.16.
    - **Family error control is not display reliability.** With low power, 5–27% of the datasets with any display contain a wrong statement in the β
      0.20 cells. G5 on effect domains cannot see this.
    - **Randomized design:** day 120, one domain: 0.44 (β 0.20) and 0.87 (β 0.40) with daily "no video" days; 0.18 and 0.47 with "30 minutes less".
      Session 4's claim that randomization raises information was untested and is wrong for the 30-minute design.
    - **GLS does not keep the target under carryover** in the randomized design (0.83 of it). Test from GLS, estimate from OLS.
    - R01's bias in session 4 was mostly noise. The pooled target differs from the mean single-user estimate by 10% at look 120 with
      reporting error.
    - The statement in item 11 that an earlier day "cannot be corrected" was too strong: a log screen left open past midnight can.
13. **Session 6 [M][E].**
    - **Family error control is not enough for reliable statements.** With 5% false alarms per person and 80% of the people without an association, more
      than 10% of those who see a statement see a wrong one, even with perfect power [M]. This holds for the randomized design too.
    - **At β 0.20 no constant boundary studied makes the passive engine useful and reliable at once** (post hoc). β 0.40 was never run.
    - **The limits 0.05 / 0.10 of G5-all act as about 5–6%** in a large sample [M].
    - **Coherent power of the randomized design** ("no video", day 120): 0.36 (β 0.20) and 0.81 (β 0.40). The figures 0.44 and 0.87 in item 12 belong to a
      test of the sharp null. "Test from GLS, estimate from OLS" in item 12 is withdrawn.
    - GLS loses the lag-1 target because it compares each day with later days; a known covariance already gives 0.85 [M].
    - **More reliable daily scores help the randomized design, not the passive engine** (0.079 against 0.081 when state and habit persist).
14. **Session 7 [M][E].**
    - **The randomized design needs large effects:** 80% power in 120 days takes 0.63 (level 0.05) or 0.78 (level 0.01) SD of the daily score with OLS. In that unit the precision hardly depends on r.
    - **Finite-sample bias comes from projecting the trend over the whole period.** It is larger for OLS than for FWD. A purely predictable form is exactly unbiased.
    - **Filters need the test before the assignment of the same day.** Otherwise they are off by up to 0.41 of the same-day effect. OLS is not.
    - **State-dependent missing scores bias OLS measurably** (−0.033, SE 0.006, in a null configuration). "Size held" had hidden it.
    - Same-day replicates do not separate a daily state from error shared by the day. With a persistent state, short runs of days say almost nothing about r.
    - Item 13 is corrected in two points: the "power" figures belong to a test of the sharp null, and "keeps the target" is not a proven property.

15. **Session 8 [M][D][L][J].**
    - **Item 14 and A-4 v0.4 §6 are corrected:** "effects that differ between days make the redraw test conservative" is not true in general. If assignments change how much scores vary,
      the size can reach 0.22 (level 0.05) or 0.057 (level 0.01) at 120 days without any lag-1 effect. Exact for the sharp null only.
    - **Trial sampling alone makes single sessions coarse:** two sessions of an unchanged person differ by up to about 1.7 to 2.4 d′, 31 to 78 ms or 8 correct per minute (illustrative true rates).
    - **An endless test lowers the needed effect only from 0.78 to about 0.60 to 0.66 SD** (scenario from published reliabilities).
    - **The needed effect is not plausible on present evidence.** Strongest related result: about 0.33 SD after two weeks without mobile internet (one trial, converted). No study of one day without short videos and next-day
      performance was found. Recommendation: stop the individual experiment.
    - The app's label "below usual" would appear on about 16% of the days per domain for a person in whom nothing changes.
    - *Corrected in session 9:* the d′ range, the converted effect and "not plausible"; see item 16.

16. **Session 9 [M][D][L][F][J].**
    - **Item 15 is corrected:** two sessions of an unchanged person differ by up to 1.3 to 1.6 d′ (not 1.7 to 2.4). √2 · d_z is no bound. The needed effect is *not shown and not excluded*;
      the randomized contrast of Castelo et al. is 0.42 (0.07 to 0.78) SDs of one session only under strong assumptions. Numbers for sleep loss are withdrawn.
    - The size bound of S8 holds in a limit class (many small steps, bounded information ratio), where it is sharp. It gives no guarantee at 90 to 120 days.
    - Subtracting an estimated sampling variance of d′ is biased (factor 1.16 to 2.84). A count model replaces it in the protocol.
    - **The reaction score and the lapse count ignore missed signals.** Not changed.
    - **On the only phone tested, no reaction session was valid** (Phase 5, F-S4A-1; measurement deferred, D-065). This comes before any study.
    - "Below your usual" means one task on the result screen and the mean of four on Today and Week. "10 points is one typical swing" holds only if all four move together completely.
    - Proposal: rank among the reference days instead of bands. Nothing from the inference work goes into the app.

## Decisions

- D-P6-01 (`docs/DECISIONS.md`): research track established on this branch; research only;
  Phase 6 seed namespaces; no production change.
- D-P6-02: review S1 conditional approval; session 2 scope; errata; disclosed budget deviation.
- D-P6-03: review S2 conditional approval; session 3 scope; protocol v0.1; disclosed smoke-seed
  deviation.
- D-P6-04: review S3 conditional approval; session 4 scope; protocol v0.2; P7 limited to design-null
  calibration; P3 removed.
- D-P6-05: review S4 conditional approval; session 5 scope; protocol v0.3; betting gate for G5; equivalence out of the first objective;
  daily assignment as the reference randomized design.
- D-P6-06: review S5, limited development; session 6 scope; protocol v0.4; G5-all as a primary research gate; one estimator for the randomized design;
  no passive pilot.
- D-P6-07: review S6, corrective development; OLS as the provisional reference; certification rule for future runs only; Check 10 dropped.
- D-P6-08: review S7, corrective and measurement work; individual design paused; weak-null claim withdrawn; Check 12 not run.
- D-P6-09: review S8; **the owner retires the 120-day individual experiment from active development**; paper-only session 9.
- Proposed in session 9, pending: timing measurement first; rank instead of bands; correct two wordings; new text of the conclusion; a reliability study only if more than description is wanted.
- Proposed in session 8; answered by review S8 (`reviews/S8-review.md`): stop the individual experiment; describe and abstain; weight on measurement.
- Proposed in protocol v0.5; answered by review S7 (`reviews/S7-review.md`): PRED as the candidate, the certification rule, the measurement analysis specification.
- Proposed in protocol v0.4; answered by review S6 (`reviews/S6-review.md`): the forward-filtered estimator as primary, the w* rule, no Check 10 under the present limits,
  level 0.01 for the directional sentence, no passive inferential statements.
- Proposed in protocol v0.3; answered by review S5 (`reviews/S5-review.md`): first look 180 (Check 10), G4F-cell, G5-all, 60 eligible rows, no passive pilot.
- Accepted by review S1: two axes; no observational causal claims.
- Superseded in session 2 (review item 5): the session 1 idea of scoring wrong assertions against
  the structural truth. Statements are now scored against their own estimand. Structural
  discordance is a non-gating diagnostic.
- Proposed, not decided (protocol v0 §12):
  - θ_E3 as the primary estimand;
  - SESOI 0.10 SD per 30 min;
  - gate values;
  - look schedule;
  - budget of ≈ 60–70 CPU-hours.
- Adopted from review S2 (D-P6-03): θ_E3 primary, θ_dyn secondary, SESOI 0.10 (provisional), G4
  0.02/0.05, G5 0.05/0.10, monthly looks, the full r × ψ grid, W as historical benchmark.
- Proposed in protocol v0.2; answered by review S4 (`reviews/S4-review.md`): first analysed look 120; t mapping of the
  boundary; G4F and the union bound over exposures; G5 inference; flatQ as a refusal; Check 5;
  manifest v0.3 with X01, U01–U04 and β = 0.40 cells.
- Proposed in protocol v0.1; answered by review S3 (`reviews/S3-review.md`): m1 conditioning; G4 unit and G5 definition;
  Bonferroni × Pocock multiplicity; no precision gate and no magnitude bands; P2 as a two-look
  comparator; budget V2 with staged approvals.

## Open questions

1. Is there any defensible observational identification route for E5 with the current data model?
   The review accepted "no" in substance; recorded covariates do not change it.
2. θ_E3 (OLS metric) or θ_dyn as the primary estimand? Proposed θ_E3; reviewer decision.
3. H-2: does W over-reject beyond the whitening variance ratio at long T under session error?
   Unresolved for W; excluded for HC3 (session 3). Review S3 deferred the direct measurement: a
   post hoc bound of 0.0622 is below 0.065.
4. Why did Phase 2 HAC over-reject at small n? (Deferred; not needed for the current design.)
5. Owner values: SESOI, the U-WA and C-WA tolerances, the usefulness floor, the look schedule.
6. Is the display sequence calibrated with a later first look or a larger constant? (Check 10, proposed.) The question whether P3R's
   single interval is calibrated is answered for four cells with ρ_x 0.9 only.
7. What is the real share of null exposure-domain associations (π₀)? It drives C-WA among
   displayed statements [U].

8. Is a passive engine worth continuing at the projected usefulness? This is an owner decision (U1),
   and it comes before any pilot.
9. What share of days is saved early in real use? [U]

10. Which effect sizes, reliabilities and persistence do real users have? They decide the usefulness of both engines, and no simulation can
    answer it. [U]

## Exact next task (session 10)

1. Get the owner's decisions (`docs/phase6/reviews/S8-response.md` §6), first of all whether the timing measurement of Phase 5 (R2, R2-S; D-065) can take place.
2. Obtain the independent review of session 9 (`docs/phase6/REVIEW_PACKAGE_S9.md`). Record it verbatim under `docs/phase6/reviews/` and respond point by point, with a classified critique.
3. Correct the existing documents where the review finds errors. No new document is planned.
4. Needs its own approval: analysis code for `10_FIRST_DATA_PROTOCOL_v0.1.md` on constructed examples (synthetic data); every change of wording, score or task in the app; any contact with participants.
5. Not authorised: any simulation, Check 10 or 12, target run v0.3, pilot, protocol freeze, confirmation seeds, data collection, production change, closing a phase.

## Constraints that carry over

- Never use `confirm|`, `p3confirm|`, `p3v2confirm|` or `p6confirm|` seeds; the last is opened only
  by a frozen protocol at a pinned commit.
- No change to production scoring, analytics, configuration or user data; no merge into `main`; no
  human-participant research; no paid services; no gate closures.
- Preserve every historical protocol, negative result and artefact.
- Every recommendation carries an evidence label.
- Claim files on `AGENT_BOARD.md` before editing; release the row at commit.
