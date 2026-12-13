# PROGRESS

Status legend: ✅ implemented & verified · 🟡 implemented, not verified · 🧪 experimental ·
🔑 needs external credentials · 🔬 needs scientific validation · 🛑 needs owner authorization · ⬜ not started

## Environment (inspected 2026-12-14)

- macOS, Node 26.15, npm 11.21. No Xcode (Command Line Tools only), no iOS Simulator, no Android SDK,
  no `gh`, no watchman.
- Consequence: visual verification is done with Expo **web** in the built-in browser (mobile
  viewport). Native-only behaviour (SQLCipher, SecureStore, haptics, backgrounding, device timing)
  is 🟡 until a development build runs on a device/simulator.

## Milestone 0 — Foundation ✅
- ✅ Expo SDK 58, Expo Router (`src/app`), strict TS, `@/` alias, Jest (jest-expo)
- ✅ AGENTS.md, README, docs/* (directive, product spec, architecture, roadmap, science, scoring spec,
  privacy, security, testing, decisions, known issues, research protocol), CHANGELOG, .env.example
- ✅ Design tokens (dark + light), typography, primitives, charts
- ✅ GitHub Actions CI (typecheck + tests) — `.github/workflows/ci.yml`, not yet run on GitHub (no remote)
- ⬜ ESLint config

## Milestone 1 — Product shell ✅ (web-verified)
- ✅ Onboarding (7 steps), tabs, Today, Assess, Trends, Insights, Profile, About, light/dark
- ✅ Demo data clearly labelled and isolated (`is_demo`)

## Milestone 2 — Assessment engine ✅ logic / 🟡 device timing
- ✅ 4 task modules (seeded plans, practice, classification) — unit-tested
- ✅ Framework-free TaskRunner with fake-clock tests; frame-interval timing report
- ✅ Scoring engine + statistics (169 tests), SCORING_SPEC.md
- 🟡 On-device timing behaviour

## Milestone 3 — Local-first slice 🟡
- ✅ SQLite schema + migrations, repositories, export, delete-all, recalibration events
- ✅ Baseline calibration status reflects data; no score before baseline
- 🟡 SQLCipher encryption, persistence across restart on device

## Milestone 4 — Advanced analytics ✅ (web-verified) / 🟡 reminders on device
- ✅ Longitudinal trends, data-sufficiency rules, lifestyle associations, quality states (M1–3)
- ✅ Personal experiments: `src/core/experiments` (tested), schema v2, list / new / detail screens,
  Today + Insights entry points, demo sample. Web-verified: create → reference phase → stop.
- ✅ Turkish (`src/i18n/tr.ts`) + runtime language setting; web-verified switching both ways.
- 🟡 Daily reminder (expo-notifications): code + permission flow; needs a device to verify.
- ✅ Time-of-day context marker (`timeOfDayContext`, tested); score-1.1.0.

## Verification evidence
- `npm run check`: typecheck clean, 212 tests passing (2026-12-14).
- Web E2E (2026-12-14): full daily battery ran to the result screen; unscored reasons shown per
  task. Found and fixed: responses never registered for real pointer input on web (D-015), onset
  race produced false starts (D-016). Verified after fix: real click and pointer events record
  responses with plausible RTs; single-task runs reach the result screen.
- Demo mode verified on Today / Trends / Insights (2 associations shown, labelled) in dark and light.
- Not yet shown on web: a *scored* run. The browser pane throttles frames, so most trials become
  `timing_unstable` and runs are correctly marked unscored. Needs a device or a foreground tab.

## Next up
1. ESLint config (expo lint) and add it to CI.
2. Native-speaker review of Turkish copy (docs/KNOWN_ISSUES.md).
3. Device run (needs Xcode or Android SDK): SQLCipher, SecureStore, timing, reminders, a scored battery.
4. Weekly personal summary (directive §17), then Milestone 5 (Supabase sync) — needs credentials.
5. Remove the dev-only `globalThis.__mindindexRunner` hook once a proper E2E harness (Maestro) exists.
