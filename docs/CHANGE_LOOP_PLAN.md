# Change cycle: plan

Status: superseded on 2026-12-22 by D-067 and D-073. Plans with a duration, a daily answer and a
comparison of test scores are no longer part of the app; a change marker in Trends took their place.
Kept as a record of the proposal.

Original status: proposal, 2026-12-15. Nothing here is built yet. Owner decisions are marked **Owner**.

## 1. Goal

People who use MINDINDEX for a few weeks should notice a change in their everyday life, such as
sleeping longer, picking up the phone less or staying with one task longer, and be able to see it
in their own numbers.

Test scores stay the measuring instrument, not the goal. The app helps a person choose one
evidence-based change, carry it out for a set period, and compare that period with the period
before it, in units they recognise: hours, pickups and a 1–5 focus rating.

## 2. Principles (from AGENTS.md, applied here)

- **One change at a time.** One active experiment, as today.
- **No causal claims.** A report says "during the experiment your … was …", never "X improved
  your …". Every report carries the same limitation line: expectation, other changes and
  regression to the mean are not controlled.
- **Life outcomes never change a performance score.** Focus ratings, sleep and phone use stay
  self-report or device data, kept apart from `src/core/scoring-engine`.
- **No streaks, no punishment, no fear.** Missed days are gaps. If someone struggles, the app
  offers a smaller plan, never a warning.
- **Evidence shown honestly.** Each template carries an evidence level and verified sources,
  following the process in `docs/GUIDE_SOURCES.md`.
- **Free and private.** Everything stays on the device and in the export, and is removed by
  delete-all.

## 3. What exists today

- `personal_experiments` and `experiment_days` (schema v2). Five templates in
  `src/features/experiments/templates.ts`: `less_short_video`, `consistent_sleep`,
  `less_late_screen`, `more_reading`, `focused_work`.
- Durations of 7, 14, 21 or 28 days. A reference period comes first when there is not enough past
  data (`planExperiment`).
- Daily adherence: yes, partly or no.
- The report compares test scores (composite and per-task z) between the two periods with
  Mann–Whitney (`compareExperimentPeriods`, SCORING_SPEC §9.3).
- The daily lifestyle log (`lifestyle_logs`) already has sleep hours, screen time and short video.
- Missing: a concrete plan, set-up steps, a focus rating, phone-use numbers, a report in everyday
  units, and a step after the experiment ends.

## 4. The cycle

1. **Choose.** "What would you like to change?" Better sleep, less scrolling, longer focus, or
   evenings without the phone. The goal picks the suggested templates.
2. **Plan.** One template, with its evidence level. The person writes an if–then plan, with a
   suggested sentence they can edit, and ticks set-up steps such as turning on a Focus mode or
   moving an app off the home screen.
3. **Daily check-in, about 10 seconds.** Adherence (exists) plus "How well could you focus
   today?" (1–5).
4. **Weekly digital snapshot.** Total screen time, pickups and notifications, copied from Screen
   Time or Digital Wellbeing, or read automatically on Android later.
5. **Report.** Reference period against experiment period, in everyday units, then the test
   scores, then the limitation line.
6. **Decide.** Keep, change or stop. "Keep" moves the experiment to a habits list with an
   optional monthly check.

## 5. Phases

Each phase ends with `npm run check` green, a CHANGELOG line, and both languages (en, tr) done.
Schema changes bump the migration list and are covered by export, wipe and the demo fixture.

### Phase 1: Plan and set-up steps

- **Data.** Migration v5 adds `if_then_plan TEXT` and `setup_done TEXT` to `personal_experiments`.
  `setup_done` is a JSON array of step ids.
- **Content.** Each template gets:
  - `ifThenExample`: an editable suggested sentence;
  - `setupSteps`: 2–4 ids with i18n text;
  - `evidence`: a level plus source ids from GUIDE_SOURCES.
- **UI.** `experiments/new.tsx` gets a plan step and a set-up checklist, with "Open Settings"
  links where the OS allows (`Linking.openSettings`). The plan is shown on the experiment screen
  and on Today while the experiment runs.
- **Tests.** Migration, export and wipe include the fields. The plan is optional, and an empty
  plan never blocks starting.
- **Done when** an experiment can be started with a plan and steps, both survive a restart and an
  export, and VoiceOver reads the checklist states.

### Phase 2: Daily focus rating

- **Data.** Migration v5 (same release) adds `focus INTEGER CHECK (focus BETWEEN 1 AND 5)` to
  `lifestyle_logs`. Add `focus` to `LifestyleVariable` and `LIFESTYLE_VARIABLES`.
- **UI.**
  - A one-tap 1–5 row in the daily log.
  - The same row on the experiment day check-in, writing to the same log field.
  - Labels name only the ends ("hard to focus" … "focused easily"). No colours that judge.
- **Analysis.** It is a lifestyle variable, so it joins the existing exploratory associations.
  It never enters a performance score.
- **Done when** focus is recorded from both places without duplicates, and shows in history,
  export and associations.

### Phase 3: Weekly digital snapshot

- **Data.** New table:

  ```sql
  digital_snapshots(week_start TEXT PRIMARY KEY, screen_time_min INTEGER, pickups INTEGER,
    notifications INTEGER, source TEXT CHECK (source IN ('manual','android_usage')),
    updated_at_utc TEXT, is_demo INTEGER)
  ```

  Each field is optional. Null means not recorded.
- **iOS.** Apple's Screen Time API does not give apps the numbers (DeviceActivity reports render
  only inside their own extension). So a weekly guided entry: "Open Settings → Screen Time → See
  All Activity → Week, and enter these three numbers". It runs once a week, and only while an
  experiment runs or the person turned it on.
- **Android (3b, needs a development build and a native module).** Read the same three numbers
  with `UsageStatsManager` after the user grants usage access. The source is stored as
  `android_usage`. Manual entry stays possible.
- **Done when** a week can be entered, edited and exported. Values are shown as the person's own
  data, never compared with others.

### Phase 4: Report in everyday units

- **Core.** Pure functions in `src/core/experiments`, unit-tested with no I/O:
  - `compareLifeOutcomes(daily, weekly, plan)` returns, per outcome, the reference and experiment
    medians, n per period and `status: ok | insufficient`. Daily outcomes are sleep hours, focus
    and screen time. Weekly outcomes are pickups and notifications.
  - Daily outcomes reuse `minPerPeriod` (5) and the Mann–Whitney wording rule from §9.3.
  - Weekly outcomes usually have 1–2 points per period, so they get values only, with no test and
    no wording about size.
  - Rounding: sleep to 5 minutes, focus to 0.1, counts to whole numbers.
- **UI.** The report opens with everyday units, for example "Sleep: 6 h 40 min before, 7 h 15 min
  during (n = 7 and 13 nights)". Then come the test scores (existing), then adherence (existing),
  then the limitation line. Missing data reads "not enough nights recorded", never a zero.
- **SCORING_SPEC.** Add §9.5 for these comparisons and bump `SCORING_VERSION`, because a displayed
  output is added.
- **Done when** every outcome has ok, insufficient and missing states covered by tests and visible
  in the demo.

### Phase 5: Keep, change or stop, and a habits list

- **Data.** `personal_experiments` gets `decision TEXT CHECK (decision IN ('keep','change','stop'))`
  and `decided_at_utc`. A kept experiment is a habit: no new table, it is filtered by decision.
- **UI.**
  - The end-of-experiment screen asks for the decision.
  - "Change" starts the plan step with the same template and offers a smaller plan.
  - Profile shows the habits list.
  - An optional monthly check-in uses the existing reminder service. It is off by default.
- **Done when** a decision is stored, reversible and exported, and delete-all removes the
  habits list with the rest of the user data.

### Phase 6: Template library with evidence

New templates, each with an if–then example, set-up steps and an evidence level:

| Template | Main sources to verify | Expected level |
| --- | --- | --- |
| Batch notifications 3× a day | Fitz et al. 2019; Kushlev et al. 2016 | moderate |
| Pause before opening chosen apps | Grüning et al. 2023 (PNAS, "one sec") | moderate |
| Social media 30 min a day | Hunt et al. 2018; Allcott et al. 2020 | moderate (well-being, not cognition) |
| Phone outside the bedroom | Sleep literature; Lim & Dinges 2010 for sleep → performance | link from sleep to performance is strong; phone → sleep is mixed |
| Phone in another room while working | Ward et al. 2017, with failed replications | mixed |
| Grayscale screen | Small studies | limited |

- The sources above are from memory. Each must go through the GUIDE_SOURCES process (Crossref
  plus PubMed or abstract check) before it ships. A claim the abstract does not support is
  weakened or removed.
- Existing templates get evidence levels the same way.
- **Done when** each template shows its level and sources in both languages, and GUIDE_SOURCES
  lists them.

### Phase 7: Does the app work?

- **Local, private metrics.** Shown only to the user and never sent:
  - experiments started, completed and kept;
  - median days of adherence;
  - change in their own outcomes.
- **Pilot (RESEARCH_PROTOCOL.md).** Add the cycle's outcomes:
  - completion rate;
  - share still keeping the habit after 30 days;
  - change in sleep, focus rating and pickups.

  A stronger design compares self-tracking alone with the full cycle. **Owner:** whether to run it,
  ethics approval and recruitment.

## 6. Order and size

| Phase | Depends on | Rough size |
| --- | --- | --- |
| 1 Plan and set-up | — | medium |
| 2 Focus rating | — (shares migration v5 with phase 1) | small |
| 4 Report (daily outcomes) | 2 | medium |
| 6 Template library | 1 | medium (mostly source checking and copy) |
| 5 Decide and habits | 4 | small to medium |
| 3 Weekly snapshot (manual) | — | small to medium |
| 3b Android usage access | development build | large |
| 7 Pilot measures | 4, 5 | protocol work |

Suggested first release: phases 1, 2 and 4 with daily outcomes only. This already gives the full
cycle (plan, check-in, report) with no native work.

Possible split: Codex verifies sources and writes template copy (phase 6) in its own worktree,
while Claude builds the schema, core functions and screens (phases 1, 2 and 4). Claims go on
AGENT_BOARD.md as usual.

## 7. Owner decisions

1. Whether goal selection replaces or extends the current onboarding goals (`goalsTitle`).
2. Which new templates ship first (phase 6).
3. Whether to ask for Android usage access at all (phase 3b). It is a sensitive permission.
4. The monthly check-in: offer it, and its default (proposed: off).
5. The pilot design and ethics (phase 7).

## 8. Risks

- **Too many questions per day.** Keep the check-in to two taps. Measure completion in the pilot.
- **People read the report as proof.** The limitation line is always visible, and "insufficient"
  states are explicit.
- **Self-report bias.** Focus ratings depend on expectations. It is labelled "your own rating"
  everywhere.
- **Weekly snapshots are coarse.** One or two points per period: values only, no claims.

## 9. Daily rhythm (decided 2026-12-15)

The owner approved these defaults. They come before phases 3–7, together with phase 2.

### 9.1 Test time

- There is no single best hour for everyone. Time-of-day effects depend on chronotype, so the
  rule is **test at the same time every day**.
- Onboarding asks for the usual wake-up time. It suggests a test time **2 hours after waking**,
  inside a 1–3 hour window: this avoids sleep inertia just after waking and the early-afternoon
  dip. The person can change it.
- The daily test reminder uses that time. The existing "unusual hour" flag (SCORING_SPEC §8.1)
  stays.

### 9.2 Morning and evening entries

- **Morning, at test time:** last night's sleep (hours, quality) and two 1–5 ratings, energy and
  mood. This is the daily check-in, shown on the first open of the day.
- **Evening, default 21:30:** short video, screen time, stress and focus (1–5). The reminder opens
  the log directly. The entry takes under 30 seconds.
- Both reminders are opt-in and off until the person turns them on, in onboarding or Profile.
  Copy is calm and specific, never guilt-based.
- Ratings are absolute (1–5 each day). The app shows the comparison with yesterday itself.
  Relative "compared with yesterday" ratings drift and cannot be compared across weeks.

### 9.3 Coming back

- Milestones, not streaks: "3 days to your first observation (4/7)". Missed days are gaps.
- The weekly summary gets a Sunday evening reminder, when reminders are on.

### 9.4 Observations and patterns

- **Early observation, from 7 days.** For each pair in the fixed family below, days are split
  at the person's own median of the first variable. The medians of the second variable are
  compared. Shown only when each group has at least 3 days and the difference is at least 1
  point on a 1–5 scale, or a comparable step for hours and minutes. Labelled "early observation,
  not conclusive".
- **Pattern, from 14 days.** The existing exploratory analysis (SCORING_SPEC §9.2), extended from
  lifestyle × task to the lifestyle × lifestyle pairs below.
- **Fixed family of pairs**, to limit chance findings:
  - short video × stress
  - short video × focus
  - sleep hours × focus
  - sleep hours × reaction (task)
  - screen time × sleep hours
- **Week over week.** Last 7 days against the 7 before: median change in short video, sleep,
  stress and focus, shown as values ("this week you watched 25 min less short video a day; your
  sleep was 40 min longer; your stress rating went from 3.4 to 2.6").
- Wording: "you tended to …", never "caused", "because of" or "thanks to".

### 9.5 One day is not enough

- During the first 7 days, Today and Insights show a progress card: "Patterns need at least a
  week of data. One day says little; the real difference shows over weeks. (3/7)".
- Next to daily results: "Daily results naturally go up and down. Look at the weekly trend."

### 9.6 Task split

| Agent | Work | Files | Branch |
| --- | --- | --- | --- |
| Claude | Schema v5 (mood, energy, focus on `lifestyle_logs`), types, check-in UI, morning/evening entries, two reminders plus the weekly one, wake time and suggested test time in onboarding and Profile, one-week progress card, i18n, then wiring Codex's functions into Today and Insights | app, features, services, stores, types, i18n | main |
| Codex | Pure, tested functions in `src/core/scoring-engine`: `earlyObservations`, the lifestyle × lifestyle pairs in `analyzeAssociations`, `weekOverWeek`; SCORING_SPEC sections and a `SCORING_VERSION` bump | core and its tests, SCORING_SPEC | codex/observations (own worktree) |

Claude commits the schema and types first, so Codex branches from a main that already has
`mood`, `energy` and `focus` in `LifestyleLog`. Claude reviews and merges Codex's branch.
