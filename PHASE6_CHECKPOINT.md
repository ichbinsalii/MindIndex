# PHASE6_CHECKPOINT — Statistical Inference Engine Research (research track)

Resume file for Phase 6. Read `AGENTS.md`, then this file, then `PROGRESS.md`. Technical
documentation is in English; checkpoint reports to the owner are in Turkish.

## Status (end of session 1, 2026-12-21)

- **Track:** independent research track authorised by the owner's Phase 6 directive (2026-12-21),
  recorded as D-P6-01 in `docs/DECISIONS.md`.
- **Scope of session 1:** root-cause analysis and mathematical identification only, as the
  directive's §12 requires. **No simulation was run.** No production code, scoring, analytics,
  configuration or user data was changed.
- **Phase gates:** Phase 5 stays open (its state is on `claude/phase5-w1`, tip `294d84a`, decisions
  to D-066). Phase 6 closes no gate and reinterprets no earlier decision. Production integration of
  anything from Phase 6 needs a separate owner approval.
- **Deliverables done (drafts, awaiting independent review):** 1 (failure analysis),
  2 (mathematical formulation), 3 (literature, partial: verified reading list), 13 (review package
  for session 1). Not started: 4–12.

## Branch and commits

| Item | Value |
|---|---|
| Research branch | `claude/sleepy-dijkstra-63zq4h` (never merge into `main` without owner approval) |
| Base | `7ca8e3f` = tip of `claude/sharp-hawking-73lsex` (Phases 2.1–4, all research code and artefacts) |
| Board claim | `719ef66` |
| Session 1 deliverables | the commit after `719ef66` (see `git log`) |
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
| `docs/validation/phase6-calcs/crossref_2026-12-21.tsv` | 52 DOIs resolved in Crossref on 2026-12-21 |

All scripts are deterministic (no seeds, no randomness), need Python 3 and NumPy only, and run in
seconds: `python3 -I <script> <repo root>`.

## Key findings (labels as in the documents: [F] fact from the record, [M] mathematical implication, [D] derivation, [H] hypothesis, [J] engineering judgment)

1. **The decisive limitation is identification, not estimation [D].** From passive MindIndex data
   the observational within-person effect (E5) is not point-identified: no illness, workload or
   within-day timing is recorded, and reported exposures carry error. The strongest defensible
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
   variance ratio reaches 1.50 for habitual exposures (Proposition 5). Hypothesis H-1: W undercovers
   in that regime; untested.
7. **Architecture [J].** Two axes instead of one ladder: A (causal evidence: abstain, descriptive,
   temporal association, adjusted association with sensitivity, randomized ITT, IV dose) and
   B (predictive value: prequential gain). Abstention is the default.

## Decisions in session 1

- D-P6-01 (`docs/DECISIONS.md`): research track established on this branch; research only;
  Phase 6 seed namespaces; no production change.
- Proposed, not decided (needs review and owner decision): drop the observational Tier 5; two-axis
  architecture; primary safety metric = unconditional rate of wrong assertions against the
  structural truth under the product's look schedule.

## Open questions

1. Is there any defensible observational identification route for E5 with the current data model?
2. Which E3 metric (OLS or GLS projection) is the reportable target, given the metric-dependent τ_O?
3. Does H-1 hold (W undercoverage under AR(1) + session error with habitual exposure)?
4. Why did Phase 2 HAC over-reject at small n? (plausible: fixed-b and bandwidth; not reproduced.)
5. What Monte Carlo size makes a nominal method pass each gate with probability ≥ 0.8 at an
   affordable cost?
6. Which look schedule does the product actually need (weekly, monthly, on demand)?

## Exact next task (session 2)

1. Obtain the independent review of deliverables 1–2 (package: `docs/phase6/REVIEW_PACKAGE_S1.md`);
   record the review verbatim under `docs/phase6/reviews/` and respond point by point.
2. Deliverable 4: full method comparison for the methods kept or marked "evaluate" in formulation §7.
3. Draft simulation protocol v0 (not frozen) satisfying formulation §8, with acceptance criteria
   fixed before any result and an operating-characteristic analysis for the gates.
4. Cheap exploratory checks on `p6dev|` seeds only, each under a few CPU-minutes: replicate one S5
   cell; test H-1; reproduce the Phase 2 HAC small-n bias. Report runtime and design to the owner
   **before** any expensive run.

## Constraints that carry over

- Never use `confirm|`, `p3confirm|`, `p3v2confirm|` or `p6confirm|` seeds; the last is opened only
  by a frozen protocol at a pinned commit.
- No change to production scoring, analytics, configuration or user data; no merge into `main`; no
  human-participant research; no paid services; no gate closures.
- Preserve every historical protocol, negative result and artefact.
- Every recommendation carries an evidence label.
- Claim files on `AGENT_BOARD.md` before editing; release the row at commit.
