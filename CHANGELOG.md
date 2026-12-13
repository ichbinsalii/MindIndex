# Changelog

## Unreleased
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
