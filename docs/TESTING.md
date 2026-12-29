# Testing

## Automated (run `npm run check`)

| Suite | Covers |
|---|---|
| tests/unit/statistics/* | PRNG determinism, descriptives, ranks/correlations, distributions vs reference values, BH, d′, Mann–Whitney |
| tests/unit/scoring/* | Session metrics + validity per task, baseline calibration/freeze/recalibration/first-per-day, relative scores, composite, data states, daily series incl. DST dates, associations |
| tests/unit/assessment/tasks.test.ts | Plan determinism, practice ordering, go/no-go constraints, n-back target correctness, symbol mapping, classification |
| tests/unit/assessment/runner.test.ts | Fake-clock trial runner: RT measurement, false starts, misses, interruption, n-back visibility window, time-limited phase |
| tests/unit/storage/* | Simulated key failures, real in-memory SQLite isolation and temporary export cleanup |
| tests/screens/privacy.test.tsx | Startup retry, direct links, demo boundaries and matching results to their run |
| tests/screens/question.test.tsx | Paired days, failed edits, demo isolation, chart lists, gaps and zero |
| tests/screens/history.test.tsx | Calendar limits, offsets, repeated runs, missing records and invalid dates |
| tests/screens/anatomy.test.tsx and tests/unit/analytics | Trial eligibility, outcomes, median positions and partial data |
| tests/screens/accessibility.test.tsx and tests/screens/walkthrough.test.tsx | Adjustable controls, localized symbol names and all four untimed examples |

### Launch and navigation
- tests/screens/launch.test.tsx covers handoff, rerender, reduced motion, missing events, failed
  storage and spoken calibration counts. The animation clock in Jest is simulated.
- Cold launch both native builds under light and dark system appearance, including the opposite
  saved preference. Check the icon handoff and the first route with Reduce Motion on and off.
  Verify that resuming, changing language or retrying storage never replays the animation.
  Check a compact phone with enlarged text and verify all four task links.

### Local integration checks

- `npm run test:cipher` on macOS with clang compiles the SQLCipher source bundled with expo-sqlite.
  A temporary synthetic v2 database is reopened without a key, with a wrong key and with the
  correct key, upgraded through v3 to v4 and reopened again. Check the old row, partial run check
  and selected question. This does not exercise SecureStore.
- `npm run test:bridge` uses a fake CLI. Verify the signed-in bridge separately.
- On both native platforms, check cold starts, lock/unlock, sharing cancellation and retry.
  Use disposable test data only. Do not clear a user's key or database.

## Reference oracle

`tests/unit/statistics/oracle.test.ts` compares `src/core/statistics` with statsmodels, SciPy and
NumPy: calendar HAC slope (with gaps and fractional bandwidths), ranks, correlations and their
p-values, normal and t distributions, BH/BY, quantiles, Mann–Whitney, Theil–Sen and d′. The expected
values are committed in `tests/fixtures/oracle/statistics.json`, so `npm run check` needs no Python.
The fixed-b table, block bootstrap, shift test and effective sample size have no reference here.
Agreement shows that a formula is implemented correctly, not that the method is valid for our data.

To regenerate, follow the header of `scripts/oracle/generate_fixtures.py` and review the diff.

## Mutation testing

`npm run mutation` (Stryker) changes `src/core` in about 3,500 small ways and reports the changes that
no test notices. A whole run takes hours, so it is not part of `npm run check` or CI. Test one file with
its own tests instead, which takes seconds to two minutes:

```bash
MUTATION_TESTS='scoring/{baseline,properties}' npm run mutation -- --mutate src/core/scoring-engine/baseline.ts
```

The report stays in `reports/`. Tests left out this way can still catch a survivor.

- A surviving change is a question, not a defect: some changes do not alter behaviour.
- `ignoreStatic` skips code that runs only once at import, such as thresholds in a constant: each of
  those needs every test. Set it to false in `stryker.config.json` to include them.
- The research prototypes (`temporal-*`, `dependent.ts`) and tests that need React Native are left out.

## Reliability analysis (research tooling, synthetic data only)

`scripts/reliability/analyze.py` estimates how far apart two scores of an unchanged person are: session
error (SEM, MDC95), daily variation, the share that carries over between days, and the error from
sampling trials. It answers "not shown" or "not identified" when the data cannot tell. It follows the
Phase 6 drafts 07 and 10 (branch `claude/sleepy-dijkstra-63zq4h`). It reads no app data.

- Set up a virtual environment from `scripts/reliability/requirements.txt`; the input columns are in the header.
- `python scripts/reliability/analyze.py --self-check` (about 45 s) analyses 240 synthetic studies with
  known answers. It is not part of `npm run check`. Run it after every change to the script.
- Not built: the count model for the two d′ tasks, alternative practice curves, form, hour and device
  effects, and missing-day bounds (draft 10 §4). d′ results are therefore provisional.
- Assumes normal errors and an AR(1) state. Reaction times have neither for certain.

## Maestro

`.maestro/smoke.yaml` walks onboarding and opens Assess, Trends, Insights and Profile, in either app
language. It starts no task. `clearState` deletes the app's data on that device: use a simulator.

- Install the [Maestro CLI](https://github.com/mobile-dev-inc/maestro) (2.14.0 was used; needs Java 17+).
- `npm run e2e` needs a simulator or emulator with a build installed. **Not yet run on either.**
- `npm run e2e:web` needs `npm run web -- --port 8081` and Chrome. It passed on 2026-12-22 (English).
- `tests/unit/e2e/maestro-strings.test.ts` fails when a selector no longer matches `src/i18n`.

## Device validation (S4)

Plan and checks: `docs/release/DEVICE_VALIDATION_MATRIX.md`. Record each run here (slot, device,
OS, build commit, date, matrix IDs with status and evidence names). Simulator, emulator, web and
Node results do not belong here.

| Date | Slot, device | Build | Matrix IDs | Observation | Evidence | Status |
|---|---|---|---|---|---|---|
| 2026-12-20 | AND-1, Samsung Galaxy S23 FE (OS version not reported) | EAS `preview` APK; commit not reported (expected `827096c`, app code = `a09daa7`) | T1, T3 | Reaction Time rejected with "The device couldn't keep stable timing." twice: once in the daily four-task run, once in a practice run. Sustained attention, working memory and symbol match completed | Owner report only; no export or screenshots yet | **Unresolved finding F-S4A-1** (`docs/release/S4A_FINDING_RT_TIMING.md`). Not a pass |
| 2026-12-20 (sessions Dec 18–21, local dates as reported) | AND-1, Samsung Galaxy S23 FE | As above, plus earlier installs under `score-1.6.0` | T1, T3 | Owner's raw-export analysis. Reaction Time: 4 of 4 sessions invalid (8/15, 3/15, 7/15, 8/20 valid). Latest two: frame median 15.56 / 15.66 ms, P95 18.23 / 18.25 ms, long-frame ratio 0.006 / 0.007, quality `good`, trials flagged `timing_unstable`. Sustained attention: 11/60 RT-clean trials | Owner's export (kept outside the repository) | **F-S4A-1 revision 1**: pre-existing, trial-level. Not a pass |
| 2026-12-21 (export of 2026-12-21; 10 sessions, Dec 18–21) | AND-1, Samsung Galaxy S23 FE, Android 16 | As above | T1, T3 | R1: D1 reconstruction (`tests/release/d1/`) on 278 scored trials. No impossible estimates; seeds and versions match. 159 flagged: criterion (b) excluded on 141, criterion (a) proven on 22. Monitor interval ≈ 8.7 ms in attention and working memory (2 × median below P95, quality `fair`), ≈ 15.6 ms in reaction time and symbol match (a JS timer period, not the display refresh rate; corrected in rev. 2.3). Reaction time: 30 of 65 trials flagged against about 5 % expected from independent long intervals; symbol match 0 of 41 | Owner's export, per-trial table and report (kept outside the repository) | **F-S4A-1 rev. 2.2/2.3** (finding §10). Owner: accepted as diagnostic, not root cause. (a) confirmed on 22 of 159 flagged trials, inferred for most others. Whether the flags are right needs R2. Separate issues F-S4A-2, F-S4A-3. Not a pass |

## Manual / exploratory (web preview)

`npx expo start --web`, mobile viewport. A browser-console bot (pointer events) was used to drive a
full daily battery end-to-end. Web timing is not representative of devices.

## Before pilot

Repeat the changed flows on the iOS simulator and Android emulator. Check Maestro E2E,
screen readers, large Dynamic Type and timing on physical devices.

## Directive QA list status

Covered by unit tests: false starts, missing/invalid trials, baseline calibration, device change
detection, missing lifestyle data, DST date handling, interruption.
Covered manually on web: onboarding, guest mode, all four tasks, result, trends/insights empty
states, demo mode, light/dark themes, export, deletion.
Pending: app backgrounding on device, restart persistence on device, small screens/large text,
screen readers, sync, subscriptions (not built).
