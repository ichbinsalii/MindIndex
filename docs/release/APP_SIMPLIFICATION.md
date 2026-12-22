# App simplification (D-067)

Branch `claude/phase5-simplify`, from `claude/phase5-w1` at `294d84a`. The first version of this plan
is `docs/phase6/14_APP_SIMPLIFICATION_PLAN.md` on the research branch. This file is the current one.

## Rules of the display

1. Each task shows today's result in its own unit and in one plain sentence with counts.
2. **Recent results:** the last 14 usable days before today, after the familiarisation sessions, same
   task version, same phone. Fewer than 7: only today's result.
3. The sentence is always literally true: "8 of your last 14 usable results before
   today: 280–315 ms."
   The range drops the lowest and the highest quarter (rounded down) and the count is counted.
   Never "usual", "normal", "better", "worse". No colour, arrow or alert.
4. Reaction shows the number of missed signals wherever a single run is shown. A result that is not
   scored gives all reasons. A limited measurement is marked and has no range beside it.
5. A task without a result changes no other row.
6. Week and report: per task the median, the usable days and the attempts that were not scored.

7 and 14 are engineering defaults, not validated thresholds.

## Steps

| # | Step | State |
|---|---|---|
| 0 | Pin every calculated value (`tests/unit/analytics/simplification-pin.test.ts`) | done |
| 1 | Pure function for the shown quantity and the recent results | done |
| 2 | The start day of a plan comes from logged days, not from test scores | done |
| 3 | Today, task page, result screen, Trends and its comparison view | done |
| 4 | Week, day history, onboarding picture, milestone | done |
| 5 | PDF report | done |
| 6 | Habit plans | done |
| 7 | Texts EN and TR, documents, changelog | done |
| 8 | Remove unused code, guard test, visual check in the browser | done |
| 9 | Review by the other agent | done 2026-12-22, see "Review"; its re-check of the corrections is **open** |
| 10 | Check on a phone: large text, screen reader, gestures, PDF from the device | **open** |

## Choices made while building

These were made without a separate question. Each can be reversed without touching stored data.

| Choice | Reason | Weak point |
|---|---|---|
| Attention and memory show **mistakes** = missed targets + needless taps, equal weight | A count anyone can check, instead of d′ | Hides a trade between the two kinds; therefore both counts stand beside the sum |
| Longer runs are converted to the daily length (60 shapes, 26 letters) | Runs of both lengths meet in charts and medians | A converted value need not be a whole number |
| Results from another installation or task version never enter a range or a median; a mixed period shows no median | A new phone changes the measurement | After a new installation the range starts again from zero |
| A run with limited quality keeps its value and is counted separately | Hiding it would look like a missing day | Two kinds of days to explain. The range is withheld beside it since the review |
| A plan may start at once when 5 of the days before it have a daily log | The plan now shows daily logs only | 5 is a default, not a validated number |
| A stopped plan ends on the day it was stopped | Later days are not days of the plan (this was wrong before) | The stop day itself counts although it may be a part day |
| Points relative to the baseline stay in Insights | Not part of the four decisions | Two ways of showing a task in one app; see the owner list |

## Review (2026-12-22, Codex, `294d84a..84111bc`)

Every point was reproduced as a failing test before anything was changed
(`tests/unit/analytics/d067-review.test.ts`, `tests/unit/scoring/shown-results.test.ts`, screen tests).

| # | Point | Verdict | Result |
|---|---|---|---|
| 1a | Equal costs: fewer mistakes need not mean better discrimination | Methodological weakness, accepted | Both counts already stand beside a single run; the limit is now stated on the task pages and in SCORING_SPEC §9.11 |
| 1b | A run with another number of targets got false counts | Confirmed defect | Counts must reproduce the stored d′. One case passes: the same share of both kinds wrong, where the total is still right |
| 2 | With ties the sentence "half lie outside" is false | Confirmed defect in the text | Text changed; "usable results" |
| 3a | Day comparisons mix phones and versions without saying so | Confirmed defect | Now stated beside the difference, judged by the days in the two groups and the baselines behind them. Codex would withhold the difference instead; that changes the method: owner list, 8 |
| 3b | Familiarisation, shading over older results, row without a run today | Ambiguous requirement | Specified in §9.11; Trends says what the shading uses |
| 4 | Missed signals and "limited" missing in history, charts, task page, report | Confirmed defect | Corrected, also for runs stored as `invalid` |
| 4b | Range beside a limited run | Legitimate disagreement, Codex is right | Range withheld |
| 5a | The stop day moves with the time zone | Confirmed defect | Cannot be corrected without a stored local date: KNOWN_ISSUES and owner list, 7 |
| 5b | Plan screens kept the day they were opened on | Confirmed defect | Corrected, checked again on saving |
| 6 | "No score you can see is different" claimed more than was checked | Confirmed defect | Text narrowed, also for stored notices |
| 7 | Medians of mistakes without run length; practice run called "scored" | Confirmed defect | Corrected |
| – | 13 console logs of Phase 6 came along in `49269e3` | Confirmed, error of Claude | Removed from the branch and ignored. They hold test runner output only; every result file stays |

## Visual check (2026-12-22, web preview, synthetic records)

Seen in English and Turkish, light and dark, at 390 and partly 320 points width: Today, the four task
pages, result, week, Trends, Insights, plans (list, new, running, finished, stopped), About,
Assess, Data checks, restore, onboarding and the PDF report, with 0, 3, 9 and 24 days of records,
with one task missing, with a run that was not scored, and with sample data. No page error and no
error in the console.

Found and corrected in this check:

1. The first-days counter on Today carried the name "MindIndex", as if a number would follow.
2. The list of plans gave a stopped plan its planned end; its own page gave the day it was stopped.
3. A running plan showed "Before 14/5", which reads as an error.
4. When the last run of a task was not scored, its page called an older run "Latest run".
5. The Turkish text said that neither group had enough days when only one lacked them.
6. Insights used a second Turkish word for the baseline.
7. "2 / 12" could break across two lines in Turkish.

After the review the changed screens and the report were looked at again in both languages, with
records from two installations, a limited run and a run that was not scored.

Not covered: a real phone, largest text sizes, screen readers, native gestures, the native PDF.

## Decisions for the owner

Nothing on this list has been built, except 9.

**Since D-073 (2026-12-22) change markers replace the habit plans.** That settles 2: a marker can be
placed without earlier logs, and its "before" stays empty until there are 5 logged days on both sides.
7 concerns only plans of earlier versions that were stopped early. 1 is still open and would apply to a
marker. The tables above describe the state before D-073.

1. **Personal limit.** Should a plan have a number set by the person ("at most 30 min of short video")
   shown beside the person's own record, with one weekly question? It would need a new database column.
2. **Start of a plan.** May a plan start at once even without earlier logs? It would then show no
   "before" values.
3. **Camera timing check.** Date, a second phone that really records 240 frames per second, and
   approval of the criteria in `S4A_FINDING_RT_TIMING.md` §8, revision 3.
4. **Insights.** Should day comparisons use each task's own unit instead of points? It would need a new
   comparison version.
5. **Symbol match.** Should wrong answers count against the result? It would need a new scoring version.
6. **Store pictures.** New screenshots from a device, after the review.
7. **Stop day of a plan.** Should the local date be stored when a plan is stopped? It needs a new
   column. For plans stopped before, the date stays uncertain by one day.
8. **Comparisons across phones.** Should day comparisons leave out days from another phone,
   installation or task version, as medians and ranges do? It would need a new comparison version, and
   fewer comparisons would reach 7 days per group. Can be decided together with 4. Codex
   recommends withholding; Claude recommends the same, but as a new version, not as a silent change.
9. **Speed with a long history.** May the daily baselines be reused once they are frozen? A trial in a
   copy gave identical output and cut the calculation for 360 days from about 1.3 s to 36 ms on the
   development machine (`DEVICE_VALIDATION_MATRIX.md` §6). Scores do not change, but the code path
   that produces them does. Recommended: yes, together with the equality test.
   **Done** in D-071 on `claude/kind-fermat-xcyl0k`, written independently, with a property test.
