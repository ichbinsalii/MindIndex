# Phase 6 seed registry

**Purpose.** Phase 6 must not reuse any historical seed namespace, and must never touch an untouched
confirmation namespace (directive §7). This file lists every namespace found in the repository on
2026-12-21 (code search of `src/`, `tests/`, `scripts/` at `7ca8e3f`) and fixes the Phase 6
namespaces before any Phase 6 simulation exists.

## Historical namespaces (read-only; never reused by Phase 6)

| Namespace | Phase | Use | Status |
|---|---|---|---|
| `dev\|` | 2 | Development run | Used |
| `val\|` | 2 | Validation run (once) | Used |
| `confirm\|` | 2 | Reserved for a future confirmation of a new method version (SPEC §3.4) | **Never used. Sealed; Phase 6 does not use it** |
| `ci\|` | 1–2 | Unit-test calibration checks | Used (tests) |
| `dev21\|`, `smoke21\|` | 2.1 | Screening, development, smoke | Used |
| `confirm21\|` | 2.1 | Confirmation (once) | Used |
| `p3smoke\|`, `p3dev\|` | 3 | Smoke, pilot | Used |
| `p3confirm\|` | 3 | Confirmation | **Never used. Sealed** |
| `p3v2smoke\|`, `p3v2dev\|`, `p3v2target\|` | 3.1 | Smoke, pilot, numerical targets | Used |
| `p3v2confirm\|` | 3.1 | Confirmation | **Never used. Sealed** |
| `naive\|`, `ess\|`, `pin\|`, `g2\|`, `g2c\|`, `g2h\|`, `g2i\|`, `g2r\|`, `g2v\|` | 1–3.1 | Unit and generator tests | Used (tests) |

## Phase 6 namespaces (fixed now, before any Phase 6 simulation)

| Namespace | Use | Rule |
|---|---|---|
| `p6dev\|<protocol-version>\|<cell>\|<rep>` | Exploratory and development simulations | Free to use for exploration; results are **exploratory**, never confirmatory |
| `p6target\|<protocol-version>\|<cell>\|<group>\|<series>` | Numerical pseudo-true targets | Target computation only |
| `p6smoke\|<protocol-version>\|<cell>\|<rep>` | Plumbing and cost checks | Never reported as results |
| `p6confirm\|<protocol-version>\|<cell>\|<rep>` | Formal validation of a frozen protocol and frozen code | **Sealed.** Used only after the protocol, code commit and acceptance criteria are committed and the owner approves the run; used once per protocol version |

**Rules.**
1. A seed string is hashed with the repository's existing `hashStringToSeed`; Phase 6 code may not
   derive seeds from any historical namespace.
2. A runner refuses `p6confirm|` unless a frozen-protocol file and a pinned commit are given
   (to be implemented with the first Phase 6 runner).
3. Changing a protocol after any `p6confirm|` result creates a new protocol version with new seeds.
4. No Phase 6 run exists at the time of writing (session 1 ran closed-form calculations only).

## Use log

| Session | Namespace and pattern | Purpose | Records |
|---|---|---|---|
| 2 | `p6dev\|h1\|…`, `p6dev\|s5\|…` | Exploratory: Proposition 5 / H-1, S5 replication | `validation-runs/phase6/s2/` |
| 3 | `p6dev\|h2\|…` (R = 1,000), `p6dev\|h2b\|…` (R = 20,000) | Exploratory: H-2 Checks 1 and 1b | `validation-runs/phase6/s3/h2*` |
| 3 | `p6dev\|wvp\|<cell>\|<rep>` (3 × 90) | Exploratory: P7 Wald versus profile | `validation-runs/phase6/s3/wvp*` |
| 3 | `p6smoke\|bench\|…`, `p6smoke\|target-bench\|…` | Cost benchmark only; estimates never reported as results | `validation-runs/phase6/s3/bench*`, `tbench*` |
| 3 | unit tests: `p6smoke\|gen…`, `p6smoke\|est…`, `p6smoke\|target-test…` and similar literals in `tests/research/phase6/` | Unit tests of generator v3, estimators, targets | — |
| 4 | `p6target\|v0.2\|<cell key>\|ds\|<i>` (47 cells, 144,000 datasets) | Target run v0.2. Opened after the specification and manifest were committed and pushed (`3b86a83`; manifest SHA-256 `9ebbb754…`) | `docs/validation/phase6-targets-v0.2/` |
| 4 | `p6dev\|remedy\|…` (289 + 410 datasets) | Exploratory: Checks 4a and 4b, P7 remedy | `validation-runs/phase6/s4/remedy4*` |
| 4 | `p6dev\|oracle-se\|…` (9 × 100) | Exploratory: Check 4c, oracle precision | `validation-runs/phase6/s4/oracle4c*` |
| 4 | `p6smoke\|target-timing\|…`, `p6smoke\|oracle-se\|unit\|…` | Cost measurement; unit test | — |
| 5 | `p6dev\|check5\|s5v1\|…`, `p6dev\|check6\|…`, `p6dev\|check7\|…`, `p6dev\|check8\|…`, `p6dev\|check9\|…` (cell id, cell key, replicate; Check 9 also the design) | Exploratory: session 5 Checks 5–9. Registered and pushed with `EXPLORATORY_S5_PLAN.md` before any of them was opened | `validation-runs/phase6/s5/` |
| 5 | *Sizes used:* check5 4 × 2,000; check6 8 × 1,000; check7 2 × 20,000; check8 4 × 1,600; check9 19 × 600. All planned blocks were completed | — | code commit `1a91069` |
| 5 | `p6target\|v0.3\|…` | **Reserved for the draft manifest v0.3. Not opened** | — |
| 5 | `p6dev\|remedy\|…` (the 699 session 4 datasets, regenerated) | Code verification only: the fast P3R path against the stored fits. No new inference | `validation-runs/phase6/s5/regression-check4.json` |
| 5 | `p6smoke\|check5\|…` to `p6smoke\|check9\|…`, `p6smoke\|fast\|…`, `p6smoke\|golden\|…`, `p6smoke\|early\|…`, `p6smoke\|carry\|…`, `p6smoke\|rnd\|…` | Cost measurement and unit tests | — |
| 6 | `p6dev\|check9\|s5v1\|…` (ten of the 19 configurations × 600, regenerated) | Exploratory: Check 11, a paired re-analysis of recorded datasets. No new development seed. Registered with `EXPLORATORY_S6_PLAN.md` before the run. All 600 blocks completed, code commit `913a709` | `validation-runs/phase6/s6/` |
| 6 | `p6smoke\|check9\|…` (12 blocks), `p6smoke\|check11\|…`, `p6smoke\|target-v0.3\|unit\|…` | Cost measurement and unit tests | — |
| 7 | `p6smoke\|target-v0.3\|…` (7 cells × 20 datasets, and unit tests). **No development seed was opened** | Test of the target runner's limits | — |
| 8 | None. No Phase 6 seed of any namespace was used outside the existing unit tests | Calculations, corrections, literature | — |
| 9 | None. No Phase 6 seed of any namespace was used outside the existing unit tests | Paper only: corrections, literature, specifications | — |
| 10 | None | Paper only: corrections after review S9 | — |

- The `p6target|v0.2|` pattern is spent. New or changed target cells need a new manifest version and
  its own prefix.
- Session 3 computed no targets: no target values existed before session 4. The only
  `p6target|` string used before then is the namespace-guard test's `p6target|a` (one 30-day dataset,
  discarded). It is outside the target pattern `p6target|<protocol-version>|…` and cannot collide
  with it.
- `p6confirm|` remains unused and sealed. The generator v3 guard (`assertP6Namespace`) refuses it.
- Rule 4 above described session 1 and is superseded by this log.
