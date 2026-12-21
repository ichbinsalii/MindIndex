# PHASE6_CHECKPOINT — Statistical Inference Engine Research (research track)

Resume file for Phase 6. Read `AGENTS.md`, then this file, then `PROGRESS.md`. Technical
documentation is in English; checkpoint reports to the owner are in Turkish.

## Status (end of session 2, 2026-12-21)

- **Track:** independent research track authorised by the owner's Phase 6 directive (2026-12-21),
  recorded as D-P6-01 in `docs/DECISIONS.md`. Review S1 gave conditional approval (D-P6-02).
- **Session 1:** root-cause analysis and identification, with no simulation.
- **Session 2:**
  - errata on recorded covariates;
  - method comparison (deliverable 4);
  - draft protocol v0, **not frozen**;
  - gate design;
  - exploratory checks on `p6dev|` seeds only (59.6 CPU-minutes): Proposition 5, H-1, S5
    replication;
  - review package S2.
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
  | 4 | Method comparison | Draft (S2) |
  | 6 | Protocol | v0 draft (S2) |
  | 8 | Validation results | Exploratory only (S2) |
  | 9 | Computational feasibility | Budget estimate in protocol §10 |
  | 13 | Review packages | S1 and S2 |
  | 5, 7, 10, 11, 12 | — | Not started |

- **Waiting for:** independent review of the revised design and the budget (`REVIEW_PACKAGE_S2.md`).
  No freeze and no expensive run before it.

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

The closed-form scripts are deterministic and run in seconds: `python3 -I <script> <repo root>`.
`prop5_check.py` uses seeded Monte Carlo and takes about 1.5 minutes.

## Key findings (labels as in the documents: [F] fact from the record, [M] mathematical implication, [D] derivation, [H] hypothesis, [J] engineering judgment)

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
   [0.043, 0.091]. Primary-only analysis reproduces the pilot records exactly. Chance in one cell
   plus a near-unpassable rule is the best explanation. D-050 stands.
9. **Gates (session 2) [M].** Three-zone exact rule. A calibrated method passes the α = 0.05 size
   gate with probability 0.90 at R = 860 (a = 0.06, u = 0.075), and the q = 0.10 family gate at
   R = 410.
7. **Architecture [J].** Two axes instead of one ladder: A (causal evidence: abstain, descriptive,
   temporal association, adjusted association with sensitivity, randomized ITT, IV dose) and
   B (predictive value: prequential gain). Abstention is the default.

## Decisions

- D-P6-01 (`docs/DECISIONS.md`): research track established on this branch; research only;
  Phase 6 seed namespaces; no production change.
- D-P6-02: review S1 conditional approval; session 2 scope; errata; disclosed budget deviation.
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

## Open questions

1. Is there any defensible observational identification route for E5 with the current data model?
   The review accepted "no" in substance; recorded covariates do not change it.
2. θ_E3 (OLS metric) or θ_dyn as the primary estimand? Proposed θ_E3; reviewer decision.
3. H-2: does W over-reject beyond the whitening variance ratio at long T under session error?
4. Why did Phase 2 HAC over-reject at small n? (Deferred; not needed for the current design.)
5. Owner values: SESOI, the U-WA and C-WA tolerances, the usefulness floor, the look schedule.
6. Is P7 (state-space) weakly identified at T ≤ 120 to the point of frequent abstention?

## Exact next task (session 3)

1. Obtain the independent review of the revised design and budget (`docs/phase6/REVIEW_PACKAGE_S2.md`);
   record it verbatim under `docs/phase6/reviews/` and respond point by point.
2. Get the owner's values for protocol §12 decisions 1–3 and 6.
3. If the review allows development work: build generator v3 (session error default) with the v2
   continuity check; implement P2, P3 and P7 as research code (not in `src/core` production paths,
   or in `src/core/statistics` as unwired prototypes like W, after the owner's go-ahead); measure
   their costs; run the H-2 check (≤ 30 CPU-minutes each, `p6dev|` only).
4. Revise the protocol to v0.1 from the review. Freeze v1 only after a further review.

## Constraints that carry over

- Never use `confirm|`, `p3confirm|`, `p3v2confirm|` or `p6confirm|` seeds; the last is opened only
  by a frozen protocol at a pinned commit.
- No change to production scoring, analytics, configuration or user data; no merge into `main`; no
  human-participant research; no paid services; no gate closures.
- Preserve every historical protocol, negative result and artefact.
- Every recommendation carries an evidence label.
- Claim files on `AGENT_BOARD.md` before editing; release the row at commit.
