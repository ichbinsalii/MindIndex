# App simplification (D-067)

Branch `claude/phase5-simplify`, from `claude/phase5-w1` at `294d84a`. The first version of this plan
is `docs/phase6/14_APP_SIMPLIFICATION_PLAN.md` on the research branch. This file is the current one.

## Rules of the display

1. Each task shows today's result in its own unit and in one plain sentence with counts.
2. **Recent results:** the last 14 usable days before today, after the familiarisation sessions, same
   task version, same phone. Fewer than 7: only today's result.
3. The sentence is always literally true: "Of your last 14 results before today, 8 were 280–315 ms."
   The range drops the lowest and the highest quarter (rounded down) and the count is counted.
   Never "usual", "normal", "better", "worse". No colour, arrow or alert.
4. Reaction always shows the number of missed signals. A result that is not scored gives all reasons.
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
| 9 | Review by the other agent (questions in `AGENT_BOARD.md`) | **open**, no answer received |
| 10 | Check on a phone: large text, screen reader, gestures, PDF from the device | **open** |

## Choices made while building

These were made without a separate question. Each can be reversed without touching stored data.

| Choice | Reason | Weak point |
|---|---|---|
| Attention and memory show **mistakes** = missed targets + needless taps, equal weight | A count anyone can check, instead of d′ | Hides a trade between the two kinds; therefore both counts stand beside the sum |
| Longer runs are converted to the daily length (60 shapes, 26 letters) | Runs of both lengths meet in charts and medians | A converted value need not be a whole number |
| Results from another installation or task version never enter a range or a median; a mixed period shows no median | A new phone changes the measurement | After a new installation the range starts again from zero |
| A run with limited quality keeps its value and is counted separately | Hiding it would look like a missing day | Two kinds of days to explain |
| A plan may start at once when 5 of the days before it have a daily log | The plan now shows daily logs only | 5 is a default, not a validated number |
| A stopped plan ends on the day it was stopped | Later days are not days of the plan (this was wrong before) | The stop day itself counts although it may be a part day |
| Points relative to the baseline stay in Insights | Not part of the four decisions | Two ways of showing a task in one app; see the owner list |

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

Not covered: a real phone, largest text sizes, screen readers, native gestures, the native PDF.

## Decisions for the owner

Nothing on this list has been built.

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
