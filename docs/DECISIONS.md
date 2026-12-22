# Architectural decisions

Each entry: context → decision → trade-offs. Newest last. Never delete; supersede.

## D-001 Expo SDK 58 + Expo Router, routes in `src/app/`
Directive mandates Expo/Expo Router. SDK 58's template puts routes in `src/app/`, keeping all
source under `src/`. Deviation from the directive's `app/` folder is cosmetic.

## D-002 Pure TypeScript core with injected time
`src/core/**` (task modules, trial runner, statistics, scoring) has no React/RN/I/O and never reads
the clock or `Math.random()`. The trial runner takes a `Scheduler` (now / setTimeout / onNextFrame).
→ Identical logic in app and Jest; fake-clock tests cover timing behaviour. Cost: a thin React
binding (`useTaskRunner`) is needed.

## D-003 Deterministic seeded stimuli
Every session stores its 31-bit seed; `buildPlan(seed, mode)` regenerates the exact stimulus
sequence (mulberry32). Alternate forms come from fresh seeds per session.

## D-004 SQLite on web needs cross-origin isolation
expo-sqlite web uses wasm + SharedArrayBuffer → COOP/COEP headers in metro.config.js and the
expo-router plugin. Web is a development preview only and is **not encrypted** (no SecureStore).

## D-005 Local encryption with SQLCipher
`useSQLCipher: true` in the expo-sqlite plugin. A random 256-bit key is generated on first launch
and kept in Keychain/Keystore via expo-secure-store (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`). Requires a
development build (not Expo Go). Losing the keychain entry makes the DB unreadable — acceptable for
a local-first app; cloud sync (later) is the recovery path.

## D-006 Light theme re-darkens accents
The directive's dark accents (#8CB7FF etc.) fail contrast on light surfaces, so the light palette
uses darker variants of the same hues on a warm paper background.

## D-007 Editorial visual language instead of card stacks
To avoid the generic "AI app" look: hairline dividers and typographic hierarchy, a display serif
(Instrument Serif, OFL) for large figures/titles only, system sans elsewhere, no gradients/glass/
emoji/sparkles. Index shown on a horizontal ruler, not a ring (rings read as "percent full").

## D-008 MindIndex scale = 100 ± 10 per typical variation
Composite = 100 + 10·mean(domain z), clamped 60–140, only with ≥3 usable domains. Centring on 100
(not 0–100) avoids reading it as a percentage. Experimental; see SCORING_SPEC.md.

## D-009 First valid session per day counts
Only the first valid session of each local day enters baselines, trends and associations. This
removes any incentive to re-test until a "good" number appears (anti-compulsive design).

## D-010 Leakage-free daily scores
A day's session is scored against a baseline built only from earlier days.

## D-011 Symbol task uses match / no-match pairs
Instead of a 9-digit keypad (DSST-like), each trial shows a glyph–digit pair to verify against
the key. Two large buttons reduce motor and visual-search confounds on phones; glyphs are original.

## D-012 Go/No-Go stimuli differ in shape and fill
Filled circle (go) vs outlined diamond (no-go), so colour vision is never required.

## D-013 Lifestyle PK is (local_date, is_demo)
Demo data must never overwrite or mix with real logs; demo rows are stored apart and filtered.

## D-015 Response targets bypass Pressable
Timing-critical targets use raw `touchstart` (native) / `pointerdown` (web) through
`ResponseSurface`, not Pressable. The responder system adds latency on native and, on
react-native-web, `onPressIn` did not fire for physical input at all (found in web E2E: every
response was lost). Screen-reader activation uses `onAccessibilityTap`.

## D-016 Unreliable onset is the system's fault, never the person's
If the onset frame is late (> 50 ms after emission) or not yet confirmed when the response arrives,
the trial is `timing_unstable`, excluded from RT statistics, and never scored as a false start.

## D-017 Personal experiments are before/after comparisons of the user's own data
One experiment at a time; reference window chosen automatically (look back if enough data, else
reference first). Results use the existing daily scores and `compareExperimentPeriods`; no new
statistics. Templates exclude anything about sleep restriction, medication or testing more often.

## D-018 Runtime language switching by re-keying the root stack
`t()` reads strings at render time. Changing the language applies the dictionary and re-keys the
root `Stack`, so every screen re-renders in the new language while expo-router keeps the URL.
Language names are always shown in their own language.

## D-019 Time of day is context, not a correction
Sessions ≥ 4 h from the user's usual hour are labelled as less comparable. No adjustment is made
until there is evidence for a correction model (SCORING_SPEC §8.1).

## D-020 Guide is static, reviewed content with no "see an expert" line
Guide text is written in advance with evidence grades and references, never generated at runtime.
Owner decision (2026-12-14): no expert/clinician line for now, to avoid alarming people. The Today
suggestion appears only when ≥ 3 of ≥ 4 usable scored days in the last 7 are below usual
(SCORING_SPEC §9.4), on screen only, never as a notification.

## D-021 Pre-test check is context, not a correction
Focus and setting answers are stored per battery and shown next to the result. They never change a
score or exclude a session.

## D-022 Milestones count total days, never streaks
Milestones use cumulative distinct check-in dates. A break never resets anything.

## D-023 No switch without a feature behind it
The analytics opt-in is hidden until an analytics SDK ships, so the store privacy answer
("Data Not Collected") and the UI agree.

## D-024 App mark
Instrument Serif lowercase "m" with one accent point, generated by `scripts/make-icons.py` from the
bundled OFL font. A gauge/cross mark was rejected because it read as a medical cross.

## D-025 Familiarisation grows while the learning curve is still visible
A full baseline window whose robust trend (Theil–Sen × (n−1) / scale) improves by ≥ 1 scale unit
slides forward by one session, up to 6 familiarisation sessions (SCORING_SPEC §6.1, `score-1.2.0`).
Rejected: a numeric practice correction (no evidence for effect sizes on these tasks) and a longer
fixed familiarisation for everyone (delays the first score for people who learn quickly). The check
runs only on full windows, so the first score is not delayed and frozen references never change.

## D-026 EAS with remote build numbers
`eas.json` has `preview` (internal; iOS simulator, Android APK) and `production` (store,
`autoIncrement`) profiles, with `appVersionSource: remote` so build numbers do not live in Git.
No development profile until `expo-dev-client` is added. No EAS project id or account ids are
committed; the owner runs `eas init`.

## D-027 Verify encrypted storage before accepting input
A successful SQLite open does not establish that SQLCipher is available or that the key works.
Check the cipher version, set the key and read the schema on a fresh native connection before
saving a new key or migrating. On failure, close the connection and allow a retry. Never delete
an unreadable file or silently continue in plaintext. Only a development browser may use
unencrypted SQLite. Keep demo queries and navigation separate from personal records.

## D-028 A question selects an existing comparison
Schema v4 stores one optional preset id in the local database. Export and deletion include it.
Demo selections live in a separate in-memory query. Pinning a question only changes the display
and field order. Counts and reportability come from the existing analysis across all comparisons.
The reaction question names the task score explicitly because shorter times yield higher scores.

Charts and the calendar read existing records. Trial detail is descriptive and loads on demand.
The untimed examples use fixed prompts outside the runner. They collect no responses and cannot
contribute to calibration or scores. A timed nonvisual protocol would need separate validation.

## D-029 Launch motion stays independent of private storage
A decorative overlay continues the native 120 pt monogram. It runs once alongside the storage
check and route selection. It never grants access or starts a measurement. Reduce Motion and
storage failure skip it. A missing layout or image event releases the splash after 500 ms.
A second timeout removes an interrupted animation. The renderer only animates opacity and
transforms. The SVG on the welcome page and the task marks are decorative, with no user data.

## D-030 "Trust blue" palette, with task stimuli fixed
The owner approved a deeper palette on 2026-12-15 (design canvas, direction C). Actions and the
brand use a deep blue (light `#2450C8`, dark `#82A8FF`). Status and the usual-range band use the
existing sea green. Backgrounds are warm paper (`#F6F4EF`) and a blue-black night (`#0A1220`).
Reasons: blue is the most often preferred colour in cross-country surveys and reads as calm and
trustworthy. Red, dark yellow/olive and purple are avoided. The colour-psychology evidence is weak,
so this is a taste decision informed by it, not a measured effect. It replaces the directive's
dark values with close variants of the same hues. Every text token passes 4.5:1 on bg, surface and
surfaceAlt in both themes (lowest 4.65:1). Timed tasks draw stimuli from separate `stimulus*` tokens
pinned to the earlier colours, so a palette change cannot alter what a task shows or break
comparison with a baseline.

## D-031 Geist for UI text
The owner chose Geist (SIL OFL 1.1, bundled through `@expo-google-fonts/geist`) over Inter, Manrope,
SF Pro and the paid Suisse Int'l, Söhne and Neue Montreal, after comparing samples on the design canvas
(2026-12-15). It replaces the platform system font, so iOS, Android and web render the same face.
Instrument Serif stays for large figures and titles. Each weight is its own face (`ui` 400,
`uiMedium` 500, `uiSemiBold` 600) and styles no longer set `fontWeight`, which Android ignores for
custom families. Geist covers Turkish (latin-ext) and has tabular figures. Sizes still scale with
Dynamic Type. Cost: about 0.3 MB of font files for three faces.

## D-032 Daily rhythm: fixed test time, absolute check-ins, two-tier observations
Time of day shifts task performance and the best hour depends on chronotype, so the app asks for a
consistent time instead of naming one. It suggests wake-up + 2 h (inside a 1–3 h window), avoiding
sleep inertia and the early-afternoon dip. Check-in ratings are absolute 1–5 each day; the app computes
the comparison with yesterday, because relative "versus yesterday" answers drift and cannot be compared
across weeks. Observations come in two tiers: descriptive "early observations" from 7 paired days
(median split, at least 3 days per side and a minimum step), then the existing tested analysis from 14,
extended to a fixed family of lifestyle × lifestyle pairs to limit chance findings (SCORING_SPEC §9.5,
§9.6). Wording is "you tended to", never causal. Reminders are local, opt-in and only open known routes.
Mood, energy and focus also enter the lifestyle × task analysis when logged, which enlarges the
multiple-comparison family only for people who log them. Split: Codex built the pure functions on
codex/observations (c841eb0); Claude Code built schema v5, UI, reminders and wiring.

## D-033 Restore from a file replaces, never merges
Restore reads a `mindindex-export` v1 file (with or without `schemaVersion`), validates every record
before writing, and replaces the device's personal records in one transaction, so a bad file or a
failed write changes nothing. Merging was rejected for now: without stable per-record versions it
would silently pick winners. Demo rows in the file are refused (they cannot come from the export);
local demo rows stay, and an id collision with them aborts the restore. Consent records are never
restored: consent is given on the device in use. Scores are not stored, so restored sessions are
rescored by the current engine. Limit 25 MiB; plaintext JSON with a warning until the encrypted
envelope (docs/SYNC_DESIGN.md §9). Agreed with Codex; built by Claude Code.

## D-034 Experiment plans and everyday measures
New experiments take an optional if–then plan (free text, max 200 characters, template example)
and an optional three-step set-up checklist (schema v6). Neither is scored or required, and nothing
nags about them. The experiment report now shows the daily log's own units first ("Everyday
measures": short video, sleep, screen time, focus) from `compareLifeOutcomes` (SCORING_SPEC §9.7):
medians per period, at least 5 logged days in each, wording from rank-biserial ±0.5 shared with the
index comparison. It replaces the single "related log" line. Self-reported and descriptive only.
Split: Codex wrote the pure function, tests and spec; Claude Code wrote schema, storage and screens.

## D-035 Single-task runs are practice and never count
Before `score-1.5.0`, every task returned the same variant in every mode and analytics selected by
task and variant only, so a morning single-task "practice" run could become the day's first valid
session and move baselines, scores and trends. Now `isEligibleForTrend` (Daily and Full only, an
explicit allowlist so a future mode cannot slip in) is applied before first-session-per-day
selection in `buildAnalytics` and `buildWeeklySummary`. Raw practice results stay stored and
visible in History, results and exports; nothing is deleted and stored scoring versions are kept.
Derived analytics are rebuilt on load, so earlier baselines may shift for people who practised.
Codex chose exclusion over "keep counting and explain" (selection bias, inconsistent conditions);
Claude agreed. Codex wrote the rule, 14 tests and the spec text; Claude applied and wired the copy.

## D-036 Libraries from the GitHub search (owner delegated the choice; Codex consulted)
Rule: add only what is used right away, maintained, permissively licensed, with no telemetry or
network calls, and no native module unless a feature needs it now.
- **Added, dev only:**
  - `fast-check` (MIT): 9 property tests over statistics, relative scores, calibration,
    daily series and experiment planning, with a fixed seed.
  - `knip` (ISC): finds unused files, exports and dependencies; `npm run lint:unused`, kept out of
    `npm run check` and CI until its export findings are reviewed. Its Oxc parser is native but
    only runs on the developer machine.
  - `@jest/globals`: was used by tests without being declared.
- **Removed** (never imported since the scaffold, found by knip): `zod`, `expo-application`. The
  next iOS build re-runs pod install without that module.
- **Later, when a feature needs them:** `@noble/ciphers` (encrypted export, SYNC_DESIGN §9),
  `expo-widgets` (widget waits for docs/RETURN_PLAN.md review), `react-native-device-activity`
  (Screen Time; Apple entitlement and privacy review, owner decision), Maestro (native E2E).
- **Rejected:**
  - `eslint-plugin-react-native-a11y`: supports ESLint up to 8 only.
  - `lefthook`: slows two-agent commits.
  - `@axe-core/react`: web DOM only.
  - `size-limit`: no bundle workflow.
- Codex suggested no-dependency alternatives instead: i18n placeholder tests, more SQLCipher
  migration fixtures, Testing Library accessibility tests, DST and leap-day date tests.

## D-038 0–10 lifestyle ratings stored beside the old 1–5 ratings (owner decision 2026-12-16)

The owner moved every rating (sleep quality, stress, mental fatigue, focus, energy, mood) to 0–10 and
retired physical activity, caffeine and long-form video. Schema v7 adds six integer 0–10 columns; the
old 1–5 columns stay as history and are never converted, because a legacy row can be edited after the
upgrade and a single scale flag per row would then be wrong. Live edits are field-scoped
(`INSERT … ON CONFLICT DO UPDATE` of only the supplied fields) so Today's check-in and the daily log
cannot overwrite each other. Backups move to format v2 with explicit `ratingScales`; v1 files still
restore (their ratings become legacy 1–5). Analyses use only 0–10 ratings and active fields (slice 2).
Design: docs/ui/LOG_DESIGN_CODEX.md, plan: docs/LOG_REDESIGN_PLAN.md.

## D-037 Completed-week review (return plan item 1, owner approved)
One definition of "last completed week" (Monday to Sunday, local calendar) serves the reminder,
Today and /week. The reminder is a one-off dated trigger for Monday 09:00 instead of a repeating
Sunday 19:00 trigger. It is rescheduled on start, on foreground and after saving a session, log or
restore, and skipped when that week has no personal activity. Two identifiers cover the Monday
before 09:00. Copy stays generic, with no scores and no decline implied. Limits: a time-zone change
while the app stays closed is reconciled at the next foreground; recalibration events are dated
in the current time zone. Codex wrote all of it (read-only sandbox); Claude applied it unchanged
by script, ran the check and the tests in three time zones. Native delivery not verified.

## D-014 TanStack Query over local SQLite
Queries are local (`networkMode: 'always'`, `staleTime: Infinity`), invalidated after writes.
Ready for server state when Supabase sync arrives.

## D-039 Semantic colour roles and fixed assessment colours (2026-12-16)

Supersedes D-030's application accent and status palette. The warm paper, night
background and text hierarchy remain unchanged. Petrol teal identifies interaction.
Opaque hairlines separate content, while essential boundaries use an outline with
at least 3:1 contrast. Explicit foreground and background pairs replace opacity
for pressed and disabled controls.

Informational labels use neutral colours. Demo data has its own slate label.
Amber is reserved for technical issues. Brick appears only on the final
irreversible confirmation, alongside a prominent Cancel action. There is no
global success colour or colour scale for performance.

Chart series identify tasks independently of their results. Working memory uses
olive to distinguish it from interactive controls. The usual-range band is
neutral blue-grey. Chart rendering and brand asset migration follow in slice 2.

Timed stimuli, task surfaces, glyphs, waiting labels and translucent response
boundaries have independent literal tokens pinned to their previous rendered
values. Changes to the application's palette must not silently change the
assessment environment. Practice feedback uses neutral wording and colour.

The token tests calculate WCAG contrast from the exported palette and pin the
assessment values. Native system tinting and actual focus rendering still
require visual verification.

## D-040 Daily edition: ledger log and one Today line (2026-12-16, owner chose direction A)

The owner compared three mockups (A daily edition, B quiet ritual, C daybook) and chose A.
The daily log is a grouped ledger of ten fields (energy and mood included) where one field is
open at a time; durations use an hour-numeral strip (`HourRuler`) that snaps to the old steps and
records nothing while an empty field rests. Today drops the energy/mood check-in and the outlined
log card for one row with a summary of up to three recorded values. The yesterday comparison
sentences of the check-in are no longer shown. Storage, units and analysis are unchanged.

## D-041 Daily log durations stay within one day (2026-12-16, owner request, agreed with Codex)

`core/lifestyle/durationLimits` bounds new input: screen time and study/work ≤ 24 h − sleep,
short-form video ≤ screen time and ≤ 24 h − sleep, screen time ≥ short-form video, sleep ≤ 24 h −
the longest waking-hour field. Screen and study/work may overlap, so their sum is not capped.
Limits round inwards to the control step; the strip ends at the maximum and springs back to the
minimum, with a one-line reason. Stored values outside the limits are shown and kept as they are.
Sleep "last night" and today's activity are treated as one daily cycle (an approximation).

## D-042 No trial feedback in scored 2-back; neutral counts after the run (2026-12-16)

The owner asked for practice-style feedback in the scored 2-back unless it would compromise the
test. It would: a feedback pause lengthens and varies the retention interval, invites post-error
adjustment and breaks comparability with existing baselines. Scored trials stay silent for every
task. After a valid completed 2-back run the battery shows caught matches out of targets and taps
on non-matching letters (`nbackTally`, scored trials only). These counts are descriptive, never a
score, grade, norm or comparison; they do not change SCORING_VERSION.

## D-043 Guide shares the Insights tab (2026-12-16, owner request, agreed with Codex)

Five tabs stay (six would give ~62 pt per tab on a 375 pt phone, tighter with Turkish labels).
The Insights tab title becomes a two-word switch "Insights · Guide" with equal weight; the Guide
row at the bottom of Insights is gone. `/insights?view=guide` opens the Guide; Assess and each
task on Result link to it. Revisit a sixth tab only if people still miss the Guide.

## D-044 Demo data is a forward generative simulation (2026-12-18, audit agreed with GPT)

The old demo (42 days) had a linear practice trend, ratings without noise (energy = f(sleep),
ρ = 1.00), and `seedDemo` cut short-form video after generation. That cut broke the relationships
built into the data, and the demo experiment looked successful only because of practice
(Δz +0.76, p = 0.009). The new `generateDemo` simulates 60 days forward in a fixed order:
adherence → lifestyle → a shared latent daily state → task results → ratings → missingness.
Nothing is changed after generation. Practice follows a saturating curve over completed batteries.
The experiment sits after the plateau. Each component has its own seeded stream. Every
coefficient is a fictional simulation assumption, not evidence. The seed stays 20261214, the one
used since the first demo. The results were not looked at to choose it. `replaceDemoData` reseeds
in one transaction and refuses rows that are not demo or that collide with a personal id. No
scoring, thresholds, timing or schema change. The score-1.5.0 regression pin moved to a frozen
copy of the old generator (`tests/helpers/legacyDemoFixture.ts`), so that it still tests the same
sessions.

## D-045 Serialized writes on the shared SQLite connection; demo causes follow the clock (2026-12-19, GPT review of PR #10)

expo-sqlite 58 `withTransactionAsync` sends BEGIN … COMMIT on the app's single connection. Any
write issued meanwhile joins that transaction, and a second transaction fails with a nested BEGIN.
`withExclusiveTransactionAsync` opens a second native connection. It throws on web, and that
connection never receives the SQLCipher `PRAGMA key` or `foreign_keys` that `db.ts` applies, so it
is not usable without device work on key handling. All writes now go through one FIFO queue
(`writeQueue.ts`), on web and native alike. Reads stay unqueued. Revisit if the app moves to a
connection pool or exclusive transactions with keyed connections. Separately, the demo morning
battery now depends only on the previous evening's video and stress, plus that night's sleep;
same-day behaviour reaches the tasks from the next morning. Only the time indices changed; no
coefficient or seed changed.

## D-046 Temporal associations as a separate, unwired prototype (2026-12-19, owner-approved statistical-engine work)

Lagged associations (short-form video on the day before, the prior 3 days and the prior 7 days,
against task performance) live in `src/core/scoring-engine/temporal-associations.ts`, apart from
the production pipeline in `analytics.ts`, which is unchanged. Pairs are aligned by calendar day
number, and a window counts only when every day in it is recorded: no averaging over partial
windows and no filling in. The 12 tests form a fixed family (untested members count as p = 1),
adjusted with BH, with BY reported alongside. The tests' dependence structure is unknown, and BY
needs valid marginal p-values, so neither q value is decision-grade yet. Review (GPT, ea1b29f):
the previous-day window is the primary analysis and the 3- and 7-day windows are supplementary.
All three keep strict completeness.
Inference stays the independence t approximation so that only the alignment differs from
production. A simulation shows it is anti-conservative under autocorrelation, so the prototype is
not shown on any screen until the Phase 2 inference methods (docs/STATISTICAL_ENGINE_SPEC.md §3)
are reviewed. No `SCORING_VERSION` bump, because nothing displayed changes; the method has its own
`TEMPORAL_ANALYSIS_VERSION`. Phase 3 (adjusted regression) is a proposal with covariates chosen
from stated temporal and causal roles.

## D-047 Dependent-data inference prototype, frozen by pre-registered rules (2026-12-19, GPT review of PR #12)

`src/core/statistics/dependent.ts` and `src/core/scoring-engine/temporal-inference.ts` add
calendar-aware inference for daily series with gaps. They are a prototype that no screen, feature
or service imports (isolation test).
- **Primary methods:** a Bartlett HAC on calendar distance with fixed-b critical values, simulated
  for the exact statistic in `fixed-b-table.ts`; and a calendar moving-block bootstrap with
  percentile intervals.
- **Benchmarks:** the independence t approximation, a conventional HAC, a calendar shift test and
  an effective-sample-size correction.
- **Pre-registration.** The protocol (spec §3.4), with its grids, selection rules and the
  reviewer's acceptance targets, was committed before any run (e8e2fb8). Development and
  validation seeds are disjoint.
- **Development run:** no candidate met every target. The rules' fallbacks gave fixedB 0.5,
  blockConstant 3 and a minimum of 60 pairs, frozen in b787132.
- **Validation run** (once): neither primary method meets the targets in the primary regime.
  Failures concentrate at φ = 0.6: null rejection 0.09–0.11 at α = 0.05, 90% coverage 0.83–0.85.
  Results in `docs/STATISTICAL_INFERENCE_VALIDATION.md`.
- **Consequences.**
  - Nothing is wired and production is unchanged.
  - No `SCORING_VERSION` bump; the prototype has its own `INFERENCE_VERSION`.
  - Any changed parameter, refusal rule or method is a new version and needs fresh `confirm|…`
    seeds after review.


## D-048 Phase 2.1: two bounded candidates, both qualify on confirmation, none activated (2026-12-19, GPT review of PR #13)

`src/core/statistics/calendar-ar1.ts` and `src/core/scoring-engine/temporal-inference-v2.ts`
(`INFERENCE_V2_VERSION` 'inference-0.2.0') add two candidates. They are a prototype that no
screen, feature or service imports.
- **C1:** the fixed-b calendar HAC, with critical values from an i.i.d. bootstrap that keeps the
  observed dates (Rho & Vogelsang 2019).
- **C2:** GLS with calendar AR(1) errors and a restricted parametric bootstrap that re-estimates
  φ in each replicate.
- **Process.** The protocol (spec §3.6) was committed before any run (0838197). It was staged:
  screening, development, then one confirmation run on fresh `confirm21|…` seeds.
  - Selection was by fixed rules. C1 got b = 0.75 and minimum 30, C2 got minimum 30.
  - The selection was frozen in `V2_SELECTED` (298fba1) before confirmation.
  - Verdicts use Wilson intervals and need at least 100 evaluated datasets.
- **Result.** Both candidates meet Q1–Q4 on the confirmation seeds, with no robustness flag.
  - Q1 means no failing verdict. Most rates are inconclusive, and a few point estimates miss a
    target within Monte Carlo error.
  - C2 has much more power than C1 and the ESS benchmark. The simulation is C2's own model.
  - Details are in `docs/STATISTICAL_INFERENCE_VALIDATION_2_1.md`.
- **Consequences.**
  - Nothing is wired and production is unchanged.
  - No `SCORING_VERSION` bump.
  - Activation, longer windows or any changed setting need an independent review and new seeds.
  - The circular shift test is not promoted and the double bootstrap stays deferred.
  - ESS remains a benchmark.

## D-049 Phase 3: multivariable previous-day model, unwired; pilot selects no minimum (2026-12-19, owner-requested statistical-engine work)

`src/core/scoring-engine/multivariable-association.ts` (`MULTIVARIABLE_VERSION`
'multivariable-0.1.0') builds on Phase 2.1 C2. It uses the helpers
`src/core/statistics/regression-diagnostics.ts` and `calendar-gls.ts`. It is a prototype that no
screen, feature or service imports.
- **Estimand.** The previous-day association between video and the next day's domain score, per 30
  minutes, after measured covariates and calendar AR(1) errors. It is observational, not causal.
- **Models.** M0 is unadjusted. M1 is primary: pre-exposure sleep plus weekend terms. M2 is a
  sensitivity model that adds stress and work from the exposure day. Their ordering is unknown.
  All three use the same complete-case days.
- **Covariates.** The covariate roles come from a written causal diagram and a timing audit of the
  log. These are excluded:
  - same-day sleep, a possible mediator;
  - total screen time, which contains the exposure.
- **No new inputs or schema change.**
- **Inference.** Exact Prais–Winsten GLS with calendar gaps and a restricted parametric bootstrap
  (B = 499). BH runs across the four domains.
- **Refusals.** Typed refusal reasons, run in stages: design, fit and φ, influence, bootstrap,
  finiteness.
- **Process.** The protocol (spec §10) was committed before any simulation (d391fd4). Changes made
  before the pilot are listed in spec §12. The pilot ran once on `p3dev|…` seeds (3a5869e).
- **Result.** No minimum is selected.
  - **S3 fails at every candidate:** with exposure-dependent noise variance, null rejection is
    0.164 [0.107, 0.242].
  - **Tier P** has no failing verdict. The pooled null rejection (0.048) and the pooled 95%
    coverage (0.946) pass.
  - **A single planted entry error** escapes the DFBETAS rule in 22–48% of datasets, and the
    accepted tests then reject a true null 81–97% of the time.
  - Details are in `docs/STATISTICAL_INFERENCE_VALIDATION_3.md`.
- **Consequences.**
  - The confirmation run is not proposed without independent review and owner approval.
  - Any fix (wild bootstrap, a leverage or plausibility refusal, the unconditional Tier R rule) is a
    protocol v2 with new development seeds.
  - Nothing is wired and production is unchanged.
  - No `SCORING_VERSION` bump.

## D-050 Phase 3.1: protocol v2 (candidate W) pilot is negative; method development stops (2026-12-20, owner's Phase 3.1 instruction after the independent review of PR #15)

`src/core/scoring-engine/multivariable-association-v2.ts` (`multivariable-0.2.0`, protocol
`p3-v2`) uses `src/core/statistics/calendar-wild.ts`. It is a prototype that no screen, feature or
service imports. v1 (`multivariable-0.1.0`), its protocol, pilot and seeds are unchanged.
- **Candidate W.** Calendar Prais–Winsten whitening. The test is a restricted wild bootstrap
  (Rademacher multipliers on whitened, leverage-adjusted restricted residuals, reconstruction
  with the real calendar gaps, φ re-estimated in every replicate). The interval is an unrestricted
  wild bootstrap-t. Both studentize with HC3. B = 499.
- **Entries and leverage.** The D-041 plausibility rules refuse invalid exposure entries. An
  outcome-independent partial-leverage bound (max λ > 0.5) refuses designs where one day carries
  most of the adjusted exposure information. Leave-one-day-out is report-only for W. No day is
  ever deleted silently.
- **Samples and contract.** An M1-complete primary sample, plus a labelled common-complete
  comparison block (M0, M1, M2). Conflicting duplicate dates become missing and are listed. The
  result contract separates computational success from inference qualification (always
  `not_qualified` in this prototype).
- **Process.** The protocol (`docs/STATISTICAL_ENGINE_PHASE3_1.md`) was committed in b734021,
  before any v2 simulation. §13 records the pre-pilot implementation fixes. The pilot ran once on
  `p3v2dev|…` seeds at c133304: 8,650 datasets, 21.0 CPU-hours.
- **Result: no minimum is selected.**
  - At minimums 30, 45 and 60, the only failing criterion is S5: BH FDR 0.145 [0.103, 0.200] in
    the complete-null family P-null 365 d, φ 0.3, MCAR.
  - S1 to S4 hold. Tier P and Tier R have no W fail. The pooled Tier P measures pass (null rejection
    0.049, false alarm 0.048, coverage 0.944).
  - W corrects the v1 heteroskedasticity failure: R-hetero null rejection is 0.067 (v1 C2: 0.164).
  - W produces no spurious findings in the contamination scenarios. C2 has 12–38% there, depending on domain and history.
  - Under three decimal slips, W's accepted estimates are attenuated: −84% against the clean
    target, coverage 0.096. Below m = 100 no verdict covers this.
  - Details: `docs/STATISTICAL_INFERENCE_VALIDATION_3_1.md`.
- **Consequences.**
  - Under the pre-registered stop rule, v2 is a negative result and method development stops.
  - No v3, no tuning, no threshold change.
  - Confirmation is not proposed. `p3v2confirm|…` and `p3confirm|…` stay untouched.
  - The post-hoc observation that a calibrated method fails a complete-null S5 family with
    probability about 0.03 per family is reported for the reviewer. It does not change the result.
  - Nothing is wired and production is unchanged. No `SCORING_VERSION` bump.

## D-051 Phase 3.1 negative result accepted as final; Phase 3.2 is a research-only feasibility study (2026-12-20, owner decision)

- **Accepted as final.** The owner accepts the negative Phase 3.1 result (D-050) as final under
  protocol v2. Protocol v2, its pilot, seeds and reports stay unchanged, and PR #16 is not merged.
- **Phase 3.2 is authorised as research only:**
  - a literature review and a desk analysis;
  - no new engine, no simulation, no confirmation and no production change.
- **Report:** `docs/STATISTICAL_ENGINE_PHASE3_2_FEASIBILITY.md`. Its claims are labelled established
  [E], MindIndex evidence [M], derived [D] or conjecture [C], and its DOIs were resolved in
  Crossref.
- **Recommendation (for review, not adopted):**
  - **Track A:** repair the validation criteria first: equivalence margins, multiplicity across
    cells, unconditional harm metrics, held-out generators and powered Monte Carlo sizes.
  - **Track B:** a desk comparison of an MM pipeline against a Mallows-weighted pipeline.
  - **For the owner, outside Phase 3:** entry-time confirmation of unusual values, the only lever
    found for small-effect attenuation.
- **Gate.** Any implementation needs independent review and explicit owner approval.

## D-052 Phase 3.2 report accepted; Option A (Track A, validation criteria design) authorised (2026-12-20, owner decision)

- **Basis.** The owner accepts the Phase 3.2 feasibility report, revision 3 at `75c40f2`, as the
  basis for the decision, following two independent reviews.
- **Authorised: Option A only.** This is Track A: one standalone protocol-v3 criteria draft. It is
  desk work only.
- **Not authorised:**
  - Track B;
  - any estimator implementation;
  - simulations or a pilot;
  - changes to protocol v2;
  - confirmation;
  - production changes;
  - merging PRs #14–17.
- **Budget:**
  - one deliverable;
  - a target of 3 desk hours;
  - at most two independent-review rounds;
  - any future pilot must fit within a proposed maximum of 48 CPU-hours.
  - Scientific requirements are not weakened to fit the budget.
- **Stop rule.** Recommend closing Phase 3 (P5) if any of the following holds:
  - the criteria cannot be made scientifically defensible;
  - the required compute exceeds the budget;
  - the review allowance is exhausted.
- **Relation to D-050.** Protocol v2's "no v3" stop rule and the negative Phase 3.1 result stay
  unchanged and final. This decision authorises criteria design only. v2 data, seeds and generators
  can never qualify a method under v3.
- **Entry-time confirmation (P4)** will be considered separately, in the Phase 4 product and
  technical audit.
- **Deliverable:** `docs/STATISTICAL_VALIDATION_CRITERIA_V3_DRAFT.md`. After Track A, work pauses
  for owner approval.

## D-053 Track A criteria draft, revision 2 after independent review round 1 (2026-12-20, proposal for review; no owner decision on the criteria yet)

- **Review round 1.** The reviewer returned a major revision and did not recommend P5 yet. They
  reproduced revision 1's exact-power, veto and repeated-look arithmetic.
- **Revision 2 proposes the following design changes.** They are proposals, not decisions.
  - **Decision logic.**
    - Safety and adequacy are separated, and adequacy has no FAIL state.
    - Two display plans, P365 then P180, are tested by fixed-sequence testing.
    - Exactly one frozen candidate is evaluated.
    - K_fail = 192 is enumerated.
  - **Conditional endpoints** use fixed accepted counts m\*_c, which gives a fixed design-weighted
    target.
  - **The display procedure.** One display procedure covers domains and looks: BH at α-spending
    increments with total 0.075. Intervals are repeated confidence intervals.
  - **The v2 FDR and FWER limit of 0.10 is kept.** 0.13 is now only an option that needs owner
    approval.
  - **New gates:** G6R (Tier R assessability), G12 (wrong-sign display) and G13 (a
    distributed-contamination cell).
  - **Looks.** The 90-day look is dropped for budget reasons.
  - **Sealing and compute.**
    - The cost projection runs on development generators only.
    - The run has a hard 48 CPU-hour cap.
    - All overheads are budgeted: about 36.1 CPU-hours central and 44.9 pessimistic, conditional on
      W-like cost.
- **Relation to earlier records.** D-050, D-051 and D-052 are unchanged. Round 2 is the last review
  under D-052. If it finds a defect that needs another cycle, P5 is recommended.

## D-054 Phase 3 passive confirmatory inference route closed (P5) (2026-12-20, owner decision)

- **Decision.** The owner selects P5. This closes the current Phase 3 route of passive confirmatory
  inference.
- **Not started, and not to be started under this route:**
  - another revision cycle;
  - Track B;
  - a qualification pilot;
  - a confirmation run.
- **Protocol v3 is not approved.**
  - The Track A criteria draft (revision 2, `6ba2223`) never completed its final review. No round 2
    review result is recorded.
  - The draft qualifies no method.
  - It is preserved unchanged, apart from a status banner, for possible future research after the
    Phase 4 technical and psychometric audit.
  - Its review record is in `docs/validation/v3-reviews/`.
- **Historical results are unchanged.** That covers the negative results and decision records of
  Phases 1 to 3.2: D-049, D-050, D-051, D-052 and D-053, the validation reports and the pilot rows.
- **Production is unchanged.** No statistical prototype is wired, and the production association
  analysis stays exploratory (SCORING_SPEC §9.2).
- **Not merged.** PRs #14–17 stay open and unmerged.
- **Carried into the Phase 4 audit:**
  - entry-time confirmation (P4);
  - the production analysis's repeated-look limitation (KNOWN_ISSUES).
- **Next.** Phase 4 starts only with owner approval.

## D-055 Strategic pivot: Phase 4 comprehensive technical and psychometric audit (2026-12-20, owner decision)

- **Strategic decision.** The owner closed the Phase 3 route of passive linear-slope qualification
  (P5, D-054).
  - The decision followed independent research reports from GPT 6.3 Astra, Claude, Gemini,
    DeepSeek and Grok, as stated by the owner.
  - It is a strategic pivot. It does not abandon scientific rigour or future observational
    inference.
- **Checkpoint.** `604b87f` on `claude/sharp-hawking-73lsex` is the Phase 3 closure checkpoint.
- **Preserved.** D-054 and every historical record are preserved: negative results, source code,
  protocols, decision records and validation artefacts. Earlier negative qualification decisions
  are not reinterpreted.
- **Authorised: Phase 4 as a read-only audit.** Only documentation changes are allowed: the audit
  report (`docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md`) and coordination records.
  - **Baselines.** `main` is the production baseline. The stacked PR branches (#14–17) are
    inspected separately.
- **Not authorised:**
  - changing production code, the scoring engine, SCORING_VERSION or assessment configurations;
  - implementing new statistical methods;
  - running simulations;
  - using confirmation seeds;
  - merging PRs, which stay open during the audit;
  - changing repository visibility or GitHub settings without separate owner approval.
- **Mandatory product constraint.** Daily user burden must be minimised.
- **Next.** The final audit needs independent review and explicit owner approval before any
  implementation.

## D-P6-01 Phase 6: statistical inference engine research track established (2026-12-21, owner directive)

Phase 6 decisions use the `D-P6-nn` namespace, so they cannot collide with the Phase 5 numbering on
`claude/phase5-w1` (D-056 to D-066), which is not on this branch.

- **Decision.** The owner's Phase 6 directive opens an independent research track on the strongest
  scientifically defensible inference from longitudinal individual-level observational data.
  - The owner calls it an authorised change in task priority. It does not bypass phase gates or
    declare an unfinished phase complete. Phase 5 stays open.
  - Earlier decisions (D-049 to D-055, and D-054's closure of the Phase 3 route in particular) are
    preserved and not reinterpreted. Phase 6 is a new research question, not a revision cycle of
    the closed route.
- **Branch.** `claude/sleepy-dijkstra-63zq4h`, based on `7ca8e3f` (tip of
  `claude/sharp-hawking-73lsex`), so that every Phase 1–4 protocol, raw record and research module
  is available. Never merged into `main` without owner approval.
- **Authorised:** research documents, closed-form calculations, and (in later sessions) research
  simulations on the new seed namespaces in `docs/phase6/SEED_REGISTRY.md`. Expensive runs need a
  runtime and design report to the owner first.
- **Not authorised:** changing production scoring, analytics, configuration or user data; merging
  into `main`; closing phase gates; human-participant research; paid services; using any
  confirmation seed (`confirm|`, `p3confirm|`, `p3v2confirm|`; `p6confirm|` only under a frozen
  protocol at a pinned commit).
- **Relation to D-056.** D-056 lists simulations and passive confirmatory inference as outside the
  Phase 5 scope. The Phase 6 directive authorises research simulations on this separate track only;
  it does not widen Phase 5.
- **Session 1 outcome.** Root-cause analysis and identification only (`docs/phase6/`,
  `docs/validation/phase6-calcs/`); no simulation run. Resume file: `PHASE6_CHECKPOINT.md`.

## D-P6-02 Phase 6 review S1: conditional approval; session 2 scope (2026-12-21, independent review relayed by the owner)

- **Review.** Conditional approval to proceed to session 2. Recorded verbatim in
  `docs/phase6/reviews/S1-review.md`; response in `reviews/S1-response.md`.
- **Authorised for session 2:**
  - deliverable 4 (method comparison);
  - a draft simulation protocol v0;
  - inexpensive exploratory checks on development seeds only.
- **Not authorised:**
  - freezing the protocol;
  - expensive simulation runs before the revised design and the budget have had an independent
    review;
  - production integration;
  - confirmation seeds;
  - closing any phase.
- **Accepted from the review:**
  - three-zone Monte Carlo gates;
  - W kept as a benchmark only;
  - a common estimand defined before methods are compared;
  - two axes;
  - wording-specific scoring;
  - dependence-aware sensitivity intervals;
  - unconditional and conditional error rates reported with abstention;
  - Proposition 5 labelled with its assumptions;
  - randomized designs separating assignment from exposure.
- **Corrected after the review:** session 1 overstated the missing covariates. Work hours, ratings,
  session time, the device and the log's save time are recorded. The E5 conclusion is unchanged
  (formulation §1).
- **Deviation, disclosed:** the exploratory envelope was about 45 CPU-minutes, against the "few
  CPU-minutes" in the session 1 checkpoint. The plan was committed before the runs
  (`docs/phase6/EXPLORATORY_S2_PLAN.md`).

## D-P6-03 Phase 6 review S2: conditional approval; session 3 scope and protocol v0.1 (2026-12-21, independent review relayed by the owner)

- **Review.** Conditional approval for session 3. Recorded verbatim in
  `docs/phase6/reviews/S2-review.md`; response in `reviews/S2-response.md`.
- **Provisional decisions adopted from the review:**
  - θ_E3 as the primary passive estimand, θ_dyn as a secondary one;
  - SESOI 0.10 SD per 30 minutes, as a provisional research threshold;
  - G4 tolerance 0.02 and unacceptable rate 0.05; G5 0.05 and 0.10;
  - monthly product looks;
  - the full reliability and persistence grid;
  - W as a historical benchmark only;
  - Wald intervals in development, compared with profile intervals on a subset.
- **Done under the session 3 authorisation:**
  - generator v3 with continuity tests;
  - experimental P2, P3 and P7, plus B1 and R1 prototypes, in `tests/helpers/p6/`;
  - the targeted H-2 checks;
  - small benchmarks, each check under 30 CPU-minutes;
  - protocol v0.1 (`docs/phase6/05_SIMULATION_PROTOCOL_v0.1.md`), with v0 kept unchanged.
- **Proposed in v0.1, pending review:**
  - m1 conditioning set primary;
  - G4 unit and G5 definition (§8.3);
  - Bonferroni × Pocock-type multiplicity;
  - removal of the precision gate and of magnitude bands;
  - P2 demoted to a two-look comparator;
  - budget variant V2 (about 91 CPU-hours) with staged approvals.
- **Still not authorised:** the full simulation budget, the target run, protocol freeze,
  confirmation seeds, production integration, and closing any phase.
- **Deviation, disclosed:** smoke-seed by-products of the cost benchmark are cited as labelled
  design observations ([S]), against the seed registry's rule that smoke output is never reported
  (v0.1 §9).

## D-P6-04 Phase 6 review S3: conditional approval; session 4 scope and protocol v0.2 (2026-12-22, independent review relayed by the owner)

- **Review.** Conditional approval for a revised target run and bounded P7 checks. The V2 pilot and
  the direct W run are deferred. Recorded verbatim in `docs/phase6/reviews/S3-review.md`; response in
  `reviews/S3-response.md`.
- **Adopted from the review:**
  - m1 primary, v0 as a prespecified sensitivity;
  - G4 per path plus a dataset-level family endpoint;
  - G5 on effect analyses with revised inference; mixture metric at several fixed weights;
  - one simultaneous interval for both statement types;
  - no precision gate and no magnitude bands;
  - P2 and W as historical comparators, P8 secondary, P0 dropped;
  - usefulness strata on θ_E3.
- **Decided in session 4, within that scope:**
  - P7 is used for design-null calibration only, because its coefficient differs from θ_E3 elsewhere;
  - P3 is removed (clearly anti-conservative);
  - P3R is the only θ_E3 candidate, and it is **not qualified**: no method passed the pre-written
    Check 4 rule.
- **Done under the authorisation:** target run v0.2 (51.7 CPU-min) after its specification and
  manifest were frozen; Checks 4a, 4b and 4c on development seeds, each under 30 CPU-minutes.
- **Proposed in v0.2, pending review:** first analysed look 120; t mapping of the boundary; G5 rule;
  flatQ as a refusal; Check 5; manifest v0.3.
- **Pending with the owner:** U1, the number of exposures E, and whether to continue the passive engine
  or start with the randomized design.
- **Still not authorised:** the pilot, protocol freeze, confirmation seeds, production integration, and
  closing any phase.

## D-P6-05 Phase 6 review S4: conditional approval; session 5 scope and protocol v0.3 (2026-12-22, independent review relayed by the owner)

- **Review.** Conditional approval for session 5: a revised Check 5, a paired flatQ evaluation, an OLS-only R01 check, a small-sample
  correction study, preparation of manifest v0.3, the betting test as the G5 gate, and a randomized-design specification with a bounded
  benchmark. The passive pilot is deferred. Recorded verbatim in `docs/phase6/reviews/S4-review.md`; response in `reviews/S4-response.md`.
- **Adopted from the review:**
  - no universal statement about P7 and θ_E3;
  - the betting test as the formal G5 gate, Clopper–Pearson descriptive;
  - equivalence out of the first production-oriented objective;
  - E = 1 (short video) for development, one validation per further exposure;
  - process CPU time instead of elapsed time.
- **Results, exploratory:**
  - P3R's unadjusted interval passes Check 5. This supports continued development only;
  - the nine-look sequence from day 120 is outside the family limits in C04 (0.076);
  - passive usefulness by day 360 at θ_E3 about 0.16 is 0.08–0.23;
  - daily "no video" assignment reaches 0.44 (β 0.20) and 0.87 (β 0.40) at day 120; "30 minutes less" 0.18 and 0.47.
- **Decided within that scope:** t(n − k) stays the reference; flatQ stays a flag; daily assignment is the reference randomized design; its
  estimate comes from OLS and its test from GLS.
- **Proposed in v0.3, pending review:** first look 180 (Check 10), G4F-cell, G5-all, 60 eligible rows, no passive pilot.
- **Pending with the owner:** U1 (the reviewer proposes 50% by day 360 at θ_E3 0.16), E, whether the passive engine continues, whether "no short
  video on random days" is acceptable as a product experience, and the tolerated share of users with a wrong statement.
- **Still not authorised:** the pilot, the target run v0.3, the full A-4 grid, protocol freeze, confirmation seeds, human-participant
  experiments, production integration, and closing any phase.

## D-P6-06 Phase 6 review S5: limited development; session 6 scope and protocol v0.4 (2026-12-22, independent review relayed by the owner)

- **Review.** Conditional approval for limited development; the passive pilot is deferred. It recommends a session 6 that corrects the confirmed
  defects, sets joint requirements for usefulness and reliability, and revises the randomized-design specification. Recorded verbatim in
  `docs/phase6/reviews/S5-review.md`; response in `reviews/S5-response.md`.
- **Adopted from the review:**
  - G5-all (any wrong statement among people who are shown one) as a primary research gate, provisional limits 0.05 / 0.10;
  - G4F-cell with a complete three-zone rule;
  - one coherent primary analysis for the randomized design; GLS only as a test of the sharp null;
  - six safeguards for the target run v0.3, whose execution stays off in the code;
  - corrected ITT sign, missingness description and assignment wording;
  - no passive pilot; measurement first, randomized design second.
- **Results, exploratory:**
  - with 5% false alarms per person, no engine can keep wrong displays below 10% when 80% of the people have no association (arithmetic);
  - at β 0.20 no constant boundary studied makes the passive engine useful and reliable at once (post hoc);
  - Check 11 (paired re-analysis, no new seed): the forward-filtered estimator met its pre-written rule, one condition without margin;
  - coherent power of daily "no video" at day 120: 0.36 (β 0.20) and 0.81 (β 0.40). The 0.44 and 0.87 of D-P6-05 belong to the sharp null only.
- **Proposed in v0.4, pending review:** the forward-filtered estimator as primary, the w* rule, no Check 10 under the present limits, level 0.01 for
  the directional sentence, and stopping passive inferential statements.
- **Pending with the owner:** whether passive inferential statements stop, whether "no short video on random days" is acceptable, the tolerated share of
  wrong statements, U1, and the requests to the reliability study P1-R.
- **Still not authorised:** the pilot, Check 10 without the owner's decision to keep the passive layer, the target run v0.3, the full A-4 grid, protocol
  freeze, confirmation seeds, human-participant work, production integration, and closing any phase.

## D-P6-07 Phase 6 review S6: corrective development; session 7 scope and protocol v0.5 (2026-12-22, independent review relayed by the owner)

- **Review.** Conditional approval for corrective development; major revision before any validation of the randomized design. Recorded verbatim in
  `docs/phase6/reviews/S6-review.md`; response in `reviews/S6-response.md`. Session 7 opened no development seed and ran no simulation.
- **Adopted from the review:**
  - OLS is the provisional reference analysis of the randomized design; the forward-filtered estimator (FWD) of D-P6-06 is **not** primary;
  - corrected interval inversion, one definition of each estimator for all calculations, and the withdrawal of "carryover adds no bias";
  - sharp and weak null hypotheses are evaluated separately;
  - Check 10 is no longer planned;
  - display reliability is **certified** against one maximum share (provisionally 10%), separate from the design aim (5%) and the certification error
    (5%). This relaxes the earlier rule after results were seen, so it applies to future runs only. The FAIL verdicts on session 5 records stand;
  - w* is reported with a lower confidence bound; sentence and interval use one level (candidate 0.01);
  - hard CPU limits and exact shard checks in the target runner, whose execution stays off.
- **Results (calculations and existing records, exploratory):**
  - in the review's own enumeration OLS has a larger finite-sample bias than FWD. A form without projection (PRED) is exactly unbiased;
  - filtered estimators need the day's test **before** the day's assignment is known; otherwise they are off by up to 0.41 of the same-day effect;
  - state-dependent missing scores bias OLS measurably in a null configuration (−0.033, SE 0.006);
  - 120 days need an effect of 0.63 (level 0.05) or 0.78 (level 0.01) standard deviations of the daily score for 80% power (OLS);
  - r cannot be identified from same-day replicates without strong assumptions and is replaced by the observable SD of the daily score for planning.
- **Proposed in v0.5, pending review:** PRED as the candidate, the certification rule, the measurement analysis specification. `PROPOSAL_CHECK12.md` is written and
  **not** recommended now.
- **Pending with the owner:** passive statements yes or no; "no short video on random days" with the test before the instruction; the maximum share of people with a wrong statement;
  the smallest effect that would matter to a user.
- **Still not authorised:** Check 10, Check 12, the target run v0.3, the pilot, the full A-4 grid, protocol freeze, confirmation seeds, human-participant work,
  production integration, and closing any phase.

## D-P6-08 Phase 6 review S7: corrections, measurement and plausibility; session 8 scope (2026-12-22, independent review relayed by the owner)

- **Review.** Conditional approval for corrective and measurement development; the individual randomized design is paused. Recorded verbatim in
  `docs/phase6/reviews/S7-review.md`; response in `reviews/S7-response.md`. Session 8 opened no development seed and ran no simulation.
- **Adopted from the review:**
  - "different effects make the redraw test conservative in large samples" is withdrawn. Four claims are kept apart: unbiased equation, exact sharp-null
    test, weak-null validity under conditions, calibration in named simulations;
  - one certification procedure with three states; REFUTED is final at once, CERTIFIED only at the planned size;
  - values of w* from null cells that do not match the effect cells carry the mark "unmatched null";
  - predictors are fixed in advance or come from a separate earlier period; seven conditions for "test first, instruction afterwards";
  - Check 12 is not run.
- **Results (calculations, records and literature; exploratory):**
  - the size without conditions can reach 0.22 (level 0.05) or 0.057 (level 0.01) at 120 days in the worst case;
  - an endless test would lower the needed effect only from 0.78 to about 0.60 to 0.66 SD of the daily score (scenario);
  - the strongest related published effect is about 0.33 SD, after two weeks without mobile internet.
- **Proposed, pending the owner and the reviewer:** stop the individual experiment on short videos and next-day scores; for one person and small next-day effects
  describe and abstain; move the weight to measurement.
- **Not changed:** production scoring, analytics, app, protocols v0.1 to v0.5, earlier verdicts. No phase is closed.

## D-P6-09 Phase 6 review S8: individual experiment leaves the active roadmap; session 9 scope (2026-12-22, owner decision relayed with the independent review)

- **Review.** Conditional approval for the measurement-focused, paper-only stage. Recorded verbatim in `docs/phase6/reviews/S8-review.md`; response in
  `reviews/S8-response.md`. Session 9 used no seed, ran no simulation and changed nothing under `src/` or `tests/`.
- **Decided by the owner (review §6):** the 120-day individual randomized experiment on short videos and next-day scores is retired from active development. Its
  mathematics, code, negative results and the ways to reopen it are kept.
- **Adopted from the review (corrections):** D1 to D6 (`docs/phase6/STATISTICAL_CORRECTIONS_S9.md`). `08` and `09` have a version 0.2; the first versions stay as records.
- **Results (calculation, literature, code reading; no validation):**
  - no study found shows a next-day effect of the needed size, and none excludes it;
  - two sessions of an unchanged person can differ by 1.3 to 1.6 units of d′, 31 to 78 ms or 8 answers per minute through trial sampling alone;
  - the reaction score ignores missed signals;
  - on the only phone tested (Phase 5, F-S4A-1) no reaction session was valid. That measurement stays deferred (D-065).
- **Recommended, not decided:**
  - timing measurement first; then correct wordings; balanced forms; a reliability study only if more than description is wanted;
  - rank among the person's reference days instead of bands on a scale;
  - no estimator, test or interval of Phase 6 goes into the app;
  - a new text of the research conclusion (`docs/phase6/12_REPORTING_AND_CLAIMS.md` §10).
- **Not changed:** production scoring, analytics, app, protocols, earlier verdicts, D-056 to D-066. No phase is closed.

## D-P6-10 Phase 6 review S9: corrections in place; end of the statistical research cycle recommended (2026-12-22, independent review relayed by the owner)

- **Review.** Corrections approved with minor changes; protocol draft needs revision; reporting and roadmap conditionally approved; further Monte Carlo work deferred. Verbatim:
  `docs/phase6/reviews/S9-review.md`; correction record: `reviews/S9-response.md`.
- **Done in session 10:** corrections in the existing documents only. No simulation, no seed, no change under `src/` or `tests/`.
- **Recommended by reviewer and agent, not decided by the owner:** camera timing check first; no cognitive-effect summary in personal experiments; index off the main screens;
  recent and dated reference instead of bands; no level 4 sentences; Phase 5 release work beside it.
- **D-P6-09, note:** the retirement of the 120-day experiment rests on the relayed review text. A confirmation in the owner's own words is still open.
- **Not changed:** app, scoring, earlier verdicts, Phase 5 decisions. No phase is closed.

## D-P6-11 Index off the screens, experiments without score comparison, camera check, 120-day experiment retired (2026-12-22, owner decision)

- **Decided by the owner directly**, on the agent's four recommendations: (1) carry out the camera timing check with a second phone; (2) keep habit tracking and remove the
  comparison of test scores from personal experiments; (3) take the MindIndex number off the main screens and show four tasks in their own units; (4) retire the 120-day
  experiment. Point 4 confirms D-P6-09.
- **Replaces D-065 in one point:** R2 and R2-S are to be scheduled again. F-S4A-1 to F-S4A-3 stay open and stay release blockers.
- **Plan:** `docs/phase6/14_APP_SIMPLIFICATION_PLAN.md`. Scoring formulas, `SCORING_VERSION`, schema and stored records do not change.
- **Still open:** the branch for the app work; the criteria of the camera check; the proposal in §5 of the plan.
- **Not decided:** merge into `main`, release, closing a phase.
