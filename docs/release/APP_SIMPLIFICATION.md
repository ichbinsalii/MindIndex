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
| 7 | Texts EN and TR, documents, changelog | |
| 8 | Remove unused code, guard test, visual check, review by the other agent | |
