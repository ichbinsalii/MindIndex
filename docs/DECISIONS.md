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

## D-056 Phase 5 authorised, limited scope: W1 steps 1–2, matching W3 work, W2 E0 specifications (2026-12-20, owner decision)

- **Phase 4.** It is accepted and closed: independent review round 3 returned ACCEPT WITH MINOR
  REVISIONS, recorded in audit revision 3 (Appendix D).
- **Authorised implementation (W1 steps 1–2):**
  - P0-2: descriptive Insights;
  - P0-3 (a): privacy statement correction;
  - P0-4: backup integrity and provenance;
  - P0-1: physical-device verification.
- **Also authorised:**
  - **W3:** the matching user-experience deliverables for each of these features. W3 is a
    continuous workstream, not a deferred final phase.
  - **W2 E0:** specifications for Stroop, Task Switching, Response Inhibition, Verbal Memory and
    Prospective Memory, as documentation only. All agreed psychometric, qualification and
    scheduling gates stay in force.
- **Scientific safeguards:**
  - Insights loses its unsupported inferential labels, q-values, strength classifications and
    automatic ranking;
  - the original four assessments are preserved;
  - Phase 3 stays closed, and no new confirmatory statistical methods are introduced.
- **Provenance.** The policy with separate metric-consistency states is approved, with these
  conditions before release:
  - the scoring-version equivalence table is produced;
  - material-impact criteria are defined **before** the migration is evaluated;
  - the migration's effects are measured on fixtures and demo data, and reported: baseline changes,
    excluded sessions, calibration resets and score shifts;
  - the owner approves if the criteria are exceeded;
  - historical measurements are never silently deleted or rewritten.
- **Repository:**
  - PRs #14–#17 stay unmerged.
  - Implementation starts from the verified `main` baseline `49d6ddf` on a new branch,
    `claude/phase5-w1`.
  - The necessary Phase 4 documentation comes in through a reviewed, documentation-only transfer.
  - No unqualified Phase 3 research code may enter the production branch.
  - D-054, D-055 and all negative research results are preserved.
- **Reporting.** After each P0 item: the changes, the affected files, the commit SHA, the
  `npm run check` result, the CI status, the remaining risks, and screenshots where applicable.
- **Not authorised:**
  - W2 E1;
  - research data collection;
  - simulations;
  - passive confirmatory inference;
  - destructive encryption-key changes;
  - PR merges;
  - GitHub settings changes;
  - any work beyond W1 steps 1–2, except the authorised W2 E0 and matching W3 work.
- **Next.** Stop at the scope boundary and report for independent review.

## D-057 P0-2 descriptive Insights: fixed-band day comparisons, `compare-1.0.0`, no `SCORING_VERSION` bump (2026-12-20, implementation decision within D-056; for independent review)

**Context.** D-056 authorises P0-2 and requires removing unsupported inferential labels,
q-values, strength classifications and automatic ranking from Insights, without introducing new
confirmatory methods. The Phase 4 audit §3.3 specifies the replacement.

**Decision.**
- Insights and the PDF report show only descriptive comparisons of the person's own days
  (SCORING_SPEC §9.10): 90 days ending yesterday, same-day pairing, fixed bands identical for
  everyone, at least 7 days in each group, n / median / quartiles per group and the difference of
  medians, with missingness counts and the fixed disclaimer. No p, q, interval, strength class,
  reportability or ranking.
- What is shown, and in which order, never depends on a result: the pinned or suggested
  question; one variable chosen by the person against all four domains in battery order; the
  four fixed log pairs. The report lists the three question pairs and the four log pairs, always
  all rows.
- The early observations (user-median split with a reportability filter) and the data-progress
  card ("tested patterns need two weeks") are removed from Insights. The question card no longer
  estimates a date when a pattern could appear.
- `analyzeAssociations`, `buildAssociations` and `earlyObservations` stay in the codebase with
  their tests, unused by any screen. Their removal belongs to P2-11 (out of scope).
- The display method has its own version, `DAY_COMPARISON_VERSION = 'compare-1.0.0'`.
  `SCORING_VERSION` stays `score-1.6.0`.

**Why no `SCORING_VERSION` bump.** Task formulas, metrics, eligibility, calibration, baselines
and scores are unchanged, and comparisons are not stored. `SCORING_VERSION` is part of the
baseline fingerprint and is stored on every new session, so a bump would start mixing stored
versions before P0-4 defines the version-equivalence table and the migration criteria. This
departs from the `score-1.6.0` precedent, which bumped for a lifestyle-analysis-only change; the
versioning policy (SCORING_SPEC §10) now says that the displayed lifestyle comparison carries its
own analysis version. The P0-4 equivalence table will record `compare-1.0.0` against
`score-1.6.0`. If the reviewer prefers a bump, it should be made inside P0-4 under its migration
criteria.

**Consequences.** Fewer statements on screen, and none that claims a pattern. A difference
between two groups of days can still be read as meaningful; the fixed disclaimer, the method
text ("no significance test, no confidence interval, no strength label and no ranking") and the
visible group sizes are the mitigation. Same-day pairing keeps the temporal-order limitation
(stated on screen).

## D-058 P0-4 provenance and metric consistency: implementation, schema 8, `score-1.7.0` (2026-12-20, implementation decision within D-056; for independent review)

**Context.** D-056 approves the provenance policy with separate metric consistency states and
requires the scoring-version equivalence table, measured migration effects, pre-defined
material-impact criteria and that historical measurements are never silently deleted or
rewritten. The protocol is `docs/PHASE5_P0-4_PROVENANCE.md` (sections 1–4 frozen at revision 1,
reviewed; `score-1.7.0` approved there).

**Decision.**
- Two separate labels per personal session: provenance (`local`, `restored`, `unknown`) and
  consistency (`consistent`, `not_verifiable` with reason `version` or `malformed`,
  `inconsistent` with reason `mismatch`). Schema 8 adds three nullable, CHECK-constrained columns
  to `sessions` and a `migration_events` table. Demo rows keep null labels.
- Consistency is computed in pure core code (`checkConsistency`): structural checks, version
  lookup in the equivalence table, then recomputation from stored trials with the current scorer
  and the saveRun derivation. The only historical allowance is the `score-1.0.0` reason order
  (`timing_poor` first), established by the historical scorer goldens.
- Labels are written in three places only: `sessionsRepo.save` (`local`, computed, caller labels
  ignored), restore (`restored`, computed from the file's content, file labels ignored) and the
  one-time schema-8 migration (`unknown`, computed). The migration updates only the new columns,
  inside the migration transaction, and records one dated event with the counts.
- Import rejects the whole file when any record is `inconsistent` (`inconsistent_records`) or
  malformed (`invalid_records`); nothing is written and the existing database is unchanged.
  `not_verifiable` records with an unknown version are accepted and counted in the preview.
- Only `consistent` personal records (and isolated demo records) enter calibration and scoring
  (`isQualifiedForCalibration`, `score-1.7.0`). Excluded records stay in History and on Trends
  ("Kept, not scored") with raw values and reasons; no score, never called verified. The
  migration date is a chart-context marker.
- Delete-all also clears `migration_events`; a test asserts that every table created by any
  migration is wiped. Exports include `migrationEvents`; imports never read them.

**Why.** Restored or pre-existing records whose stored outcome cannot be reproduced from their
trials must not move a personal baseline, but must not disappear either. Keeping provenance and
consistency apart lets a restored record that reproduces exactly count like a local one.

**Consequences.** A user restoring an old backup sees the unverifiable part kept but unscored;
the measured effect on D1–D6 is reported in the protocol §5 against C1–C9. Device-shape,
`localHour` and ISO-timestamp validation of imports remain open (SECURITY_AUDIT F-06).

## D-059 Phase 5 S3 closed; strict eligibility kept; migration impact disclosure, forward backup compatibility, S4 and security hardening authorised (2026-12-20, owner decision)

**Context.** The independent review accepted the S3 implementation and evaluation at checkpoint
`6c37b1b` (review round 2 closed). The owner chose option (c): approval with conditions.

**Decision.**
1. **Strict consistency eligibility (D-058 confirmed).**
   - Only consistency-checked personal records qualify for calibration and scoring.
   - Provenance alone never decides eligibility.
   - Unverified and inconsistent historical records stay preserved and accessible.
   - Unverified records cannot optionally be included.
   - No automatic recalibration.
   - Historical measurement payloads are never rewritten or deleted.
2. **Conditional acceptance of the C6/C7/C9 exceedances** (protocol §5.5–5.6). They are accepted as
   documented consequences of the approved exclusion policy, subject to the remaining release
   conditions.
   - **Preserved unchanged:**
     - the thresholds and the frozen protocol sections;
     - the declared D5/D6 sets;
     - both evaluation harnesses and both pinned outputs (r0, r1);
     - the historical golden fixtures;
     - every reported negative outcome.
   - **What the results are:** an exceeded threshold is not redefined as passed. D5/D6 are
     reference-sensitive synthetic stress scenarios. They are neither representative real-world
     estimates nor mathematically established upper bounds.
   - **The C6 threshold:** the five-point C6 threshold stays a provisional operational criterion,
     not a validated psychometric property.
   - **No more data:** no further simulations or synthetic evaluation datasets.
3. **Migration impact disclosure authorised.** It is minimal, scientifically honest and
   user-facing.
   - **What it reports:**
     - records retained and excluded, with reasons;
     - whether reference values, historical scores or score availability, and descriptive
       comparisons changed;
     - stated uncertainty where the exact impact is unknown;
     - that a software-induced score change is not a change in cognitive performance.
   - **How it is shown:** dismissible, with persistent access; migration and restore are kept
     distinct; English and Turkish; existing design system.
   - **Specification first:** a specification precedes the implementation
     (`docs/PHASE5_MIGRATION_DISCLOSURE.md`).
   - **Back to the owner:** a material architectural or backup-contract change returns to the
     owner first.
4. **Forward backup compatibility.** Unsupported backups are explicitly and safely rejected.
   - **Kept as is:**
     - structurally compatible records with an unsupported scoring or assessment version stay
       `not_verifiable`;
     - unknown finite metric keys alone are not corruption.
   - **Never coerced:** unsupported task identifiers, outcomes or structures are rejected before
     any data is replaced.
   - **The error message** distinguishes unsupported from corrupted where technically possible.
   - **Not built:** general forward-version conversion, partial restore and speculative scorers.
5. **S4 native-device validation** is authorised after the disclosure and its deterministic
   checks.
   - A written device matrix comes first.
   - Physical Android and iOS devices are used where available.
   - The device, operating system, build, runtime and commit are recorded.
   - Web, simulators and V8 tests are never presented as device evidence.
   - Pending items are marked pending.
6. **A separate security and dependency hardening work package** is authorised.
   - **Scope:** F-05, the F-06 remainder, Dependabot assessment, production versus development
     vulnerabilities, Expo/React Native/Reanimated/Worklets and Actions compatibility, lockfile
     integrity.
   - **Order:** a risk-ranked inventory and plan come first; narrowly scoped compatible fixes may
     follow.
   - **Owner approval required for:** SDK upgrades and scoring-relevant, backup-contract or
     architectural changes.
   - **Never:** `npm audit fix --force`, Dependabot auto-merge or GitHub settings changes.
   - **Release blockers:** unresolved material security or integrity risks.
7. **Reciprocal critical review** continues at every substantive checkpoint.

**Still not authorised:**
- merges;
- reopening Phase 3 inference;
- Phase 6 or 7;
- new cognitive assessments beyond the E0 specifications;
- GitHub settings changes;
- weakening validation requirements.

PRs #14–17 and their evidence are preserved.

**Consequences.** Production release stays blocked until all of these are complete:
- the disclosure;
- native-device verification;
- the relevant security remediation;
- final release approval.

**Execution order:**
1. This record.
2. The disclosure specification.
3. The implementation and tests.
4. The disclosure checkpoint review.
5. S4.
6. The security plan.
7. Isolated security checkpoints.

## D-060 Schema 9 and the migration impact disclosure authorised for implementation (2026-12-20, owner decision)

**Context.** The independent review of the disclosure specification (revision 0, `05ca9fd`)
returned MINOR REVISION with six required corrections, M1–M6. Specification §7 had asked the
owner to authorise an additive schema 9.

**Decision.** The owner explicitly approves:
- the additive schema 9 with the `integrity_notices` table. Minimal extra columns or constraints
  inside that table are allowed where M1–M6 need them;
- the implementation of the disclosure;
- the corrections M1–M6:
  - **M1:** event identity, snapshot consistency, concurrency;
  - **M2:** historical migration attribution;
  - **M3:** the counterfactual means "the existing analytics rules without the additional
    consistency-eligibility filter". It measures a mechanical effect, not a valid alternative
    estimate;
  - **M4:** separate engine-value and displayed-value counts;
  - **M5:** accurate wording for retention, restore, replacement and exclusion, in English and
    Turkish;
  - **M6:** forward backup compatibility (`unsupported_records`) in a separate commit;
- replacement of active notices after a successful restore. The technical migration history
  (`migration_events`) is kept separately and is never presented as an assessment of unrelated
  restored data;
- the additional deterministic acceptance tests.

No further owner approval is needed inside this scope. A newly found material architectural
change outside it goes back to the owner with evidence and alternatives.

**Notices.** They are:
- encrypted at rest (the existing database);
- device-local;
- never exported or imported;
- wiped by delete-all;
- isolated from demo data.

**Must not change:**
- the frozen P0-4 protocol, the D1–D6 sets, the C1–C9 thresholds and the r0/r1 evidence;
- the historical goldens;
- strict consistency eligibility;
- the scoring algorithms, rounding and tolerances;
- the Phase 3 conclusions.

C6, C7 and C9 stay recorded as exceeded and conditionally accepted.

**Not authorised:**
- new simulations or datasets;
- dependency upgrades;
- unrelated refactoring;
- merges;
- GitHub settings changes;
- Phase 6 or 7.

**Stages.**
- A: specification revision 1, `docs/PHASE5_MIGRATION_DISCLOSURE.md`.
- B: persistence and lifecycle.
- C: impact computation.
- D: the user-facing disclosure.
- E: forward compatibility.
- F: the independent review checkpoint.

Production release stays blocked pending implementation review, device validation, security
remediation and final owner approval.

## D-061 Roadmap amendment: Phase 5.5, market validation and commercial feasibility (2026-12-20, owner decision; roadmap only)

**Context.** Engineering excellence is necessary but not sufficient for commercial viability. Before
committing extensive further scientific and technical resources, the owner wants evidence that
MindIndex solves an important enough problem, holds sustained engagement and attracts genuine
willingness to pay.

**Decision.** Phase 5.5, *Market Validation & Commercial Feasibility*, is added to the roadmap.

**Work packages:**
- 5.5.1 Market and competitor analysis.
- 5.5.2 Target customer segmentation.
- 5.5.3 Potential customer interviews.
- 5.5.4 Minimum commercially viable product definition.
- 5.5.5 A 21-day pilot with about 20–30 users.
- 5.5.6 Activation, retention, abandonment and qualitative feedback analysis.
- 5.5.7 Willingness-to-pay and pricing experiments.
- 5.5.8 Commercial feasibility report with a Go / Pivot / Stop recommendation.

**Principles:**
- Target about 45 calendar days, in parallel where appropriate.
- Initial market validation does not require all nine cognitive assessments.
- Stated willingness to pay is kept apart from demonstrated purchasing behaviour.
- A small convenience sample is never presented as representative market evidence.
- Assess whether the value delivered justifies the daily assessment burden.
- Scientific integrity, privacy and the local-first architecture are preserved.
- No personal research data is collected without appropriate consent and authorisation.
- The relevant security and physical-device requirements are met before users are exposed to the
  application.
- No scientific or engineering acceptance criterion is weakened for commercial reasons.

**Restrictions.**
- This is a roadmap amendment only. It does not interrupt the authorised schema 9 and disclosure
  work (D-060).
- It starts no implementation and no participant recruitment.
- Market research and customer discovery may later be authorised independently of software work.
- Phases 6–9 and their existing scope are preserved. Their scope is set by the owner and is not
  restated in this repository.

**Caveats recorded with the amendment (reciprocal review, for the owner):**
1. *Measurement in a local-first app.* There is no telemetry, by design. Activation, retention and
   abandonment in 5.5.6 therefore need either an opt-in, consented export or study-specific
   self-report. Both are research data collection, which D-056 did not authorise. A separate
   privacy and consent decision is needed before 5.5.5.
2. *Precision.* With 20–30 users over 21 days, a retention estimate has a wide uncertainty interval:
   for 15 of 25 retained, a 95 % interval is roughly 39–79 %. The pilot can reveal problems and
   motivations; it cannot establish a retention rate.
3. *Order.* Before the pilot exposes users to the app, D-059/D-060 require device validation (S4)
   and the relevant security remediation. The 45-day target may therefore be bounded by those
   gates rather than by the market work itself.
4. *Burden versus value.* The daily task burden is a product hypothesis to test explicitly. A pilot
   without a value proposition visible before the baseline completes will mostly measure that
   delay.

## D-062 Migration impact disclosure accepted with minor corrections; risk-proportionate validation (2026-12-20, independent review of checkpoint 50d9fa1, owner decision)

**Verdict.** Stages A–F of D-060: ACCEPT WITH MINOR CORRECTIONS. No further full review round
unless a material defect or scope change is found.

**Decisions.**
1. The schema-8 scoping of the historical P0-4 evaluation harnesses is accepted. Both pinned
   outputs stay as they are; the schema-9 lifecycle and transaction tests stay separate.
2. The security-test error-category changes, and `unsupported_records` for every relevant closed
   set, are accepted. Records rejected before stay rejected.
3. `newer_version` is reworded (EN and TR): the file uses a format this version cannot read; a
   newer MindIndex is offered only as a possibility.
4. The displayed-value definition is accepted: baseline-relative task points and the composite
   index. Raw task measurements are not part of that count.

**Corrections made at this checkpoint.**
- R1: the dataset fingerprint is documented as a non-cryptographic, collision-possible identity
  check, not a proof of equality (`integrity.ts`, spec R1.7). No new dependency.
- R2: `otherwiseEligible` counted every excluded completed daily/full record, ignoring the task's
  daily variant and the first-session-of-the-day rule, so it could overstate. It now counts an
  excluded record only when it is a selected daily point in the analytics without the filter,
  which is its stated definition. A targeted test covers a later same-day run, another variant, a
  single run and an earlier same-day run; the earlier implementation fails it.
- R3: the `newer_version` wording, with EN and TR regression tests.

**Risk-proportionate validation (applies from now on).**
- Rigorous verification for scoring, scientific claims, data integrity and security.
- Focused regression tests for ordinary functionality.
- Lightweight validation for low-risk presentation and wording changes.
- Avoid unnecessary review cycles and speculative pre-release complexity.

**Next.** S4 as already authorised: the device-validation matrix first, with reproducible Android
and iOS instructions covering visual appearance, accessibility, disclosure computation cost and
native database behaviour. No physical-device evidence is fabricated; unavailable checks stay
pending; all release blockers stay. Phase 5.5 stays recorded only (D-061); no recruitment without
authorisation. No merge, no scoring change, no simulations, Phase 3 stays closed.

## D-063 S4-A: Android-only device validation; security and dependency assessment in parallel (2026-12-20, owner decision)

**Context.** The owner has no access to Xcode.

**Decision.**
- S4-A is the Android-only physical-device pass, on the owner's Samsung Galaxy S23 FE
  (`docs/release/S4A_ANDROID_S23FE.md`).
- Every iOS requirement stays **Pending** and is never treated as passed. iOS validation remains a
  prerequisite for an iOS release, but does not block unrelated work.
- The APK is built from the latest accepted checkpoint and keeps the existing application ID
  (`app.mindindex.client`) and the existing EAS-held Android keystore, so the update installs in
  place over the current app and its data (migration test).
- The security and dependency assessment runs in parallel (`docs/SECURITY_DEPENDENCY_ASSESSMENT.md`).
- No resources go to iOS builds, signing configuration or UI polishing at this stage.

**Recorded with the decision.**
1. *The build is the owner's step.* The keystore is held by EAS under the owner's Expo account.
   This session has no Expo credentials, and its network policy blocks the Expo hosts. Building
   here, or locally with a new key, would produce an APK that cannot update the installed app.
   The owner runs `eas build -p android --profile preview` from the branch head, after checking
   that its app code is identical to the accepted `a09daa7` (only docs, tests and the S4 kit differ).
2. *Coverage.* The S23 FE is an upper-mid-range, 120 Hz phone. It fills slot AND-1 only. The
   low-end Android slot (AND-2) and both iOS slots stay Pending, so P0-1 is not complete after
   S4-A.
3. *Real data.* The in-place test runs on the owner's real data. The instructions require a JSON
   export saved off the phone before the update and before any synthetic restore, and forbid
   uninstalling.

## D-064 F-S4A-1: D1 and C4 approved; C1 feasibility only; C2 and C3 not authorised (2026-12-20, owner decision)

**Context.** Finding F-S4A-1 revision 1: the trial-level `timing_unstable` flags invalidate every
reaction-time session on the S23 FE. Session timing quality is `good`. The finding predates
schema 9.

**Decision.**
- **D1 (offline reconstruction from the export) and C4 (documenting `valid_trial_count`) proceed.**
- **C1 is a technical feasibility investigation only, not an implementation.**
- **C2 (narrowing the flag rule) and C3 (unstable share in quality) are not authorised.**
- Scoring thresholds and historical records are preserved.

**Requirements stated with the decision.**
- Document whether a seed-based reconstruction can tell actual delays from intended waits, and its
  identifiability limits.
- Do not assume that delays before the onset timestamp are harmless until the timestamp's relation
  to physical presentation is established.
- Do not equate a UI-thread frame callback with display presentation.
- Include the accuracy-based tasks, in particular the attention session with 49 of 60 trials
  flagged.
- Assess clock domains, native touch timestamps, refresh-rate variability and event-dispatch latency.
- Define acceptance criteria before any replacement timing architecture is implemented or tested.

**Recorded with the decision.**
1. *D1.* A read-only tool with synthetic validation was built under `tests/release/d1/`. It gives an
   upper bound on the onset lag, proves "(b) did not fire" when that bound is ≤ 51 ms, and proves
   "only (a)" on flagged unanswered trials. It cannot separate a late waiting timer from a late
   onset, cannot confirm or exclude (a) directly, and says nothing about physical presentation. It
   has not yet run on owner data: the export was not provided to this session.
2. *C4.* Done, in SCORING_SPEC §2 item 5 and the `MetricKey` comment. No scoring change.
3. *C1 feasibility.* No timestamp available in the app is physical presentation. Both the native
   touch timestamp and `performance.now()` are probably `CLOCK_MONOTONIC`, which still needs a
   device check. External high-speed video is the required ground truth.
4. *Revision 1 withdrawals.* The claim that pre-onset delays do not bias RT is withdrawn as unproven.
   The claim that C1 measures what the flag claims is withdrawn.
5. *Prospective acceptance criteria and the plan R0–R3* are in finding §8–§9. The criteria need
   owner approval before any measurement.
6. *Process.* The board claim for this work was made after the first edits; it was disclosed in the
   reply.

**Addendum (2026-12-21, owner review).**
- D-064 is provisionally accepted. The D1 tooling and C4 are accepted on the reported validation.
- C1 stays a feasibility investigation only.
- AC6 is accepted. AC1–AC5 had to be revised before approval:
  - AC1: signed bias, absolute error, dispersion and tails;
  - AC2: explicit between-mode and between-run estimands;
  - AC3: absolute error, false-positive and false-negative flagging, and a rule for sparse data;
  - AC4: reproducible load conditions with quantitative rules;
  - AC5: clock-domain equivalence separated from event-dispatch latency;
  - the video reference's resolution, rolling shutter, contact ambiguity and uncertainty accounted
    for.
- Thresholds are provisional engineering tolerances, justified against within-person use.
- R1 precedes R2. No implementation change is authorised, and no new research phase, simulation
  campaign or architectural rewrite.
- The revised criteria are in finding §8. They still await approval.

**Addendum 2 (2026-12-21, owner review of R1).**
- R1 is provisionally accepted as a **diagnostic result, not a root-cause identification**.
- Required before proceeding:
  - separate the 22 confirmed criterion-(a) trials from the inferred ones;
  - do not equate the monitor callback interval with the display refresh rate;
  - withdraw the claim that intervals below P95 are jitter rather than stalls;
  - record the false-start classification defect (F-S4A-2) and the invalid-reason ordering
    (F-S4A-3) as separate issues, not fixed;
  - give complete AC1–AC6 for owner review;
  - propose a minimal supplementary physical check for attention and working memory, not a full
    validation campaign.
- Done in finding rev. 2.3:
  - §10.1 attribution table;
  - §5 items 4–5;
  - §11 and KNOWN_ISSUES;
  - §8 revision 3, with no threshold changed (§8.6);
  - R2-S (§8.3).
- Scope stays within S4-A. No scoring change, threshold relaxation, historical re-scoring or timing
  architecture implementation is authorised.

## D-065 R2 and R2-S deferred; security and dependency hardening planning proceeds (2026-12-21, owner decision)

**Context.** F-S4A-1 rev. 2.3 (D-064 addendum 2) defined R2 and R2-S: the 240 fps video measurement
of the timing pipeline. Recording equipment and scheduling are not available now.

**Decision.**
1. **R2 and R2-S are deferred temporarily.** This is a deferral, not a waiver or a successful
   validation.
2. **Kept open:** F-S4A-1, F-S4A-2 and F-S4A-3.
3. **Kept unchanged:** the acceptance criteria (finding §8, revision 3, still awaiting approval) and
   all diagnostic evidence.
4. **Release blocker:** unresolved timing validation stays a release blocker.
5. **No bypass:** timing thresholds and scoring are not changed to get around the blocker.
6. **Security planning proceeds:** the security and dependency hardening planning work authorised
   by D-059 item 6 continues.
   - **Review areas:**
     - dependencies and production exposure;
     - database encryption and key management;
     - backup, restore and deletion;
     - logs and exports;
     - Android backup configuration;
     - data integrity and transaction isolation;
     - CI and update strategy.
   - **Each finding is classified by:** severity, exploitability, evidence, remediation cost and
     release impact.
   - **The deliverable** is a prioritised plan.
   - **No upgrade or security change** is made without separate approval.

**Consequences.**
- The plan is in `docs/SECURITY_HARDENING_PLAN.md`; it supersedes §6 of
  `SECURITY_DEPENDENCY_ASSESSMENT.md`.
- Matrix T1 and T3 stay not passed, and AND-1 timing is marked deferred.

## D-066 Phase 5 finalization: implementation choices inside the authorised items (2026-12-21, engineering)

**Context.** The owner authorised CI-1, REPO-1, SEC-1, INT-1, DEP-1, DEP-2, TMP-1 and the two
defects GPT reproduced ("Phase 5 Finalization & Commercial Readiness"). Three choices inside them
change a contract and are recorded here.

**Decisions.**
1. **SEC-1 rejects; it does not silently repair.** SECURITY_AUDIT F-05 suggested storing null for
   an unknown question id. A value outside the closed set now rejects the whole file as
   `unsupported_records`, like every other closed set since D-060 R1.5. Reason: silently dropping
   part of a backup would be a rewrite the user is not told about. The accepted set is every id a
   build has ever stored, including the retired `activity`, so valid historical backups restore.
   Unknown device keys are dropped, because device metadata is context, never a measurement.
   Instants must be UTC with `Z`, the only form any build has written.
2. **SEC-1 applies to new imports only.** Rows already stored are not re-validated, rewritten or
   re-scored. The one consequence: a row that entered through a malformed import before this change
   would make a later export of that device fail to import.
3. **One `addDays`.** `@/utils/time` delegates to the scoring engine's arithmetic and throws a
   `RangeError` where the engine returns null (impossible date, non-integer days); it no longer
   rolls 2026-02-30 over to 2026-03-02. Valid dates give identical results (exhaustive test), so no
   score, golden or `SCORING_VERSION` changes.

**Consequences.** `docs/SECURITY_AUDIT.md` F-05/F-06 marked resolved for new imports;
`docs/SECURITY_HARDENING_PLAN.md` §6 holds the per-item status and evidence level.

## D-067 Index off the screens, habit plans instead of score comparisons (2026-12-22, owner decision)

**Context.** The Phase 6 research (`claude/sleepy-dijkstra-63zq4h`, D-P6-08 to D-P6-11) and an
independent review found that (1) the MindIndex number mixes four abilities, can hide opposite
changes and can move from 105 to 107 when one task is merely missing; (2) personal experiments
compare test scores over 7 to 28 days without random order, where practice alone produces a
difference.

**Decision (owner).**
1. The MindIndex number leaves the screens and the report. Four tasks appear in their own units.
   MindIndex remains the name of the app.
2. Personal experiments become habit plans: plan, days followed, notes and everyday measures stay;
   the comparison of test scores goes.
3. The camera timing check (R2, R2-S) is approved in principle. This ends the deferral in D-065;
   date, second phone and the approval of its criteria are open. F-S4A-1 to F-S4A-3 stay release
   blockers.

**Limits.** No change of task design, scoring formulas, `SCORING_VERSION`, timing flags, schema or
stored records. No merge, release or phase closure follows from this decision.

**Plan and choices made while building:** `docs/release/APP_SIMPLIFICATION.md`.

## D-068 External checking tools: statsmodels oracle, Maestro, OSV-Scanner (2026-12-22, owner request)

- **statsmodels / SciPy** produce committed reference values for `src/core/statistics`. Python is
  never needed by the app or by CI. The first run found one error: `normCdf` returned 0 beyond
  |x| = 37, so `invNormCdf` was off by 0.018 near p = 1e-300. The cut is now 37.5. d′ cannot reach
  such p, and Mann–Whitney p changes only from 0 to below 1e-299, so `SCORING_VERSION` stays.
- **Maestro** is a CLI on the developer's machine, not a dependency. Flows are in `.maestro/`.
- **OSV-Scanner** runs in the Security workflow. It gates the Python packages only; for npm it
  reports, because `npm audit` is already the gate there. The action is pinned by commit, but it
  pulls its Docker image by version tag, which the pin does not cover.

## D-069 Reliability analysis code, synthetic data only (2026-12-22, owner request)

`scripts/reliability/analyze.py` builds the first part of what the Phase 6 drafts (07 §10.1, 10 §10)
allow without participants. Nothing in the app uses it, and no threshold or score changes.
- **Session error comes first, not an ICC.** The ICC between people only says how stably people are
  ranked. In one synthetic example it was 0.95 while two sessions on one day agreed at 0.50.
- **It must be able to refuse.** The self-check caught the first version splitting two things that were
  the same by construction (19 of 60 studies). It now refuses in 59 of 60.
- Data collection, consent and the choice of thresholds stay with the owner and the ethics review.

## D-070 Stryker and zizmor (2026-12-22, owner request)

- **Stryker** 10.2.0 (exact version, development only) for `src/core`. It adds 149 packages to the
  lockfile and changed no existing version. The dashboard reporter is off, so results stay local.
- **zizmor** 1.33.1 audits `.github` in the Security workflow. It is installed by file hash, runs
  offline with a read-only token and only reports. Its one finding, that Dependabot offers releases on
  the day they appear, is fixed with a seven-day wait. Security updates are not delayed.

## D-071 Fixes from the review of 2026-12-22

- **One pass over past days.** `referencesBeforeEachDay` returns the same references as a separate
  `computeBaseline` for each day and reuses an established one, which later days cannot change. Travel
  across the date line falls back to the day-by-day calculation. A property test compares both, so no
  number and no `SCORING_VERSION` changes.
- **Local days.** An instant is shown as a day only through `localDateOf`. CI runs in Europe/Istanbul,
  because these errors are invisible in UTC.
- **Backups.** The same two findings (F-05, F-06) were closed on `claude/phase5-simplify` as SEC-1
  (D-066). Its stricter rules replaced the ones written here.
- **plist override** instead of waiting for `simple-plist`. The generated iOS and Android projects
  (85 files) are identical with both versions.
- **`.gitleaksignore`** lists single reviewed findings, never a file or a rule.
- **Workflow files are parsed by a test**, because GitHub silently runs no checks from an invalid one.

## D-072 Separate baselines for Daily and Full (2026-12-22, owner approved)

- **Separate baselines** rather than a conversion between lengths. A conversion factor would depend on
  the person's error rate and would need data that do not exist. Scoring only the first part of a Full
  run was also considered: its share of targets varies from run to run, and the extra trials would be
  wasted. The price is that a Full run has no z until eight earlier Full days exist.
- **One session a day over both lengths stays.** Otherwise a second, longer run could replace a weak
  first one, and tiredness from the first would enter the second.
- `SCORING_VERSION` is `score-1.8.0`. It was first written as `score-1.7.0` on a branch that did not
  know D-058, which already used that number for another rule. Nothing was released with it. A golden
  hash from before shows that histories of Daily runs alone keep every number.
- The second half of this decision, experiments that wait for an established baseline, ended with
  D-067: test results are no longer compared between two periods at all.

## D-073 Change markers instead of habit plans (2026-12-22, owner decision)

- **What changed.** The owner asked for the habit plans to give way to a marker in Trends: one habit,
  "from today on", and the daily log before and after it side by side. No duration, form or waiting.
- **Why.** A plan asked for a duration, a sentence, set-up steps and a daily answer before it showed
  anything. What it finally showed, medians of the log on two sides, needs only the day.
- **Only today, one a day, not movable.** A freely chosen day could be picked after looking at the
  values, and a difference found that way means little. Two markers on one day would show identical
  numbers. The price: whoever changed something last week cannot mark it.
- **Taking back** is possible on the same day, for a wrong press. The record is then deleted, on the
  person's own press.
- **28 days on each side, fixed.** An open end would let old seasons in and never settle.
- **The marked day counts on neither side.** The marker is placed at some hour of it, and the sleep
  logged that day is the night before.
- **Test results are not compared**, as before (D-067). The first proposal to the owner included them;
  it was corrected before anything was built.
- **No schema change and no loss.** Markers use the existing table. Plans of earlier versions become
  markers with their own periods. Their sentence, steps and daily notes stay in the export.
- **Weak points.** People change habits for a reason, often after bad weeks, and values then move back
  by themselves (regression to the mean). The screen says that a difference does not show its reason,
  it does not remove the effect. Without a daily note nobody can see whether the change was kept,
  except in the measure itself.
- `SCORING_VERSION` stays `score-1.8.0`: nothing here is a score.

## D-074 Reuse of established baselines (2026-12-23, owner decision)

*Numbered D-068 on `claude/phase5-simplify` until the two lines were joined (D-077).*

`buildAnalytics` reuses a baseline once it is established instead of building it again for every later
day. The scoring functions, `SCORING_VERSION` and every pinned value are unchanged. Histories whose
dates run out of order (a clock that was set back) keep the full calculation. Evidence and limits:
`docs/release/DEVICE_VALIDATION_MATRIX.md` §6. D-071 had built the same reuse independently one day
earlier; the joined branch keeps that implementation and the tests of both.

## D-075 Research prototypes leave the app bundle; unused code removed (2026-12-25, owner request, engineering)

*Numbered D-069 on `claude/phase5-simplify` until the two lines were joined (D-077).*

**Context.** The owner asked for a code simplification. An inspection of the Android bundle showed that
the research prototypes `temporal-associations.ts`, `temporal-inference.ts`, `dependent.ts` and
`fixed-b-table.ts` were in the app, although no screen uses them. `docs/KNOWN_ISSUES.md` had claimed the
opposite without a bundle check.

**Decisions.**
1. The barrels `src/core/scoring-engine` and `src/core/statistics` no longer export the prototypes.
   Their tests import the files directly. An ESLint rule stops code in `src/` from importing them.
   The files, their tests and their pinned results stay: this is the first half of P2-11. Deleting them is
   still an open owner decision.
2. Removed because nothing used them: 34 text keys, 6 colour tokens, component options no screen
   passes, `checkin.ts`, `testWindow`, `iqr`, `pick` and the `analyticsOptIn` preference. Its
   switch was hidden earlier and nothing read it. A future analytics SDK needs a new consent switch under
   a new preference name (PRIVACY.md §8): an old development build may still hold a stored answer under
   the old name, and consent must not carry over from it.
3. `noUnusedLocals` is on, so the type check reports such leftovers from now on.

**Unchanged.** Scoring formulas, `SCORING_VERSION`, schema, stored records, timing flags, pinned digests.

**Evidence.** Android export before and after (`npx expo export --platform android`): 182 to 180 own
modules, 957,281 to 906,091 characters of own source, 6,402,328 to 6,375,272 bytes (−0.4 %). The gain is
order, not speed. Before and after were compared in the browser on 100 screens (English light, Turkish
dark; sample data and empty): text, accessibility tree and pixels are identical. 41 steps with taps,
keys and drags gave the same text and accessibility tree; 4 pictures differ by edge smoothing, and 3 of
these also differ when the old version is compared with itself. Not checked on a phone.
The test count falls by 43 (1,796 to 1,753). A comparison by name shows that every missing test tested
something that was removed: 24 colour pairs and 19 cases for removed functions.

**Limits.** The research branch `claude/sleepy-dijkstra-63zq4h` imports the prototypes through the
barrels, so a later merge needs those import lines changed.

## D-076 Order of the sources, one list of owner decisions, shorter progress file (2026-12-25, owner request)

*Numbered D-070 on `claude/phase5-simplify` until the two lines were joined (D-077).*

**Context.** A check of `AGENTS.md` against the repository found three contradictions: `docs/DIRECTIVE.md`
was called the contract although D-057 and D-067 had replaced parts of it; one line told the second agent
to merge while another said that neither agent merges; and the pause of the joint work with Codex
(2026-12-24) stood only in `PROGRESS.md`. What needs the owner's approval was spread over many entries.

**Decision (owner).**
1. Order: the owner in the current session, then the newest owner decision here, then `AGENTS.md`, then
   the directive. The directive itself is not edited.
2. `AGENTS.md` lists what the owner decides first. The list collects limits already set in earlier
   decisions and instructions of the owner; it gives no agent a new permission.
3. The procedure for two agents moves to `docs/agents/TWO_AGENTS.md`, marked as paused. The contradiction
   is settled in favour of "neither agent merges".
4. `PROGRESS.md` keeps the current state and the open items. Everything from Phase 5 back moves unchanged
   to `docs/PROGRESS_ARCHIVE.md`.

**Corrected in the guardrails, because decisions had changed them:** tasks in their own units and no total
number (D-067), raw results visible before a baseline exists, lifestyle data described without tests of
associations (D-057). Nothing was relaxed for diagnosis, causal language, missing days or privacy.

**Limits.** A later merge of the research branch has more to settle by hand in `PROGRESS.md`.

## D-077 Two lines of work joined: change markers and separate baselines stay (2026-12-25, choice delegated by the owner)

**Context.** Since 2026-12-22 two branches had developed the simplified app in parallel.
`claude/kind-fermat-xcyl0k` (PR 18) contained `claude/phase5-simplify` up to `bfca7ef` and added D-068 to
D-073. `claude/phase5-simplify` went on without knowing it, built the same speed-up a second time and used
the numbers D-068 to D-070 for other decisions.

**Decision.** The owner left the choice to Claude, after a comparison of both versions. Both lines are
joined on `claude/phase5-simplify`:
1. Change markers (D-073) replace the habit plans, and Daily and Full runs have separate baselines
   (D-072, `score-1.8.0`). Both are recorded as the owner's decisions of 2026-12-22 and are the newer ones.
   This session could not open the conversation in which they were made.
2. The speed-up of D-071 stays, with the equality tests of both lines.
3. The tidy-up (D-075) and the rule files (D-076) stay. Text keys, exports and colours were counted again
   after the join. The reference values for the removed `iqr` left the oracle with it.
4. The decisions of `claude/kind-fermat-xcyl0k` keep their numbers; three later ones move to D-074 to
   D-076. Commit messages and PR 20 still use the old numbers.

**Evidence.** All checks pass: 1,888 tests, 6 skipped. By name, the only tests that are gone belong to
the habit plans (43) or to code removed in D-075 (43). Compared with the version of PR 18 in the browser:
108 screens (English light, Turkish dark; sample data and empty) and 45 steps with taps, keys and drags,
the placing and taking back of a marker included. Text and accessibility tree are identical everywhere.
Two screens were captured before they had settled; their measured height is the same. One picture differs
by edge smoothing. The Android export contains no research prototype.

**Weak point of the choice.** A marker does not show whether the person kept to the change on each day; a
habit plan did. The daily notes of earlier plans stay stored and exported.

**Limits.** Not merged into `main`, not checked on a phone. The branch of PR 18 was not changed.

## D-078 The untimed 2-back example is answered, not only read (2026-12-26, owner approved)

**Context.** The owner reported mixing up the rule. The example showed three letters (K, R, K) and ended
at the first match. It never showed a letter that does not match, nor how the two letters to remember
move on, and nobody could try it.

**Decision.** `NBackExample.tsx`: eight fixed letters (M R M R K R T T), answered with Match or Wait, each
with its reason. The two letters before stay visible. The last letter repeats the one before it, which is
the mistake of comparing one back. The other three examples are unchanged.

**Unchanged.** The scored task, its practice round, scoring, versions and stored data. Nothing in the
example is timed, counted or stored, so it gives no result.

**Not built.** A button to repeat the practice round. Practice just before a scored run would differ from
day to day and could move the result.

**Weak point.** Whoever learns the rule here improves by learning, not by a change of memory. Earlier runs
made without knowing the rule can remain part of the baseline; the person can start a new one in Profile.

## D-079 Reaction timing: diagnose inside the phone first, camera later (2026-12-27, owner approved)

**Context.** The plan of F-S4A-1 put the camera measurement (R2) before any other step. No recording was
made, and on the owner's phone nearly every reaction run is still invalid. The owner asked whether the
error can be fixed without video.

**Decision.** A separate build (EAS profile `diagnosis`) records why reaction trials are set aside and when
the light was drawn according to Android. Three short tests by the owner. The rules for reading the data were
fixed first: `docs/release/RT_TIMING_DIAGNOSIS.md`.

**Not decided.** Any change to the onset, the touch time, the flag rule or the drawing of the light. Each
needs the owner's approval after the data. C2 and C3 (D-064) stay not authorised.

**Unchanged.** Task, scoring, `SCORING_VERSION`, schema, stored records, thresholds. The camera measurement
stays required before a release (D-065).

**Choices made while building (engineering).**
- A small native Android module, because React Native does not tell JavaScript when a frame was drawn.
  It is part of every build but is only called in the diagnosis build. Keep or remove it after the
  diagnosis.
- Recordings are held in memory instead of the database, so that no schema changes and nothing mixes with
  the person's records.
- The three tests are ordinary single tests and are stored like any other; single tests do not enter the
  baseline.

## D-080 Reaction test 1.1.0: timed by Android's own reports (2026-12-27, owner approved)

**Context.** The diagnosis of D-079 (`docs/release/RT_TIMING_DIAGNOSIS.md` §5): the flag rule discarded good
trials (1 of 26 set-aside hits had a wrong onset), and the app handled the touch 5 to 46 ms late.

**Decision, for the reaction test only.**
- **Set-aside rule.** A trial is set aside when the frame that holds the light was completed more than 20 ms
  from the noted onset, or when Android reports no such frame. This replaces the rule of the timer loop.
  The two other rules stay: onset noted more than 50 ms after the request, and a touch before the noted
  onset.
- **Touch.** The response is the time that Android gave the touch, not the moment the app handled it. A touch
  dated before the request for the light is a false start, also when it is handled after it.
- **Task version 1.1.0.** Earlier records stay as they are. The two versions never share a baseline: each task
  version now has its own, like each run length (D-072). So the reaction baseline starts again with the
  first valid run of 1.1.0.
- `SCORING_VERSION` is `score-1.9.0`, because it changes which runs share a baseline. Formulas, validity
  rules, thresholds, the schema and stored records are unchanged. A history with one version per task keeps
  every value (pinned).

**Unchanged.** Attention, 2-back and symbol match keep the rule of the timer loop and the handled touch. The
camera measurement stays required before a release (D-065, item 4).

**Choices made while building (engineering).**
- `modules/timing-probe`, made for the diagnosis, now runs in every Android build while a reaction run goes on.
- If the module is missing, the Android version is older than 8, or a clock differs from the app clock by more
  than 1 ms, the whole run is timed as before. `timing.clock` in the record says which of the two it was.
- A frame report can arrive after a very early touch. The module then waits up to 100 ms for it, after the touch
  has been dated. Without that, early touches would be set aside instead of counted as false starts.
- The baseline follows the version of the latest result, as the range beside a result already does.

**Corrected after the Codex review of `77fbc69` (same day, before any run on a phone).** Both findings were
confirmed in the code.
- The frame with the light was taken to be the first one *completed* after the request. A frame without the
  light that was already being built then could be taken for it, and a wrong onset accepted. It is now the first
  frame whose *drawing began* after React handed the light over (commit). React Native passes a commit on only
  after that moment (`RuntimeScheduler_Modern::updateRendering`). In the 53 recorded trials with a light no frame was under
  way, and both rules pick the same frame, so section 5 of the diagnosis stands.
- The first correction took the start of the animation phase as the start of a frame. React Native changes its
  views in that phase, so a commit during it can still reach the same frame, and a good trial would have been
  set aside (second round of the review). The limit is now the start of layout and drawing, which follows it.
- A touch dated before the wait of the current trial began, but handled during it, made that trial a false start.
  It is now ignored. The earlier trial keeps its record: if the response window had just ended, that is a miss. Android
  dates a touch in whole milliseconds, so one in the millisecond in which the wait began counts for that trial.

**Weak points.**
- Run on one phone only. The rule was derived from the three runs it was first tried on; five new ones
  confirmed it on 2026-12-28 (`RT_TIMING_DIAGNOSIS.md` §7).
- While the reaction baseline is new, the app speaks of a baseline that is being established, although those
  of the other tasks may be complete: that line follows the task that is furthest behind.
- A frame whose drawing begins after the commit, but before React Native has changed the view, could still be
  mistaken for the light. That needs something else to be drawn in that moment, while the screen of this test
  stands still.
- On a phone without these reports, version 1.1.0 means the old timing, and the baseline starts again there for
  no gain.
