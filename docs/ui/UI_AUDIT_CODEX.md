<!-- Codex read-only audit, 2026-12-16. Reference for docs/UI_DECLUTTER_PLAN.md. -->

# MINDINDEX UI decluttering audit

**Recommendation:** Give every screen one primary job and every piece of information one home. Other screens should link to that information without previewing it.

The biggest opportunities are Today, Insights, Profile, experiment details and the Guide. Today currently contains miniature versions of almost every other tab.

This is a read-only source audit of the working tree at `0a3e5eb`. Codex read the project rules, route implementations, feature components, translations, Guide content and screen-test assertions. It changed no files and did not run the app or the test suite.

## A. Screen inventory

### Counting method

- **P** is personal mode with an established baseline and ordinary populated data.
- **C** is personal mode while establishing a baseline.
- **Text** means explanatory paragraphs, captions, instructions, hints and empty-state explanations.
- **Data** means figures, charts, observations, statuses, recorded values and interactive choices.
- Turkish word counts are approximate. They cover visible body copy across the whole scrollable screen. They exclude navigation, headings, button labels, chart axes and numbers.
- Ranges reflect conditional rendering.
- Guide article counts come directly from the Turkish content strings. All other counts are estimates.
- Translation keys are in `src/i18n/tr.ts` and `src/i18n/en.ts` unless stated otherwise.

### A1. Main tabs

| Screen | P (TR words) | C (TR words) | Main issue |
|---|---:|---:|---|
| Today | 65–150 | 70–145 | Too many destinations shown inline |
| Assess | 75–85 | 75–85 | Instructions and rules before task selection |
| Trends | 20–35 | 8–25 | Repeated chart legends |
| Insights | 90–250+ | 65–200+ | Several explanations of readiness and evidence |
| Profile | 125–155 | 125–155 | Settings mixed with educational and unavailable-feature copy |

#### 1. Today (`src/app/(tabs)/today.tsx`)

| Information item | Type | State |
|---|---|---|
| Time-of-day greeting and brand | Data | Both |
| MindIndex figure, relative band, scale | Data | P, when available |
| Provisional baseline tag | Data | Provisional |
| Explanation of 100 and 10 points (`today.indexCaption`) | Text | P |
| Ongoing learning effects (`today.learning`) | Text | Conditional P |
| No session, or too few usable tasks | Data | Conditional P |
| Calibration fraction and tally | Data | C |
| Baseline status (`today.establishing`) | Data | C |
| Remaining sessions (`today.establishingBody`) | Text | C |
| Daily assessment action and duration | Data | Before completion |
| Completion and first-session counting rule (`today.doneTodayBody`) | Text | After completion |
| Milestones achieved today | Data | Conditional |
| Mood and energy ratings | Data | Both |
| Rating instructions, yesterday comparison, single-day caveat | Text | Both |
| Add-sleep prompt | Text/action | Conditional |
| Lifestyle observation readiness, progress and gaps explanation | Text and data | Conditional |
| Four task rows with measurements, quality or bands | Data | Both |
| Per-task calibration and latest usable result date | Data | C |
| Unusual measurement time | Data | Conditional |
| Guide suggestion and below-usual day count | Text and data | Conditional |
| Seven-day MindIndex strip | Data | P |
| Previous-week activity, median or calibration summary | Data | Both |
| Active experiment status and adherence prompt | Data and text | Conditional |
| Up to six lifestyle values, or an empty state | Data | Both |
| Lifestyle logging action | Action | Both |
| Strongest association or early observation, with caveat | Text and data | Conditional |

Supporting files are `src/features/rhythm/DailyCheckIn.tsx`, `src/features/rhythm/DataProgressCard.tsx`, `src/features/dashboard/IndexScale.tsx` and `src/features/experiments/ActiveExperimentRow.tsx`.

**Finding:** Today has about 14 distinct content blocks. Several are complete miniature versions of other screens.

#### 2. Assess (`src/app/(tabs)/assess.tsx`)

| Information item | Type | State |
|---|---|---|
| Daily assessment description (`assess.dailyBody`) | Text | Both |
| Four-task duration | Data | Both |
| Extra sessions do not change trends (`assess.doneTodayNote`) | Text | Completed |
| Full assessment description and duration (`assess.fullBody`) | Text | Both |
| Single-task practice exclusion (`assess.singleBody`) | Text | Both |
| Four task names and short instructions (`tasks.*.short`) | Text | Both |
| Quiet environment, consistent posture, interruptions (`assess.tip1–3`) | Text | Both |

There is no calibration-specific layout.

#### 3. Trends (`src/app/(tabs)/trends.tsx`)

| Information item | Type | State |
|---|---|---|
| Day-history disclosure | Action | Both |
| 7/30/90-day and all-time selector | Data | Both |
| Session count and missing-day explanation | Data and text | With measurements |
| Composite chart and usual range | Data | P |
| Four task charts with raw units | Data | Both, with measurements |
| Repeated usual-range or calibration captions | Text/status | Per task |
| Device, task-version and recalibration markers | Data | Conditional |
| Lifestyle chart with variable selector | Data | Both |
| Weekly reviews link | Action | Both |
| Empty-state assessment prompt | Text/action | No measurements |

Expanding `src/features/history/DayHistory.tsx` adds a date picker, the selected date's MindIndex, session details, context, invalid reasons and lifestyle values. That is about 5–40 extra words per day. Chart list alternatives come from `src/design-system/charts/ChartReadings.tsx`.

#### 4. Insights (`src/app/(tabs)/insights.tsx`)

| Information item | Type | State |
|---|---|---|
| Purpose of personal comparisons (`insights.intro`) | Text | Both |
| No-log explanation (`insights.emptyBody`) | Text | No logs |
| Logged-day progress and gaps explanation | Text and data | Conditional |
| Early lifestyle observations and uncertainty | Text and data | Eligible logs |
| Current vs previous week's lifestyle medians | Data | Eligible logs |
| Weekly median and missing-day explanation | Text | Eligible logs |
| Suggested question and suggested habit | Text | Goal-dependent |
| Question selection explanation | Text | Unpinned or editing |
| Selected question | Text | Pinned |
| Matched count and remaining count | Data and text | Pinned |
| Missing measurement or habit explanation | Text | Pending |
| Calibration and variation explanations | Text | Pending |
| Observed or unclear association | Text | Eligible |
| Association strength, sample size, ρ and q | Data | Eligible |
| Limitations repeated for each reported finding | Text | Eligible |
| Pending comparisons and remaining-day explanations | Text and data | Conditional |
| Zero-pair comparisons disclosure | Action | Conditional |
| Guide introduction | Text/link | Both |
| Experiment introduction | Text/link | Both |
| Collapsed calculation method | Text | On demand |

Files are `src/features/research/QuestionSection.tsx`, `src/features/analytics/AssociationResults.tsx` and `src/features/rhythm/Observations.tsx`. The method disclosure adds about 44 words. Each pending comparison adds 9–13 words. Each reported association adds 25–35 words.

**Finding:** The length depends on the data. A user with many records gets much more explanatory text than a new user.

#### 5. Profile (`src/app/(tabs)/profile.tsx`)

| Information item | Type | State |
|---|---|---|
| Guest and local-storage status | Data | Both |
| Theme and language choices | Data | Both |
| Wake time and suggested measurement time | Data and text | Both |
| Measurement, evening and weekly reminders, each with a description | Data and text | Both |
| Milestone history and cumulative-count explanation | Data and text | Both |
| Recalibration purpose and history preservation | Text/action | Both |
| PDF report explanation | Text/action | Both |
| JSON export and unencrypted-data warning | Text/action | Both |
| Restore description | Text/action | Both |
| Demo isolation explanation | Text/action | Both |
| Permanent deletion explanation | Text/action | Both |
| Unavailable account functionality | Text | Both |
| Unavailable subscription functionality | Text | Both |
| About link and app/scoring versions | Data | Both |

`src/features/rhythm/RhythmSettings.tsx` alone contributes 37–50 words.

### A2. Measurement and review routes

| Route | P words | C words |
|---|---:|---:|
| `/week` | 20–40 | 6–16 |
| `/lifestyle` | 10–20 | 10–20 |
| `/task/[id]` | 35–95 | 25–60 |
| `/result/[batteryId]` | 20–65 | 55–90 |
| Assessment pre-check | 14 | 14 |
| Task introduction, per task | 24–30 | 24–30 |
| Timed task | 0–7 at a time | Same |
| Untimed walkthrough | 15–40 | Same |

#### 6. Week (`src/app/week.tsx`)

- **Data:** week navigation and date range.
- **Data:** measured days, logged days and unscored runs.
- **Data (P):** composite median and previous-week median.
- **Data (P):** days above, within and below the usual range.
- **Data (P):** four task bands and day counts.
- **Text (P):** weekly interpretation caveat (`week.note`).
- **Data (C):** baseline status and progress for the selected week.
- **Text (C):** progress so far vs at week-end (`week.calibrationSoFar`, `week.calibrationAtEnd`).
- **Text:** empty-week reassurance (`week.empty`).

Score visibility depends on both the selected week's calibration and the current overall calibration.

#### 7. Lifestyle (`src/app/lifestyle.tsx`)

- **Text:** self-report, approximate entry and scoring independence (`lifestyle.subtitle`).
- **Data:** sleep duration, short-video duration, total screen time and focus.
- **Data:** the selected research variable, promoted when relevant.
- **Data:** previously recorded non-core fields stay visible.
- **Action:** reuse yesterday's eligible quantities.
- **Text:** review the copied values (`lifestyle.reusedNote`).
- **Disclosure:** seven more fields in the ordinary empty form (sleep quality, long video, work, activity, caffeine, stress, fatigue).
- **Text:** where mood and energy live (`lifestyle.moodOnToday`).
- **Action:** clear individual fields and save.

The expanded form adds about seven explanatory words plus scale labels. `lifestyle.reuseHint` is an accessibility hint, not a visible paragraph.

#### 8. Task detail (`src/app/task/[id].tsx`)

- **Data:** task and domain name.
- **Data:** 30-day chart.
- **Data:** baseline status and usual range where available.
- **Text (P):** learning trend and excluded familiarization sessions (`task.learning.*`).
- **Data:** latest completed run and date.
- **Text:** metric calculation (`anatomy.{taskId}`).
- **Data:** trial counts, outcome counts and valid response counts.
- **Data:** response-time distribution, fastest, median and slowest.
- **Text:** median calculation or spread caption.
- **Disclosure:** individual trials and interpretation note.
- **Data:** quality totals and rejected-run reasons.
- **Actions:** Guide and single-task practice.

`src/features/analytics/MeasurementAnatomy.tsx` is expanded by default here but collapsed on Result. That is a major difference in perceived density.

#### 9. Result (`src/app/result/[batteryId].tsx`)

- **Data (P):** the matching battery's eligible MindIndex.
- **Text (P):** the same index-scale caption as Today.
- **Text (C):** overall calibration count and raw-result explanation.
- **Data (C):** usable-day progress under each eligible task.
- **Text (practice):** exclusion from baseline, trends and MindIndex.
- **Data:** raw result or unscored status for every task.
- **Data:** task bands, limited-quality labels and invalid reasons.
- **Text:** unusual-time warning when applicable.
- **Disclosure:** measurement anatomy per task.
- **Text:** incomplete runs do not reduce results.
- **Text/data:** pre-check responses and scoring-independence caveat.
- **Text/action:** sleep and screen-time logging prompt.
- **Action:** finish.

Practice results use their own branch before calibration. Keep that priority.

#### 10. Assessment (`src/app/assessment/[mode].tsx`)

| Stage | Information shown | Type |
|---|---|---|
| Daily/full pre-check | Optional focus and environment questions, scoring independence | Text and input |
| Single-task entry | Goes straight to the task introduction | Navigation |
| Introduction | Task name, instructions, visual example | Text and visual |
| Preparation | Unscored warm-up explanation, practice or skip | Text and action |
| Screen reader | Timing limitations and leave option | Safety text |
| Walkthrough | Untimed, unsaved example with step prompts | Text and visual |
| Practice run | Trial counter, stimulus, feedback | Data |
| Practice complete | Transition to measured trials | Text |
| Timed run | Task position, timer or counter, response controls | Data |
| Interruption | Unreliable timing, exclusion, restart | Safety text |
| Quit | Unfinished-task consequences and confirmation | Safety text |

Supporting files are `src/features/assessments/{PreCheck,Walkthrough,TaskStage}.tsx`. The screen-reader explanation adds about 39 words and should stay available before timed participation.

### A3. Experiments

| Route | P words | C words |
|---|---:|---:|
| `/experiments` | 22–50 | Same |
| `/experiments/new` | 95–165 | 115–185 |
| `/experiments/[id]` | 55–230 | 55–230, phase-dependent |

#### 11. Experiments index (`src/app/experiments/index.tsx`)

- **Text:** single-habit before/after comparison, not clinical.
- **Data:** active experiment name and phase.
- **Text:** introductory empty state.
- **Text:** one-experiment restriction.
- **Data:** previous experiments, dates, status.
- **Action:** start experiment when available.

#### 12. New experiment (`src/app/experiments/new.tsx`)

- **Text:** five template descriptions, all visible.
- **Data:** selected habit and duration (default 14 days).
- **Text:** optional if-then plan instructions and example.
- **Text/data:** setup instructions and a three-item checklist.
- **Text/data:** reference dates, usable days, experiment dates.
- **Text (C):** baseline requirement (`experiments.needsBaseline`).
- **Text:** full experimental limitations (`experiments.limits`).
- **Text:** active-experiment restriction when applicable.

#### 13. Experiment detail (`src/app/experiments/[id].tsx`)

- **Data:** title, phase, elapsed days.
- **Text:** selected template description.
- **Data:** saved plan and setup checklist.
- **Text:** reference-period instructions.
- **Data:** daily adherence and accumulated totals.
- **Text:** caveat that everyday measures are self-reported.
- **Data:** short video, sleep, screen time and focus comparisons.
- **Text:** insufficient-data or median/overlap explanation per measure.
- **Data:** overall MindIndex difference and medians.
- **Text:** statistical method and practice-effect caveat.
- **Data:** individual task comparisons.
- **Text:** repeated insufficient-data or overlap descriptions.
- **Text:** full experimental limitations.
- **Action:** stop experiment, with confirmation.

The detail route branches mainly by phase and available comparisons. Codex found no separate calibration branch in the detail component like the one in `new.tsx`.

### A4. Guide and About

| Route | P words | C words |
|---|---:|---:|
| `/guide` | ~75 | Same |
| `/guide/reaction` | 311 + personal inserts | 311 base |
| `/guide/attention` | 287 + personal inserts | 287 base |
| `/guide/working_memory` | 286 + personal inserts | 286 base |
| `/guide/processing_speed` | 212 + personal inserts | 212 base |
| `/guide/sources` | 6 + bibliography | Same |
| `/about` | ~210 | Same |

#### 14. Guide index (`src/app/guide/index.tsx`)

- **Text:** intro paragraph (`guide.intro`).
- **Text:** first sentence of each domain's `measures` content.
- **Data:** eight collapsed article titles.
- **Text:** one expanded article at a time, about 26–39 words.
- **Text:** sources intro, repeated on the Sources route.

#### 15. Guide domain (`src/app/guide/[domain].tsx`)

- **Text:** what the task measures.
- **Text:** what the task cannot establish.
- **Text/data:** five or six factors, with evidence levels and citations.
- **Text/data:** four suggested actions, with evidence levels and citations.
- **Text:** weak-evidence discussion.
- **Text/data:** matching personal associations with sample caveats.
- **Action:** start a related experiment when available.

The copy lives in `src/content/guide/tr.ts` and `src/content/guide/en.ts`. Editing only the i18n dictionaries leaves most of it untouched.

#### 16. Sources (`src/app/guide/sources.tsx`)

- **Text:** sources intro.
- **Reference data:** 31 shared bibliographic records.
- **Action:** full citation and external URL.

The bibliography is about 900 words of reference material. It is meant as a reading destination.

#### 17. About (`src/app/about.tsx`)

Five expanded paragraphs:

| Key | Information | TR words |
|---|---|---:|
| `about.sections.what` | Four task paradigms and clinical limits | 37 |
| `about.sections.baseline` | Familiarization, provisional and fixed reference | 58 |
| `about.sections.index` | Index interpretation and eligibility | 38 |
| `about.sections.limits` | Device timing and measurement variability | 51 |
| `about.sections.never` | Diagnosis, comparison, sharing and model boundaries | 27 |

### A5. Onboarding and restore

#### 18. Onboarding (`src/app/onboarding.tsx`)

One route with seven steps. They have no separate P/C branches.

| Step | Information | Type | TR words |
|---|---|---|---:|
| 1 | Tracking habits and mental-performance proposition | Headline | 0 body |
| 2 | Four tasks, four domains, duration, frequency | Text and visual | ~32 |
| 3 | Optional lifestyle tracking and association limits | Text and visual | ~27 |
| 4 | Goals and suggested research question/habit | Text and choices | 19–45 |
| 5 | Daily timing, wake time, reminders | Text and controls | 54–68 |
| 6 | Personal baseline, raw results, medical and measurement limits | Text and tally | ~60 |
| 7 | Preparation, duration, storage, first-session choice | Text and action | ~22 |

Steps 4 and 5 can be skipped. Step 6 combines two substantial explanations.

#### 19. Restore (`src/app/restore.tsx`)

| State | Information | Type | TR words |
|---|---|---|---:|
| Initial | JSON selection and preview promise | Text | 14 |
| Preview | File name, dates, sessions, days, experiments, existing data | Data | n/a |
| Preview | Replacement, recalculation, consent, demo behaviour | Text | ~54 with intro |
| Existing data | Export-first option and irreversible-replacement confirmation | Safety text | +12 |
| Invalid | Validation error and optional location | Text | 5–20 |
| Success | Restored session and log counts | Data | ~7 |

There is no calibration-specific rendering.

#### 20. Other route files

- `src/app/index.tsx` redirects to onboarding or Today and has no body copy.
- `_layout.tsx` files only provide navigation structure.
- `src/app/dev/timing.tsx` is a development diagnostics screen. It is out of scope for consumer decluttering.

---

## B. Duplicate map and single-home proposal

### Ownership rule

A screen may link to another screen, but the link should not carry a miniature summary of the destination. Three exceptions are needed for the guardrails:

1. **Local state indicators**, such as "Establishing your baseline", wherever a score would otherwise appear.
2. **Local safety and validity notices** beside associations, destructive actions and unreliable measurements.
3. **Operational instructions** needed to complete a task safely and accurately.

These exceptions should be compact and consistent.

### B1. Scoring, calibration and measurements

| Repeated information | Appears in | Single home | Others keep |
|---|---|---|---|
| Current MindIndex | Today, Result, Trends history | **Today** | Result links to Today. Trends owns the time series. |
| Meaning of 100 and 10 points | Today, Result, About | **About** | Today has an info link |
| Overall calibration progress | Today, Result, Week, Today weekly row | **Today** | Status only. Week keeps historical snapshots. |
| Why scores are unavailable | Onboarding, Today, Result, Research, New experiment | **Onboarding step 6** | Compact local status and the relevant eligibility condition |
| Baseline methodology | Onboarding, About, Guide article | **About** | Onboarding gives only the immediate expectation |
| Per-task calibration counts | Today, Result | **Task detail** | Raw values or navigation |
| Provisional baseline | Today, Task detail, About | **About** (definition) | Compact status where applicable |
| Learning and familiarization effects | Today, Task detail, About, Guide, Experiment | **Task detail** (personal effects) | About owns methodology. Experiment keeps a short caveat. |
| Daily vs repeat eligibility | Today, Assess, historical repeat labels | **Assess** | Today shows completion. History keeps repeat status. |
| Single-task practice exclusion | Assess, Result | **Assess** | Result keeps a practice tag |
| Warm-up trial exclusion | Assessment intro, measurement anatomy | **Assessment intro** | Anatomy reports included trial counts |
| Task instructions | Assess, assessment intro, walkthrough, Guide | **Assessment intro** | Assess shows names. Guide covers interpretation. |
| Task metric calculation | Task anatomy, Result anatomy, Guide | **Task detail** | Result links to measurement details |
| Current raw measurements | Today, Result, Task, DayHistory | **Result** (completed session) | Today links to results. History owns archived records. |
| Daily task band | Today, Result | **Result** | Today keeps the composite band |
| 30-day task chart | Trends, Task detail | **Trends** | Task detail links to the chart |
| Usual-range explanation | Trends (under each chart), Task, About | **Trends** | One shared chart legend. Task keeps the numeric range. |
| Invalid-run reason | Result, Task quality, DayHistory | **Result** (individual run) | History keeps status and a way to details. Task owns aggregate counts. |
| Measurement time difference | Today, Result, Guide, onboarding | **Result** (the actual event) | Guide owns the evidence |
| Pre-check focus/environment | Result, DayHistory | **DayHistory** | Result flags only a relevant measurement issue |
| Context does not change scoring | PreCheck, Result, Lifestyle, Insights method | **PreCheck** | Remove from Result. Lifestyle keeps its own guarantee. |

### B2. Daily life, trends and insights

| Repeated information | Appears in | Single home | Others keep |
|---|---|---|---|
| Seven-day performance chart | Today, Trends | **Trends** | Nothing on Today |
| Previous-week median and activity | Today, Week | **Week** | A plain weekly-review link |
| Weekly task summary | Week, Trends chart info | **Week** | Trends owns daily history |
| Weekly lifestyle medians | Insights, Week activity | **Week** | Move `WeekOverWeekSection` there |
| Mood and energy entry | Today, Lifestyle pointer | **Today** | A short link from Lifestyle if needed |
| Today's lifestyle values | Today, Lifestyle, DayHistory | **Lifestyle** | Today has one entry/edit action. History owns earlier dates. |
| Sleep logging prompt | Today check-in, Today log section, Result, Lifestyle | **Lifestyle** | One Today action |
| Lifestyle log invitation | Today, Result, Insights, onboarding | **Today** | Insights keeps a contextual link only when required |
| Logged-day readiness | Today, Insights | **Insights** | Remove the Today progress card |
| Suggested question and habit | Onboarding, Insights, Lifestyle | **Insights** | Onboarding saves goals. Lifestyle promotes the relevant input. |
| Matched-day requirements | QuestionSection, AssociationResults, empty-state copy | **Insights question section** | One shared explanation under method |
| Early observations | Today, Insights | **Insights** | No preview on Today |
| Reported associations | Today, Insights, Guide domain | **Insights** | Guide links without showing the result |
| ρ, q and calculation method | Insights results and method | **Insights method** | Sample size and evidence stay with each finding |
| Association limitations | Onboarding, Today, Insights, Guide, Experiments | **Insights** (full explanation) | A short local limitation beside every displayed association |
| Single-day uncertainty | Today check-in, Week, About, Guide | **Guide article** | Remove the generic repeats |
| Missing-day policy | Trends, progress card, weekly lifestyle note | **Trends** | All charts keep showing actual gaps |
| Self-reported provenance | Today, Lifestyle, Trends, History, Experiments | **Lifestyle** (explanation) | Compact labels where values could be misread |

### B3. Experiments, education and settings

| Repeated information | Appears in | Single home | Others keep |
|---|---|---|---|
| Purpose of an experiment | Insights, experiment index, new experiment | **Experiments index** | Insights has a plain link |
| Template description | New, experiment detail | **New experiment** | Detail uses the saved plan and title |
| Setup checklist | New, detail | **Experiment detail** (after creation) | New offers initial setup only |
| Phase and adherence | Today, experiment index, detail | **Experiment detail** | Index shows compact status. Today shows an action only when needed. |
| Experimental limitations | New, detail | **Experiment detail** | New keeps one short expectation |
| Insufficient comparison counts | Experiment overall, each task, each lifestyle metric | **Experiment detail summary** | Compact fractions per metric |
| Guide purpose | Insights, Guide index | **Guide index** | Insights has a plain link |
| What each task measures | Guide index, domain, About, task anatomy | **Guide domain** | Guide index lists task names |
| Shared factors and actions | Several Guide domains and articles | **Shared Guide articles** | Domain pages link to common material and keep domain-specific evidence |
| Sources intro | Guide index, Sources | **Sources** | Index keeps the link |
| Measurement timing advice | Onboarding, Profile, Assess, Guide | **Profile** (settings) | Guide owns the evidence. Assessment keeps immediate preparation. |
| Reminder controls | Onboarding, Profile | **Profile** | Onboarding may offer an optional setup entry |
| Milestones | Today, Profile | **Profile** | Remove the Today milestone messages |
| Medical disclaimer | Onboarding, About, Guide domains | **Onboarding step 6** | About links to a persistent scope statement. Guide keeps task-specific boundaries. |
| Storage and synchronization | Onboarding, Profile | **Profile** | Onboarding keeps one short privacy line |
| Restore explanation | Profile, Restore | **Restore** | Profile has a plain navigation row |
| Recalibration consequences | Profile row, confirmation | **Confirmation** | The row names the action |
| Deletion consequences | Profile row, confirmation | **Confirmation** | The row keeps clear destructive wording |
| Demo isolation | Profile, demo notes, restricted screens | **Profile** (explanation) | Demo badge and contextual restrictions stay wherever required |

A collapsed duplicate is still a duplicate. If Today and Insights both contain the same hidden association, ownership is not resolved.

---

## C. Text cuts and proposed replacement copy

### Reading-budget targets

These are design targets, not measured results.

| Screen | Current (TR words) | Proposed (TR words) |
|---|---:|---:|
| Today | 65–150 | 5–20 |
| Assess | 75–85 | 15–25 |
| Trends | 20–35 | 5–12 |
| Insights | 90–250+ | 25–60 |
| Profile | 125–155 | 25–45 |
| Week | 20–40 | 5–15 |
| Lifestyle | 10–20 | 5–10 |
| Task detail | 35–95 | 10–25 |
| Result | 20–90 | 5–20 |
| New experiment | 95–185 | 20–40 |
| Experiment detail | 55–230 | 20–50 |
| Guide index | ~75 | 0–10 |
| Guide domain | 212–311+ | 20–45 |
| About | ~210 | 10–25 |
| Onboarding combined | ~215–255 | 65–95 |

### C1. Today (`src/app/(tabs)/today.tsx`)

Remove from the default screen:

- `today.indexCaption`, `today.learning`, `today.doneTodayBody`
- `milestones.todayNote`
- `DataProgressCard`
- `WeekStrip` and `lastWeekDetail`
- `guide.suggestion`, `guide.suggestionCta`
- The inline lifestyle value list
- `topPattern`, `earlyTop` and their explanatory paragraphs
- Repeated task-level progress and raw results, once detail navigation exists

Keep one main figure or tally, the primary daily action, the mood/energy check-in and one lifestyle action.

| Key | Turkish | English |
|---|---|---|
| `today.establishing` | Kişisel referans düzeyin oluşturuluyor | Establishing your baseline |
| `today.establishingBody` | Delete. The tally already shows progress. | Delete. |
| `today.doneToday` | Bugünkü ölçüm tamamlandı. | Today's assessment is complete. |
| `rhythm.checkInBody` | Delete. | Delete. |
| `rhythm.oneDay` | Delete. | Delete. |
| `today.lifestyleCta` | Gününü kaydet | Log your day |

Proposed calibrated layout. The number is a layout example only, and real values must come from the scoring engine.

```text
Günaydın

MindIndex                                      ⓘ
                  103
            Olağan aralığında
             ─────●─────

Bugünkü ölçüm tamamlandı.
Oturum sonuçları                              →

Bugün nasılsın?
Enerji                    1   2   3   4   5
Ruh hâli                  1   2   3   4   5

Gününü kaydet                                 →
```

During calibration, replace the whole score area with `today.establishing`, the existing tally and one progress fraction.

### C2. Assess (`src/app/(tabs)/assess.tsx`)

- Remove all four `tasks.*.short` previews.
- Remove `assess.dailyBody` if duration and task count are already shown.
- Move `assess.tip1–3` into the first assessment preparation disclosure.
- Keep the distinction between daily/full assessment and single-task practice.

| Key | Turkish | English |
|---|---|---|
| `assess.fullBody` | 4 görev · yaklaşık 9 dk | 4 tasks · about 9 min |
| `assess.singleBody` | Tekli görevler referans düzeyine, trendlere veya MindIndex'e katılmaz. | Single tasks are excluded from your baseline, trends and MindIndex. |
| `assess.doneTodayNote` | Bugün yalnızca ilk günlük ölçüm veya tam değerlendirme sayılır. | Only today's first daily or full assessment counts. |

### C3. Trends and Week (`src/app/(tabs)/trends.tsx`, `src/app/week.tsx`)

- Replace the four `trends.usualRange` captions with one legend above the task charts.
- Keep task-specific calibration markers where tasks differ.
- Keep the composite chart's calibration gate.
- Keep the DayHistory disclosure.
- Move `WeekOverWeekSection` from Insights to Week.
- Remove `week.note`.
- Keep selected-week dates and historical calibration semantics.

| Key | Turkish | English |
|---|---|---|
| `trends.gapNote` | Boşluklar kayıt olmayan günlerdir. | Gaps show days without data. |
| `trends.usualRange` | Gölge olağan aralığını gösterir. | Shading shows your usual range. |
| `week.empty` | Bu hafta kayıt yok. | No records this week. |
| `week.calibrationAtEnd` | Hafta sonundaki durum | At the end of this week |
| `week.calibrationSoFar` | Şu ana kadar | So far |
| `rhythm.week.caveat` | Yalnızca kayıtlı günlerin medyanı. | Median of recorded days only. |

The lifestyle chart uses `today.lifestyleEmpty` even when Trends shows a longer range. Add a range-specific empty message instead.

- **TR:** Bu dönemde kayıt yok.
- **EN:** No records in this period.

### C4. Insights (`src/app/(tabs)/insights.tsx`, `src/features/research/QuestionSection.tsx`, `src/features/analytics/AssociationResults.tsx`, `src/features/rhythm/Observations.tsx`)

Recommended order:

1. Selected or suggested question.
2. One readiness figure or result.
3. Uncertainty and limitations for that result.
4. Other findings, collapsed.
5. Early observations, collapsed.
6. Method, Guide and Experiments.

Remove `insights.intro`, `guide.insightsRowDetail`, `insights.experimentsBody`, and the simultaneous explanations of matched count, remaining count and pending variation.

| Key | Turkish | English |
|---|---|---|
| `insights.emptyBody` | İlk karşılaştırman için günlük kayıt ekle. | Add a daily log to start comparing. |
| `research.detail` | Bir alışkanlık ve görev seç. | Choose a habit and a task. |
| `research.matched` | Eşleşen gün · {n}/{min} | Matched days · {n}/{min} |
| `research.calibration` | Görev puanı ve alışkanlık kaydı aynı günde olmalı. | A task score and habit log must share a date. |
| `research.variation.insufficient` | Değerler karşılaştırma için çok benzer. | Values are too similar to compare. |
| `insights.noneFoundBody` | Delete. The heading states the outcome. | Delete. |
| `insights.limitations` | Bu ilişki nedensellik göstermez. Başka etkenler de olabilir. | This association cannot establish cause. Other factors may contribute. |
| `rhythm.obs.caveat` | {n} günlük ön gözlem. Başka etkenler olabilir. | Early observation from {n} days. Other factors may contribute. |
| `insights.method` | Nasıl hesaplanır? | How is this calculated? |

Keep the full `insights.methodBody` behind the existing disclosure. Keep sample size, corrected evidence, uncertainty, insufficient variation and the difference between early observations and tested associations.

For pending non-pinned comparisons, use a compact list instead of eight sentences:

```text
Diğer karşılaştırmalar                         8 ↓

Uyku · Dikkat                              9 / 14
Stres · İşlem hızı                         6 / 14
Ekran süresi · Tepki                       3 / 14
```

### C5. Profile (`src/app/(tabs)/profile.tsx`, `src/features/rhythm/RhythmSettings.tsx`, `src/features/dashboard/Milestones.tsx`)

- Remove `profile.accountBody` and `profile.subscriptionBody`, along with their unavailable sections.
- Collapse daily rhythm and milestones.
- Remove `milestones.note` from the default display.
- Remove `restore.rowHint`.
- Move `profile.recalibrateBody` and `profile.deleteAllBody` into the confirmation only.
- Keep export, restore and deletion directly reachable and free.

| Key | Turkish | English |
|---|---|---|
| `profile.guest` | Verilerin bu cihazda saklanır. | Your data stays on this device. |
| `rhythm.sameTime` | Her gün benzer bir saat seç. | Choose a similar time each day. |
| `rhythm.suggest` | Önerilen saat · {time} | Suggested time · {time} |
| `rhythm.testReminderBody` | Delete. | Delete. |
| `rhythm.eveningReminderBody` | Delete. | Delete. |
| `rhythm.weeklyReminderBody` | Pazartesi 09.00 · özet varsa | Mondays at 09:00 when a review is available |
| `report.exportPdfHint` | Son 28 gün | Last 28 days |
| `profile.exportBody` | Şifresiz JSON kendi kayıtlarını içerir. Yalnızca güvendiğin kişilerle paylaş. | Unencrypted JSON contains your personal records. Share only with people you trust. |
| `profile.demoBody` | Örnek veriler kendi kayıtlarından ayrıdır. | Sample data is separate from your records. |

Keep the export warning even in demo mode, and say clearly that the exported records are personal.

### C6. Lifestyle and Result (`src/app/lifestyle.tsx`, `src/app/result/[batteryId].tsx`)

Lifestyle already has a good progressive-disclosure model. Keep the four primary fields and the hidden secondary fields.

| Key | Turkish | English |
|---|---|---|
| `lifestyle.subtitle` | Yaklaşık değerler yeterli. Kayıtların puanını değiştirmez. | Estimates are fine. Logs never change your score. |
| `lifestyle.reusedNote` | Kaydetmeden önce miktarları kontrol et. | Check the amounts before saving. |
| `lifestyle.moodOnToday` | Ruh hâli ve enerji için Bugün'e git. | Go to Today for mood and energy. |

For Result:

- Delete `today.indexCaption`, `result.calibratingNote` and each `result.countsToward` paragraph.
- Remove the duplicate MindIndex figure if Today becomes its home.
- Remove `result.logPrompt` and `result.logCta`.
- Remove `check.resultNote` and `check.resultCaveat` once historical access is confirmed.
- Keep measurements, quality, exclusions, interrupted-session feedback and completion.
- Replace embedded anatomy with access to the correct session's details.

| Key | Turkish | English |
|---|---|---|
| `result.calibratingWhat` | Referans düzeyin oluşturuluyor. Bunlar ham sonuçların. | Establishing your baseline. These are your raw results. |
| `result.practiceNote` | Alıştırma · puanlanmaz | Practice · unscored |
| `result.notPenalised` | Puanlanmayan turlar sonuçlarını düşürmez. | Unscored runs never lower your results. |
| `timeOfDay.unusual` | Bu ölçüm her zamankinden farklı bir saatte yapıldı. | This assessment was taken at a different time than usual. |

### C7. Task detail and assessment (`src/app/task/[id].tsx`, `src/app/assessment/[mode].tsx`, `src/features/analytics/MeasurementAnatomy.tsx`)

Task detail should own the interpretation of that task.

- Move the 30-day chart to Trends, with a task-specific destination.
- Keep baseline status, usable days, usual range and measurement quality.
- Collapse anatomy by default.
- Put learning explanations under a disclosure.
- Keep per-trial inspection.

| Key | Turkish | English |
|---|---|---|
| `task.learning.settling` | Göreve alışırken sonuçların hâlâ değişiyor. | Your results are still changing as you get familiar with the task. |
| `task.learning.persisting` | Değişimin bir kısmı göreve alışmayı yansıtabilir. | Some change may reflect familiarity with the task. |
| `task.learning.familiarization` | İlk {n} oturum referans düzeyine katılmadı. | The first {n} sessions were excluded from your baseline. |
| `check.body` | Yanıtların puanını değiştirmez. | Your answers never change your score. |
| `tasks.practiceBody` | Alıştırma denemeleri puanlanmaz. | Practice trials are unscored. |
| `tasks.practiceDoneBody` | Delete. Keep a clear start action. | Delete. |
| `walkthrough.about` | Bu örnek süresizdir ve kaydedilmez. | This example is untimed and unsaved. |

Suggested task instructions:

| Task | Turkish | English |
|---|---|---|
| `tasks.reaction_time.instructions` | Alan değişene kadar bekle, ardından hemen dokun. | Wait for the area to change, then tap immediately. |
| `tasks.sustained_attention.instructions` | Dolu dairede dokun, içi boş karoda bekle. | Tap filled circles and wait on hollow diamonds. |
| `tasks.working_memory_nback.instructions` | Harf iki öncekiyle aynıysa Eşleşme'ye dokun, değilse bekle. | Tap Match when the letter matches two steps back, otherwise wait. |
| `tasks.symbol_match.instructions` | Her simge–sayı çiftinin anahtara uyup uymadığını seç. | Decide whether each symbol–number pair matches the key. |

Keep the task visuals, optional walkthrough, speed/accuracy requirements, accessible alternatives, and interruption and quit guidance. Test the shortened instructions with first-time participants before release.

### C8. Experiments (`src/app/experiments/{index,new,[id]}.tsx`)

**Index**
- Delete `experiments.noneBody` when the intro already explains the purpose.
- Show `experiments.oneAtATime` only when it affects the available action.

**New**
- List five titles and show the description of the selected template only.
- Collapse the optional plan and setup guidance.
- Replace prose date ranges with two date rows.
- Move the full limitations paragraph to experiment detail.

**Detail**
- Remove the repeated template description.
- Keep the user's actual plan.
- Use a comparison table with before/during medians and sample counts.
- Put Mann–Whitney U and rank-biserial details under a method disclosure.
- Show one limitations line near the comparison.

| Key | Turkish | English |
|---|---|---|
| `experiments.intro` | Bir alışkanlık seç ve iki dönemdeki sonuçlarını karşılaştır. | Choose one habit and compare your results across two periods. |
| `experiments.planStepHint` | İsteğe bağlı bir plan yaz. | Write an optional plan. |
| `experiments.setupStepHint` | Hazır olduklarını işaretle. | Check the steps you've completed. |
| `experiments.needsBaseline` | Karşılaştırma için önce referans düzeyin oluşmalı. | Comparisons require an established baseline. |
| `experiments.referenceNote` | Şimdilik olağan rutinini sürdür. | Continue your usual routine for now. |
| `experiments.everydayNote` | Kendi bildirdiğin değerler | Self-reported values |
| `experiments.insufficient` | Önce {pre}/{need} · Deney {during}/{need} | Before {pre}/{need} · During {during}/{need} |
| `experiments.practiceNote` | Göreve alışma da sonuçlara yansıyabilir. | Familiarity with the task may also affect results. |
| `experiments.limits` | Bu karşılaştırma nedensellik göstermez. Başka etkenler de olabilir. | This comparison cannot establish cause. Other factors may contribute. |

Keep the existing longer limitations text under a dedicated method disclosure, with the sample-size and short-period caveats.

### C9. Guide, Sources and About (`src/app/guide/{index,[domain],sources}.tsx`, `src/app/about.tsx`, `src/content/guide/{tr,en}.ts`)

| Screen | Cut | Keep |
|---|---|---|
| Guide index | `guide.intro`, copied first sentences, sources description | Four domain names and article titles |
| Guide domain | Default-expanded factor/action bodies, personal association inserts | Measurement scope, factor titles, evidence tags |
| Sources | Repeated intro, long visible URL strings where redundant | Full citations and accessible external links |
| About | Five simultaneously expanded paragraphs | One scope statement and four disclosures |

Suggested Guide domain structure:

```text
Tepki

Bir işarete ne kadar hızlı yanıt verdiğini gösterir.

Sonuçları neler oynatabilir?

Uyku kaybı                       Kanıt güçlü    ↓
Günün saati                      Kanıt güçlü    ↓
Kafein                           Kanıt orta     ↓
...

Araştırmaların desteklediği adımlar            ↓
Kanıtın sınırlı olduğu konular                  ↓
Kaynaklar                                      →
```

The evidence labels here are layout examples. Real evidence levels and references must come from the Guide content.

Suggested compact measurement introductions:

| Domain | Turkish | English |
|---|---|---|
| Reaction | Bir işarete ne kadar hızlı yanıt verdiğini gösterir. | Shows how quickly you respond to a signal. |
| Attention | Hedefleri diğer işaretlerden ne kadar iyi ayırt ettiğini gösterir. | Shows how well you distinguish targets from other signals. |
| Working memory | İki adım önceki harfi ne kadar iyi tanıdığını gösterir. | Shows how well you recognise the letter from two steps back. |
| Processing speed | Dakikadaki doğru eşleştirme kararlarını gösterir. | Shows correct matching decisions per minute. |

Keep domain-specific limitations next to the content or one tap away. Keep the clinical safeguards and the scientific references.

For About, keep the full scoring methodology behind disclosures. Do not rewrite the quantitative calibration rules as part of a cosmetic change.

### C10. Onboarding (`src/app/onboarding.tsx`)

The seven steps can get much lighter without changing navigation or persistence.

| Step / key | Turkish | English |
|---|---|---|
| 1, headline | Keep the existing opening. | Keep the existing opening. |
| 2, `s2Body` | Dört kısa görevle zaman içindeki değişimini izle. | Track changes over time with four short tasks. |
| 3, `s3Body` | İstersen alışkanlıklarınla sonuçların arasındaki ilişkileri incele. Bu ilişkiler nedensellik göstermez. | Explore associations between habits and results. They cannot establish cause. |
| 4, `goalsBody` | İlk seçimine göre bir soru önereceğiz. | Your first choice will guide a suggested question. |
| 5, `rhythmBody` | Her gün benzer bir saatte ölçüm yapmayı dene. | Try measuring at a similar time each day. |
| 6, `baselineBody` | İlk oturumların referans düzeyini oluşturur. O zamana kadar ham sonuçlarını görürsün. | Your first sessions establish your baseline. Until then, you'll see raw results. |
| 6, `limits` | MindIndex tıbbi bir test değildir, tanı koymaz ve zekâyı veya beyin sağlığını ölçmez. | MindIndex is not a medical test, cannot diagnose conditions and does not measure intelligence or brain health. |
| 7, `startBody` | Sakin bir an seç. | Choose a quiet moment. |
| 7, `privacyLine` | Kayıtların bu cihazda saklanır. | Your records stay on this device. |

Remove:

- `s2Points`, since the final action already communicates duration.
- The generated research-question preview on step 4.
- The full `RhythmSettings` block from step 5, after offering an optional setup destination.
- Repeated technical measurement explanations from step 6.

**Copy inconsistency to fix:** `onboarding.privacyLine` currently implies synchronization can be enabled, while `profile.accountBody` says cloud synchronization is unavailable in this version. Align the two statements.

### C11. Restore (`src/app/restore.tsx`)

Restore is a low-priority target, because its explanations protect personal records.

Remove the intro paragraph once a file is selected. Keep the comparison preview, replacement warning, consent handling, demo behaviour and irreversible-action confirmation.

| Key | Turkish | English |
|---|---|---|
| `restore.intro` | Önizlemek için bir MindIndex JSON dosyası seç. | Choose a MindIndex JSON file to preview. |
| `restore.notes.replace` | Dosyadaki kayıtlar mevcut kayıtların yerini alır. Birleştirme yapılmaz. | File records replace existing records. They are not merged. |
| `restore.notes.kept` | Sonuçlar oturumlardan yeniden hesaplanır. | Results are recalculated from restored sessions. |
| `restore.notes.consent` | Bu cihazdaki onay tercihlerin korunur. | Your consent choices on this device are kept. |
| `restore.notes.demo` | Örnek veriler korunur ve örnek veri modu kapanır. | Sample data is preserved and demo mode turns off. |

Keep `restore.confirmBody` fully explicit about irreversible replacement.

---

## D. Top 10 changes by impact and effort

Effort estimates are hypotheses based on the component structure Codex observed.

| Rank | Change | Impact | Effort | Primary files |
|---:|---|---|---|---|
| 1 | Remove Today's association, observation and lifestyle-readiness previews | Very high | Low | `(tabs)/today.tsx` |
| 2 | Remove Today's week strip, weekly details and duplicate lifestyle values | Very high | Low | `(tabs)/today.tsx` |
| 3 | Remove unavailable Profile sections and redundant row descriptions | High | Low | `(tabs)/profile.tsx` |
| 4 | Remove Assess task previews and shorten assessment descriptions | High | Low | `(tabs)/assess.tsx`, i18n |
| 5 | Remove Result's repeated calibration counts, caption and logging prompt | High | Low | `result/[batteryId].tsx` |
| 6 | Collapse pending Insights comparisons and merge the readiness text | Very high | Medium | `QuestionSection.tsx`, `AssociationResults.tsx` |
| 7 | Collapse Guide factor/action bodies and remove copied domain summaries | Very high | Medium | `guide/index.tsx`, `guide/[domain].tsx` |
| 8 | Collapse About paragraphs and the default-expanded measurement anatomy | High | Low | `about.tsx`, `task/[id].tsx` |
| 9 | Show only the selected experiment template description, with compact counts | High | Low to medium | `experiments/new.tsx`, `experiments/[id].tsx` |
| 10 | Shorten onboarding and defer settings and question previews | High | Medium | `onboarding.tsx`, i18n |

### Recommended shared components

The repo already has several separate disclosure implementations. Consolidate them before adding other UI patterns.

| Component | Recommendation | Existing reference |
|---|---|---|
| `Disclosure` | **Add** `src/design-system/primitives/Disclosure.tsx` | `MeasurementAnatomy.tsx`, `DayHistory.tsx`, Guide cards, Insights method |
| `InfoSheet` | **Add**, for short contextual explanations with title, body and close action | `src/design-system/primitives/ConfirmSheet.tsx` |
| `ProgressFraction` | **Add**, for consistent visible and spoken progress | `CalibrationTally`, `DataProgressCard` |
| `Row` | Reuse for title-only navigation with optional status | `src/design-system/primitives/Row.tsx` |
| `Section`, `Divider` | Reuse for editorial grouping | Existing primitives |
| `Tag` | Reuse for practice, provisional, demo and quality | Existing primitive and `DemoBadge.tsx` |
| `ChartReadings` | Keep as the chart's accessible list alternative | `src/design-system/charts/ChartReadings.tsx` |
| `ComparisonRow` | Add, for experiment and weekly before/during values | Existing experiment rows and `Observations.tsx` |

Suggested shared translation keys:

| New key | Turkish | English |
|---|---|---|
| `common.howItWorks` | Nasıl çalışır? | How it works |
| `common.details` | Ayrıntılar | Details |
| `common.showMore` | Daha fazla göster | Show more |
| `common.showLess` | Daha az göster | Show less |
| `common.method` | Yöntem | Method |
| `common.limitations` | Sınırlılıklar | Limitations |
| `common.viewResults` | Sonuçları gör | View results |

### Consistency rules

- Methodology, definitions and detailed statistics are closed by default.
- Required actions, essential validity notes and safety copy are visible by default.
- One primary action per screen where practical.
- No explanatory subtitles on ordinary navigation links.
- One legend per group of charts.
- Use the existing spacing tokens, hairlines, editorial type and tabular figures.
- Do not replace paragraphs with extra decorative cards.
- Every disclosure exposes its expanded state and keeps accessible focus.

---

## E. Risks and verification

### E1. Tests likely to need changes

| Test file | Relevant assertions | Risk |
|---|---|---|
| `tests/screens/week.test.tsx` | `today.establishing`, calibration fractions, `week.calibrationSoFar`, `week.calibrationAtEnd`, no scores shown | High |
| `tests/screens/insights.test.tsx` | `insights.emptyBody`, remaining-day sentences, variation, evidence, limitations | High |
| `tests/screens/question.test.tsx` | `research.matched`, `research.more`, `research.variation.pending`, suggestions, log links | High |
| `tests/screens/anatomy.test.tsx` | Median calculation sentences, trial inspection, unavailable trials | High |
| `tests/screens/privacy.test.tsx` | Result/battery identity, pre-check, practice intro, Guide measurement text, demo restrictions | High |
| `tests/screens/history.test.tsx` | Raw values, repeat labels, context, interrupted reason, absent index | High |
| `tests/screens/lifestyle-log.test.tsx` | Four primary fields, seven hidden fields, mood location, reuse warnings | Medium |
| `tests/screens/restore.test.tsx` | File summary, export first, demo note, replacement confirmation, completed counts | High |
| `tests/screens/walkthrough.test.tsx` | `walkthrough.about`, navigation, completion | Medium |
| `tests/screens/accessibility.test.tsx` | Spoken labels, adjustable values, actions | Medium |
| `tests/screens/timing.test.tsx` | Release-build warning and translated technical guidance | Low if untouched |

Many tests get their expected strings through `t(...)`, so a translation-only shortening may keep passing. Removing or collapsing the rendered element will need test changes. Update those assertions to check the new interaction, for example by opening the method disclosure before checking statistical details. Keep the negative assertions that stop scores or demo data leaking.

### E2. Product guardrails

| Risk | Required protection |
|---|---|
| Removing repeated calibration paragraphs exposes a score too early | Keep every scoring eligibility gate and use `today.establishing` where needed |
| A raw measurement looks like a calibrated score | Keep raw units and a compact raw-result label |
| Old results show today's MindIndex | Keep the `belongsToRun` and battery/session identity checks |
| A historical week leaks scores during recalibration | Keep both branches of `showScores` |
| Single-task practice looks eligible | Keep the practice status on Result and the exclusion rule on Assess |
| An association loses its limitation | Keep a local limitation and the sample size beside each finding |
| An early observation looks like a tested association | Keep the early-observation label and uncertainty |
| A lifestyle entry seems to change task scoring | Keep scoring independence at entry and in the method explanation |
| Missing records look like zeros | Keep chart gaps and the null-vs-zero distinction |
| Demo records become indistinguishable | Keep `DemoBadge`, `PersonalOnly`, demo-specific actions and `isDemo` separation |
| Privacy controls get harder to find | Keep export, restore and deletion directly reachable from Profile |
| Decluttering adds performance pressure | Add no streaks, penalties, warning colours for ordinary variation or competitive comparison |

### E3. Navigation and data integrity

Three proposed changes need more than deleting JSX.

1. **Session-specific measurement anatomy.** `task/[id].tsx` currently picks the latest completed run, falling back to the last available run. Linking there from an older Result could open the wrong measurement. Add explicit session selection before removing Result's inline anatomy. Until then, keep its collapsed disclosure.
2. **Task-specific Trends navigation.** Trends starts at `d30` with the lifestyle selection on `sleepHours`. Build a reliable way to open a requested task in Trends before removing the task chart from task detail.
3. **Research, reminder and experiment persistence.** Removing onboarding previews must keep saved goals, suggestion selection and reminder preferences. Moving setup guidance must keep the experiment's `ifThenPlan` and `setupDone`. Changing the template selection currently clears template-specific draft fields.

### E4. Accessibility

A visually shorter interface can become harder to use with a screen reader if context disappears.

- Keep contextual `accessibilityLabel` and `accessibilityHint` values even when the visible copy is shortened.
- Use `accessibilityState={{ expanded }}` for disclosures.
- Include the task name in repeated anatomy controls.
- Keep 44pt targets, Dynamic Type and Reduce Motion support.
- Keep spoken progress denominators and units.
- Do not reduce task instructions to icons alone.
- Keep the screen-reader timing limitations, untimed walkthroughs and the leave option.
- Keep export, deletion and restore confirmations explicit and focusable.

### E5. Suggested acceptance criteria

- [ ] Today has one primary performance figure or baseline tally.
- [ ] Today has no association, weekly data preview or duplicated log list.
- [ ] Every explanatory paragraph has a documented home.
- [ ] Detailed calculations can be found but are not read in normal use.
- [ ] No uncalibrated state shows an ineligible score.
- [ ] Every displayed association carries sample information and a compact limitation.
- [ ] Every demo surface is still clearly identified.
- [ ] Historical navigation opens the correct measurement.
- [ ] Turkish and English layouts work at large text sizes.
- [ ] Empty, loading, error, interrupted, provisional, calibrated and recalibrating states stay usable.
- [ ] Updated screen tests and `npm run check` pass.

**Recommended first milestone:** simplify Today, Assess, Profile and Result using existing components. That removes most of the recurring reading burden with little architectural work. Then introduce the shared `Disclosure` and apply it to Insights, Guide, About and Experiments.

No scoring-engine, calibration-formula or database changes are needed for these copy and presentation cuts.