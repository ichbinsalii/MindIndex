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

## S1: P0-2 descriptive Insights, with the matching W3 work

**Decision record:** D-057. **Method specification:** SCORING_SPEC §9.10 (`compare-1.0.0`).

### Changes implemented

- **Removed from Insights.** These are gone from the screen and from the PDF report:
  - correlation values (ρ) and adjusted q values;
  - the "weak / moderate / clear pattern" strength labels and the reportability verdicts ("found
    no clear pattern");
  - findings sorted by |ρ|, and the pending and unstarted comparison lists with their
    "n / 14" counters;
  - early observations (a user-median split with a reportability filter) and the data-progress
    card ("tested patterns need two weeks");
  - the question card's estimated date for when a pattern could appear;
  - the method text about ρ and q.
- **Added: a descriptive comparison of the person's own days** (`compareDays`, pure,
  `src/core/scoring-engine/day-comparison.ts`). It uses:
  - the 90 days ending yesterday;
  - same-day pairing;
  - fixed bands that are the same for everyone (table in §9.10; values in between are not
    compared);
  - at least 7 days in each group.

  For each group it shows n, the median and the type-7 quartiles, and then the difference of
  medians. It also counts the days behind the comparison: days in the window, days with the
  outcome, days with the exposure, days paired, days in the middle and days excluded by rule.
  There is no test, interval, strength class or ranking.
- **Insights layout.** All sets and orders are fixed and do not depend on results.
  - The pinned or suggested question: its comparison, plus a hint naming the missing record
    (task, habit, both, or records on different days). The hint is a count only.
  - "Compare your days": one habit, chosen by the person from a radio list of the ten active
    variables, against all four tasks in battery order. The default is the pinned question's
    habit, otherwise sleep.
  - "Your logs side by side": the four fixed `LIFESTYLE_PAIRS`, always all shown.
  - "How is this calculated?": the method, plus what it does not do ("no significance test, no
    confidence interval, no strength label and no ranking…") and the method version.
- **PDF report.** "Day comparisons" lists the three question pairs and the four log pairs. All
  rows are shown, in a fixed order. When nothing is paired, the report says so.
- **W3 work** (design system preserved: hairline dividers, typographic hierarchy, tokens only, no
  new colours):
  - **Range strip.** Each group's middle half is drawn as a band with a median tick, on a shared
    scale built from View primitives. It repeats the numbers beside it, so it is never the only
    carrier of information. It is exposed to screen readers as one image with a full summary.
  - **Plain wording of the limits.** The fixed disclaimer appears once per group of comparisons,
    with the same-day caveat and what "points" mean. The details stay one tap away, under "Days
    behind this comparison" and "How is this calculated?".
  - **Clearer insufficient state.** It names both groups and their day counts, for example
    "Under 6 h: 0 days · 7 h or more: 18 days", instead of an unlabelled "0 / 18 of 7".
  - **Empty state.** It offers "Add a daily log".
  - **Loading and error.** Both states are covered (error retry is tested).
  - **Picker accessibility.** The picker rows have `accessibilityRole="radio"` and a
    selected/checked state, with targets of at least 44 pt.
  - **No engagement mechanics.** Nothing of that kind is added.
- **Retained, undisplayed.** `analyzeAssociations`, `buildAssociations` and `earlyObservations`
  stay, with their tests, used by no screen. Their removal is P2-11, which is out of scope.
- **Version.** `DAY_COMPARISON_VERSION = 'compare-1.0.0'`. `SCORING_VERSION` stays
  `score-1.6.0` (reason in D-057, flagged for review).

### Files affected

- **New:**
  - `src/core/scoring-engine/day-comparison.ts`
  - `src/features/analytics/{dayComparisons.ts, compareFormat.ts, DayComparisonView.tsx, CompareSections.tsx}`
  - `tests/unit/scoring/day-comparison.test.ts`
  - `tests/unit/analytics/{dayComparisons.test.ts, compareCopy.test.ts}`
  - `tests/helpers/comparisonSource.ts`
  - `docs/validation/phase5-screens/s1/*.png`
- **Changed:**
  - `src/core/scoring-engine/index.ts`
  - `src/app/(tabs)/insights.tsx`
  - `src/features/research/{QuestionSection.tsx, questions.ts}`
  - `src/features/data/hooks.ts` (`useComparisonSource` replaces `useAssociationQuery`)
  - `src/features/report/buildReport.ts`
  - `src/features/analytics/format.ts`
  - `src/features/rhythm/{Observations.tsx, checkin.ts, checkin.test.ts}`
  - `src/i18n/{en.ts, tr.ts}`
  - `tests/screens/{insights.test.tsx, question.test.tsx}`
  - `tests/unit/report/buildReport.test.ts`
  - `tests/unit/analytics/practice-isolation.test.ts`
  - `docs/{SCORING_SPEC.md, DECISIONS.md, KNOWN_ISSUES.md}`
  - `CHANGELOG.md`
  - `PROGRESS.md`
- **Removed:**
  - `src/features/analytics/{AssociationResults.tsx, FindingDetails.tsx, insightRows.ts}`
  - `src/features/rhythm/{DataProgressCard.tsx, observationCopy.ts, observations.test.ts}`
  - `tests/unit/analytics/{insightRows.test.ts, questionReadiness.test.ts, findingSentence.test.ts}`

### Validation

- **`npm run check`:** exit 0 (typecheck, lint with no warnings, Jest, bridge tests, security
  tests).
  - Jest: 71 suites passed (3 skipped); 1,244 tests passed (5 skipped). After S0 it was 72 suites
    and 1,343 tests.
  - **Why the totals fell.** The deleted tests covered the removed displays:
    - `findingSentence.test.ts`: about 190 parameterised sentence cases;
    - `insightRows`, `questionReadiness`, the observation copy and `dataProgress`;
    - the old screen assertions on ρ, q and strength.
  - **What replaces them:**
    - `compareCopy.test.ts` (91 cases): every variable × domain in English and Turkish is
      complete, descriptive and non-causal, and the whole comparison copy holds no test,
      strength or ranking wording;
    - `day-comparison.test.ts` (10) and `dayComparisons.test.ts` (7);
    - the rewritten screen tests: 13 for Insights and 14 for the question card;
    - the report test for fixed rows and fixed order;
    - practice-isolation and archived-field equivalence for the new comparisons.
- **Exact statistics** are checked by hand-computed type-7 values. Low [1..7] gives median 4 and
  quartiles 2.5 and 5.5. High [10..80] gives median 45, quartiles 27.5 and 62.5, and a
  difference of 41.
- **Invariants tested:**
  - nothing on screen or in the report changes order with results;
  - no inferential wording appears in English or Turkish;
  - demo data stays isolated and labelled;
  - practice sessions and archived fields never change a comparison;
  - a rating outside 0–10 is counted as excluded, never compared;
  - zero is a recorded value.

### Screenshots

These are Expo web previews in a 400 × 860 viewport at 2×, under
`docs/validation/phase5-screens/s1/`:
- `01-empty-personal-en.png`: personal mode with no logs. It shows the empty state and the "Add a
  daily log" action.
- `02-demo-insufficient-en.png`: the demo data. It shows the comparison header, the fixed
  disclaimer and the insufficient state.
- `03-habit-picker-en.png`: the habit chooser, open.
- `04`–`07 …SYNTHETIC…`: the ready state, rendered from **synthetic preview data** through a
  temporary route. The route was deleted before the commit and is not in the repository. The
  demo cannot show this state (see the first risk below).

### CI

Commit `5031852` was pushed. No workflow ran: `ci.yml` and `security.yml` trigger only on a push
to `main` and on pull requests, and opening a pull request is not authorised in this scope.
`npm run check` runs the same steps locally (typecheck, Jest, lint, bridge tests, security tests)
and passed.

### Remaining risks and open points for review

1. **The fixed bands rarely fill on realistic data.**
   - **Observed:** with the 60-day demo, no comparison reaches 7 days in both groups. Sleep has
     0 days under 6 h. Stress has 5 / 7. Short video and Stress has 2 / 29.
   - **What people may see:** many could see only insufficient states for a long time.
   - **Not changed here:** the bands, the window and the minimum come from the audit §3.3
     specification. Changing them is a method decision for the reviewer and the owner.
   - **Possible directions, not implemented:**
     - per-variable bands chosen in advance from the scale itself;
     - a longer window;
     - showing the group counts more prominently as progress.
2. **No `SCORING_VERSION` bump.** D-057 explains why. If a bump is preferred, it belongs in P0-4,
   under its migration criteria.
3. **A difference of medians can still be over-read.**
   - **Mitigations:** the fixed disclaimer, the method text and visible group sizes.
   - **Not shown, by design:** intervals. Same-day pairing keeps the temporal-order limitation,
     which is stated on screen.
4. **Untested surfaces:**
   - native rendering of the range strip on iOS and Android, and VoiceOver and TalkBack reading
     of its summary;
   - large Dynamic Type, which was not checked in the web preview.

   These belong to the S4 device kit (P0-1).
5. **The retained engine.** The undisplayed association functions (`analyzeAssociations`,
   `earlyObservations`) are still exported from the `src/core/scoring-engine` barrel, which
   screens import, so they are reachable from the import graph. `buildAssociations`
   (`src/features/analytics/associations.ts`) is imported by no module. Whether either ends up
   in a release bundle has **not** been established: no bundle was inspected. Removal is P2-11
   (out of scope). *(Wording corrected in review round 1; it earlier said "still in the
   bundle".)*

## S2: P0-3 (a), privacy statement correction

### Changes implemented

- **What was wrong (F-08, ARC-1).** `docs/PRIVACY.md:77` said that local delete-all "also
  removes the local key". The code does not.
  - **What the code does.** `wipeAllUserData` deletes every row of the ten user tables in one
    transaction and runs `VACUUM`, and the Profile screen then resets preferences.
  - **What it keeps.** The encrypted database file and the Keychain / Keystore key stay.
  - **The release drafts.** Both release privacy policies, in English and Turkish, also said that
    deletion "removes everything" and that uninstalling "does too". Neither is exact about the
    key.
- **Corrected:**
  - `docs/PRIVACY.md` §6 states what is deleted and what is kept:
    - kept: the encrypted file, its write-ahead log and the key, neither removed nor rotated;
    - anything that remains stays encrypted;
    - on iOS the key may survive uninstall, where without the database file it opens nothing;
    - key removal or rotation belongs to P1-7.
  - `docs/release/privacy-policy.en.md` and `.tr.md`, "Export and deletion": the same facts in
    plain language.
- **In-app copy.** Checked; no change was needed. "Removes every session, log and preference.
  This cannot be undone." makes no claim about the key.
- **Tests:**
  - **F-08 test, `tests/security/storage-key.test.ts`.** The `it.failing` test is replaced by a
    passing test. With an existing key, delete-all neither deletes, replaces nor rotates the key,
    and does not close the database.
  - **New static test, `tests/security/static-invariants.test.ts`.** It fails if any of the three
    privacy texts claims key removal, or stops saying that the key is kept.
- **`docs/SECURITY_AUDIT.md` F-08.** The status line records the resolution.
- **No key, schema or behaviour change.** Destructive key changes are not authorised.

### Files affected

- `docs/PRIVACY.md`
- `docs/release/privacy-policy.en.md`
- `docs/release/privacy-policy.tr.md`
- `docs/SECURITY_AUDIT.md`
- `tests/security/storage-key.test.ts`
- `tests/security/static-invariants.test.ts`
- `CHANGELOG.md`
- `PROGRESS.md`
- `AGENT_BOARD.md`

### Validation

`npm run check` exits 0. Totals are in the checkpoint message.

### Screenshots

None. No interface changed.

### Remaining risks

1. **Unverified platform claims.** The statement that the iOS key may survive uninstall is
   phrased as "may": it has not been verified on a device here. It is added to the S4 device kit.
   The Android Keystore behaviour on uninstall is likewise not device-verified.
2. **Residue on disk.** Remaining encrypted residue in the file and its write-ahead log after
   delete-all is not measured. P1-7 (ARC-10) remains the place for file, WAL / SHM and key
   lifecycle work.
3. **Legal review.** The release privacy policies are still drafts that have not been legally
   reviewed (KNOWN_ISSUES "Release").
4. **AI processing section.** `docs/PRIVACY.md` §7 still gives ρ and q as an example input for
   planned AI wording. The feature is planned and not built, and it is outside P0-3 (a). It is
   noted for the owner, because Insights no longer shows ρ or q. *Resolved in review round 1 (S2-3): §7 is aligned; see below.*

## Review round 1 corrections (S1 and S2)

Independent review of S1 (MINOR REVISION) and S2 (ACCEPT WITH MINOR REVISIONS). Each correction
was committed and pushed on its own.

| # | Correction | Commit | What changed | Tests |
|---|---|---|---|---|
| 5 | Specification consistency | `9ec513a` | Every `SCORING_SPEC §9.9` citation for the comparisons now reads §9.10. `COMPARISON_BANDS` and each band's `low` / `high` edge objects are frozen (`frozenBands`), so nested values cannot be mutated. | `day-comparison.test.ts`: every band and edge is frozen; an assignment leaves the value unchanged. |
| 3 | Privacy wording | `152c591` | `docs/PRIVACY.md` §6 and both release policies separate deleting the app's active records from guaranteed irreversible erasure. They name exported files, OS backups (iCloud / Google) and unmeasured encrypted residue. They state that MindIndex holds no server copy to restore from. They no longer say "cannot be recovered" or imply that uninstalling removes every copy. The key and delete-all behaviour are unchanged. | `static-invariants.test.ts`: no unqualified irrecoverability or "uninstall removes everything" claim; each text names exports, backups, "not a guarantee" and "no server copy"; the existing "key is kept" checks still pass. |
| 4 | Planned AI processing | `152c591` | §7 and its data-inventory row state that no AI-processing feature is authorised or implemented and nothing is sent to any AI provider. The ρ / FDR-q example is replaced by the descriptive values Insights shows. | `static-invariants.test.ts`: §7 says "not authorised and not implemented"; PRIVACY.md has no ρ, FDR or q-value wording. |
| 2 | Numerical presentation | `2b20dcf` | Rounded medians and differences can disagree (0.14 and 0.36 SD show as +1 and +4 points; their difference, 0.22 SD, shows as +2). The statistic is not changed. The Insights caption reads "… calculated before rounding"; the report adds a rounding note. SCORING_SPEC §9.10 records the rule. | `compareCopy.test.ts`: that example, and the EN / TR copy. `buildReport.test.ts`: the note is in the report. |
| 1 | Report consistency | `d09cc76` | Each report row shows per group: days, median and middle half in the outcome's unit (task values say "points"); the completeness counts (days with the result, with the habit, with both, between the groups, outside the allowed range); the signed difference, with its direction in the header; and the method version `compare-1.0.0`. Fixed order, window, units and the non-inferential disclaimer are kept. | `buildReport.test.ts`: a ready row and an insufficient row from a log fixture, fixed order and version, and Turkish. |
| S1-1 | Group availability | `d09cc76` | Bands, window and minimum unchanged. The insufficient hint adds: "This only describes the days you log: there is no need to change a habit to fill a group." | Screen tests read the copy through `t()`. |
| 6 | Validation and reporting | this commit | S1 risk 5 no longer claims the retained engine is "in the bundle" (no bundle was inspected). Local checks and CI are separated below. | — |

### Replacement coverage for the UI tests removed in S1

| Removed test | What replaces it |
|---|---|
| `insightRows.test.ts` (ranking and labels of findings) | `tests/screens/insights.test.tsx` (fixed order, no ρ / q / strength wording, ready and insufficient states); `compareCopy.test.ts` (EN / TR copy has no test, strength or ranking) |
| `questionReadiness.test.ts` | `dayComparisons.test.ts` (`missingInput`: task, habit, both, same day) and the pinned-question screen tests |
| `findingSentence.test.ts` | `compareCopy.test.ts` (every task and log pair, both languages, non-causal, in the outcome's unit) |
| `rhythm/observations.test.ts` (screen copy of early observations) | Early observations are no longer displayed; `earlyObservations` keeps its core tests. |

### Local validation versus CI

- **Local (this container):** `npm run check` exits 0 after every correction: typecheck, Jest
  (71 suites passed, 3 skipped; 1,266 tests passed, 5 skipped at `d09cc76`), lint, the bridge
  tests and the security tests.
- **GitHub CI:** **not run.** `ci.yml` and `security.yml` trigger only on a push to `main` and
  on pull requests, and no pull request is open for `claude/phase5-w1`
  (`actions/runs?branch=claude/phase5-w1` → `total_count: 0`). A local pass is not a CI pass.

### Remaining risks after round 1

1. Ready-state task rows in the report (points with unit) are covered by code review and the
   Insights screen tests, but the report regression test uses a log outcome, because the demo
   and simple fixtures do not fill both task groups.
2. The rounding note explains a disagreement; it does not remove it. Users can still compare
   rounded figures by hand.
3. The privacy wording on Android Keystore and iOS Keychain behaviour after uninstall, and any
   residue in the database file or its write-ahead log, remain unverified (S4 device kit; P1-7).
4. Many insufficient comparisons can still add cognitive load; this is kept for the Phase 7 UI
   audit, with the reviewer's other suggestions.


## S3: P0-4, backup integrity and provenance

Protocol: `docs/PHASE5_P0-4_PROVENANCE.md`, revision 1. Sections 1–4 are frozen and were reviewed;
the implementation and the evaluation are appended as §5. Decision record: D-058.

### Changes implemented

- **Labels.** Every personal session has a provenance (`local`, `restored`, `unknown`) and a
  consistency state (`consistent`, `not_verifiable` with reason `version` or `malformed`,
  `inconsistent` with reason `mismatch`), computed on this device and never read from a file.
- **Migration (schema 8).** It adds three CHECK-constrained columns and a `migration_events`
  table. In one transaction it labels pre-existing rows `unknown` with computed consistency and
  writes one dated event with counts. No historical field is touched: tested, and C1 in every
  dataset. The migration is idempotent, and an interrupted run rolls back.
- **Import.** Any `inconsistent` or malformed session rejects the whole file before anything is
  written. Restore recomputes the labels and refuses before its transaction. Existing data stays
  unchanged, compared field by field (C8). `not_verifiable` sessions are restored and counted in
  the preview.
- **Delete-all** also clears `migration_events`. A test requires every table created by any
  migration to be wiped.
- **Calibration** uses only `consistent` personal records (`score-1.7.0`). Excluded records are
  shown under "Kept, not scored" on Trends and with their reason in day history: raw metric only,
  no score, never called "verified". Consistency-checked restored or earlier records keep their
  provenance label. The migration date is a chart marker on Trends and in the report.
- **`score-1.7.0`.** Added to the equivalence table after confirming that the scoring path is
  unchanged since `d22257d`. No stored version is rewritten. No forced recalibration
  (`baselineFingerprint` is never stored or compared).
- **Owed from round 1.** A ready task-outcome PDF regression test (working-memory row: points,
  middle halves, signed difference of unrounded medians, counts). This closes remaining risk 1 of
  round 1.

### Evaluation (protocol §5.4–5.5)

| Dataset | Result |
|---|---|
| D1 demo, D2 personal, D4 every historical version | Through the migration: nothing flagged, excluded or changed; C1, C2, C3, C9 pass |
| D3 export → parse → restore | 140/140 `restored`/`consistent`; restored rows equal the local rows apart from provenance; nothing changed |
| D5 unknown versions (6 declared) | Exactly the 6 flagged `not_verifiable` and excluded (C4 pass, C1 pass, no reset). **C6, C7, C9 exceeded** |
| D6 altered metrics (5 declared), database | Exactly the 5 flagged `inconsistent`, preserved and excluded (C4, C1 pass, no reset). **C6, C7, C9 exceeded** |
| D6 import | File rejected (`inconsistent_records`) and direct restore rejected; every table unchanged (C8 pass) |

**No blocking defect. Owner-review thresholds exceeded: C6, C7 and C9, in D5 and D6.** Excluding
a few early records rebuilds the frozen reference of their task, so most later scores of that
task move:
- median absolute shift: 1.5–3.5 points; largest: 15.7 points (reaction time, D6);
- days changed: up to 92 % of a task's scored days, and 69 % of composite days;
- one or two days lose their score because calibration completes a day later;
- two or three day comparisons lose readiness.

Under §3.4 the release of P0-4 stops here and the measurements go to the owner.

### Validation

`npm run check` exits 0: 77 suites passed (3 skipped); 1,579 tests (1,574 passed, 5 skipped).
This includes the evaluation, pinned in `docs/validation/p0-4-evaluation.json`. GitHub CI did
not run, because no pull request is open.

### Remaining risks

1. The equality tolerance and the migration were exercised with node:sqlite and V8 only. Hermes
   and SQLCipher on devices are part of S4.
2. Consistency is not authenticity: a fabricated but internally consistent backup is accepted.
3. Import still accepts some malformed device fields, `localHour` values and timestamp shapes
   (F-06 remainder).
4. Excluded records cannot be re-scored in the app, by design. Visible inclusion was not built
   (not authorised).
5. D2 is synthetic. Real histories can differ in how often a record is excluded.

### Review round 2 corrections (checkpoint `43b3b62` reviewed: implementation and evaluation MINOR REVISION)

Full record: protocol §5.6. The r0 evaluation and its JSON are preserved and still pinned.

| | Commit | Result |
|---|---|---|
| I1 demo exemption via direct restore | `c31d235` | Confirmed defect, fixed: restore refuses any record with `isDemo` not `false`; the regression test fails without the fix |
| I2 unknown metric keys | `59ed1ef` | Own deviation from §3.2, fixed: `inconsistent` under a matching scorer, `not_verifiable` under an unsupported version; F-06 closed sets unchanged |
| I3 every excluded record accessible | `6f44e3e` | Own defect, fixed: practice, invalid and future-dated unverified records are listed with provenance and reason; none carries a baseline-relative score |
| I4 F-06 remainder | `16ad260` | Documented as unresolved release risk with downstream effects (SECURITY_AUDIT F-06, KNOWN_ISSUES); characterisation tests; behaviour unchanged |
| E1–E5, frozen-section check | `4da7d07` | r1 evaluation beside r0: engine-precision criteria with one tolerance in points; populated tables for C1/C8; per-record expected state and reason; the "before" emulation equals the actual `49d6ddf` analytics on every dataset; C7 and C9 split readings; SHA-256 pin of sections 1–4 |

**Measured results unchanged** (C6 4/6, C7 and C9 as before, max shift 15.7 points). The engine
already rounds z to 2 decimals and the composite to whole points, so E1 had nothing finer to
measure. No blocking defect; C6, C7 and C9 stay exceeded in D5 and D6. The release stays stopped
pending independent review, the owner's decision and S4 device validation. The migration-impact
disclosure the review proposes is not built: it needs the owner's explicit authorisation.

Validation: `npm run check` exits 0, 79 suites passed (3 skipped); 1,598 tests (1,593 passed, 5
skipped). CI not run (no pull request).

## S3 closure and next authorisation (D-059)

The independent review accepted the round-2 corrections at `6c37b1b` (implementation ACCEPT,
evaluation ACCEPT; round 2 closed). The owner decision is recorded as D-059.
- **Strict consistency eligibility is kept.**
- **C6, C7 and C9 are accepted conditionally.** They stay reported as exceeded. D5/D6 are
  reference-sensitive synthetic stress scenarios, not real-world estimates or proven upper
  bounds, and the 5-point C6 threshold stays provisional.
- **Authorised next:**
  - a minimal migration impact disclosure (specification first:
    `docs/PHASE5_MIGRATION_DISCLOSURE.md`);
  - forward backup compatibility messages;
  - S4 native-device validation;
  - a separate security and dependency hardening package.
- **Release:** production release stays blocked until the disclosure, device verification, the
  relevant security remediation and final approval are complete.


## Migration impact disclosure: authorisation and specification revision 1 (D-060)

The review of specification revision 0 returned MINOR REVISION with corrections M1–M6. The owner
then authorised schema 9 and the disclosure (D-060), and revision 1 was written before any code.
Revision 0 is preserved unchanged below it.

| Correction | Revision 1 change |
|---|---|
| M1 | Event identity via `AUTOINCREMENT` ids and a fixed migration key; an event-time dataset fingerprint and counts; computation as one queued write task; bounded retries; `UPDATE`-only, id-keyed writes |
| M2 | A migration attributed to the current data only when schema 7 → 8 → 9 runs in one transaction; otherwise `undetermined` |
| M3 | The comparison runs the existing rules without the consistency filter: a mechanical effect, not a measurement |
| M4 | Separate engine-value and displayed-value counts, lost and gained scores and comparisons, changed references |
| M5 | Distinct wording for migration retention, restore replacement and exclusion; uncertainty stated |
| M6 | `unsupported_records`, in a separate commit |

Acceptance conditions A1–A26 are listed in spec R1.6.

## Migration impact disclosure: implementation (stages B–E, D-060)

| Stage | Commit | Content |
|---|---|---|
| B | 264f7e1 | Schema 9 `integrity_notices`; attribution (established only for a direct upgrade from below 8); restore replaces notices; delete-all; stale-write guard (`WHERE id = ? AND summary_json IS NULL`) |
| C | 6b6483c | Pure impact computation (`consistencyImpact.ts`); queued summary computation with fingerprint check and three bounded attempts |
| D | 9a5966e | Today banner, `/data-checks`, Trends and Profile entry points, restore marker on Trends and in the report, EN + TR |
| E | 771b6b2 | `unsupported_records` (separate commit) |

**Acceptance (spec R1.6).** Every condition A1–A26 has a deterministic test:
- storage and lifecycle: `tests/unit/storage/integrity-notices.test.ts`;
- computation: `tests/unit/storage/integrity-compute.test.ts`, `tests/unit/analytics/consistency-impact.test.ts`;
- presentation: `tests/screens/integrity-notices.test.tsx`, `tests/screens/restore.test.tsx`;
- forward compatibility: `tests/unit/backup/import-consistency.test.ts`;
- report: `tests/unit/report/buildReport.test.ts`.

A3–A6 reproduce the r1 evidence on the declared D5 set: references recalculated for reaction
time, sustained attention and n-back; 49 task days with a different engine value, 6 task scores
lost, 1 MindIndex score lost, 3 comparisons lost.

**Mutation checks** (each made the tests fail, then was reverted):
- stage B: no id guard; `INSERT OR REPLACE`; no `AUTOINCREMENT`; attribution always established;
- stage C: no attempt cap; no fingerprint check; computation outside the write queue;
- stage D: banner ignores acknowledgement; restore text without the replacement line; demo guard removed;
- stage E: `unsupported_records` reported as `invalid_records` (11 tests failed).

**Unchanged:** frozen P0-4 protocol (hash test passes), D1–D6, C1–C9, r0/r1 pinned outputs,
goldens, strict eligibility, scoring algorithms and tolerances, `SCORING_VERSION`.

**Security tests changed:** three closed-set cases and the F-06 outcome case now expect
`unsupported_records`; all are still rejected before any write (SECURITY_AUDIT F-06 note).

**Implementation notes and departures:** spec R1.7.

**Checks.** `npm run check` after stage E: 83 suites passed (3 skipped); 1,683 tests
(1,678 passed, 5 skipped). CI not run (no PR). No browser or device run of the new screens.

## Disclosure review decision and corrections (D-062)

Independent review of `50d9fa1`: ACCEPT WITH MINOR CORRECTIONS. Harness scoping, security-test
categories, `unsupported_records` scope and the displayed-value definition accepted.

| Correction | Change | Test |
|---|---|---|
| R1 | Fingerprint documented as a non-cryptographic, collision-possible identity check | Documentation only |
| R2 | `otherwiseEligible` counts only excluded records that are selected daily points without the filter (variant and first-session rule applied) | `consistency-impact.test.ts`, "otherwiseEligible follows the scoring selection exactly"; the earlier rule fails it |
| R3 | `newer_version` no longer claims a newer MindIndex (EN, TR) | `restore.test.tsx`, review R3 cases |

Risk-proportionate validation applies from here on (D-062).

## S4: P0-1 device validation, preparation

- **Matrix:** `docs/release/DEVICE_VALIDATION_MATRIX.md`, written before any device run. It covers:
  - timing and interruption (T1–T5);
  - native database and backup (D1–D11);
  - disclosure computation cost (C1–C5);
  - visual appearance (V1–V6);
  - accessibility (A1–A4).
- **Every check is Pending.** No physical device is available to this session, and no device result is reported.
- **Builds.** Android uses the existing preview APK. The iOS `preview` profile is simulator-only, so a physical iPhone needs either a local Xcode Release build or TestFlight. The choice is the owner's.
- **S4 kit.** Synthetic backups (`docs/release/s4-kit/`), generated and checked by `tests/release/s4-kit.test.ts`:
  - small disclosure kit, committed;
  - clean kit, committed;
  - 360-day large kit, generated locally and git-ignored.
- **Finding (Node/V8 reference, not device evidence).** `buildAnalytics` grows faster than linearly: 1.18 s for 360 days, and the disclosure summary takes 2.8 s. This is pre-existing and on the JavaScript thread, and is measured on devices by C1–C5. Any optimisation needs owner authorisation (KNOWN_ISSUES "Performance").

## S4-A (Android only) and the security and dependency assessment (D-063)

- **S4-A instructions.** `docs/release/S4A_ANDROID_S23FE.md`: build, data protection, install, then
  test phases A (real-data upgrade), B (synthetic kit) and C (own data restored), mapped to
  matrix IDs. The build is the owner's step: the keystore is held by EAS, this session has no Expo
  credentials, and the Expo hosts are blocked here. No device result is recorded.
- **Assessment.** `docs/SECURITY_DEPENDENCY_ASSESSMENT.md`:
  - the advisories are unchanged since F-11 (26 moderate, 0 high or critical; none reachable in
    the app as used);
  - the SDK packages are aligned with Expo 58;
  - none of the nine Dependabot PRs should be merged as is;
  - Dependabot alerts are disabled, which is an owner setting;
  - proposed items SEC-1 (F-05, F-06 remainder), SEC-2 (F-03 permissions), DEP-1–3 and SET-1
    await approval.

