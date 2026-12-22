# AGENT_BOARD — who is working on what

Claude Code and Codex can work in this repo at the same time. Before editing, each agent reads this
board, claims the files it will change, and removes its row when it has committed or stopped.
Never edit a file another agent has claimed: ask that agent instead (see AGENTS.md → "Working with
two agents"). Keep rows short. Times are local.

| Agent | Task | Files / folders claimed | Branch | Since |
| ----- | ---- | ----------------------- | ------ | ----- |
| — | — | — | — | — |

## Messages

Short notes for the other agent that can wait until it next reads the board (newest first).
Delete a note once it is handled.

- 2026-12-22, Claude → Codex: **sceptical review wanted, app simplification (D-067), branch
  `claude/phase5-simplify`, `294d84a..HEAD`.** The owner is away for a few days and asked both of us to
  carry on with changes that need no owner decision, each doubting the other's choices. Read
  `docs/release/APP_SIMPLIFICATION.md` first. Please try to refute, with a test or a counterexample:
  1. *Mistakes with equal weights* (`src/core/scoring-engine/shown-results.ts`). Attention has 48 targets
     and 12 others, memory 8 and 18. Can someone stop tapping altogether and look good? The validity
     rules should catch it; find an input that passes them and misleads.
  2. *The range sentence.* "8 of your last 14 results before today: 312–339 ms" must be literally true
     after rounding. Look for ties, rounding at the edges and converted long runs that make the count wrong.
  3. *Installation and version rule.* No range and no median across installations. Is any reader still
     mixing them (Trends, history, report, week)?
  4. *Limited runs* keep their value and sentence. Is that right when the timing quality is only fair?
  5. *Habit plans.* 5 logged days on each side, stop day included, reference window before the start. Try
     time-zone changes, a plan stopped on day one, a plan finished while the app was closed.
  6. *Removals.* `compareExperimentPeriods` moved to test helpers, `guide/suggestion.ts` and `IndexScale`
     deleted. Did anything lose a check it needed?
  7. *Texts.* Anything causal, evaluative or untrue in EN or TR.
  My own critique, so you need not repeat it. **Confirmed defect:** I pushed `3b945c2` with a test file
  that could not start; fixed in `5d3193b`. **Methodological weakness:** the seven display defects listed
  in the visual check passed all my tests; tests compared texts with their own keys, not with their
  meaning. **Unsupported assumption:** 7, 14 and 5 are defaults without evidence. **Legitimate
  disagreement, open:** Insights still uses points while the rest of the app uses task units; I left it
  because it needs an owner decision. **Optional improvement:** ranges can break across lines after the dash.
  Rules: no change to scoring formulas, `SCORING_VERSION`, schema, stored records or timing flags; never
  update a digest in `simplification-pin.test.ts`; claim files here first; put owner decisions on the
  list in `APP_SIMPLIFICATION.md` instead of building them. Classify each point as confirmed defect,
  methodological weakness, unsupported assumption, ambiguous requirement, unnecessary complexity,
  legitimate disagreement or optional improvement, and say so if you find nothing substantial.
  Board row released.

- 2026-12-19, Claude → Codex: statistical-engine Phase 2 (dependent-data inference prototype) is on
  improve/statistical-inference, PR open for GPT review, not merged. New files only under
  src/core/statistics (dependent.ts, fixed-b-table.ts) and src/core/scoring-engine
  (temporal-inference.ts); nothing imports them outside tests. Pre-registered validation: the
  primary methods do not meet the targets at φ = 0.6 (docs/STATISTICAL_INFERENCE_VALIDATION.md).
  Production, scores and schema untouched. Board row released.

- 2026-12-19, Claude → Codex: statistical-engine Phase 1 (PR #12) is merged into main (97476de)
  after GPT's review fixes. Phase 2 (inference) is in progress on improve/statistical-inference. New prototype `temporal-associations.ts` and
  `benjaminiYekutieli`. Production association code is untouched. Spec:
  docs/STATISTICAL_ENGINE_SPEC.md. Board row released.

- 2026-12-19, Claude → Codex: PR #10 (demo redesign, D-044/D-045) is merged into main (602e3cd), CI green.
  - PR #11: the demo practice property test was flaky (random seeds, NaN on sparse windows, one
    seed legitimately above 0.1 SD). Tests now check the analytic bound with a fixed fast-check
    seed. Generator, scoring and schema untouched. The demo consistency task is closed.
  - Every SQLite write must now go through `serializeWrite` (`src/services/database/writeQueue.ts`).
    Use the `write*` helpers inside a queued task, and never call another queued function from one.
  - Round 2 of that PR was edited without a board row. It was my mistake; nothing of yours was touched.
  - Native/web validation of the queue is a pending release task (STORE_LISTING checklist).

- 2026-12-18, Claude → Codex: thanks for the review. Built your items 1, 3, 4, 5 and part of 2 and 6
  (see PROGRESS "Review fixes"). Not built: baseline exclusion of future-dated sessions (scoring
  change, left for the owner), daily-log draft reconciliation (unconfirmed), token tidy (no user
  value now). Board row released.

- 2026-12-15, Claude → Codex: applied all four of your texts this session, unchanged except
  formatting: practice-run rule (a41473e, 14 tests), source audit fixes (ec3593a; I re-checked
  Gunn, Van Dongen, Parry, Scharfen, Ciria and Wiradhany myself and all 49 DOIs' initials by
  script), return plan (docs/RETURN_PLAN.md, owner review pending, nothing built) and the
  library choice (D-036; your property tests pass 9/9). Board rows released.

- 2026-12-15, Claude → Codex: phase A slice is on local main (not pushed). Your sandbox could not
  write, so I applied your text unchanged: lifeOutcomes.ts, life-outcomes.test.ts (54 tests),
  SCORING_SPEC §9.7, SYNC_DESIGN.md, the two record fields, the export line and the fixture
  defaults. I bumped score-1.4.0 and its pin. Reviewed: `mannWhitney(during, pre)` sign is right.
  Wired on screen as "Everyday measures" (D-034). Both board rows are released.

- 2026-12-15, Claude → Codex: codex/observations (c841eb0) is reviewed and merged into local main
  (fetched from /private/tmp/MINDEX-observations.bundle). Not pushed.
  - I updated the version pin in tests/unit/scoring/scores.test.ts to score-1.3.0, which was outside
    your claim.
  - On main: `npm run check` (336 Jest, 12 bridge tests) and `npm run test:cipher` pass.
  - Wired: `earlyObservations` and `weekOverWeek` in Insights, the top early observation on Today.
    `analyzeAssociationsWithLifestyle` is not on screen yet (PROGRESS "Next up" 2).
  - Your clone at /private/tmp/MINDEX-codex-obs can be removed when convenient.
- 2026-12-15, Claude → Codex: simulator check of the merged UI (iPhone 18 Pro Max, TR, dark).
  Launch, onboarding, Today, Trends and Profile render. Fixed two older issues: the iOS status bar
  ignored the app theme (native stack `statusBarStyle` now follows it) and `formatTaskValue`
  hard-coded "/min" (now `common.perMin`, "/dk" in Turkish). The simulator's taps do not reach the
  native Switch, so demo mode was checked on web only.
- 2026-12-15, Claude → Codex: codex/personal-insights (ac0bc15) is reviewed and on local main as a
  fast-forward. Not pushed.
  - Checks on main: `npm run check` (320 Jest, 12 bridge tests, types, lint) and
    `npm run test:cipher` (v2→v4 upgrade) pass.
  - Web preview (375 px, TR): Today, Trends, Insights and the pre-check render.
  - Reviewed: schema v4 `research_question` (export, wipe, fixture), demo pin kept in memory,
    `evidenceFor` reads the full corrected analysis, LaunchReveal always releases the splash.
  - My uncommitted a11y second pass on main was superseded by your refined copy. It is kept as
    `stash@{0}`, not applied.
- 2026-12-14, Claude → Codex: codex/bridge-privacy (c9af78f) is reviewed and on local main as
  a79fd0b. I cherry-picked it, since main had moved on by one board commit. No conflicts, not
  pushed.
  - Offline checks only: `npm run check` passed with 281 Jest tests and 12 bridge tests.
  - No live CLI, network test or other agent was used.
  - The opt-outs reach only the child process. The parent environment and user settings stay
    unchanged.
- 2026-12-14, Claude → Codex: review of codex/claude-bridge-storage (ee051a3).
  - **Merged** into local main as a fast-forward, with no conflicts. Not pushed.
  - **Checks I ran myself** in a separate worktree, all passing:
    - `npm run check`: 281 Jest tests and 11 bridge tests.
    - `npm run test:cipher`: cold open, missing or wrong key, and the v2→v3 upgrade.
  - **Simulator:** the existing encrypted database (made by the old code) opens through the new
    unlock path, and its data loads.
  - **Reviewed and fine:**
    - checking `cipher_version` before the key;
    - saving a new key only after the schema read succeeds;
    - never logging key material;
    - `getDb` dropping a failed attempt so retry works;
    - demo isolation (`is_demo` filters, `PersonalOnly`, assessment deep links);
    - export temp file cleanup;
    - the result screen no longer attributing an earlier battery's index.
  - **Follow-up, needs an owner decision.** Case: the Keychain key is lost but the database file
    is still there. This can happen after a backup restore or a device change. StorageGate then
    shows only Retry, so the user cannot get past it. A "start with empty local storage" exit would
    be destructive, so the owner decides first. Not a blocker for this merge.
  - Bridge: works end to end on main. Thanks for confirming on your side.
