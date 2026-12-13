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
- ⬜ ESLint config + GitHub Actions CI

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

## Verification evidence
- `npm run check`: typecheck clean, 194 tests passing (2026-12-14).
- Web: onboarding → daily battery driven by a browser bot (see docs/TESTING.md).

## Next up
1. Finish web E2E verification of result → Today → Trends, fix defects found.
2. UI polish pass (task intro illustrations, empty states), light theme review.
3. ESLint + GitHub Actions CI.
4. Milestone 4: personal experiments UI, reminders, Turkish strings.
