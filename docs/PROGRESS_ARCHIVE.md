# Progress archive

History of finished work, newest first, moved unchanged from `PROGRESS.md` on 2026-12-25 (D-076). Search it
when you need the background of a decision. "Next up", "pending" and "waiting" here describe the day they
were written. What is open now is in `PROGRESS.md`.

The section "App simplification" directly below was written before the two lines were joined (D-077). Its
D-068, D-069 and D-070 are D-074, D-075 and D-076 today.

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

## Simplified app, checking tools and separate baselines together (2026-12-22, branch claude/kind-fermat-xcyl0k, PR #18)

- **The owner chose the simplified app** (`claude/phase5-simplify`, D-067) as the base. It is merged into
  this branch. Where both had changed a screen, a text or the backup check, the simplified version won.
- **Kept from this branch:** external tools (D-068, D-070), reliability analysis on synthetic data
  (D-069), review fixes (D-071), separate baselines for Daily and Full runs (D-072), now `score-1.8.0`
  because `score-1.7.0` was already taken.
- **Dropped:** the switch between run lengths in Trends (shown results of longer runs are already
  stated per daily run length) and the rules for experiments that wait for a baseline (test results are
  no longer compared).
- **Habit plans became change markers in Trends** (D-073, owner decision): `src/features/changes`,
  `src/app/change.tsx`, `src/core/experiments`. Same table and schema 9; earlier plans appear as markers.
  Seen in the web preview in English and Turkish, light and dark, with a restored log and sample data.
- Not merged into main. F-S4A-1 to F-S4A-3 still block a release. Nothing was checked on a phone.

**Next up for this branch**
- Owner: decide whether this branch goes into main (PR #18 is a draft).
- Reliability: the count model for the two d′ tasks.
- Run `npm run e2e` on the iOS simulator and an Android emulator.
- Owner: the list "Decisions for the owner" in `docs/release/APP_SIMPLIFICATION.md`.

## Phase 5: limited scope (2026-12-20, branch claude/phase5-w1 from main `49d6ddf`; owner decision D-056)

**Authorised:**
- **W1 steps 1–2:** P0-2 (descriptive Insights), P0-3 (a) (privacy statement), P0-4 (backup
  integrity and provenance) and P0-1 (physical-device verification);
- **W3:** the matching user-experience work;
- **W2 E0:** specifications, as documentation only.

**Not authorised:** W2 E1, research data collection, simulations, passive confirmatory inference,
destructive key changes, merges, GitHub settings changes. Phase 3 stays closed.

**Running report:** `docs/PHASE5_W1_REPORT.md`, with one checkpoint section per stage.

**Stages.**
- S0 setup: done (c6f3fcd, c4078d3).
  - Branch `claude/phase5-w1` from `49d6ddf`.
  - Baseline `npm run check`: 71 suites passed (3 skipped); 1,335 tests passed (5 skipped).
  - Phase 4 documents transferred, documentation only.
  - Phase 3 code exclusion verified.
- S1 P0-2: done (descriptive day comparisons `compare-1.0.0`, D-057, SCORING_SPEC §9.10).
  - ρ, q, strength labels, reportability, ranking, early observations and the progress card
    are gone from Insights and the PDF report.
  - `npm run check`: 71 suites passed (3 skipped); 1,244 tests passed (5 skipped). The count fell
    because the tests of the removed displays were deleted; the report lists what replaces them.
  - Open for review: the bands rarely fill on the demo data; no `SCORING_VERSION` bump.
- S2 P0-3 (a): done.
  - PRIVACY.md §6 and both release privacy policies now say that delete-all keeps the
    encrypted file and the key.
  - F-08's `it.failing` test is replaced by a passing behaviour test and a static
    documentation test.
  - No key change.
- Review round 1 (S1 MINOR REVISION, S2 ACCEPT WITH MINOR REVISIONS): done, each correction pushed
  on its own (9ec513a, 152c591, 2b20dcf, d09cc76, then the report commit). Report rows match
  Insights detail; "calculated before rounding"; deletion is not presented as guaranteed erasure;
  PRIVACY §7 states no AI feature is authorised or built; frozen band edges; §9.10 citations.
  D-057 accepted, `compare-1.0.0` and its bands unchanged. `npm run check`: 71 suites passed
  (3 skipped); 1,266 tests passed (5 skipped). CI not run (no PR).
- S3 P0-4: implemented and evaluated; **stopped at the owner gate** (protocol §3.4).
  - Protocol `docs/PHASE5_P0-4_PROVENANCE.md` revision 1 (sections 1–4 frozen, reviewed). Results
    appended as §5; pinned output `docs/validation/p0-4-evaluation.json`.
  - Steps: consistency check (14f9bef), historical goldens (0deab7f), schema 8 migration (f31dad3),
    import rejection + delete-all (d6b189e), calibration gate + "Kept, not scored" + marker
    (d76f0d7, 1f2eec8), `score-1.7.0` + docs + ready task-outcome PDF test (e541c40), D2 fixture
    and declared D5/D6 sets before the harness (c56736f), evaluation (this checkpoint). D-058.
  - Evaluation: **no blocking defect** (C1, C4, C8 pass everywhere). D1–D4: nothing excluded or
    changed. **Owner thresholds exceeded in D5 and D6: C6, C7, C9** (reference rebuilt by a few
    excluded early records; median shifts 1.5–3.5 points, max 15.7; no calibration reset; 2–3
    comparisons lose readiness). Release of P0-4 stops until the owner decides.
  - `npm run check`: 77 suites passed (3 skipped); 1,579 tests (1,574 passed, 5 skipped). CI not
    run (no PR).
  - Review round 2 (implementation and evaluation MINOR REVISION): I1 c31d235, I2 59ed1ef,
    I3 6f44e3e, I4 16ad260, E1–E5 + frozen-section pin 4da7d07; protocol §5.6. r0 evaluation
    preserved; r1 results identical; the "before" emulation matches the actual 49d6ddf analytics.
    Still no blocking defect; C6, C7, C9 still exceeded. Migration-impact disclosure not built
    (needs owner authorisation).
  - `npm run check` after round 2: 79 suites passed (3 skipped); 1,598 tests (1,593 passed,
    5 skipped). CI not run (no PR).
- S4 P0-1: pending.
- S5 W2 E0: pending.
- S6 final report for independent review: pending.

- **S3 closed (D-059, 2026-12-20):** review round 2 accepted at 6c37b1b (implementation and
  evaluation ACCEPT). Strict eligibility kept; C6/C7/C9 exceedances accepted conditionally and
  still reported as exceeded. Authorised next: migration impact disclosure (spec first), forward
  backup compatibility messages, S4 device validation, a separate security and dependency
  hardening package.
- Migration impact disclosure: spec revision 0 (05ca9fd) reviewed MINOR REVISION (M1–M6).
  **D-060 (owner): schema 9 and the disclosure authorised; no further approval needed inside the
  scope.** Spec revision 1 in `docs/PHASE5_MIGRATION_DISCLOSURE.md` (acceptance A1–A26).
  Stages: A spec (this commit), B schema 9 + lifecycle, C impact computation, D UI + EN/TR,
  E `unsupported_records` (separate commit), F review checkpoint.

- **Phase 5.5 added to the roadmap (D-061, roadmap only):** market validation and commercial
  feasibility, eight work packages, about 45 days. Nothing started; recruitment and
  implementation need separate authorisation. Caveats for the owner are recorded in D-061:
  local-first measurement needs consent, the small sample is imprecise, and S4 and security come
  first.
- Disclosure stage B done (264f7e1): schema 9, attribution, restore, delete-all, stale-write
  guards; tests A8–A11 and A17–A20, with mutation checks. The P0-4 harnesses dump only the
  schema-8 tables; both pinned outputs are unchanged.

- Disclosure stages C (6b6483c), D (9a5966e) and E (771b6b2, `unsupported_records`) done;
  stage F docs at this commit. A1–A26 tested, mutation checks recorded in the W1 report;
  departures in spec R1.7. `npm run check`: 83 suites passed (3 skipped); 1,683 tests
  (1,678 passed, 5 skipped). CI not run. **Waiting for independent review of the disclosure
  before S4.**

- **Disclosure accepted (D-062):** ACCEPT WITH MINOR CORRECTIONS; R1 (fingerprint documented),
  R2 (`otherwiseEligible` aligned with scoring selection), R3 (`newer_version` wording) done.
  Risk-proportionate validation from here on.

- **S4 prepared:** `docs/release/DEVICE_VALIDATION_MATRIX.md` (T, D, C, V, A rows, all Pending),
  synthetic S4 kit (`docs/release/s4-kit/`, `tests/release/s4-kit.test.ts`), `docs/TESTING.md`
  "Device validation (S4)" for results. Finding: `buildAnalytics` cost grows faster than linearly
  (V8 reference only; KNOWN_ISSUES "Performance").

- **D-063 (owner):** S4-A is Android-only on the owner's Galaxy S23 FE; iOS stays Pending (not
  passed); no iOS builds, signing or UI polish now. Instructions: `docs/release/S4A_ANDROID_S23FE.md`
  (build from the branch head, app code checked identical to `a09daa7`, existing EAS keystore; export real data first; never uninstall).
  Kit adds `unsupported-outcome.json`. Security and dependency assessment written
  (`docs/SECURITY_DEPENDENCY_ASSESSMENT.md`): 26 moderate advisories (0 high or critical), none
  reachable in the app as used; Dependabot PRs #1–#9 assessed (none to merge as is); Dependabot
  alerts disabled (owner setting); plan SEC-1, SEC-2, DEP-1–3, SET-1 awaits approval.

- **S4-A finding F-S4A-1 (open; revision 1 from the owner's export):** all four Reaction Time
  sessions on the S23 FE are invalid (3–8 valid trials), under `score-1.6.0` and `score-1.7.0`, so
  it is pre-existing and not a schema-9 regression. Session timing quality is `good` (median 15.6 ms,
  long ratio 0.006–0.007), which refutes revision 0's session-level hypothesis. The cause is
  trial-level `timing_unstable` flags. Code facts: the frame monitor is a JS timer loop; the trial
  check flags one missed vsync at 60 Hz inside the window where the stimulus renders; criteria (a)/(b)
  target delays already in the onset timestamp, while presentation and response-side latency go
  unchecked. Which criterion fires is not established. Accuracy metrics use all trials by design
  (justified, with caveats). No threshold or scoring change. `docs/release/S4A_FINDING_RT_TIMING.md`.

- **F-S4A-1 rev. 2 (D-064):** D1 tool built and validated on synthetic runs (`tests/release/d1/`,
  9 tests, 3 mutations caught). Identifiability: it bounds the onset lag from above and can rule out
  criterion (b), or prove (a) on unanswered trials. It cannot separate timer lateness from onset lag
  and says nothing about presentation. Not yet run on owner data (export not provided). C4 done
  (SCORING_SPEC, `MetricKey` comment). C1 feasibility: no in-app presentation timestamp; native touch
  timestamp is plausible (clock domain to verify). Two rev. 1 claims withdrawn. Acceptance criteria
  AC1–AC6 and plan R0–R3 in finding §8–§9.

- **D-064 provisionally accepted (2026-12-21).** D1 and C4 accepted; C1 feasibility only. AC1–AC5
  revised at review (finding §8; thresholds are provisional engineering tolerances); AC6 accepted.

- **F-S4A-1 R1 done (rev. 2.2, 2026-12-21; finding §10).** D1 on the owner's export: 278 scored
  trials, 0 impossible estimates. Of 159 flagged, criterion (b) excluded on 141 and (a) proven on 22.
  M1: at the ≈ 120 Hz loop (attention, working memory) 2 × median lies below P95. M2: in reaction
  time, long intervals are rare but locked to the onset (46 % flagged against ≈ 5 % expected;
  symbol match 0 of 41). Cause unresolved. Recorded without change: an anticipation (0.42 ms) counted
  as a hit, and a reason order that shows timing before a false-start invalidation. Tool fix: false
  starts get no onset estimate. AC3's flag-rate clause will fail for the current pipeline; R2 still
  decides between false-positive flags (C2 territory) and real timestamp error (R3).

- **F-S4A-1 rev. 2.3 (2026-12-21, D-064 addendum 2).** R1 accepted as diagnostic only.
  - (a) confirmed on 22 of 159 flagged trials, inferred for the rest (§10.1).
  - The monitor interval (≈ 8.7 / ≈ 15.6 ms) is no longer called a refresh rate. The "not stalls"
    claim is withdrawn.
  - F-S4A-2 (anticipation counted as a response on flagged trials) and F-S4A-3 (timing reason put
    first) are recorded as separate issues and not fixed.
  - §8 revision 3 gives complete AC1–AC6 with no threshold changed. Proportions now use exact
    intervals; with the planned sizes, a 5 % tail or false-negative bound can pass only with zero
    events.
  - R2-S (§8.3) adds a minimal check of the attention window and the working-memory letter
    visibility.

- **D-065 (2026-12-21): R2 and R2-S deferred.** No recording equipment or time for now. This is a
  deferral, not a waiver or a pass. F-S4A-1, F-S4A-2 and F-S4A-3 stay open; the criteria (§8 rev. 3,
  still awaiting approval) and the evidence are kept. Timing validation stays a release blocker. No
  threshold or scoring change.

- **Security and dependency hardening plan (D-059 item 6, D-065):** `docs/SECURITY_HARDENING_PLAN.md`
  (review and plan only; nothing changed).
  - No Critical or High finding.
  - Integrity blocker: H-05, the import-contract gaps (SEC-1).
  - New: the security gate is red on `main` because of a gitleaks false positive in
    `tests/native/cipher.c` (H-15).
  - New: the repository is public, with no ignore rule for exports or build outputs (H-10).
  - New: dependency review fails because the dependency graph is off, and alerts, secret scanning
    and push protection are off (H-16, H-17).
  - Android backup excludes the database (config and source; device check pending, H-11).
  - Export reads are not isolated from a concurrent write (H-13, low).
  - npm audit: 24 moderate, 0 high or critical, the same 7 advisories.

- **Phase 5 finalization (2026-12-21, owner authorisation "Phase 5 Finalization & Commercial
  Readiness").** Each item verified against the code first, committed on its own, `npm run check`
  green after each code change (no device run):
  - CI-1 ab4d127: `.gitleaksignore`, one reviewed fingerprint. Confirmed on GitHub: Security run
    50889936941 (manual dispatch, bbbfae0) is green; gitleaks scanned 294 commits and skipped
    exactly that fingerprint. `main` stays red on its weekly run until this branch is merged.
  - REPO-1 7af6f35: ignore rules for exports, APK/AAB/IPA, keystores, `credentials.json`; tested.
  - DEP-1 0998eee: `eslint-config-expo` in `devDependencies`, no version change.
  - DEP-2 2bff020: Dependabot ignores every update of SDK-managed packages.
  - SEC-1 b3fb65e: import and direct restore reject free-text questions, non-ISO instants,
    impossible dates, out-of-range hour/offset and malformed device objects (F-05, F-06 closed).
    Historical forms (retired `activity` id, null device labels) still accepted. Corrected after a
    self-review: b3fb65e also accepted offset timestamps, which no build ever wrote and which text
    ordering would misplace; only UTC `Z` is accepted now.
    Stored rows are not re-validated, rewritten or re-scored.
  - INT-1 daf4652: `exportAll` reads one snapshot inside the write queue.
  - TMP-1 a890d04: stale export/report share files removed at start; iOS picker Inbox copy noted.
  - GPT defect 1, 9c3bdd8: `parseImpactSummary` validates every field.
  - GPT defect 2, 645f6b4: one `addDays` implementation; invalid dates rejected consistently;
    valid dates unchanged (exhaustive 1999–2031 test).
  - Production-unused modules listed in `docs/KNOWN_ISSUES.md`, none deleted.
  - Final `npm run check`: 87 suites passed (3 skipped); 1,753 tests (1,747 passed, 6 skipped).

**Still open (not done, not waived):** R2 and R2-S (deferred, D-065); F-S4A-1, F-S4A-2, F-S4A-3;
physical iOS validation (D-063); remaining Android device checks (matrix D-rows, H-11, H-14,
D11); SEC-2 until the next APK; SET-1 and DEC-1 (owner); DEP-3; major dependency upgrades;
destructive key-management changes; W2 E0 specifications (S5, existing authorisation, docs only);
S6 scope report. Release blockers unchanged: timing validation, native-device verification,
remaining security remediation and final owner approval (D-059, D-060, D-065); iOS (D-063).

**CI coverage on this branch:** the Security workflow only (secret scan, security tests and lint,
npm audit, CodeQL; dependency review is skipped outside pull requests). The CI workflow (typecheck
and full unit tests) runs only on `main` and pull requests, so those results are local.

**Next up:** owner review of the finalization checkpoint. Then, in this order: SET-1 (owner
settings, makes dependency review meaningful); SEC-2, then one new APK that also
contains the finalization changes, and the remaining Android D-rows on that APK (the installed build
predates them); R2/R2-S when equipment allows. Phase 5.5 market work
(desk research and interviews) can be authorised in parallel, since it needs no code.
Production release stays blocked (D-059, D-060); iOS release additionally blocked (D-063).

## Phase 4: comprehensive technical and psychometric audit (2026-12-20, branch claude/sharp-hawking-73lsex, read-only audit, docs only; accepted after review round 3, revision 3 = closure)

This is owner decision D-055. The Phase 3 closure checkpoint is `604b87f` (D-054).
- **Production baseline:** `origin/main` at `49d6ddf`. The PR stack #14–17 stays open and unmerged,
  and is inspected separately.
- **Not allowed:** production code changes, scoring or configuration changes, simulations, new
  statistical methods, confirmation seeds, merges, and GitHub settings or visibility changes.
- **Deliverable:** `docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md`.

**Stages.**
- 0 setup: done.
- 1 psychometrics: done. Findings PSY-1 to PSY-10, in audit §1.
- 2 data quality, capture and analytics: done. Findings DQ-1 to DQ-5, AN-1 to AN-8, the passive
  capture check (§2.2, official docs) and the descriptive alternative (§3.3), in audit §2–3.
- 3 repository and architecture: done. Findings ARC-1 to ARC-10 and the PR stack review (§4.3),
  in audit §4.
- 4 future research: done. Sensitivity bounds (5.A) and randomized within-person design and
  exact feasibility (5.B), in audit §5; calculations in `docs/validation/phase4-calcs/feasibility.*`.
- 5 remediation plan and executive summary: done (audit §6 and the executive summary).
- R1 revision 1: done. Independent review round 1 returned MAJOR REVISION (recorded verbatim in
  `docs/validation/phase4-reviews/`). Targeted corrections in every section; the point-by-point
  response is in audit Appendix B. New exact arithmetic is in `docs/validation/phase4-calcs/revision1.*`.
  New findings: PSY-11 and ARC-11. The binomial validity gate (PSY-3) is withdrawn. Backup integrity
  is promoted to P0-4. Scoring is split into Version A (before the study) and Version B (after the
  study), §6.1.
- R2 revision 2: done. Independent review round 2 returned MINOR REVISION (recorded verbatim in
  `docs/validation/phase4-reviews/round2-review.md`). Four limitations recorded: missingness (§5.B),
  independent entry errors by default (§5.A), unverified backup history kept separate (ARC-1,
  P0-4), independent validation of selected scoring (new P1-V, §6.1). Added the proposed Phase 5
  roadmap (audit §7; summary in `docs/ROADMAP.md`): W1 = the §6 plan, W2 = staged battery expansion
  from four to nine assessments (stages E0–E3, three waves). Response in audit Appendix C. Exact
  arithmetic in `docs/validation/phase4-calcs/revision2.*`.
- R3 revision 3 (closure): done. Independent review round 3 returned ACCEPT WITH MINOR REVISIONS:
  Phase 4 accepted, ready for the owner's Phase 5 decision, no round 4 required (record in
  `docs/validation/phase4-reviews/round3-review.md`, request in `round3-request.md`). The eleven
  corrections are recorded as implementation and qualification requirements (audit Appendix D),
  including:
  - three-state provenance (unknown provenance for pre-existing records), separate from metric
    consistency;
  - the P1-V pre-registration requirements;
  - the E3 hard gate on core P1-V;
  - cross-task transfer markers;
  - the distinctness gate as an interval within (−τ, +τ);
  - a pending schedule state;
  - the product workstream W3 (audit §7.11).

**Resume instruction**
1. Read the stage table in the audit document, and the inspected-files appendix.
2. Inspect `origin/main` as a detached worktree: `git worktree add --detach <dir> origin/main`.
3. Continue with the next pending stage.
4. Commit and push a docs checkpoint after each stage.

**Next up**
- **Phase 4 is closed (accepted). Paused: wait for explicit owner authorisation before starting W1
  implementation.** No production implementation, scoring change, simulation, research data
  collection or merge is authorised.
- **Owner decisions before W1 step 1** (audit Appendix D):
  - a limited Phase 5 implementation scope;
  - descriptive Insights without inferential labels or ranking;
  - correcting the privacy statement now, with destructive key changes deferred to a separately
    reviewed design;
  - the three-state provenance policy and its migration and versioning implications;
  - confirmation that PRs #14–17 stay preserved and unmerged, and that implementation starts from
    the verified `main` baseline.
- **Separately:** the dependency-graph setting. **Later:** one or two SCORING_VERSION bumps,
  visible inclusion of unverified history, F-13, DQ-5, the W2 wave order, and research or telemetry
  consent.
- **When W1 is authorised,** start it from `origin/main` (`49d6ddf`) on a new branch, not on top of
  PRs #14–17.
- PRs #14–17 stay open and unmerged.

## Phase 3 closed (P5); Phase 4 approved by the owner (D-055) (2026-12-20)

**Owner decision D-054.** P5 closes the current Phase 3 route of passive confirmatory inference.
- **Not started, and not to be started under this route:** another revision cycle, Track B, a
  qualification pilot or a confirmation run.
- **Protocol v3 is not approved.** The Track A draft (revision 2, `6ba2223`) is preserved, with a
  status banner, for possible future research after the Phase 4 technical and psychometric audit.

**Preserved.** These are unchanged, with no history rewritten:
- every Phase 1–3.2 artefact, validation result and negative finding, and the decision records
  D-049 to D-054;
- review records:
  - `docs/validation/v3-reviews/`: the round 1 request and review, and the round 2 request; no
    round 2 result is recorded;
  - `docs/validation/phase3-2-reviews/`.

**Branches and PRs.**
- Every local branch is in sync with its remote, apart from local `main`, which is behind
  `origin/main` and has no local commits.
- **PRs #14–17 stay open and unmerged.** They are stacked:
  - #14 → main;
  - #15 → #14;
  - #16 → #15;
  - #17 → #16 (Phase 3.2 report, Track A and these closure records).
- No statistical prototype is wired, and production is unchanged.

**Carried into Phase 4 (technical and psychometric audit):**
- entry-time confirmation (P4);
- the production association analysis's repeated-look limitation (KNOWN_ISSUES);
- the descriptive-only wording for short histories.

**Next up**
- Superseded: the owner approved Phase 4 (D-055). See the Phase 4 section above.

## Statistical engine, Phase 3 Track A: protocol-v3 criteria draft, revision 2 (2026-12-20, branch claude/sharp-hawking-73lsex, desk work only; not approved; route closed under P5, D-054)

This is the owner's decision D-052. It authorises Option A only: one criteria draft, no Track B, no
estimator, no simulation, no pilot, no protocol-v2 change, no production change and no merge.

**Done**
- **Revision 1** (`5dc17f8`). Independent review round 1 returned a major revision. The reviewer
  reproduced revision 1's arithmetic.
- **Revision 2.** `docs/STATISTICAL_VALIDATION_CRITERIA_V3_DRAFT.md` is rewritten. It answers every
  review item in Appendix B. The changes are:
  - **Decision logic.** Safety and adequacy are separated. Two display plans (P365, then P180) are
    tested by fixed-sequence testing. One frozen candidate is evaluated.
  - **Conditional endpoints** use fixed accepted counts m\*_c, which gives a fixed target.
  - **Allocation.** An allocation table gives the actual denominators.
  - **The display procedure.** One display procedure covers domains and looks: BH at α-spending
    increments, total 0.075. Intervals are repeated confidence intervals.
  - **The v2 FDR limit of 0.10 is kept**, with 0.13 only an option that needs owner approval.
  - **New gates:** G6R, G12 and G13.
  - **Looks.** The 90-day look is dropped.
  - **Sealing and compute.** The cost projection runs on development generators only. The run has a
    hard cap, and all overheads are budgeted.
- `docs/validation/v3-criteria-calcs/rev2.py` and its output `rev2.out`.
- D-053.

**Key results** (exact arithmetic or numerical integration; no simulation)
- **Design.** 23 cells and 5,260 trajectories, with looks at 180 and 365 days. K_fail = 192, so
  α_fail = 2.6e-4.
- **Compute.** About 36.1 CPU-hours (central) to 44.9 (pessimistic) with all overheads. This is
  conditional on W-like cost at B = 499.
- **Windows.** For W-like precision, display power at 180 days is about 0.82–0.87 (Pocock-type
  spending), before bootstrap and refusal losses. P180 is marginal, and P365 is the likely outcome.
  The reviewer's 0.761 under revision 1's boundary is reproduced.
- **Indicative pass product** for a method exactly at nominal: about 0.48 for P365 (a partial
  figure).

**Next up**
- Superseded by D-054: the owner selected P5 before any round 2 review result. See "Current
  status" above.
- **Do not start Track B, implement, simulate, run a pilot or change protocol v2 without explicit
  owner approval.** Phase 3.1 remains final and negative.

## Statistical engine, Phase 3.2 (2026-12-20, branch claude/sharp-hawking-73lsex, PR #17, research only; review accepted, ready for owner decision)

This is the owner's decision after PR #16 (D-051).
- **Phase 3.1 is final.** Its negative result is accepted as final under protocol v2, and its
  evidence is preserved.
- **Phase 3.2 is a feasibility study only:** no engine, no simulation, no confirmation, no merge of
  PR #16, no production change.

**Done**
- `docs/STATISTICAL_ENGINE_PHASE3_2_FEASIBILITY.md`: the literature review (DOIs resolved in
  Crossref) and the mathematical comparison of robust estimators. It covers:
  - Huber, GM, S, MM, τ, rank-based and cellwise estimators;
  - inference under autocorrelation plus heteroskedasticity;
  - FDR under dependence;
  - multiplicity-aware validation criteria;
  - a joint refusal-aware evaluation;
  - suitability for 30–365-day windows;
  - costs (forecasts);
  - a recommended direction, and what would change it.
- D-051.

**Key findings** (details and evidence labels in the report)
- **Distributed slips (F3).** The v2 leverage bound misses distributed slips through masking. A
  simplified population calculation gives the same −84% as the pilot. That is a consistency
  check, not a reproduction of the pilot estimator.
- **Identification limit [conjecture].** Without identifying assumptions or auxiliary information,
  uniform correction of slip attenuation for small effects is not guaranteed.
- **The S5 rule [derived].** Consider a complete-null cell whose true family error equals q.
  - The rule fails it with probability 0.027 at R = 200, and 0.023–0.038 for R = 150–5,000.
  - Fail and pass probabilities both tend to about 0.025 as R grows.
  - Under exact binomial power, a per-cell pass at the v1/v2 tolerances needs about 1,500–2,100
    replications.
- **Robust estimators.** S, LTS, MM and τ have high breakdown but unbounded influence in x. Only
  x-weights (GM) bound it, and only under the stated weight conditions. MM is chosen for its
  efficiency, not because it is unique.
- **Recommendation:**
  - fix the common estimand first;
  - Track A, validation criteria with joint gates;
  - Track B, a desk comparison of MM (or τ), GM and x-weighted LS against the common target;
  - a research budget with stopping criteria, and P5 (close Phase 3) as a legitimate outcome;
  - entry-time confirmation of unusual values, for the owner as a separate product decision.

- **Pre-review revisions (owner request).** The report now has:
  - the BH assumptions;
  - the S5 false-fail derivation and the Monte Carlo sample-size formula;
  - conditional coverage versus unconditional non-coverage under refusal (§6.5);
  - MM no longer described as uniquely handling bad leverage;
  - a claim register with evidence labels.
  Opened as a documentation-only PR with base improve/statistical-engine-phase-3-1 (PR #16's
  head). Not merged.
- **Independent review.**
  - The first review asked for major revision. That was addressed in revision 2: BH conditions,
    S5 behaviour over R and in the limit, exact power, FDP, joint gates, the influence-function
    classification, whitening, the common estimand, the narrowed identification claim, labels,
    and budget and stopping criteria.
  - The second review accepted the report with minor revisions, addressed in revision 3:
    - the power-stability claim limited to the checked range;
    - FDP intervals stated to be approximate;
    - the GM weight conditions;
    - the Sarkar (1998) DOI confirmed.

**Next up**
- Owner decision on the feasibility report (PR #17).
- **Do not start Track A or Track B, implement, simulate, change protocol v2 or start confirmation
  without explicit owner approval.** Phase 3.1 remains final and negative.

## Statistical engine, Phase 3.1 (2026-12-20, branch improve/statistical-engine-phase-3-1, stacked on PR #15; pilot complete, negative result, paused for independent review)

This is the owner's Phase 3.1 instruction after the independent review of PR #15. It is one
bounded protocol-v2 development cycle.
- **Protocol v2:** `docs/STATISTICAL_ENGINE_PHASE3_1.md`, committed before any v2 simulation
  (b734021).
- **v1 is preserved unchanged:** its protocol, `multivariable-0.1.0`, the pilot and the seeds.
- **Do not run the original confirmation.** Do not use `p3confirm|…`.

**Done**
- Board claim (e0dab40).
- Protocol v2 (b734021).
- Step 1 (0877c43): `src/core/statistics/calendar-wild.ts`: whitening and its inverse with gaps,
  HC3, partial leverage, and the restricted and unrestricted wild bootstraps. 13 tests against the
  numpy dense reference (`scripts/validation/calendar_wild_reference.py`).
- Step 2 (this commit, SHA in `git log`): `src/core/scoring-engine/multivariable-association-v2.ts`
  ('multivariable-0.2.0'), with:
  - the M1-complete primary sample and the common-sample comparison block;
  - the duplicate-date rule;
  - D-041 entry validity;
  - the leverage refusal;
  - result contract v2.

  22 tests in `tests/unit/scoring/multivariable-v2.test.ts`. `calendar-wild.ts` and the v2 engine
  were added to the isolation allow-lists of the v1 and Phase 2.1 tests. `npm run check`: 1428
  passed, 9 skipped (opt-in runners).

- Step 3:
  - v1 generator output pinned (e0192fd, `multivariable-v2-generator-pin.test.ts`).
  - Generator version 2 and the v2 grid (59018cc).
  - Target calculator `tests/helpers/p3v2Targets.ts`, runner `tests/helpers/p3v2Runner.ts`,
    measures `tests/helpers/p3v2Aggregate.ts`, opt-in entry
    `tests/unit/scoring/multivariable-v2-validation.test.ts`, launcher
    `scripts/validation/p3v2-run.sh` and checkpoint snapshots `scripts/validation/p3v2-snapshot.sh`
    (this commit). Tests: `multivariable-v2-targets`, `multivariable-v2-runner`.

**How to run and resume** (identical parameters, seeds and code on every resume)
- Start or resume a stage: `scripts/validation/p3v2-run.sh <smoke|targets|pilot>` (4 detached
  shards). Checkpoints: `validation-runs/p3v2/<stage>/<stage>-shard<k>of4.jsonl`; manifest
  `<stage>-manifest.json`; pinned code commit `run.json`.
- Progress: `cat validation-runs/p3v2/<stage>/*-progress*.txt`.
- Snapshot checkpoints to git: `scripts/validation/p3v2-snapshot.sh <stage>`.
- After a lost container: check out the branch and run the same `p3v2-run.sh <stage>`. Completed
  jobs are kept, a truncated last line is cut, and only pending jobs run.
- Targets file: `P3V2_AGGREGATE=targets P3V2_OUT=$PWD/validation-runs/p3v2/targets
  P3V2_COMMIT=<run.json commit> P3V2_TARGETS=docs/validation/p3v2-targets.json npx jest
  tests/unit/scoring/multivariable-v2-validation.test.ts -t aggregate`.
- Report: the same command with `P3V2_AGGREGATE=smoke|pilot` and that stage's directory and commit.

- Step 4:
  - Smoke run (102 jobs, code 054f130), with checkpoints committed (d2fe4ce).
  - Resume verified: re-launching ran nothing. Kill and resume verified on a targets shard.
  - Projected pilot: about 19 CPU-hours, about 5 h wall-clock on 4 cores, under the 12 h rule.
  - Targets (570 groups) in `docs/validation/p3v2-targets.json`.
  - Three aggregation defects fixed. Protocol §13 items 1–11.

- Step 5: pilot complete.
  - Run once on `p3v2dev|…` seeds at code c1333048fd84a75cc92669a175199d9050051ba0, from
    2026-12-19 19:12 to 2026-12-20 00:35 UTC. 8,650/8,650 jobs, integrity verified, 21.04 CPU-h.
  - A container restart at about 21:10 UTC stopped the shards. They were resumed at 21:11 with the
    same commit, seeds and shards, and the checkpoints were intact (report §6).
  - Final checkpoint snapshot 0e98497. Generated report and rows ecfb096.
- Step 6: report, D-050, KNOWN_ISSUES and PROGRESS (a032a47). PR #16 opened.

**Final pilot status: negative under the pre-registered rules. No minimum is selected.**
- At minimums 30, 45 and 60, the only fail is S5: BH FDR 0.145 [0.103, 0.200] in the complete-null
  family P-null 365 d, φ 0.3, MCAR.
- S1–S4 hold. The pooled Tier P measures pass (0.049 / 0.048 / 0.944).
- The heteroskedasticity failure is fixed (R-hetero 0.067). There are no spurious findings under
  contamination.
- Three decimal slips attenuate the accepted estimates (−84%, coverage 0.096). No verdict covers
  this, because m < 100.
- **Stop rule:** method development stops. No v3, no confirmation.

- **Report:** `docs/STATISTICAL_INFERENCE_VALIDATION_3_1.md`. The full generated report is
  `validation-runs/p3v2/pilot/pilot-report.md`, with rows in `docs/validation/p3v2-pilot-rows.json`.
- **PR:** https://github.com/ichbinsalii/MindIndex/pull/16 (base improve/statistical-engine-phase-3; open, not merged).

**Next up**
- Independent review and an owner decision on PR #16 (report §7).
- **Do not merge.** Do not run any confirmation (`p3v2confirm|…`, `p3confirm|…`). Do not start a v3
  without a new, explicit owner decision and a new protocol.

## Statistical engine, Phase 3 (2026-12-19, branch improve/statistical-engine-phase-3, stacked on PR #14; paused at Stage C for independent review)

This is the owner's Phase 3 request: an unwired multivariable longitudinal prototype.
- **Specification and protocol:** `docs/STATISTICAL_ENGINE_PHASE3.md`, committed before any
  simulation. §12 lists the changes made before the pilot.
- **Pilot and Stage C report:** `docs/STATISTICAL_INFERENCE_VALIDATION_3.md`.
- **Decision:** D-049.

**Done**
- Stage A code:
  - `src/core/statistics/calendar-gls.ts` and `regression-diagnostics.ts`;
  - `src/core/scoring-engine/multivariable-association.ts` ('multivariable-0.1.0');
  - exports in both index files.
- Stage A tests: `calendar-gls`, `regression-diagnostics`, `multivariable-association`,
  `multivariable-sim`, and the isolation guard extended.
- Simulator `tests/helpers/multivariableSim.ts` and the opt-in runner
  `tests/unit/scoring/multivariable-validation.test.ts`.
- Stage B pilot, run once on `p3dev` seeds at 3a5869e: 6,560 datasets, 11.4 CPU-hours.
  - Rows are in `docs/validation/inference3-pilot-rows.json`.
- **Result under the pre-registered rules: no minimum is selected.**
  - S3 fails at every candidate: R-hetero, null rejection 0.164.
  - Tier P has no failing verdict, and the pooled calibration passes.
  - R-influential: a single entry error often escapes the DFBETAS rule. This is reported
    descriptively, because the protocol gap means refusal-heavy cells cannot fail.
- Stage C report, D-049, KNOWN_ISSUES and the stacked PR (base improve/statistical-inference-2-1).

**Next up**
- Independent review of the Phase 3 PR and an owner decision (report §6):
  - stop;
  - protocol v2 (wild bootstrap, a leverage or plausibility refusal, the unconditional Tier R
    rule) with a new pilot on fresh `p3v2dev|…` seeds;
  - or accept the limits.
- **Do not run confirmation** (`p3confirm|…`), and do not change M1 without that decision.
- If v2 is approved:
  - write the protocol v2 section first and commit it;
  - implement it;
  - pilot it (about 3 hours);
  - only then consider confirmation (about 59 CPU-hours, about 15 hours on 4 cores, report §7).
    The C-a to C-f generators still need writing.

## Statistical engine, Phase 2.1 (2026-12-19, branch improve/statistical-inference-2-1, PR open for independent review, not merged)

This is the bounded follow-up from GPT's review of PR #13. Spec §3.6 holds the protocol, which
was committed before any run. Decision D-048. Results are in
`docs/STATISTICAL_INFERENCE_VALIDATION_2_1.md`, with rows in `docs/validation/inference21-*.json`.

**Built (prototype, no screen uses it)**
- `src/core/statistics/calendar-ar1.ts`: exact GLS with calendar AR(1) errors on gapped days,
  with profile likelihood on a φ grid, and a stationary AR(1) simulator.
- `src/core/scoring-engine/temporal-inference-v2.ts`:
  - C1: the fixed-b calendar HAC, with critical values from a fixed-dates i.i.d. bootstrap.
  - C2: AR(1) GLS with a restricted parametric bootstrap that re-estimates φ.
  - `V2_SELECTED` is frozen; `INFERENCE_V2_VERSION` is 'inference-0.2.0'.
- Tests: `calendar-ar1.test.ts` (7) and `temporal-inference-v2.test.ts` (9, including the
  isolation guard).
- Validation runner: `temporal-inference-v2-validation.test.ts`, opt-in with
  `INFERENCE21_STAGE` (screen, dev or confirm), sharded with `INFERENCE21_SHARD`, and aggregated
  with `INFERENCE21_AGGREGATE`.
- The simulator gained misspecification options (AR(2) noise, t(3) innovations, log-normal
  exposure). Its default output is unchanged.

**Result**
- Screening kept all five settings. Development selected C1 with b = 0.75 and minimum 30, and C2
  with minimum 30.
- On the confirmation run, done once on fresh seeds, **both candidates meet Q1–Q4, with no
  robustness flag.**
- Most primary rates are inconclusive, not passing: 35 of 108 pass. A few point estimates miss a
  target within Monte Carlo error, at worst 0.066 and 0.064 null rejection and 0.870 and 0.860
  90% coverage.
- Power at 120 days, φ ≤ 0.3: C2 0.86, C1 0.61–0.63, ESS benchmark 0.79–0.84.
- The simulation is C2's own model, so it favours C2.

**Unchanged:** production associations, scores, calibration, assessment timing, schema, demo,
`SCORING_VERSION`.

**Next up**
- Independent review of the Phase 2.1 PR. Do not merge or activate before it.
- Only if the review approves: a separately reviewed step for longer windows (prior 3 and 7 days)
  on new seeds, a phone timing check for C2, and wording for any screen use.
- Phase 3 stays pending.

## Statistical engine, Phase 2 (2026-12-19, PR #13, merged into main as 49d6ddf; conditionally approved by GPT as a research prototype with a negative result)

Review conditions applied before merge:
- The documentation now states that the fixed-b table is an empirical approximation.
- The limits of verdicts in cells with few datasets are documented.
- The FDR standard error is documented as a bound, not an estimate.
- The aggregated JSON results are kept.
- Isolation is verified and CI is green.
Neither primary method is approved for production. Follow-up: Phase 2.1, in a separate PR.

Follows GPT's review of PR #12. Spec §3 (pre-registered protocol), decision D-047, results in
`docs/STATISTICAL_INFERENCE_VALIDATION.md`.

**Built (prototype, no screen uses it)**
- `src/core/statistics/dependent.ts`:
  - calendar Bartlett HAC;
  - fixed-b p-values from a simulated table (`fixed-b-table.ts`; generator
    `FIXED_B_GENERATE=1 npx jest tests/unit/statistics/fixed-b-generate.test.ts`, about 40 s);
  - calendar moving-block bootstrap;
  - shift test, calendar autocorrelation, effective sample size.
- `src/core/scoring-engine/temporal-inference.ts`: `inferAssociation` runs every method. Each
  returns a result or a typed `insufficient_for_inference` reason. `INFERENCE_PARAMETERS` is
  frozen; `INFERENCE_VERSION` is 'inference-0.1.0'.
- Tests:
  - `tests/unit/statistics/dependent.test.ts` (24): hand-computed HAC, gaps, PSD, table monotone,
    bootstrap determinism and gap keeping, shift test, ESS.
  - `tests/unit/scoring/temporal-inference.test.ts` (11): refusals, intervals against p, seeds, a
    small calibration check on `ci|` seeds, isolation.
- Validation runner: `tests/unit/scoring/temporal-inference-validation.test.ts`, opt-in with
  `INFERENCE_VALIDATION=dev|val`, sharded. The aggregate step applies the selection rules in code.

**Process**
1. Protocol committed before any run (e8e2fb8).
2. Development run on `dev|` seeds: no candidate met every target. The fallbacks gave fixedB 0.5,
   blockConstant 3 and minimum 60 pairs, frozen in b787132.
3. Validation run, once, on `val|` seeds.

**Result**
- Neither primary method meets the reviewer's targets in the primary regime. 7 of 144 cells fail
  for each method, mainly at φ = 0.6, with null rejection 0.09–0.11 and 90% coverage 0.83–0.85.
- Fixed-b roughly halves the excess rejection of the independence approximation. The shift test
  and the ESS correction have no failing cell, but they give no interval and have less power.
- A minimum of 60 pairs refuses every 30- and 60-day history.
- Production's same-day p-values reject a true null up to 19.5% of the time at φ = 0.6, for
  series with at least 60 pairs.
- One reporting correction was made after the run, in aggregation only (same-day coverage when
  β > 0); it is documented in the results.

**Unchanged:** production associations, scores, calibration, assessment timing, schema, demo,
`SCORING_VERSION`.

**Next up**
- GPT review of the Phase 2 PR. Any new method version (finite-sample fixed-b tables at the
  actual n, prewhitening, studentized bootstrap, shift test as a primary test) needs review first
  and fresh `confirm|` seeds.
- Phase 3 stays a proposal.

## Statistical engine, Phase 1 (2026-12-19, PR #12, merged into main as 97476de after GPT review fixes)

**Review fixes (GPT review of ea1b29f)**
- The previous-day window is the primary analysis (`role: 'primary'`); 3 and 7 days are
  supplementary. All three keep strict completeness.
- The vacuous property (`formed >= 0`) is replaced by a comparison of the whole pair set against
  an independently written reference, with count guards. An isolation test keeps every screen,
  feature and service from importing the prototype.
- The spec no longer claims that the tests are positively dependent or that PRDS holds. BY is
  described as needing valid marginal p-values; it cannot fix miscalibration.
- Phase 3 timing: same-day stress is a sensitivity covariate, post-exposure sleep stays out of
  the primary model, covariate timing is set per window, and no direct or total effect is claimed.
- References now carry DOIs checked on Crossref. The Pyper & Peterman erratum (10.1139/f98-201)
  is added, no VanderWeele correction was found, and the context-specific block-length rates of
  Hall et al. are recorded.
- Phase 2 goes in a separate PR.

The owner approved strengthening the exploratory statistics. Spec: `docs/STATISTICAL_ENGINE_SPEC.md`
(maths, review of §9.2, Phase 1 spec, Phase 2/3 proposals, plan, references). Decision D-046.

**Built (prototype, no screen uses it)**
- `src/core/scoring-engine/temporal-associations.ts` pairs task performance on day d with
  short-form video on d − 1, and with the mean over the prior 3 and prior 7 days.
  - Alignment is by calendar day; a window counts only when every day in it is recorded.
  - Rows after today are ignored.
  - The 12 tests are a fixed family: BH q with untested members counted as p = 1, plus BY q.
  - Typed insufficient states; calendar lag-1 autocorrelation diagnostics.
- `benjaminiYekutieli` was added to `src/core/statistics` (additive).
- Tests: `tests/unit/scoring/temporal-associations.test.ts` (18; fast-check with a fixed seed) and
  BY tests. `tests/helpers/temporalSim.ts` is a reproducible AR(1) generator.
- Opt-in calibration report: `TEMPORAL_SIM=1 npx jest tests/unit/scoring/temporal-sim-report.test.ts`.

**Unchanged:** production associations (§9.2), scores, calibration, assessment timing, schema,
demo coefficients, `SCORING_VERSION`.

**Findings**
- The independence t approximation holds the 5% level when days are independent.
- With AR(1) φ = 0.5 it rejects a true null 10–13% of the time (previous day) and about 20% (7 days).
  That holds for production §9.2 too, which uses the same p-values (KNOWN_ISSUES).
- A 7-day window is rarely complete at realistic missingness: 0.75⁷ ≈ 13% at 25% missing days.
- On the shipped demo seed: previous-day ρ is negative for all four domains, but nothing passes BH.
  The 7-day window is untestable there (7 complete windows).

**Next up** (done: see Phase 2 above)
- Phase 2 in a separate PR (improve/statistical-inference).

## Demo practice property test fixed (2026-12-19, PR #11). Demo consistency task closed.

The CI run for the docs-only PR #11 failed on `generateDemo.test.ts` ("leaves practice almost no
room…"). The test was flaky; the demo data, generator and scoring were fine. Only tests changed;
the generator, scoring, thresholds and schema were not touched.

- Cause 1, too few observations: fast-check drew new seeds on every run. Seed 1321811241 (CI) and
  4 of 2,000 swept seeds have fewer than 5 assessed days in one window. The helper returned NaN,
  and NaN failed the assertion as if practice were too large.
- Cause 2, the seed above 0.1 SD: seed 3991176 misses days 2–11, so only 10 batteries are done
  when the reference window starts. The n-back practice curve (τ 6) is still rising, and the gap
  between the windows is 0.132 SD (symbol match 0.125; bounds 0.29 and 0.29). That is what the model implies, not a bug. The practice gap is
  bounded by (gain − practice on the first assessed reference day) / sd, which falls as
  e^(−n/τ). Missingness is independent of the experiment, so n can be small for some seeds, and
  "below 0.1 SD for every seed" cannot hold. The 0.1 SD threshold was not raised.
- Tests now (`tests/unit/demo/generateDemo.test.ts`, `tests/helpers/demoMetrics.ts`):
  - `practiceWindowCheck` returns `insufficient` (with window sizes) or `ok` with the
    contribution and the bound, so too few observations is a status of its own.
  - A property over 40 seeds checks 0 ≤ gap ≤ bound on comparable seeds, checks that insufficient
    seeds really have fewer than 5 days, and needs at least 90% comparable seeds.
  - The shipped seed stays below 0.1 SD on all four tasks.
  - A fixed list of seeds 1–200 needs ≥ 196 comparable and ≥ 98% of them below 0.1 SD
    (measured: 200 and 200).
  - Seeds 3745687 (insufficient) and 3991176 (above 0.1 SD, inside the bound) are pinned.
  - Every fast-check property in that file uses seed 20261219 (`fc.configureGlobal`), so CI draws
    the same cases on every run.
  - Mutation checks: shrinking the bound to 0.2× fails three tests; dropping the insufficient
    guard fails the pinned seed.
- npm run check: 1,279 Jest passed (1 skipped), 14 bridge, 48 security; typecheck and lint clean.

## Demo dataset redesign (2026-12-18/19, PR #10, approved by GPT, merged into main as 602e3cd)

CI was green on the merge commit. Before the merge, Secret scanning failed on every pull request
(including Dependabot ones): gitleaks-action got a 403 when it listed PR commits. The job now has
`pull-requests: read` (2e83b1d, `.github/workflows/security.yml`). The repo scanner step never failed.

The owner asked for this after Claude's audit, which GPT reviewed. GPT then reviewed 86bfb99; the
architecture and the original seed were accepted with five fixes, now built (round 2). GPT approved round 2
and the PR was merged. Decisions: D-044, D-045. No change to scoring, thresholds, interpretation rules,
assessment timing or the schema.

**Built**
- `generateDemo(today, days = 60, { seed, nowUtc, utcOffsetMin, forceAdherence })` simulates each
  day in clock order. Night: sleep follows the previous evening's stress and short-form video.
  Morning, before the battery: fatigue (from that sleep and yesterday's stress) and a shared
  latent state (sleep, yesterday's stress, morning fatigue, yesterday's short-form video), then the
  task results. Rest of the day: adherence, work, today's stress, short-form video (cut by
  adherence), screen time (always ≥ short-form video). Evening: ratings. Then missingness.
  Today's behaviour reaches the tasks only through the next night and morning (round 2; before,
  the morning state used same-day video and stress). Nothing is changed after generation.
  Separate seeded streams per component, drawn every day, so a skipped day does not shift later
  values. `forceAdherence` (validation only) gives counterfactual runs with identical draws.
- Practice: gain × (1 − e^(−n/τ)) over completed batteries (τ 3–6). The finished 14-day experiment
  runs from day −20 to day −7. Its 14-day reference comes first, as `planExperiment` would choose
  (startsNow).
- Adherence: Markov chain over yes/partly/no. It sets the share of habitual short-form video kept
  (yes 15–40%, partly 45–75%, no 85–110%; 60–100% after the experiment). 40% of the cut time moves
  to other screen use. Check-ins are reported on 92% of logged days and 50% of unlogged days, and
  always match what the simulated person did.
- Missingness: separate two-state chains for assessments (12%/40%) and logs (10%/45%). Fields are
  left empty at 3–10% on logged days. Days can have only a log or only tasks.
- Timestamps: real task durations (67–115 s ± 8%) run in sequence. Device offset and local
  date/hour agree. Symbol match carries its 45 s limit. Nothing is later than now.
- Storage (round 2, D-045): every write goes through `serializeWrite`
  (`src/services/database/writeQueue.ts`), a FIFO queue on the shared connection. This covers
  repository writes, `replaceDemoData`, `restoreFromExport` (its demo-id check is inside the same
  queued task) and `wipeAllUserData`. Before, `withTransactionAsync` absorbed any write issued
  meanwhile, and two overlapping transactions failed with a nested BEGIN. The new concurrency tests
  failed on 86bfb99 and pass now. `withExclusiveTransactionAsync` was not used: it throws on web,
  and its second native connection never receives the SQLCipher key or `foreign_keys` pragma.
- `replaceDemoData` reseeds in one queued transaction. It refuses records that are not demo, and
  session or experiment ids that a personal row already uses (tested separately). Logs are written
  whole: retired fields and historical ratings stay null.
- Tests: `tests/unit/demo/` (fast-check properties for determinism, bounds, timestamps, causal
  order via counterfactual adherence, experiment coherence, practice, missingness, correlations,
  isolation; real-SQL reseed, rollback, collisions and concurrent writes) and
  `tests/unit/storage/writeQueue.test.ts`. Round 2 removed vacuous passes: each loop asserts a
  minimum count, correlations must exist for all 45 log pairs, both experiment windows need at least
  5 observations, and practice contribution returns NaN (a failure) on fewer than 5 assessed days.
  A mutation check (same-day video put back into the morning state) makes the temporal test fail.
  The score-1.5.0 pin still uses the frozen old generator (`tests/helpers/legacyDemoFixture.ts`),
  and its hash is unchanged.

**Assumptions (fictional, not evidence).** Morning state = 0.30·sleep(z) − 0.22·yesterday's stress −
0.15·morning fatigue − 0.12·yesterday's short-video h + 0.85·noise. Task loadings are 0.45–0.60, and
the rest is task-specific noise. Every rating has its own noise (SD 1.3–1.6 points). Round 2 moved
time indices only; no coefficient or seed changed. Seed 20261214 is the one used since the first
demo.

**Validation (seed 20261214, today 2026-12-18; the same harness through the app pipeline)**

| Measure | Before (dec07e9) | Round 1 (86bfb99) | Round 2 |
|---|---|---|---|
| Days / with tasks / with log | 42 / 39 / 34 | 60 / 46 / 49 | 60 / 46 / 49 |
| Log-only / tasks-only days | 0 / 5 | 12 / 9 | 12 / 9 |
| Largest log-log abs(ρ) | 1.00 (sleep–energy) | 0.66 | 0.54 (sleep quality–sleep h) |
| Sleep ~ reaction (detrended ρ, q) | 0.57, 0.023 | 0.23, 0.53 | 0.47, 0.19 |
| Energy ~ reaction (same) | 0.57 (copy of sleep) | 0.10 | 0.16 |
| Reportable findings | 7 | 1 | 0 |
| Experiment Δ composite z (p) | +0.76 (0.009) | −0.23 (0.34) | +0.03 (0.88) |
| Practice share of ref→exp Δ (SD) | 0.40–0.60 (all of it) | 0.001–0.022 | 0.001–0.022 |
| Short video median ref → exp | 78 → 28 (pasted cut) | 75 → 45 | 75 → 53 |
| Reported adherence yes/partly/no | 11/2/1 (scripted) | 2/5/3 | 2/5/3 |

Sweep over seeds 1–200 (`DEMO_REPORT_SEEDS=200`), round 2, medians [5th–95th]:
- Experiment Δz 0.09 [−0.71, 0.79]: improved in 57%, p < 0.05 in 8%, insufficient in 0%.
- Simulated effect of full vs no adherence (counterfactual, from the next morning): 0.10 SD
  [0.08, 0.12]. The demo can show at most this; with about 12 days per window it is usually
  not detectable.
- Practice share 0.02 SD [0.01, 0.03].
- Days fully adhered 64% [29%, 86%]. Short video cut by 42 min [25, 62].
- Largest log-log abs(ρ) 0.57 [0.44, 0.72]. Reportable findings 1 [0, 8].
- Missing days 15% in each stream.
- Old model on the same sweep: improved in 78%, p < 0.05 in 24%.

npm run check (round 2): 1,275 Jest passed (1 skipped: the opt-in seed sweep), 14 bridge,
48 security; typecheck and lint clean.

**Remaining limitations** (also in KNOWN_ISSUES):
- No weekday, time-of-day or break effects; no trial-level data.
- With the fixed seed, adherence is low (2 of 14 days fully kept).
- The practice bound is correct but loose (about 2.5× the shipped gap). A 0.5× bound still
  passes, so the bound test catches only large practice leaks. In about 0.25% of seeds, practice
  alone separates the windows by more than 0.1 SD. The property tests use one fixed fast-check
  seed, so CI no longer looks at new random cases.
- The offset is fixed when the demo is switched on.
- Reads are not queued: a read during a transaction sees its uncommitted rows. A queued task
  must not call another queued function. Writes made outside `src/services/database` would
  bypass the queue (none today).
- The write queue is tested with node:sqlite, not with expo-sqlite on a device or web.
  **Pending release-validation task** (owner-approved, 2026-12-19): run the native Expo SQLite
  check in the release checklist (docs/release/STORE_LISTING.md) on iOS, Android and web.

## First Android preview APK (2026-12-18)

- Expo project linked (`@ichbinsali/mindindex`, owner's personal account). EAS keeps the Android
  keystore. `eas build -p android --profile preview` produced the first APK (versionCode 1) for the
  owner's Samsung S23 FE. Next: owner installs it and uses it daily; record device findings
  (timing, SQLCipher, reminders, haptics, TalkBack) in KNOWN_ISSUES.

## Review fixes agreed with Codex (2026-12-18, branch improve/review-fixes)

- The owner asked Claude and Codex to review the app and build the agreed fixes without asking.
  Codex reviewed read-only. Claude built the fixes. No scoring, persistence or visual-direction changes.
- ✅ Compare keeps the inspected day when either measure changes; a new range starts again.
  Drag haptics rest 120 ms between steps (arrows always confirm). Arrow steps announce the date
  and both values for screen readers.
- ✅ Trends: future-dated sessions are not counted in the range count. "All" is bounded to the
  series limit, so an ancient log cannot break the task charts. The log chart uses the same calendar.
- ✅ Finding sentences are built in one place (`format.ts`) for Insights, the pinned question and
  the PDF. The PDF no longer prints retired log fields as raw keys. Positive q values below 0.0005
  read "< 0.001". Turkish positive/negative logged findings are now parallel.
- ✅ A suggested question is no longer announced as selected. "Choose" is disabled while a save is
  pending (`Row` gained `disabled`). A failed background refresh keeps the records on Today and
  Trends with a neutral "could not refresh" notice and a retry button.
- ✅ Chart release timers are cancelled on a new touch and on unmount.
- npm run check: 1,236 Jest, 14 bridge, 48 security. Web preview (TR, 390 px) checked layout only;
  demo data did not load in the fresh web profile, so behaviour is verified by component tests.
- Owner decision, not built: should future-dated sessions (wrong device clock) be excluded from
  the baseline? That changes scoring (version bump, chart marker), so it waits (KNOWN_ISSUES).
- Device checks still pending: haptic feel, VoiceOver announcements, Android.

## Repository moved out of iCloud (2026-12-18)

- The repo now lives at `~/Developer/MINDEX`. Do not work in `~/Desktop/MINDEX` any more.
- Why: iCloud Drive was full (about 4 KB free) and its sync had stalled. About 160 `.git` files and
  113 source files existed only in the cloud, so `git status` and `git fetch` hung there.
- Built from Codex's healthy clone. All 13 local branches came across with the same commits.
  Every readable file in the Desktop copy matched. `npm ci` and `npm run check` pass here
  (1,053 Jest, 14 bridge, 48 security).
- `origin` points at GitHub. main is 4 commits ahead of the last known `origin/main` (dff84e2), not pushed.
- Codex's bridge path in `~/.codex/config.toml` now points here (backup: `config.toml.bak-2026-12-18`).
  Restart Codex so the MCP server reloads.
- The Desktop folder is kept untouched as a fallback until iCloud catches up. The owner decides
  when to delete it. Its `stash@{0}` (an old, superseded a11y pass) stays there only.

## Main integration (2026-12-18)

- Fast-forwarded the Xcode clone from 691cf53 through df3f8ff and a311a5c. This includes
  the motion, daily follow-up, paired charts and findings changes. Verified the final chart
  selectors in the iPhone 18 Pro simulator. The 1,053 Jest, 14 bridge and 48 security tests passed.
- The Desktop checkout has the source changes but its Git metadata is read-only in this session.
  Keep any unrelated local edits when syncing. Next checks remain hardware and Android.

## Paired charts and findings (2026-12-18)

- Trends → Compare aligns four log fields with the four task series. Inspect the same day
  from either graph or use the date arrows. Missing values stay empty. The count describes
  displayed records only, separate from the scoring engine's association eligibility checks.
- Insights shows reportable findings and limitations first. Each finding (including a pinned
  question) reveals its own statistics. Pending comparisons stay collapsed. Refined Turkish
  phrasing for sleep duration and task results. No scoring or persistence changes.
- Xcode Release on iPhone 18 Pro, iOS 27.2 (Turkish). Verified launch, personal data,
  dragging to a missing day and opening/closing statistics in demo. The first pass had
  too many controls above the charts. Moved metric selectors into chart headings.
- npm run check passed in the Xcode working copy (1,053 Jest, 14 bridge, 48 security).
  Desktop .git remains read-only. Changes copied to Desktop and committed in the Xcode clone.
- Next checks: physical feedback, VoiceOver, large type and Android.

## Motion, daily follow-up and simulator review (2026-12-17)

- iPhone 18 Pro, iOS 27.2, Turkish demo before edits. Observed Today text scrolling
  behind the clock and a question embedded in a comparison sentence. The safe inset now
  sits outside the scroll view. Comparison copy uses compact nouns in both locales.
- Added reduced-motion-aware feedback, full-row switches, direct demo exit, daily draft
  protection, question-specific field links, a conditional date after the first usable pair,
  prior-week and returning-user cues and a finished-experiment entry with next steps.
  Repeat previews a template and validated duration only. No automatic enrolment or notification.
- Local clone of 691cf53 with the same changed sources and locked dependencies passed
  npm run check (1,050 Jest, 14 bridge, 48 security). The Desktop checkout's .git was
  read-only. The changes are present there, with a separate local commit in the test clone.
- Next check on iOS: reload this checkout with Metro, scroll Today, toggle demo from
  the row and inspect the log, cancel a swipe with an edit, check Reduce Motion, and
  review a completed experiment. The simulator was disconnected and this session could
  not bind a local port. Widget, Watch, scoring and notification scheduling are unchanged.

## Security audit (2026-12-16, branch security/audit, not merged)

- 🟡 Audit docs: `SECURITY.md`, `docs/THREAT_MODEL.md`, `docs/SECURITY_AUDIT.md`. No `src/**` changes.
- ✅ Negative security tests (`tests/security/`, synthetic data), secret scanner, lint security
  rules, CI hardening (`ci.yml`), `security.yml` (npm audit gate, gitleaks, CodeQL when public),
  Dependabot. `npm run check` green locally; workflows not yet run on GitHub.
- ✅ Owner approved the tooling fixes: bridge input validation + prompt on stdin (F-01, S-01),
  no npm scripts under allow_edits and exact check rules (F-02), applier path containment with
  `--allow-protected` (F-07). Regression tests in `tests/security/`.
- 🛑 Remaining plan (SECURITY_AUDIT.md §9, items 4–10, incl. `app.json` and `src/**`) awaits
  owner approval. S-02 (git `--output`) still open.

## Visual quieting (2026-12-16)

- ✅ Owner: daily log lines not premium. Scrubber is a 10 pt surfaceAlt capsule with accent fill,
  24 pt white thumb ringed in accent, 4 pt pips; duration ranges thin hour pips to ≤ 12 (every 2 h);
  32 pt clear button with hitSlop to 44; touch band overlaps labels by 8 pt; focus ring on the
  capsule. Log divider replaced by space. Checked on web (light); not yet on the simulator
  (demo mode is on there and hides the log).
- ✅ Owner: too many dots and lines felt cheap. Scrubber pips 4 px and hidden under the fill,
  thin 4 px fill; CalibrationTally is one thin bar; IndexScale 41 ticks → baseline + 3 ticks;
  `Section` divider now defaults to off (whitespace separates sections); tab underline removed;
  Today's divider under the header removed. Checked on simulator (Today demo, Profile) and web
  (Today personal, slider). Row hairlines inside lists are kept.

## Colour redesign — Slice 1 (2026-12-16)

- 🟡 Semantic palettes, explicit control states, focus treatment, neutral
  informational labels, demo labels and destructive confirmation styling.
- 🟡 Assessment colours isolated from shared UI tokens. Contrast and stimulus
  regression tests added. No scoring, timing or assessment geometry changes.
- Verify with `npm run check`, lint and light/dark visual checks before marking
  complete. Check native switch tinting and keyboard focus separately.
- Next up for colour work: slice 2 in docs/COLOR_PLAN.md. Wire charts and
  marker shapes, index scale, calibration and feature screens, then regenerate
  brand assets and update PDF colours.

## Guide switch, duration limits, 2-back counts (2026-12-16, branch ui/guide-and-limits)

- D-041 duration limits, D-042 2-back counts after the run (no scored feedback), D-043 Insights ·
  Guide switch plus links from Assess and Result. Owner sees it on the simulator before main.

## Daily edition — direction A (2026-12-16, branch ui/daily-edition)

- Owner chose direction A from the design canvas. Ledger log with HourRuler, Today log line,
  check-in removed (D-040). Not merged to main: owner sees it first in Turkish on the simulator.

## Daily log redesign — Slice 4 (2026-12-16)

- 🟡 Today uses the eight daily fields to choose between the outlined log prompt and an edit
  row. Zero counts. Check-in ratings alone leave the prompt available. Demo, loading and
  query errors suppress both actions.
- 🟡 Completion time comes from the first complete daily/full battery for the displayed date,
  using its final task's recorded local offset. Existing analytics and scoring gates are unchanged.
- 🟡 Added predicate, completion-time and Today screen tests. Verify with `npm run check`
  and Expo web before marking complete.
- Next redesign slice: History, Week, PDF, demo and guide links (docs/LOG_REDESIGN_PLAN.md).

Status legend: ✅ implemented & verified · 🟡 implemented, not verified · 🧪 experimental ·
🔑 needs external credentials · 🔬 needs scientific validation · 🛑 needs owner authorization · ⬜ not started

## Environment (inspected 2026-12-14)

- macOS, Node 26.15, npm 11.21. No Xcode (Command Line Tools only), no iOS Simulator, no Android SDK,
  no `gh`, no watchman.
- Consequence: visual verification is done with Expo **web** in the built-in browser (mobile
  viewport). Native-only behaviour (SQLCipher, SecureStore, haptics, backgrounding, device timing)
  is 🟡 until a development build runs on a device/simulator.

## Milestone 0 — Foundation ✅
- ✅ Expo SDK 58, Expo Router (`src/app`), strict TS, `@/` alias, Jest (jest-expo)
- ✅ AGENTS.md, README, docs/* (directive, product spec, architecture, roadmap, science, scoring spec,
  privacy, security, testing, decisions, known issues, research protocol), CHANGELOG, .env.example
- ✅ Design tokens (dark + light), typography, primitives, charts
- ✅ GitHub Actions CI (typecheck + tests) — `.github/workflows/ci.yml`, not yet run on GitHub (no remote)
- ⬜ ESLint config

## Milestone 1 — Product shell ✅ (web-verified)
- ✅ Onboarding (7 steps), tabs, Today, Assess, Trends, Insights, Profile, About, light/dark
- ✅ Demo data clearly labelled and isolated (`is_demo`)

## Milestone 2 — Assessment engine ✅ logic / 🟡 device timing
- ✅ 4 task modules (seeded plans, practice, classification) — unit-tested
- ✅ Framework-free TaskRunner with fake-clock tests; frame-interval timing report
- ✅ Scoring engine + statistics (169 tests), SCORING_SPEC.md
- 🟡 On-device timing behaviour

## Milestone 3 — Local-first slice 🟡
- ✅ SQLite schema + migrations, repositories, export, delete-all, recalibration events
- ✅ Baseline calibration status reflects data; no score before baseline
- 🟡 SQLCipher encryption, persistence across restart on device

## Milestone 4 — Advanced analytics ✅ (web-verified) / 🟡 reminders on device
- ✅ Longitudinal trends, data-sufficiency rules, lifestyle associations, quality states (M1–3)
- ✅ Personal experiments: `src/core/experiments` (tested), schema v2, list / new / detail screens,
  Today + Insights entry points, demo sample. Web-verified: create → reference phase → stop.
- ✅ Turkish (`src/i18n/tr.ts`) + runtime language setting; web-verified switching both ways.
- 🟡 Daily reminder (expo-notifications): code + permission flow; needs a device to verify.
- ✅ Time-of-day context marker (`timeOfDayContext`, tested); score-1.1.0.

## Verification evidence
- `npm run check`: typecheck clean, 212 tests passing (2026-12-14).
- Web E2E (2026-12-14): full daily battery ran to the result screen; unscored reasons shown per
  task. Found and fixed: responses never registered for real pointer input on web (D-015), onset
  race produced false starts (D-016). Verified after fix: real click and pointer events record
  responses with plausible RTs; single-task runs reach the result screen.
- Demo mode verified on Today / Trends / Insights (2 associations shown, labelled) in dark and light.
- Not yet shown on web: a *scored* run. The browser pane throttles frames, so most trials become
  `timing_unstable` and runs are correctly marked unscored. Needs a device or a foreground tab.

## Session 2026-12-15 — Phase A, first slice (Claude Code with Codex)

Plan: docs/GLOBAL_STRATEGY.md §8 (owner approved 2026-12-15). Split agreed with Codex.
- ✅ Restore from a file (Claude): `src/features/backup/parseExport.ts` (pure validation),
  `src/services/database/restore.ts` (one transaction, replace-all), `/restore` screen and Profile
  row, D-033. Tests: real-SQL round trip, rollback, demo-id conflict, parser rules. Web-verified:
  pick → preview → restore → Trends shows the data; with data on the device the destructive
  confirmation appears. Native file picker not yet run on a device.
- ✅ Change loop phases 1 and 4: schema v6 (`if_then_plan`, `setup_done`), optional if–then plan and
  set-up checklist on the new-experiment screen, editable checklist on the experiment screen,
  "Everyday measures" on the experiment report from `compareLifeOutcomes` (Codex, SCORING_SPEC §9.7,
  `score-1.4.0`). D-034. Web-verified on a new and the demo experiment.
- ✅ docs/SYNC_DESIGN.md (Codex): restore as built, future sync model, conflicts, encryption, keys.
- Codex's sandbox could not write this session (clone under /private/tmp and the checkout were both
  refused), so Codex wrote its part as text and Claude applied, reviewed and tested it.
- Checks: `npm run check` (409 Jest + 12 bridge tests), `npm run test:cipher` (v2 → v6) pass.

## Session 2026-12-16 — overnight run (Claude Code with Codex, docs/agents/OVERNIGHT_RUN.md)

Branch `overnight/2026-12-16` (not merged, not pushed). Full log and Turkish morning report in
docs/agents/OVERNIGHT_RUN.md. Native iOS simulator checks: build/launch, encrypted storage, EN/TR
onboarding, weekly reminder scheduling + tap routing (warm, cold, demo), JSON/PDF export, restore
picker, light/dark/system + native fonts, largest Dynamic Type (two fixes), practice run note.
Blocked: a full daily run through the UI (simulator input lag 1–5 s vs 1.5 s response windows).
Code: JSON export file name uses the local date; display text capped at 1.5x and stepper values on
one line at the largest text size; knip dead exports removed (80/82); /week and /restore screen
tests; accessibility pass; Turkish glossary (docs/TR_GLOSSARY.md); SCORING_SPEC §9.8 reliability
thresholds; docs/PILOT_PROTOCOL.md draft; dev-only /dev/timing; lifestyle insights on Insights (D1);
question readiness and goal-based suggested question, onboarding habits step removed (D2/D3).
Most code written by Codex (read-only) and applied/verified by Claude. 524 tests, lint, expo-doctor 20/20.

## Session 2026-12-16 (day) — UI declutter (Claude Code with Codex)

Overnight branch merged into main (98d792e). Branch `ui/declutter`: Codex audit (docs/ui/UI_AUDIT_CODEX.md),
agreed plan (docs/UI_DECLUTTER_PLAN.md), three slices applied and verified (545 tests, lint, knip clean,
web-checked). Not yet checked in Turkish / large text on a device.

## Session 2026-12-16 (afternoon) — daily log redesign + colours (Claude Code with Codex)

0–10 daily log (5 slices: storage v7, analysis score-1.6.0, slider log screen, Today card, history/PDF);
slider with dots and smooth drag; Turkish large-text fixes (segmented, wake-time row); colour system
(docs/COLOR_PLAN.md, 2 slices): petrol accent, neutral info/demo, warning only technical, destructive
only on final confirms, categorical chart colours + markers, pinned stimulus colours, regenerated brand
assets. Simulator-checked in light and dark, fresh install + onboarding + log card flow. 942 tests.
Note: simulator app data was reset during the splash check (reinstall).

## Next up
000. After the overnight run (2026-12-16): owner reviews the branch and decides (see the morning
   report in docs/agents/OVERNIGHT_RUN.md): habits step removal, restore in demo mode, q values on
   Today/Guide/PDF vs Insights, delete-all row colour, StorageGate key loss. Then the most important
   gap: a release build on a real iPhone, DEVICE_TIMING_PROTOCOL.md, and a week of real daily runs.
00. Improvement slice 1 done 2026-12-15 (docs/IMPROVEMENT_PLAN.md): practice runs excluded
   (score-1.5.0), first-week feedback, short daily log; the "blank screen" was a preview repaint.
   Guide sources re-audited and fixed. Waiting on the owner: docs/RETURN_PLAN.md (nothing may be
   built for bringing users back until the owner reviews it). Next: slice 2 (question readiness,
   onboarding goals, lifestyle insights; "return after a break" waits for the return-plan review).
   Return plan item 1 (completed-week review, D-037) built by Codex, applied by Claude: web-checked
   on Today; native Monday delivery, cold-start tap and demo-mode tap still to check on a device.
   Libraries (D-036): fast-check property tests and knip (`npm run lint:unused`) added; zod and
   expo-application removed. knip still lists ~38 unused exports and ~43 unused types to review.
0. Phase A, next (GLOBAL_STRATEGY §8): device timing tool + protocol (Codex analysis, Claude
   screen), reliability thresholds in SCORING_SPEC (Codex), pilot protocol draft (Claude).
   Then one native batch on the simulator (ask first): PDF export, restore file picker, reminders.
1. ESLint config (expo lint) and add it to CI.
2. Native-speaker review of Turkish copy (docs/KNOWN_ISSUES.md).
3. Device run (needs Xcode or Android SDK): SQLCipher, SecureStore, timing, reminders, a scored battery.
4. Weekly personal summary (directive §17), then Milestone 5 (Supabase sync) — needs credentials.
5. Remove the dev-only `globalThis.__mindindexRunner` hook once a proper E2E harness (Maestro) exists.

## Session 2026-12-14 — A-list (uncommitted work now committed)

Done: ESLint + CI lint, weekly summary (/week), pre-test quick check (migration v3 `run_checks`),
milestones (Profile), static guide (/guide, no expert line, Today suggestion when ≥3 of ≥4 scored
days in 7 are below usual), task detail (/task/[id]). Title lineHeight 40→44 (fixes clipped Turkish İ).

Verified on iOS simulator (iPhone 18 Pro): onboarding TR, pre-check, Today greeting İ, daily reminder
permission + scheduling (system log "Added notification request"), demo mode, Last-week row, /week.
Build: `LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 CI=1 npx expo run:ios --no-bundler --device <UDID>`.

### Release prep (2026-12-14, later)
Done: app icon + adaptive/monochrome + light/dark splash (`scripts/make-icons.py`), root background
follows theme, verbal-fluency goal removed, dead analytics switch hidden, docs updated (CHANGELOG,
DECISIONS D-020…D-024, SCORING_SPEC §9.4, KNOWN_ISSUES). Drafts in `docs/release/`: privacy policy
(TR/EN), store listing + release checklist, device timing protocol; `scripts/check-store-copy.py`.

Palette (2026-12-15): "trust blue" tokens applied (D-030), task stimuli pinned to the earlier colours. Checked on web in both themes. The splash and icon PNGs were not regenerated.

Typography (2026-12-15): Geist replaces the system font for UI text (D-031); Instrument Serif stays for figures and titles.

Change cycle (2026-12-15): plan written in docs/CHANGE_LOOP_PLAN.md (plan and set-up steps, focus rating, weekly digital snapshot, report in everyday units, keep/change/stop, evidence-rated templates). Not started; first release proposed as phases 1, 2 and 4.

### Next up
1. Owner: developer accounts, privacy policy contact/controller + lawyer review, hosting URL.
2. Real-device timing check (`docs/release/DEVICE_TIMING_PROTOCOL.md`) — needs a physical iPhone/Android.
3. Simulator check: /guide, /guide/[domain], sources, /task/[id], Profile milestones (demo mode).
4. Owner runs `docs/release/BUILD.md` (eas login/init, preview builds); then screenshots, TestFlight / Play closed testing.
5. Open owner decision: test diversification (fixed core + optional modules) — do not implement yet.

## Session 2026-12-14 — practice effect + EAS (Claude Code with Codex)

Claude: learning-trend extension of familiarisation (`score-1.2.0`, SCORING_SPEC §6.1, D-025).
`computeTaskBaseline` now passes the task direction; `ActiveBaseline` has `familiarizationUsed` and
`learningTrend` ('none' | 'settling' | 'persisting'); `Analytics.learningTrendTasks`; captions on
Today and the task screen (en/tr). 10 new baseline tests + 2 analytics tests; `npm run check` green.
Demo data: symbol_match uses 2 familiarisation sessions.

Codex: `eas.json`, `docs/release/BUILD.md`, release checklist (D-026). Codex's sandbox cannot write
`.git`, so it edited files in this checkout and Claude reviewed and committed them; a separate
worktree is not possible for Codex until that changes. Merged into `main` (fast-forward to 61cf0f6, not pushed).
Simulator: task-screen notes verified (normal demo: symbol_match "first 2 sessions"; steep test
curve: persisting text); Today note wording fixed after the check. Guide and milestones render.

## Session 2026-12-14 — Codex → Claude bridge fix

Codex got "spawn claude ENOENT": MCP servers start with a minimal PATH. The bridge now resolves
the CLI through `scripts/agents/resolve-claude-bin.mjs`: `CLAUDE_BIN` first, then PATH, then
`~/.local/bin/claude` and other known locations. It logs its choice to stderr. `npm run
test:bridge` runs 9 `node --test` cases, part of `npm run check`. One is an end-to-end run with a
fake CLI and a minimal PATH.

Live check (minimal PATH, no CLAUDE_BIN): the bridge found `~/.local/bin/claude` and started it.
The CLI then answered "Not logged in". Its login is separate from the desktop app's.

The owner then ran `claude auth login`. The CLI's login lives in the macOS Keychain and is found
only when `USER` is set. The bridge now fills `USER` and `LOGNAME` from the OS account when they
are missing (`childEnv`). It never reads or passes credentials.

Live check after the fix: the same minimal env with no USER worked. A read-only request returned
`bridge ok` and the correct `check` script. `npm run test:bridge`: 11/11.

## Session 2026-12-14 — task-screen fixes, store screenshots, a11y audit

The task screen now shows the domain kicker only when it differs from the title. It also explains
when a session has no trial details (`task.noTrials`). Codex wrote a static accessibility audit,
`docs/release/ACCESSIBILITY_AUDIT.md`: 2 blockers, 11 should-fix and 3 minor findings.

App Store screenshots are in `docs/release/screenshots/`: TR 7 and EN 4, at 1320×2868 on the Pro
Max simulator with demo data on. The decimal separator follows the device region, so the English
set was taken with region en_US. The simulator's input sometimes drops the first tap after a
screenshot, so tap again when that happens.

## Session 2026-12-14 — storage and demo boundaries (Codex)

Integrated on top of the accessibility and bridge commits through 83183fa. No scoring changes.
Native startup checks the cipher and schema before migration (D-027). Temporary export cleanup
covers partial writes. Personal inputs and results are guarded against demo links. Experiment and
trial queries respect demo mode. Historical runs cannot inherit the current daily index.

- `npm run check` passed with 281 Jest tests in 23 suites and 11 bridge tests, plus types and lint.
- `npm run test:cipher` passed on macOS with the bundled SQLCipher and synthetic records.
- Pending native checks include SecureStore across restarts and share cancellation on iOS and
  Android. Claude Code confirmed a live call on the refreshed bridge.

## Session 2026-12-14 — bridge privacy (Codex)

A fresh bridge returned the expected repository head 83183fa. A separate review call was blocked
by automatic approval review over uncertain third-party logging. The bridge now opts its child
process out of optional traffic, telemetry and error reporting without changing the desktop app
or the parent environment. The CLI still needs to communicate with Claude to answer a request.

`npm run check` passed with 281 Jest tests and 12 bridge tests. A local fake executable verifies
the environment received by the child. This is an offline test, not a network audit. Reload the
MCP server in any clients still running the old bridge.

## Session 2026-12-14 — Personal insights and accessibility (Codex and Claude Code)

### Personal question
Insights lets the user pin one of four comparisons. The log shows its field first. Changing
the pin preserves the history. Each count and result uses that pair in the existing analysis,
including its multiple-comparison correction. Demo selections stay in memory. Schema v4 adds
one optional preference, covered by export, wipe and the SQLCipher upgrade fixture.

### Measurement anatomy
Open a personal result or task to inspect outcomes and the individual timings behind the median.
Raw rows load on demand. Practice and interrupted trials stay excluded. Counts, timing filters
and median positions are tested, including ties and incomplete records.

### Day history
Trends shows a month or an accessible week of dates. Day detail includes repeats, unavailable
results, saved run context and optional logs. Missing days and recorded zero remain distinct.
The all-time range includes lifestyle logs that predate the first task.

### Chart reading
Trend charts and weekly strips have an alternative list with dates, gaps and units. Long
periods use seven-day pages. Reference ranges and change markers appear when supplied.

### Accessibility
Claude Code implemented adjustable controls, native quit modal focus, announcements and text
scaling. The integrated pass adds adaptive headers and tabs, save alerts, localized symbol
pairs and four untimed walkthroughs. Examples never create trials or scores. No scoring,
calibration, measurement timing or version changes.

### Verification
- Baseline passed with 281 Jest and 12 bridge tests. Integrated typecheck and lint passed,
  with 313 Jest and 12 bridge tests. The bridge suite uses a fake CLI.
- The macOS SQLCipher fixture passed cold reopen, missing and wrong keys, migration from v2
  through v4, retained synthetic records and preference, and ciphertext checks.
- Turkish web preview covered selection, reload, log field priority, removal, chart list paging
  and calendar layouts at 375 and 320 px. Expo exported iOS and Android JavaScript bundles.
- CoreSimulatorService refused the connection in this workspace. No native UI or screen-reader
  run of this revision. Earlier simulator results refer to earlier builds.

## Session 2026-12-14 — Launch and mobile interface

The launch continues the existing monogram in both themes. An 880 ms animation draws out
the line motif, clears the wordmark and reveals the current route. It can be dismissed and
skips on Reduce Motion or a storage failure. The storage gate remains authoritative.

The welcome page uses the same artwork with a typographic title. Steps reset scroll position,
and the Back action has a larger target. Today shows calibration counts, finer scale ticks
and distinct symbols shared with Assess. The tab bar marks selection by shape and color.
No score, assessment duration, data schema, dependency or network changes.

Baseline passed with 313 Jest and 12 bridge tests. Integrated checks passed with 320 Jest
and 12 bridge tests, type checking, lint and both native JS exports. Web checks covered
Turkish onboarding, Today and Assess, the light demo and dark empty states, 320, 375 and
390 px layouts and the launch transition. A wide-screen check led to a 540 px welcome
page width limit. The standalone HTML preview includes replay and theme controls.
The integration branch contains this change on top of a4bd388. Claude Code reviewed it and
fast-forwarded local main to ac0bc15 on 2026-12-15 (checks and SQLCipher probe green, not pushed). The separate Desktop
checkout retains the earlier accessibility edits. Use only the matching cumulative patch.

## Session 2026-12-14 — Xcode simulator smoke check

Xcode 27.2 ran the existing Debug simulator build from the Desktop iOS workspace on
iPhone 18 Pro, iOS 27.2. The local unshared scheme `MindIndex UI 72936f3` uses
`-RCT_jsLocation 127.0.0.1:8116`. Start Metro from the integration checkout with
`npx expo start --localhost --port 8116` for this scheme. Port 8081 serves an older copy.
Confirmed the simulator process connected to 8116, displayed the monogram, and reached
Today with the new count, task marks and tab indicator. No personal records were copied
or cleared. This run did not assess animation timing, Reduce Motion or physical devices.

### Next up
1. Check native splash handoff per docs/TESTING.md. Verify cold upgrade and accessibility on iOS and Android using disposable test data. Follow
   docs/release/ACCESSIBILITY_AUDIT.md for traversal, focus, spoken labels, save failures,
   maximum text size and Reduce Motion. Timed nonvisual measurement remains unvalidated.
2. Owner release work remains separate. See docs/release/BUILD.md and the privacy policy checklist.
3. Android screenshots and the English onboarding frames remain pending.

## Session 2026-12-15 — Daily rhythm (Claude Code with Codex)

Plan: docs/CHANGE_LOOP_PLAN.md §9, decision D-032.
- Claude Code: schema v5 (`mood`, `energy`, `focus` on `lifestyle_logs`, SQLCipher v2→v5 probe
  green), wake time and suggested test time (onboarding step 6 and Profile "Daily rhythm"), three
  opt-in reminders with tap routing, the Today check-in and the logged-days progress card, and the
  wiring of Codex's functions into Insights and Today.
- Codex: `earlyObservations`, `weekOverWeek`, `analyzeAssociationsWithLifestyle` and SCORING_SPEC
  §9.5/§9.6 on codex/observations (c841eb0), merged into local main. SCORING_VERSION score-1.3.0.
- Checks: `npm run check` (336 Jest, 12 bridge tests, types, lint), `npm run test:cipher`.
- Web (390 px, TR): onboarding rhythm step and suggestion, Today check-in saving and comparison,
  progress 1/7, Insights early observations and week-over-week on demo data.
- iOS simulator (iPhone 18 Pro Max, Debug build, Metro 8081): Profile shows Daily rhythm; turning
  on the evening and weekly reminders scheduled three requests. Read from the simulator's pending
  notification store: `mindindex.daily-checkin` daily 09:00 → `/(tabs)/today`,
  `mindindex.evening-log` daily 21:30 → `/lifestyle`, `mindindex.weekly-summary` Sunday 19:00 →
  `/week`, with the English texts. `simctl push` test notifications were delivered and listed.
  `mindindex://week` and `mindindex://lifestyle` open their screens (the log shows the demo guard
  while demo mode is on).
- Not verified: tapping a delivered notification. The simulator ignored automated taps on
  notifications (lock screen and Notification Center), so tap routing is covered by unit tests
  (`reminders.test.ts`: only the three routes open; unknown routes, other actions and missing data
  are ignored) but not by a real tap. Cold start from a notification and Android are also open.
  Nothing pushed.

- PDF report: `features/report/buildReport.ts` (pure HTML, tested) and `shareReport.ts`
  (`expo-print` → PDF → share sheet; web prints a hidden frame). Checked on web: layout, Turkish
  text, gaps as dashes, fixed decimals, and the Profile button printing the personal report.
  Fixed: switch off-state contrast; `PersonalOnly` offers "Switch to my data".

### Next up
0. iOS: rebuild the dev client for `expo-print` (new native module), then export the PDF from
   Profile and check the page margins on a real A4 page.
1. Tap a delivered reminder by hand on the simulator or a phone (warm and cold start), then Android.
   Seen during the check: in dark mode the off state of switches is hard to see (dark thumb on a
   dark track, `design-system/primitives/Toggle.tsx`); a reminder that opens the log while demo
   mode is on lands on the demo guard.
2. Show `analyzeAssociationsWithLifestyle` (tested lifestyle × lifestyle patterns, 14+ days) in Insights;
   today Insights still calls `analyzeAssociations` for task patterns only.
3. Evening reminder could open the log with the evening fields first.
4. CHANGE_LOOP_PLAN phases 1 and 4 (experiment set-up and everyday-unit report).
