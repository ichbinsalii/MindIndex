# Phase 6, session 2: package for independent review

**Requested decision.** Review the revised design and the computational budget before protocol v1
is frozen and before any expensive run (review S1, closing paragraph).

**Branch.** `claude/sleepy-dijkstra-63zq4h`. Session 2 commits follow `faf319c`; see `git log` and
`PHASE6_CHECKPOINT.md`. Production is untouched. No confirmation seed has been used.

## What to review

| Document | Content |
|---|---|
| `docs/phase6/reviews/S1-response.md` | Point-by-point response to review S1, with classified critique of the review and of my own work |
| `docs/phase6/04_METHOD_COMPARISON.md` | Deliverable 4. Common estimand θ_E3 (§1), criteria, comparison, screened-out methods, candidates for v0 |
| `docs/phase6/05_SIMULATION_PROTOCOL_v0.md` | Draft protocol: aims, estimands and the wording table, generator v3 grid, methods, scoring, measures, three-zone gates, seeds and stages, exploratory results (§9), budget (§10), open decisions (§12) |
| `docs/phase6/EXPLORATORY_S2_PLAN.md` | Plan and expectations for the exploratory checks, committed before the runs (`a9147b3`) |
| `docs/phase6/02_PROBLEM_FORMULATION.md` §1, §2, §3 E5, Proposition 3, Proposition 5 | Errata (work hours, ratings, session time, device, save time) and assumption labels |
| `docs/validation/phase6-calcs/gate_design.py/.out` | Exact operating characteristics of the gates |
| `docs/validation/phase6-calcs/prop5_check.py/.out` | Proposition 5: spectral and time-domain derivations, fixed-φ Monte Carlo, finite-sample tests |
| `docs/validation/phase6-calcs/aggregate_s2.py/.out` | H-1 and S5 replication results against the pre-written reading rules |
| `tests/helpers/p6Explore.ts`, `tests/research/phase6/p6-explore.test.ts` | Opt-in exploratory runner; refuses every seed namespace except `p6dev|` and `p6smoke|` |

## Reproduce

```bash
cd docs/validation/phase6-calcs
python3 -I gate_design.py
python3 -I prop5_check.py          # about 1.5 minutes on one core
python3 -I aggregate_s2.py ../../..
```

To re-run H-1 or S5 on the same seeds (about 45 CPU-minutes in all), first commit any code change,
then:

```bash
P6_EXPLORE=h1 P6_STAGE=p6dev P6_REPS=300 P6_SHARD=0/1 P6_OUT=/tmp/p6 P6_COMMIT=$(git rev-parse HEAD) npx jest tests/research/phase6/p6-explore.test.ts --runInBand -t 'phase 6 exploratory shard'
```

## Exploratory results in one paragraph (development seeds, not confirmatory; protocol §9)

- **Proposition 5.** Confirmed by two derivations and Monte Carlo. With φ estimated, GLS and HC3
  tests reject a true null at 0.10–0.11 in the worst case, as predicted.
- **H-1, supported.** W rejects at 0.097 (T = 120) and 0.133 (T = 365) under session error with a
  habitual exposure, and near 0.05 when AR(1) holds.
- **H-2, new and unresolved.** W rejects at 0.090 at T = 365 with low exposure persistence, where
  0.05 is predicted.
- **S5, not replicated.** 25/400 = 0.0625 on new seeds against the pilot's 0.145; the
  primary-only method reproduces the pilot records exactly. D-050 stands.

## Claims to check (highest stakes first)

1. **θ_E3 as the primary estimand** (`04` §1). Is the OLS metric with a fixed conditioning set and
   a fixed trend basis the right common target? The alternative is θ_dyn. The choice decides how
   GLS and state-space estimators fare under non-exogeneity.
2. **Gate design** (protocol §7). Are p0, a and u sensible, in particular u = 1.5α (Bradley)? Is
   the pooled-plus-screen structure adequate? Is MARGINAL correctly treated as not passing?
3. **Wording table and scoring** (protocol §2, §5). Is every statement scored against the right
   estimand? Is the discordance diagnostic legitimate as a non-gating measure?
4. **Exploratory results** (protocol §9) and their reading against the pre-written rules.
5. **Budget** (protocol §10): about 60–70 CPU-hours in total for development, targets and
   confirmation. Is the design lean enough? Which variant would you accept?
6. **Errata on recorded covariates** (formulation §1). Do the timing roles stand? Is the E5
   conclusion still right?

## Critique of the previous review (review S1)

Full table in `reviews/S1-response.md` §2. In short:

| Point | Class |
|---|---|
| The gate example says the true rate "equals the acceptance boundary". In the cited case the true rate is 0.05 and the ceiling 0.065. The criticism is right in substance for gates whose ceiling equals the nominal rate | Confirmed defect (minor) |
| The scope of independent verification is not stated: which claims were re-derived, re-run or only read | Methodological weakness (minor) |
| Package items 4 (S5) and 5 (tie defect) are not addressed | Ambiguous requirement |
| Items 2 and 3 interact: the estimand decides how state-space and GLS fare. The review does not say which estimand should be primary | Ambiguous requirement |
| Item 7 caught a real error in my session 1 text | No disagreement |
| Items 1–10 otherwise | No substantive disagreement |

## Questions for the reviewer

1. Would you accept θ_E3 (OLS metric) as primary, with θ_dyn and the structural discordance as
   secondary? If not, which estimand, and why?
2. Is a usefulness floor (U1) appropriate as a non-safety requirement, and who should set it?
3. For P7, are Wald intervals from the observed information acceptable for v0? Or should the
   protocol require profile-likelihood intervals despite about 20× the cost?
4. Should the per-cell screen have more power at u itself? That needs R ≈ 1,000–2,000 per null
   cell, or about 2–4 times the budget.
