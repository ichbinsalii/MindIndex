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

## D-068 External checking tools: statsmodels oracle, Maestro, OSV-Scanner (2026-12-22, owner request)

(D-048 to D-067 are used on branches that are not merged yet.)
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
- **Backups.** A file with a value the app could not have written is refused as a whole. Empty device
  names and retired question ids are accepted, so no real backup is lost.
- **plist override** instead of waiting for `simple-plist`. The generated iOS and Android projects
  (85 files) are identical with both versions.
- **`.gitleaksignore`** lists single reviewed findings, never a file or a rule.
- **Workflow files are parsed by a test**, because GitHub silently runs no checks from an invalid one.

## D-072 Separate baselines for Daily and Full, experiments wait for the baseline (2026-12-22, owner approved)

- **Separate baselines** rather than a conversion between lengths. A conversion factor would depend on
  the person's error rate and would need data that do not exist. Scoring only the first part of a Full
  run was also considered: its share of targets varies from run to run, and the extra trials would be
  wasted. The price is that a Full run has no score until eight earlier Full days exist.
- **One session a day over both lengths stays.** Otherwise a second, longer run could replace a weak
  first one, and tiredness from the first would enter the second.
- **Experiments start only with an established baseline**, and the comparison leaves out earlier days.
  The second part also covers experiments that are already running and restored backups.
- `SCORING_VERSION` is `score-1.7.0`. A golden hash from before shows that histories of Daily runs
  alone keep every number.
