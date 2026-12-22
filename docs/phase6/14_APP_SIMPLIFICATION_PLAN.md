# App simplification: implementation plan

- **Date:** 2026-12-22. **Basis:** owner decisions D-P6-11. **Code read:** `claude/phase5-w1` at `294d84a`.
- **Where:** a new branch from `claude/phase5-w1`. This research branch does not contain the Phase 5 corrections, so nothing of the plan is built here.
- **Aim:** (A) the index leaves the screens and four tasks appear in their own units; (B) experiments become habit plans without a comparison of test scores.
- **Not part of it:** task design, scoring formulas, `SCORING_VERSION`, timing flags, database schema, stored records.

## 1. What the code showed

| Finding | Where | Consequence |
|---|---|---|
| The start date of a new experiment is chosen from days **that have an index** | `experiments/new.tsx:43`, `planExperiment` | Must change to logged days first. Otherwise removing the index changes start dates silently |
| "First MindIndex" is a milestone | `milestones.ts` | Replace by "Reference complete" on the date the last of the four tasks leaves calibration |
| The migration notice counts changed index days, and stored notices exist | `consistencyImpact.ts`, `IntegrityNotice.tsx` | Core function and `analytics.composites` stay. The notice says "earlier MindIndex score" |
| The index is calculated on the fly and not found in the storage code | `src/services` | No migration. Nothing is deleted |
| The PDF report has its own index column, median and caption | `buildReport.ts` | Changes together with the screens, or report and app contradict each other |
| Everyday measures (sleep, screen, video, focus) use the sentence "most experiment days were above" | `lifeOutcomes.ts` | Medians and day counts stay, the sentence goes |
| A personal limit for short video is only free text | `experiments` tables | Input for §5 |

## 2. Rules for the new display

1. **Today:** four rows with task name, today's result in its own unit, and the middle half of the recent results of **the same quantity**. Attention and memory show counts and no d′.
2. **Recent results:** the last 14 usable days, without today, after the familiarisation sessions, same task version and same phone. Fewer than 7: only today's result and "x of 7 days". From 7 to 13 the text names the real number. (7 and 14 are engineering defaults.)
3. **Words:** "Middle half of your last 14 results: 280 to 315 ms". Never "usual", "normal", "better" or "worse". No colour, arrow, sound or notification outside it.
4. **Reaction:** the number of missed signals is always visible. An unusable result says so and gives **all** stored reasons, not the first one.
5. **A task without a result** leaves its own row empty and changes no other row.
6. **Week and report:** per task the median, number of usable days, and attempts that gave no usable result. No total.

## 3. Steps

Each step is one commit, ends with green checks and can be undone alone.

| # | Step | Files | Done when |
|---|---|---|---|
| 0 | Fix the present output: task values, day selection and quality for the demo data and the existing fixture | new test | The snapshot is committed before any change |
| 1 | Pure function `recentResults` (rule 2) with unit tests: 0, 6, 7, 14, 15 days, gaps, phone or version change, ties | `src/core` | Tests cover each limit |
| 2 | `planExperiment` uses logged days | `new.tsx`, tests | Start date no longer depends on any test score |
| 3 | Today, task page and result screen | `today.tsx`, `task/[id].tsx`, `result/[batteryId].tsx` | Rules 1 to 5 |
| 4 | Week, Trends, day history, onboarding picture, milestone | the screens in §1 | No index anywhere |
| 5 | PDF report | `buildReport.ts` | Same numbers as the screens for the same day (test) |
| 6 | Habit plans: remove the score comparison, r and the "most days" sentences; keep plan, days followed, notes, everyday medians. New name in both languages | `experiments/*`, `buildExperimentView.ts` | Old records open without error |
| 7 | Texts EN and TR, guide, privacy and scoring documents, CHANGELOG | `src/i18n`, `docs` | Search finds no index caption or band sentence |
| 8 | Remove unused code and add a guard test: no screen or report imports the index | | Guard test fails if the index returns |

**The result-screen labels** ("above / below your usual") and the guide suggestion that depends on them would contradict rule 3. Steps 3 and 6 therefore remove the labels, and the guide is reached by the person's own choice only.

## 4. How errors are caught

- **Same numbers:** the snapshot of step 0 must be identical after every step. A difference stops the work.
- **One source:** screens and report take each number from the same function.
- **Old data:** a backup of the present version is restored and opened in a test, including finished and cancelled experiments.
- **States:** every changed screen is looked at in the browser in calibration, 7 days, 14 days, missing task, unusable reaction and demo, in both languages, light and dark, with large text.
- **Second pair of eyes:** the other agent reviews the finished branch before a build for the phone.
- **Not covered:** none of this shows that the tasks measure well. That needs the camera check and, later, people.

## 5. Proposal for the mission, separate decision

The owner's aim is that a person sees what a habit does to them. Test scores cannot show that. What the app can show without a causal claim is **the person's own limit against their own record**:

> Your limit: 30 minutes. This week: 5 of 7 recorded days above it, 6 h 10 min in total. In your own words on Sunday: "..."

- Needs: a stored limit in minutes per plan (one new column) and one weekly question in the person's own words.
- Limits: minutes are self-reported and can be wrong; missing days are shown as missing.
- No blame, no streak, no alarm colour.

## 6. Camera check (R2, R2-S)

Approved in principle. Procedure: `docs/release/S4A_FINDING_RT_TIMING.md` §8 on `claude/phase5-w1`. Needed: the Galaxy S23 FE and a **second** phone that records a whole clip at real 240 frames per second. Before filming: check that phone with one short clip, and get the owner's approval of the criteria in §8 (revision 3), which has not been given yet.
