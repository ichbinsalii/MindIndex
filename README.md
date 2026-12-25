# MindIndex

*Track your mind, not just your screen time.*

MindIndex is a privacy-first mobile app that measures performance on four short cognitive tasks —
reaction time, sustained attention (go/no-go), working memory (2-back) and processing speed
(symbol–number matching) — and tracks it against **your own** baseline over weeks. Optional
self-reported lifestyle logs (sleep, short-form video, screen time, stress…) are explored for
patterns, never used to change a score.

It is a wellness tool, not a medical device. It does not diagnose anything, measure intelligence
or "brain health", or compare you with other people. See [docs/SCIENCE.md](docs/SCIENCE.md).

## Status

Milestones 0–3 (foundation, product shell, assessment engine, local-first vertical slice) are
implemented. See [PROGRESS.md](PROGRESS.md) for the current state and open items,
[docs/PROGRESS_ARCHIVE.md](docs/PROGRESS_ARCHIVE.md) for the history and
[docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md).

## Stack

Expo SDK 58 · React Native 0.88 · TypeScript (strict) · Expo Router · Reanimated · react-native-svg ·
expo-sqlite (SQLCipher) · expo-secure-store · Zustand · TanStack Query · Jest.

## Setup

```bash
npm install
npm run check          # typecheck + unit tests
npx expo start --web   # quick visual preview in a browser (dev only, unencrypted)
```

Native features (encrypted DB, SecureStore, haptics) need a development build:

```bash
npx expo run:ios        # requires Xcode
npx expo run:android    # requires Android SDK
# or in the cloud:
npx eas-cli@latest build --profile development
```

Copy `.env.example` to `.env.local` when backend services are added (none are required today).

## Project layout

```
src/app/            Expo Router screens (tabs, onboarding, assessment, result, lifestyle, about)
src/core/           Pure TS: assessment-engine (tasks, runner), statistics, scoring-engine, timing
src/features/       Feature modules: assessments UI, analytics glue, dashboard, demo data, data hooks
src/design-system/  Tokens, themes, typography, primitives, charts
src/services/       Database (SQLite + migrations + repositories), device info
src/i18n/           Strings (English source)
tests/unit/         Jest tests
docs/               Directive, science, scoring spec, privacy, security, decisions, roadmap…
```

## Documentation

[AGENTS.md](AGENTS.md) (rules for contributors/agents) · [PROGRESS.md](PROGRESS.md) ·
[docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) · [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) ·
[docs/SCORING_SPEC.md](docs/SCORING_SPEC.md) · [docs/SCIENCE.md](docs/SCIENCE.md) ·
[docs/PRIVACY.md](docs/PRIVACY.md) · [docs/SECURITY.md](docs/SECURITY.md) ·
[docs/TESTING.md](docs/TESTING.md) · [docs/ROADMAP.md](docs/ROADMAP.md) ·
[docs/DECISIONS.md](docs/DECISIONS.md) · [docs/RESEARCH_PROTOCOL.md](docs/RESEARCH_PROTOCOL.md) ·
[CHANGELOG.md](CHANGELOG.md)
