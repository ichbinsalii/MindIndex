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
Answers: how did I do today; compared with my usual; what habits may be associated.
- Calibrating: "Establishing your baseline" + tally of sessions to go. No score.
- Active: MindIndex (100 = own baseline) on a 60–140 ruler, band label, caption explaining the scale.
- Daily check-in CTA (hidden once done; only first session per day counts).
- Per-task rows (raw metric, band vs usual or data state), 7-day strip (gaps as rings),
  today's self-reported log, top reportable pattern with caveat.

## Assess
Daily check-in (4 short tasks), full assessment (longer), single tasks, preparation tips.

## Assessment flow
Per task: intro → practice (feedback) → real trials (no feedback except false starts) → next.
Quit sheet; backgrounding interrupts (not scored, never penalised, restart offered).

## Trends
Range 7D/30D/90D/All; MindIndex series; per-domain raw series with usual-range band, axis
inverted where lower is better; gaps for missing days; markers (device, version, recalibration);
lifestyle history chart; drag to inspect.

## Insights
Exploratory within-person associations (detrended Spearman, BH-corrected); requires ≥14 paired
days; plain-language patterns with n and caveat; method disclosure.

## Profile
Theme, recalibrate baseline, export JSON, analytics opt-in (off), demo dataset, delete all data,
account/subscription status (not active in this build), about/limitations, versions.

## Free vs Premium (planned, not enforced in this build)
Free: daily assessment, baseline, domain results, 7-day history, manual logging, export, privacy,
deletion. Premium: extended history/analytics, experiments, AI insights, reports. Privacy and data
controls are never paywalled. Price (~USD 3.99/mo) is a hypothesis, configurable.
