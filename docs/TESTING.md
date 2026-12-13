# Testing

## Automated (run `npm run check`)

| Suite | Covers |
|---|---|
| tests/unit/statistics/* | PRNG determinism, descriptives, ranks/correlations, distributions vs reference values, BH, d′, Mann–Whitney |
| tests/unit/scoring/* | Session metrics + validity per task, baseline calibration/freeze/recalibration/first-per-day, relative scores, composite, data states, daily series incl. DST dates, associations, experiments |
| tests/unit/assessment/tasks.test.ts | Plan determinism, practice ordering, go/no-go constraints, n-back target correctness, symbol mapping, classification |
| tests/unit/assessment/runner.test.ts | Fake-clock trial runner: RT measurement, false starts, misses, interruption, n-back visibility window, time-limited phase |

## Manual / exploratory (web preview)

`npx expo start --web`, mobile viewport. A browser-console bot (pointer events) was used to drive a
full daily battery end-to-end. Web timing is not representative of devices.

## Not yet available on this machine

iOS Simulator / Android emulator (no Xcode / Android SDK), Maestro E2E, screen-reader passes,
Dynamic Type at largest sizes, physical-device timing evaluation. These are required before pilot.

## Directive QA list status

Covered by unit tests: false starts, missing/invalid trials, baseline calibration, device change
detection, missing lifestyle data, DST date handling, interruption.
Covered manually on web: onboarding, guest mode, all four tasks, result, trends/insights empty
states, demo mode, light/dark themes, export, deletion.
Pending: app backgrounding on device, restart persistence on device, small screens/large text,
screen readers, sync, subscriptions (not built).
