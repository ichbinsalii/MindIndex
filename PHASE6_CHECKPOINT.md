# PHASE6_CHECKPOINT — Statistical Inference Engine Research (research track)

Resume file for Phase 6. Read `AGENTS.md`, then this file, then `PROGRESS.md`. Technical
documentation is in English; checkpoint reports to the owner are in Turkish.

## Status (end of session 3, 2026-12-21)

- **Track:** independent research track authorised by the owner's Phase 6 directive (2026-12-21),
  recorded as D-P6-01 in `docs/DECISIONS.md`. Review S1 gave conditional approval (D-P6-02);
  review S2 gave conditional approval for session 3 (D-P6-03).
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
  | 3 | Literature | Partial |
  | 4 | Method comparison | Draft (S2), §7 added (S3) |
  | 6 | Protocol | v0 (S2, historical); v0.1 draft (S3) |
  | 7 | Implementation | Research code (S3): generator v3, P2, P3, P7, targets, B1/R1 prototypes |
  | 8 | Validation results | Exploratory only (S2, S3) |
  | 9 | Computational feasibility | Measured budget in protocol v0.1 §10 |
  | 13 | Review packages | S1, S2 and S3 |
  | 5, 10, 11, 12 | — | Not started |

- **Waiting for:** independent review of protocol v0.1 and the measured budget
  (`REVIEW_PACKAGE_S3.md`). No freeze, target run or expensive run before it.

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
    - Unadjusted monthly testing has a path-wise error of 0.208. Pocock-type constant 3.03 with
      Bonferroni over 4 domains.
    - C-WA among displayed is prior-dependent (Bayes), so G5 is redefined on effect analyses.
    - Usefulness projection [P]: for θ_E3 = 0.2 by day 360, 0.15 at reliability 0.5 and 0.82 at
      reliability 1. Reliability dominates.

## Decisions

- D-P6-01 (`docs/DECISIONS.md`): research track established on this branch; research only;
  Phase 6 seed namespaces; no production change.
- D-P6-02: review S1 conditional approval; session 2 scope; errata; disclosed budget deviation.
- D-P6-03: review S2 conditional approval; session 3 scope; protocol v0.1; disclosed smoke-seed
  deviation.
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
- Proposed in protocol v0.1, pending review (§12): m1 conditioning; G4 unit and G5 definition;
  Bonferroni × Pocock multiplicity; no precision gate and no magnitude bands; P2 as a two-look
  comparator; budget V2 with staged approvals.

## Open questions

1. Is there any defensible observational identification route for E5 with the current data model?
   The review accepted "no" in substance; recorded covariates do not change it.
2. θ_E3 (OLS metric) or θ_dyn as the primary estimand? Proposed θ_E3; reviewer decision.
3. H-2: does W over-reject beyond the whitening variance ratio at long T under session error?
   Unresolved for W; excluded for HC3 (session 3). Closing it for W needs a direct measurement
   (R ≈ 4,000–5,000, about 60–75 CPU-minutes, which needs approval).
4. Why did Phase 2 HAC over-reject at small n? (Deferred; not needed for the current design.)
5. Owner values: SESOI, the U-WA and C-WA tolerances, the usefulness floor, the look schedule.
6. Is P7 (state-space) weakly identified at T ≤ 120 to the point of frequent abstention? Session 3:
   no refusals, but intervals are anti-conservative at about 70 rows; a small-sample remedy is open.
7. What is the real share of null exposure-domain associations (π₀)? It drives C-WA among
   displayed statements [U].

## Exact next task (session 4)

1. Obtain the independent review of protocol v0.1 and the measured budget
   (`docs/phase6/REVIEW_PACKAGE_S3.md`); record it verbatim under `docs/phase6/reviews/` and respond
   point by point, with a classified critique.
2. Get the owner's decisions in v0.1 §12: U1 (x, y), the product's number of exposures E, the
   budget variant, and staged approvals.
3. Only within what the review authorises:
   - the P7 small-sample remedy, explored under the 30-CPU-minute rule;
   - wiring P1, or dropping it;
   - the target run (`p6target|`, about 1 CPU-hour), only once approved;
   - the development pilot (about 19 CPU-hours for V2), only once approved.
4. Revise the protocol to v0.2 or freeze v1 only after review.

## Constraints that carry over

- Never use `confirm|`, `p3confirm|`, `p3v2confirm|` or `p6confirm|` seeds; the last is opened only
  by a frozen protocol at a pinned commit.
- No change to production scoring, analytics, configuration or user data; no merge into `main`; no
  human-participant research; no paid services; no gate closures.
- Preserve every historical protocol, negative result and artefact.
- Every recommendation carries an evidence label.
- Claim files on `AGENT_BOARD.md` before editing; release the row at commit.
