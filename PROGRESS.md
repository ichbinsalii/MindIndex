# PROGRESS

Only the current state. Finished work, with all its evidence and negative results, is in
`docs/PROGRESS_ARCHIVE.md`, moved there unchanged on 2026-12-25 (D-070).

## App simplification (2026-12-22, branch `claude/phase5-simplify` from `claude/phase5-w1` `294d84a`; owner decision D-067)

- **Done:** steps 0–8 of `docs/release/APP_SIMPLIFICATION.md`. The MindIndex number is off the screens
  and the report, four tasks stand in their own units beside the person's recent results, and
  experiments are habit plans without a comparison of test results.
- **Unchanged and pinned** by `tests/unit/analytics/simplification-pin.test.ts`: scoring formulas,
  `SCORING_VERSION` (`score-1.7.0`), schema 9, stored records, timing flags.
- **Guard:** `tests/unit/analytics/no-total-score.test.ts` fails if a screen reads the total again.
- **Error made on the way:** commit `3b945c2` (step 3) was pushed while
  `tests/screens/anatomy.test.tsx` could not start. Corrected in `5d3193b`. Later commits were made
  only after every check had passed.
- **Review by Codex processed** (table "Review" in the same file): confirmed defects corrected with a
  test each; two points need an owner decision (stored stop day, comparisons across phones).
- **D-068 (2026-12-23):** an established baseline is reused instead of rebuilt for every later day.
- **Code tidy-up (2026-12-25, D-069):** unused code, texts and colours removed, repeated headers and
  checks merged, research prototypes out of the app bundle. No change of behaviour; compared with the
  version before in the browser on 100 screens and 41 steps.
- **Not done:** check on a phone, new store pictures. The timing findings F-S4A-1 to F-S4A-3 are still
  open and still block a release. Draft PR 20 is open (base `claude/phase5-w1`); no merge. Its npm audit
  check is red because of advisories in `domutils` and `plist` that this branch did not introduce.
- **Rule files corrected (2026-12-25, D-070):** which source wins, what the owner decides first, Codex
  procedure in `docs/agents/TWO_AGENTS.md`, this file shortened.

**Next up**
1. The owner has paused the joint work with Codex (2026-12-24). Do not contact Codex until the owner says so.
2. Owner: the list "Decisions for the owner" in `docs/release/APP_SIMPLIFICATION.md`, and whether the
   unused association and research code (P2-11) is deleted.
3. Build no new feature before the owner approves it.

## Still open from earlier phases

Carried over from the Phase 5 section of the archive; not done, not waived.

- **Release blockers:** timing validation (R2 and R2-S; F-S4A-1, F-S4A-2, F-S4A-3), checks on real
  devices, remaining security work and the owner's final approval (D-059, D-060). An iOS release is also
  blocked by the missing iOS validation (D-063).
- **Android phone checks:** the remaining D-rows of `docs/release/DEVICE_VALIDATION_MATRIX.md`, H-11,
  H-14 and D11. They need a new APK, because the installed build is older than the Phase 5 finalization.
- **Owner:** SET-1 (GitHub settings) and DEC-1. The camera check was deferred in D-065 and approved in
  principle in D-067; date, second phone and criteria are open.
- **Security and dependencies:** SEC-2 with the next APK, DEP-3, major upgrades, key-management changes
  (`docs/SECURITY_HARDENING_PLAN.md`).
- **Documents:** W2 E0 specifications (S5) and the scope report (S6).
- **Phase 5.5 market work** (D-061) and **Phase 6 research** (branch `claude/sleepy-dijkstra-63zq4h`, with
  its own `PROGRESS.md`) are paused. Phase 3.1 stays final and negative.
