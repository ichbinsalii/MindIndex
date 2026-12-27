# Changelog

## Unreleased

- The reaction test is timed more precisely on Android. The time of your touch now comes from Android itself,
  and a trial is set aside only when the light was not drawn when the app noted it. Until now, trials with a
  correct time were often set aside, and the run was then not scored. Because the measurement differs, new
  results are compared with new ones only, and the baseline of this test starts again. Your earlier results stay
  as they are. The other tasks are unchanged (`score-1.9.0`).
- Fixed: a reaction run without enough usable times said that too many trials were missed or too early,
  even when they were not. It now says how many trials had a usable time.
- The untimed example for working memory is now something to try: eight letters without a clock. You
  answer each one, see the two letters to keep in mind, and read why the answer is a match or not. The
  task itself, its practice round and its results are unchanged.
- Daily check-ins and full assessments now each have their own baseline (`score-1.8.0`). A full
  assessment has more trials, which alone could make it look better than usual in the day comparisons
  on Insights. If you only take daily check-ins, nothing changes. Full assessments enter those
  comparisons once eight earlier ones exist. The results you see do not change.
- Long histories open much faster: past days no longer rebuild your baseline one by one. No score changes.
- The recalibration mark in Trends, the date on the PDF report and the export date on the restore
  screen show your local day. Just after midnight they could show the day before.
- The waiting time in the reaction time introduction follows the app language.

- **The MindIndex number has left the app.** One number for four different abilities could hide
  opposite changes and moved when a task was merely missing. Today, the task pages, the result
  screen, the week, Trends, the day history and the PDF report now show each task in its own unit:
  reaction in milliseconds with the number of missed signals, attention and working memory as
  mistakes with their counts, processing speed as correct matches per minute. MindIndex remains the
  name of the app. Your records and the calculations behind them have not changed.
- Beside today's result you see your own recent results, for example "8 of your last 14 usable results
  before today: 312–339 ms". It appears from 7 results on. The range leaves out the lowest and the
  highest quarter, so a result outside it says nothing by itself, and the app says so. The labels
  "above / within / below your usual" are gone.
- A task that was not scored names every reason, and no longer affects how the other tasks are shown.
- The week and the PDF report show, for each task, the median of the usable days, how many days that
  is and how many runs were not scored.
- **Experiments have become change markers.** On the day you change a habit, mark it in Trends with one
  choice, for example "Less short-form video". There is no duration, no form and no waiting. The
  charts show the day as a dashed line, and the marker shows your daily log before and after it side
  by side: medians and logged days for short video, sleep, screen time and focus, from 5 logged days
  on each side. Test results are not compared, because over a few weeks practice with the tasks alone
  changes them.
- A marker is placed on today, one a day. It cannot be moved, and it can be taken back only on the same
  day. Otherwise the day could be chosen by the result.
- Earlier experiments appear as markers on their first day. Your daily notes and if–then sentences are
  no longer shown, but stay in your data and in the export.
- Fixed: days after an experiment was stopped were counted as days of the experiment.
- Fixed: when the last run of a task was not scored, the task page called an older run the "Latest
  run". It now says "Latest run with a result", how the run was taken, and that a practice run is not
  part of your baseline, trends or recent results.
- Fixed: the day history did not show missed signals, and no screen counted them for a run that was
  not valid. The PDF report now names them below each reaction time.
- A limited measurement is now marked wherever its value is read, also in charts and in the PDF
  report. It no longer stands beside the range of your earlier results.
- A day comparison whose task results, or the baseline behind them, come from more than one phone,
  app installation or task version now says so, on Insights and in the PDF report.
- Weekly and report medians of mistakes name the run length they refer to ("1.6 mistakes per 26
  letters").
- Fixed: the note after a consistency check said that no score you can see is different. It had not
  checked medians and ranges, and now says so.
- Clearer wording: a day comparison says that at least one group does not have enough days yet (the
  Turkish text said neither group had).

- Restoring a backup now checks more of each record before anything changes: the personal
  question must be one of the app's preset questions (or none), times must be complete
  date-times, the local hour and time-zone offset must be in range, and device details must have
  the expected form. A file that fails is refused with the existing messages and nothing on the
  device changes. Backups made by MindIndex itself, including older versions and the retired
  activity question, restore as before.
- After an app update or a backup restore, MindIndex now tells you, once, when its consistency
  check left measurements out of your personal reference. A note on Today offers "See what
  changed" and "Dismiss". The new Data checks screen (also under Profile and on Trends, "Kept,
  not scored") lists how many measurements were counted and not counted, and why; for which
  tasks the personal reference was recalculated; and how many days of scores and comparisons are
  shown differently, are no longer available or have become available. It says that these
  figures compare scores with and without the check under the same rules, that this is not a
  measurement, and that a different score reflects how the software counts records, not a
  change in performance. When the exact effect cannot be worked out, it says so and why.
  After an update the note says your measurements were kept; after a restore it says the data
  previously on the device was replaced by the backup. Demo mode shows no notes.
- Trends and the PDF report mark the date of the current backup restore. The PDF report now also
  names the date the consistency check was introduced (it did not print it before).
- A backup with values this version cannot read (for example an unknown task or trial outcome)
  is refused with its own message: "This version of MindIndex cannot read some records in this
  file". Nothing on the device changes. The message does not claim the file came from a newer
  version. Files with wrongly shaped records keep the existing "not valid" message. A file with
  an unknown backup format version no longer says it was made by a newer version of MindIndex;
  it says this version cannot read the format, and that updating may help if it came from a
  newer version.

- Backups are now checked when you restore them. Each session's stored result is recalculated
  from its recorded trials; a file with any session that does not match, or with an incomplete
  session, is refused as a whole, and nothing on the device changes. Sessions recorded under a
  version this app cannot check are restored but not scored.
- Only sessions whose stored result matches their recorded trials count towards your baseline
  and scores (scoring version `score-1.7.0`). Sessions that could not be checked stay in your
  history as recorded and are listed on Trends under "Kept, not scored" with the reason; they get
  no score. The date of this check appears among the chart markers. Sessions saved on this
  device are checked when they are saved. Nothing is deleted.
- "Delete all data on this device" now also deletes the dated record of database upgrades.

- The privacy texts now say that "Delete all data on this device" deletes the app's records but
  is not a guarantee that every copy is erased: files you exported and device backups are not
  affected. MindIndex keeps no server copy. The planned AI wording feature is described as not
  authorised and not built; no data is sent to any AI provider.
- Day comparisons say that each difference is calculated before rounding. The PDF report now shows
  each group's middle half, the days behind each comparison and the comparison method version.
  When a comparison does not have enough days yet, Insights says there is no need to change a
  habit to fill a group.

- The privacy texts now describe "Delete all data on this device" exactly: it deletes your
  records and preferences, and keeps the app's empty encrypted database and its device key. They
  no longer say that the key is removed. Nothing about deletion itself changed.

- Insights no longer shows correlation values (ρ), adjusted q values, "weak / moderate / clear
  pattern" labels, "found no clear pattern" verdicts or findings sorted by strength. It now
  compares your own days instead: choose a habit, and each task shows days with less of it beside
  days with more of it, using fixed ranges that are the same for everyone (for example under 6 h
  and 7 h or more of sleep). Each group shows its number of days, its median and the middle half of
  its values, and the difference of the medians, with a small range chart and a list of the days
  behind it. A comparison appears once both groups have at least 7 days in the last 90 days up to
  yesterday. A fixed note says what it does not show: whether the difference is real, whether it
  will continue, or what caused it. Four fixed pairs of daily logs follow, always in the same order.
- Your pinned question shows the same comparison and says which record is missing, without
  estimating when a pattern could appear. Early observations and the "tested patterns need two
  weeks" card are gone. With no daily logs yet, Insights offers a button to add one.
- The PDF report lists the same fixed day comparisons, all rows in a fixed order, instead of
  findings with ρ.

- The demo now shows 60 simulated days. Task results improve with practice and then level off.
  Relationships between sleep, stress and the tasks are modest and noisy, some days have only a
  log or only tasks, and the sample experiment includes days with partial or no adherence. Its
  outcome is whatever the simulation produced. Demo timestamps follow your time zone, and nothing
  is dated later than now. Turning the demo on replaces the old sample in one step.
- Saving a log, a session or an experiment check-in no longer fails or gets undone when it
  happens while the demo is rebuilt, a backup is restored or data is deleted. Saves now run one
  after another.

- In Trends → Compare, the day you are inspecting stays selected when you switch the daily log
  field or the task. With a screen reader, the arrow buttons read the date and both values.
- Trends counts only sessions up to today, and "All" ignores implausibly old log dates.
- If a refresh fails, Today and Trends keep your records on screen with a short note and a
  "Try again" button.
- Very small q values show as "< 0.001" instead of 0. The PDF report lists the same findings as
  Insights. A suggested research question is no longer read out as selected before you pin it.

- In Trends, choose Compare and tap a chart heading to pair a daily log with a task.
  Both plots follow the same day. Drag either plot or use the arrows to inspect a date.
  The first view selects the latest shared day when available. Gaps stay empty.
- Insights shows findings and limitations immediately. Tap a paired-day count for the
  statistics. Pending comparisons remain collapsed. Turkish findings use everyday wording.

- Buttons, tabs, selectors, expanding rows, the index marker and baseline progress have
  brief transitions. Reduce Motion also applies to the daily log hour selector.
- Scrolling respects the status bar. Switches respond across the whole row. Today
  and Assess offer a direct exit from demo mode. Insights uses short measurement names.
- Daily log edits keep their original date and require confirmation before discarding.
  Pinned questions open the relevant field first and show a conditional review date.
- Today links to the last completed calendar week when it has records, welcomes users
  after an extended break, and links to newly finished experiments. Reports offer
  a daily log shortcut, a repeat preview or a return without starting another experiment.

- The Guide sits at the top of the Insights tab: the title is two words, "Insights · Guide", and
  tapping one switches the view. Assess and each task on the Result screen link to the Guide.
- Daily log durations stay within one day: screen time and study or work end at 24 h minus last
  night's sleep, short-form video stays within screen time, and a short line says why a strip stops.
- After a valid 2-back run you see how many matches you caught and how many times you tapped a
  letter that did not match. Scored trials still give no feedback, so the task stays the same.

- Daily log as a quiet ledger in three groups (Sleep, How you feel, During the day): each line shows
  its value or "Add", and tapping it opens only that field. Durations are set by sliding a strip of
  hour numerals under a fixed marker, or by tapping an hour. Energy and mood moved from Today into
  the log; Today shows one "Daily log" line with up to three recorded values.

- Daily log sliders are soft capsules with a white handle instead of thin lines; long duration
  ranges mark every two hours; the label, slider and endpoints sit together and fields are
  separated by space.

- Calmer screens: slider points are small and only shown on the part you have not chosen;
  the baseline progress is one thin bar instead of eight rings; the index ruler keeps three ticks;
  sections are separated by space instead of lines; the tab bar has no active underline.

- New colours: petrol accent and brand dot; calmer neutral tags; each task chart has its own colour and
  marker; the usual range is neutral grey-blue; delete-all is neutral until the final confirmation.
  Daily log ratings are 0–10 with a dotted slider; Today shows a log card until you log your day.

- Updated light and dark controls with a petrol accent, clearer outlines,
  keyboard focus rings and readable pressed and disabled states. Demo labels
  have their own colour. Evidence and association labels use neutral colours.
  Irreversible confirmations keep Cancel prominent.

- Today shows a single daily-log prompt until you record a daily field, then an edit row.
  Energy and mood remain separate. Completed daily and full assessments show their local
  completion time when available.

- Calmer, shorter screens (Claude Code with Codex, docs/UI_DECLUTTER_PLAN.md): each piece of information
  now has one home. Today shows only the baseline/figure, the daily action, the check-in and one log
  action; Insights starts with your question and folds the rest; the weekly lifestyle comparison moved
  to the week screen; Profile, Assess, Result, Experiments, Guide, About, onboarding and restore lost
  repeated explanations, which now sit behind consistent "How it works" folds. Safety notes (medical
  scope, association limits, baseline gate, demo label, export/restore/delete) are kept, once each.

- Overnight run 2026-12-16: the raw data export file is named with the local date (it used the UTC
  date, a day behind just after midnight). At the largest text sizes, screen titles stop growing at
  1.5x so words no longer break mid-way, and values between − and + stay on one line. Switches,
  choices and small buttons have clearer screen-reader roles and 44 pt targets; Reduce Motion turns
  off screen transitions in the guide and experiments. Turkish copy uses one term set ("referans
  düzeyi"). Insights shows how ready your pinned question is (paired days, what is missing), and the
  onboarding goal suggests a question; the onboarding step asking for habit estimates (stored but
  never used) is removed.

- Insights now includes exploratory comparisons between selected daily lifestyle measures,
  alongside task associations. Each finding shows paired days, adjusted uncertainty and
  limitations. Incomplete comparisons show their own remaining days. Daily logs can be
  compared before task calibration, and performance scores remain unchanged.

- Weekly review (owner approved item 1 of docs/RETURN_PLAN.md): the weekly reminder moves to Monday
  09:00 and opens the completed week by date, the same week Today links to. No reminder is
  scheduled for a week with nothing in it. During calibration, Today and the week screen show
  baseline progress for that week instead of scores; a week with only logs is no longer "empty".

- Guide sources re-audited (Codex, re-checked by Claude Code): all references are real and their
  metadata match. Six sentences now say no more than their source (alcohol, sleep restriction,
  phone presence, practice transfer, time of day, supplements), two author initials are fixed, and
  the two Scharfen 2018 papers are told apart in short citations.

- Single-task runs are now practice only: their result is shown, but they never count toward the
  baseline, trends, MindIndex, weekly summaries or experiments (`score-1.5.0`). Earlier practice
  runs are re-evaluated the same way; nothing is deleted.

- Daily log is shorter: sleep, short video, screen time and focus by default, the rest under
  "More details". Mood and energy are rated only on Today. "Use yesterday's amounts" copies
  yesterday's screen, video, work, activity and caffeine amounts into empty fields, only when tapped,
  and nothing is saved until Save.
- While the baseline is forming, Today shows each task's usable days and latest result instead of a
  dash, and the result screen says which results counted toward the baseline and that they are raw
  results, not scores.

- Experiments: an optional if–then plan and a short set-up checklist when you start one; both show
  on the experiment page, where set-up steps can be ticked later. The report now starts with
  everyday measures from your daily log (short video, sleep, screen time, focus) in their own units.
  Scoring version `score-1.4.0` (SCORING_SPEC §9.7); task scores are unchanged.

- Restore from a file (Profile → Privacy and data). Choose a MindIndex JSON export, see what is in
  it and what is on the device, optionally export the current data first, then replace. One
  transaction: a bad file or a failed write changes nothing. Demo data and this device's consent
  choices are kept; demo mode turns off afterwards. New exports also record `schemaVersion`.

- Personal report as a PDF (Profile → Privacy and data): a summary, the last 28 days of task
  results and logs with missed days left as dashes, this week against the last, early
  observations and tested patterns with their caveats, and how to read it. Personal data only,
  never demo data. Shared through the system share sheet; the file is deleted from the cache
  afterwards. The JSON export stays as "Export raw data".
- Switches are easier to see when off, in both themes.
- A reminder that opens a personal screen while demo data is on now offers "Switch to my data".
- Daily rhythm. Onboarding and Profile ask for your usual wake-up time and suggest testing about
  two hours later, at the same time each day. Three optional local reminders: test, evening log
  and a Sunday weekly summary. Tapping one opens Today, the log or the week.
- Today has a two-tap check-in: energy and mood, 1–5. After you answer, it says how they compare
  with yesterday. The log also records mood, energy and focus. Self-report only; scores never change.
- A progress card explains that one day says little: early observations come after 7 logged
  days, tested patterns after 14. Missed days stay as gaps.
- Insights shows early observations (for example, "On days you watched less short-form video,
  you tended to report lower stress"), labelled as not conclusive, and this week next to last week.
  Scoring version score-1.3.0 adds these outputs; existing scores are unchanged.
- Interface text now uses Geist on every platform. Large figures and titles keep Instrument Serif.
- New "trust blue" palette: a deeper blue for actions, sea green for status and the usual range,
  warm paper and blue-black night backgrounds. Task stimuli keep their earlier colours.
- iOS: the status bar now follows the app theme. With a dark app theme on a light phone it was dark
  on dark. The Symbol Match rate reads "/dk" in Turkish instead of a hard-coded "/min".
- The launch now continues the native monogram with an 880 ms reveal. Reduce Motion skips it.
  Onboarding uses the same mark. Today and Assess share task symbols, and Today shows the
  calibration count and a more legible reference scale. Tab selection has a visible indicator.
- Pin one of four questions in Insights. See how many days have both records and find the matching
  field first in the daily log. Changing the question leaves previous records intact.
- Open a valid personal result to inspect trial outcomes and the response times behind the median.
- Review earlier dates in Trends. The calendar switches to a week of rows on narrow displays or at
  larger font sizes. Chart lists include missing days, units, change markers and reference ranges.
- Explore each task at your own pace with unscored examples. Symbol pairs have spoken names in
  English and Turkish. Headers and onboarding adapt to larger text. Save failures have alert roles.
- The mobile app checks encrypted storage before accepting input. A failed open offers a retry
  without replacing the database. Production web builds cannot open a personal database.
- Demo links stay in the sample data. Task and guide screens distinguish samples from personal
  records. Results show the daily index only for the run that supplied it.
- The export sheet warns that the JSON contains unencrypted personal records. The app removes
  its temporary copy even when creating, writing or sharing the file fails.
- Accessibility (screen readers):
  - Today's task rows read their value, or "no result today".
  - Chart and baseline counts are spoken in the app language, with plural forms.
  - Every button and checkbox has an explicit label.
  - Guide cards stay readable when expanded.
  - The confirmation sheet's backdrop is hidden from screen readers. Cancel stays.
- New `tPlural()` for count strings.
- Accessibility, second pass:
  - Steppers are one adjustable control that reads the current value. Its actions and the +/−
    buttons follow the same limits.
  - The quit sheet is a true modal on Android. Focus moves to its title, then back to the quit
    button when it closes.
  - "Paused" and save errors during a task are announced.
  - Text in shared controls scales without a cap, and labels wrap.
  - Task stimulus areas grow with the text instead of clipping it.
- Accessibility: when VoiceOver or TalkBack is on, each task's intro says, before Start, that the
  tasks are visual and timed and that results may not reflect the usual. It offers "Leave for
  now" (en/tr).
- Accessibility: tertiary text and the light-theme signal colour now meet WCAG AA contrast (4.5:1)
  on every background, in both themes. Choice chips and segmented controls are at least 44 pt on
  both axes. With Reduce Motion on, screens, modals and confirmation sheets appear without fades
  or slides.
- Practice effect (scoring `score-1.2.0`): when results are still clearly improving across the
  baseline window, early sessions are set aside as familiarisation (up to six) until results level
  off. Values are never adjusted. Today and the task screen say when this is happening.
- EAS build profiles (`preview`, `production`, remote build numbers) and an owner build guide
  (`docs/release/BUILD.md`). No accounts are linked.
- App icon and splash: Instrument Serif "m" with one accent point; light paper splash with a dark
  variant; Android adaptive + monochrome icon; native root background follows the theme.
- Onboarding no longer offers "Improve verbal fluency" (no task measures it).
- Profile: the analytics switch is hidden until an analytics SDK exists (it did nothing).
- Guide: static, evidence-graded guide per task (English/Turkish) with sources; Today shows one
  suggestion line when results were below usual on several recent days.
- Weekly summary screen; task detail screen; personal milestones (cumulative, never reset).
- Optional pre-test check (focus, setting) shown as context on the result; never changes a score.
- The assessment header shows no task name or progress during the pre-check.
- Fix: Turkish capitals (İ) in screen titles were clipped on iOS.
- ESLint (expo config) runs in `npm run check` and CI.
- Personal experiments: five templates (less short-form video, consistent sleep schedule, less
  late-night screen time, more reading, focused work), 7–28 days, automatic reference period,
  daily yes/partly/no check-in, before/after comparison with limitations; Today and Insights entry
  points; a labelled sample experiment in demo mode.
- Turkish translation and a Language setting (System / English / Türkçe), applied immediately.
- Daily check-in reminder (local notification, off by default, time 06:00–22:00).
- Time-of-day note when a session is ≥ 4 h from your usual testing hour (scoring `score-1.1.0`).
- Fix: tab bar labels clipped their descenders (g, y, ç).
- Schema v2: experiment duration, demo isolation, daily experiment check-ins.
- Fix: task responses on web did not register for real pointer input (Pressable `onPressIn` is not
  delivered by react-native-web for physical taps). Task targets now respond on the earliest input
  event (`touchstart` native, `pointerdown` web) via `ResponseSurface`.
- Scoring `score-1.0.1`: trials with an unreliable stimulus onset are flagged `timing_unstable` and
  are never counted as false starts; failed runs dominated by timing problems now say so.
- Every unscored-run reason has its own explanation on the result screen.
- Task intro screens show a static preview of the stimuli.
- Demo data badge on Today, Trends and Insights (neutral accent colour, not warning); the sample
  is rebuilt (anchored to today) each time demo mode is switched on.
- Insight copy says "above/below your usual" instead of "higher/lower" (unambiguous for RT).
- Dates use the UI language with the device region; greeting after midnight is "evening".
- CI: GitHub Actions runs typecheck and tests.

## 0.1.0 — 2026-12-14 (unreleased)
- Onboarding (7 steps, guest/local-only, optional goals and habits).
- Four assessment tasks with practice trials, seeded stimuli, interruption handling.
- Deterministic scoring engine, personal baseline (calibrating → provisional → established),
  experimental MindIndex (100 = own baseline).
- Today, Assess, Trends (7/30/90/all, gaps shown, usual-range band, markers), Insights (exploratory
  associations with multiple-comparison control), Profile (theme, export, delete, recalibrate, demo).
- Daily lifestyle log (self-reported, never affects scores).
- Encrypted local storage (SQLCipher) on native.
