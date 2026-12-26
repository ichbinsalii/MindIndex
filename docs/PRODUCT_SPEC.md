# Product specification (v0.1)

## Positioning
Cognitive self-awareness for adults (18+): students, knowledge workers, people reducing short-form
video. "WHOOP/Oura for task performance" — personal baseline, calm presentation, no diagnosis.

## Navigation
Today · Assess · Trends · Insights · Profile (tab bar). Modal flows: onboarding, assessment,
result, lifestyle log, about.

## Onboarding (≈60–90 s, 7 steps)
1 Hook ("What about your mind?") · 2 Four tasks · 3 Habits beside results (patterns ≠ causes) ·
4 Goals (multi-select, optional) · 5 Rough routine (optional) · 6 Baseline + limitations ·
7 Start first session or explore first. Guest/local-only, no account, no paywall, no permissions.

## Today
Answers: what did I do today, and where did my earlier results lie.
- Calibrating: "Establishing your baseline" + tally of sessions to go. No score.
- No total score (D-067). Each task shows today's result in its own unit, one sentence with counts
  and, from 7 usable days, where the middle of the last 14 results lies. No band, colour or arrow.
- Daily check-in CTA (hidden once done; only first session per day counts).
- 7-day strip (gaps as rings), today's self-reported log.

## Assess
Daily check-in (4 short tasks), full assessment (longer), single tasks, preparation tips.

## Assessment flow
Per task: intro → practice (feedback) → real trials (no feedback except false starts) → next.
Quit sheet; backgrounding interrupts (not scored, never penalised, restart offered).

## Trends
Range 7D/30D/90D/All; one series per task in its own unit with the range of recent results, axis
inverted where lower is better; gaps for missing days; technical markers (device, version, recalibration);
lifestyle history chart; drag to inspect.

## Insights
Day comparisons with fixed bands (SCORING_SPEC §9.10): days with less of a habit beside days with
more of it. Medians, middle half and day counts; no test, no ranking.

## Change markers (in Trends)
One habit, marked on the current day only, one a day, not movable. The charts show the day, and the
marker shows the everyday measures before and after it as medians with day counts, up to 28 days on
each side. No comparison of test results. No duration, no daily question (D-073).

## Profile
Theme, recalibrate baseline, export JSON, analytics opt-in (off), demo dataset, delete all data,
account/subscription status (not active in this build), about/limitations, versions.

## Free vs Premium (planned, not enforced in this build)
Free: daily assessment, baseline, domain results, 7-day history, manual logging, export, privacy,
deletion. Premium: extended history/analytics, AI insights, reports. Privacy and data
controls are never paywalled. Price (~USD 3.99/mo) is a hypothesis, configurable.
