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
