# PROGRESS

Only the current state. Finished work, with all its evidence and negative results, is in
`docs/PROGRESS_ARCHIVE.md`, moved there unchanged on 2026-12-25 (D-076).

## One simplified app (2026-12-25, branch `claude/phase5-simplify`, D-077)

- **Joined:** this branch and `claude/kind-fermat-xcyl0k` (PR 18). PR 18 had nothing that is missing here;
  it was closed on 2026-12-25 at the owner's request. Its branch still exists.
- **What the app does now:** four tasks in their own units, no total number (D-067). Daily and Full runs
  have separate baselines (D-072, `score-1.8.0`). A change of habit is one marker in Trends with the daily
  log before and after it (D-073); no habit plans, no comparison of test results. Insights describes days
  (D-057). Schema 9.
- **Pinned:** calculated values by `tests/unit/analytics/simplification-pin.test.ts`; no screen reads the
  total by `no-total-score.test.ts`; past days by `baselineHistory.test.ts` and `frozen-baseline.test.ts`.
- **Tools:** statsmodels oracle in `npm run check`; Maestro, Stryker and the reliability analysis by hand
  (`docs/TESTING.md`); OSV-Scanner and zizmor in CI (D-068 to D-070).
- **2-back example** to try without a clock (D-078, 2026-12-26). Seen in the browser only.
- **Code tidy-up** (D-075) and **rule files** (D-076).
- **Errors made on the way:** two sessions worked on the same app without looking at each other's open
  pull request. Look at the open pull requests before starting work. Earlier, commit `3b945c2` was pushed
  while a test suite could not start; corrected in `5d3193b`.
- **Not done:** no planned check on a phone or simulator except the reaction test's timing, no new
  store pictures, Maestro not run on a device. The npm audit gate is red because of advisories in
  `domutils` and `css-select`; `main` has the same ones.

**Next up**
0. **Reaction test 1.1.0 (D-080): confirmed on the owner's phone on 2026-12-28.** Five runs, 0 of 89 trials set
   aside, all three checks hold (`docs/release/RT_TIMING_DIAGNOSIS.md` §7). Next: the owner installs the
   `preview` build from the same commit `1333239` over the diagnosis build
   (`828e8c76-085d-4c60-966a-0a73a4ad90f0`, available until 2027-01-10). The next export should then show
   reaction runs with version `1.1.0` and the `FrameMetrics` clock.
   The Codex review the owner asked for (PR 20) is finished: three rounds, four findings, all corrected.
1. Owner: decide about `main`. The export of 2026-12-28 holds every run since 2026-12-18 that the documents
   mention, 28 in all, each consistent; it holds no experiments, so there are none to become markers.
2. Owner: the list "Decisions for the owner" in `docs/release/APP_SIMPLIFICATION.md`; whether the unused association and research code (P2-11) is deleted.
3. The joint work with Codex is paused (2026-12-24), and the review in item 0 is over. Build no new feature before the owner approves it.
   **On hold since 2026-12-28, no code written:** one daily appointment (one reminder, the test, then sleep and
   yesterday's short video), approved and then set aside on the agent's advice the same day; do not start it
   before the owner says so.
   **Built on 2026-12-28 at the owner's request, outside the app:** the one-page exercise on screen time,
   `exercise/index.html`. Reasons, order and stop rules: `docs/DIGITAL_AWARENESS.md`. Next: the owner tries it alone for
   one week. No change of the app follows from it without a decision.
4. Reliability analysis: the count model for the two d′ tasks (tool only, no app change).

## Still open from earlier phases

Carried over from the Phase 5 section of the archive; not done, not waived.

- **Release blockers:** timing validation (R2 and R2-S; F-S4A-1, F-S4A-2, F-S4A-3), checks on real
  devices, remaining security work and the owner's final approval (D-059, D-060). An iOS release is also
  blocked by the missing iOS validation (D-063).
- **Android phone checks:** the remaining D-rows of `docs/release/DEVICE_VALIDATION_MATRIX.md`, H-11,
  H-14 and D11. The build that the owner installed on 2026-12-26 is recent enough for them.
- **Owner:** SET-1 (GitHub settings) and DEC-1. The camera check was deferred in D-065 and approved in
  principle in D-067; date, second phone and criteria are open.
- **Security and dependencies:** SEC-2 with the next APK, DEP-3, major upgrades, key-management changes
  (`docs/SECURITY_HARDENING_PLAN.md`).
- **Documents:** W2 E0 specifications (S5) and the scope report (S6).
- **Phase 5.5 market work** (D-061) and **Phase 6 research** (branch `claude/sleepy-dijkstra-63zq4h`, with
  its own `PROGRESS.md`) are paused. Phase 3.1 stays final and negative.
