# Phase 5 (limited scope): running checkpoint report

**Authority.** Owner decision D-056, 2026-12-20.
- **Scope:** W1 steps 1–2 (P0-2, P0-3 (a), P0-4, P0-1), the matching W3 user-experience work, and the
  W2 E0 specifications (documentation only).
- **Specification:** `docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md` (revision 3, accepted).

**Branch.** `claude/phase5-w1`, started from the verified `main` baseline `49d6ddf`. PRs #14–#17 stay
open and unmerged.

**Not authorised:** W2 E1, research data collection, simulations, passive confirmatory inference,
destructive encryption-key changes, merges, GitHub settings changes.

Each stage has one section below. It records the changes, the files, the commit, the
`npm run check` result, the CI status, the remaining risks and, where applicable, screenshots.

---

## S0: setup and documentation-only transfer

### Baseline verification

- **Branch.** `claude/phase5-w1` was created at `49d6ddf` (the merge of PR #13), the same commit as
  `origin/main` on 2026-12-20.
- **`npm run check` on the untouched baseline:** exit 0.
  - Test suites: 71 passed, 3 skipped.
  - Tests: 1,335 passed, 5 skipped.
  - This matches the Phase 4 audit's figures for `main` (§4.1).
- **Dependencies.** `package.json`, `package-lock.json` and `app.json` are identical on `main` and on
  `claude/sharp-hawking-73lsex`, so no dependency changes come with the transfer.

### Documentation-only transfer (reviewed)

**Source:** `claude/sharp-hawking-73lsex` at `7ca8e3f` (audit revision 3, closure).

**Method:** `git checkout 7ca8e3f -- <paths>`, restricted to the paths below. Before commit, the
staged change set was checked to contain only `docs/**` and `PROGRESS.md`.

| Path | Why it is needed | Change |
|---|---|---|
| `docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md` | The accepted specification for every Phase 5 item | Added |
| `docs/validation/phase4-calcs/*` | Exact arithmetic the audit cites (deterministic scripts and their outputs) | Added |
| `docs/validation/phase4-reviews/*` | The verbatim review records, rounds 1–3 | Added |
| `docs/DECISIONS.md` | D-048 to D-055: the Phase 2.1, 3 and 3.1 negative results, the Phase 3 closure (D-054) and Phase 4 (D-055). D-056 is appended | Additions only (0 lines removed) |
| `docs/ROADMAP.md` | The proposed Phase 5 section (W1, W2, W3) | Updated |
| `docs/KNOWN_ISSUES.md` | The Associations row, which records the Phase 2.1, 3 and 3.1 negative results and the repeated-look limitation | 1 row updated |
| `PROGRESS.md` | The history of Phase 2.1 to Phase 4, with a Phase 5 section added on top | Updated |

**Deliberately not transferred,** because none of it is Phase 4 documentation and it stays
preserved on the unmerged PR branches:
- the Phase 3 research documents (`docs/STATISTICAL_ENGINE_PHASE3*.md`,
  `docs/STATISTICAL_INFERENCE_VALIDATION_2_1.md`, `_3.md`, `_3_1.md`,
  `docs/STATISTICAL_VALIDATION_CRITERIA_V3_DRAFT.md`, and the change to
  `docs/STATISTICAL_ENGINE_SPEC.md`);
- the validation row files and `validation-runs/`;
- the `.gitignore` lines for simulation logs;
- all source, test and script changes of PRs #14–#16.

Links in the transferred decisions that point to these documents resolve on PR #17's branch.

### Phase 3 code exclusion

- **Checked.** The Phase 3 and 3.1 research modules are absent from this branch. These are
  `multivariable-association*.ts`, `temporal-inference-v2.ts`, `calendar-ar1.ts`,
  `calendar-gls.ts`, `calendar-wild.ts` and `regression-diagnostics.ts`, listed by
  `git diff --name-status origin/main claude/sharp-hawking-73lsex -- src`.
- **Kept out permanently.** A guard test, `tests/security/phase3-exclusion.test.ts`, fails if any of
  those files appears, or if any source file imports one of their module names.
- **An existing risk, out of scope (ARC-6, P2-11).** `main` already contains the Phase 2 research
  prototypes merged with PR #13 (for example `src/core/statistics/dependent.ts`), and they are
  reachable from the source import graph. They are not Phase 3 code. Removing them from the app graph
  is P2-11, which is not authorised in this scope. It is recorded here and not changed.
