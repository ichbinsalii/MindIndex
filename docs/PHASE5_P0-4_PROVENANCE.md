# Phase 5 S3 — P0-4 backup integrity and provenance

Status: **criteria and equivalence table committed before any migration is evaluated.**
Owner decision D-056 §3 requires, in this order:
1. the scoring-version equivalence table;
2. material-impact criteria, defined before the migration is evaluated;
3. measurement of the migration on fixtures and demo data (baseline changes, excluded sessions,
   calibration resets, score shifts);
4. a return to the owner if any criterion is exceeded.

Historical measurements are never silently deleted or rewritten.

This document covers steps 1 and 2. It records the evidence as of commit `00c1cb2`. Steps 3 and 4
come after the implementation and are appended below, without changing sections 1–3.

## 1. Policy being implemented (audit §6.3 P0-4, ARC-1, F-06; owner-approved)

Two separate properties per assessment session:

| Property | States | Meaning |
|---|---|---|
| **Provenance** | `local` · `restored` · `unknown` | Where the record came from. `local`: created by the app on this device after the field exists. `restored`: imported from a backup file after the field exists. `unknown`: existed before the field; it is never relabelled `local`. |
| **Metric consistency** | `consistent` · `not_verifiable` · `inconsistent` | Whether the stored outcome follows from the stored trials. `consistent`: recomputed with a scorer that matches the record's task and scoring versions (section 2), and equal (section 3.2). `not_verifiable`: no matching scorer or the inputs needed to recompute are missing. `inconsistent`: recomputed and not equal. |

- **Consistency is not authenticity.** A consistent record shows only that its metrics follow
  arithmetically from its trials. A fabricated backup can be internally consistent. No restored or
  unknown-provenance record is called "verified" or "authentic"; the word is
  "consistency-checked".
- **Import.** A backup with any `inconsistent` session is rejected, with a clear message, before
  anything is replaced. `not_verifiable` sessions are restored as they are and labelled.
- **Calibration by default.** Included: `local` records and `consistent` records of any
  provenance. Excluded: `not_verifiable` and `inconsistent` records. They stay in a marked
  **unverified history**: kept in full, shown, exported with their states, never deleted and never
  rewritten.
- **Visible inclusion of unverified history** is not offered in this step (audit Appendix D left
  it to the owner). It is not built.
- **Demo data** is outside this policy. Demo records are simulated (`isDemo`), have no trials by
  design, are rejected by import (`parseExport.ts:129`, `demo_records`) and never enter a personal
  baseline. They carry no provenance or consistency state and stay labelled as demo.
- **Migration.** A schema migration adds the two fields and writes one dated migration event.
  Every pre-existing session becomes `unknown` provenance. Its consistency is computed once,
  from its own stored trials, using section 2. A pre-existing session found `inconsistent` is not
  deleted or rejected after the fact: it is preserved, labelled and excluded from calibration.
  Charts show a marker on the migration date.

## 2. Scoring-version equivalence table

**Question.** For a session stored with `(assessmentVersion, scoringVersion)`, does recomputing it
with the **current** scorer reproduce what the scorer of its own versions produced? If yes, the
current scorer is a *matching* scorer for that pair and the session can be consistency-checked.
If no, it is `not_verifiable` until a versioned historical scorer exists.

**What is recomputed.** `computeSessionMetrics` (`src/core/scoring-engine/session-metrics.ts`)
from the stored `trials`, `timeLimitMs`, `timing`, `interruptionCount` and the run outcome. It
returns `metrics`, `validity` (`valid`, `reasons`) and `quality`. `saveRun`
(`src/features/assessments/saveSession.ts`) derives the stored `status` and `quality` from it.
Its dependencies are `median`, `mad`, `coefficientOfVariation`, `isFiniteNumber`
(`statistics/descriptive.ts`) and `dPrime` (`statistics/inference.ts`).

**Not part of the session record.** Baselines, z-scores, bands, the composite and every
lifestyle analysis are computed on display from the stored sessions; none is stored. Version
changes to those layers do not change what a session stores.

### 2.1 Evidence

The full history was fetched (`git fetch --unshallow`); the repository's first commit is
`7e1517b`. Commands:

- `git log --follow -- src/core/scoring-engine/session-metrics.ts`: three commits:
  - `1a8f858`, creation (score-1.0.0);
  - `a91f12c` (score-1.0.1), which adds failure-reason attribution: when a completed run is
    **already invalid** and at least 25 % of its scored trials are `timing_unstable`, the reason
    `timing_poor` is put first. `valid`, `quality`, `status` and `metrics` are unchanged by
    construction; only the `reasons` list can differ;
  - `d22257d`, which only makes constants module-private; the values are unchanged.
- `git log -- src/core/statistics`: `d22257d` changes export visibility only (`MAD_SCALE_FACTOR`
  unchanged). `ea1b29f`, `c25ff97` and `e8e2fb8` add Benjamini–Yekutieli, a comment and the
  dependent-data inference module; none touches the functions listed above.
- Task modules: every commit that touched `src/core/assessment-engine/tasks` has
  `version: '1.0.0'` for all four tasks. `git diff 1a8f858 HEAD -- src/core/assessment-engine/tasks`
  changes three lines, all export visibility (`d22257d`).
- The runner flags `timing_unstable` at capture from score-1.0.0 on (`1a8f858` runner line 207);
  `a91f12c` adds late-onset flagging. Flags are stored in the trials, so a recomputation reads the
  same flags the original scorer read.
- `SCORING_VERSION` values in history (first commit carrying each value):

  | `scoringVersion` | First commit | What changed (SCORING_SPEC / CHANGELOG) | Layer |
  |---|---|---|---|
  | `score-1.0.0` | `1a8f858` (2026-12-14) | Initial engine | all |
  | `score-1.0.1` | `a91f12c` (2026-12-14) | Unreliable onset flagged at capture; reason attribution | trial capture; `reasons` |
  | `score-1.1.0` | `68441fc` (2026-12-14) | Time-of-day context (§8.1) | display analytics |
  | `score-1.2.0` | `c0e1039` (2026-12-14) | Familiarisation extension (§6.1) | baseline |
  | `score-1.3.0` | `c841eb0` (2026-12-15) | Early observations, week over week, lifestyle pairs (§9.5–9.6) | lifestyle analytics |
  | `score-1.4.0` | `5eba206` (2026-12-15) | Experiment outcomes (§9.7) | experiments analytics |
  | `score-1.5.0` | `a41473e` (2026-12-15) | Single-task runs are practice (SCORING_SPEC "Session-mode eligibility") | analytics eligibility by stored `mode` |
  | `score-1.6.0` | `818e509` (2026-12-16) | Lifestyle analysis only (§10) | lifestyle analytics |

  The value went back to `score-1.2.0` on one branch tip (`8550f5d`) and forward again at its
  merge (`3787fcc`). The session-metric code was identical on both sides.

### 2.2 Table

Assessment version `1.0.0` for all four tasks, in every row.

| Stored `scoringVersion` | `metrics` | `valid` / `status` | `quality` | `reasons` | Current scorer matching? | Consistency field set |
|---|---|---|---|---|---|---|
| `score-1.0.0` | identical | identical | identical | may differ for completed runs that are already invalid and have ≥ 25 % `timing_unstable` trials | **yes**, for metrics, status and quality | `metrics`, `status`, `quality`; `reasons` not compared |
| `score-1.0.1` | identical | identical | identical | identical | **yes** | all four |
| `score-1.1.0` | identical | identical | identical | identical | **yes** | all four |
| `score-1.2.0` | identical | identical | identical | identical | **yes** | all four |
| `score-1.3.0` | identical | identical | identical | identical | **yes** | all four |
| `score-1.4.0` | identical | identical | identical | identical | **yes** | all four |
| `score-1.5.0` | identical | identical | identical | identical | **yes** | all four |
| `score-1.6.0` (current) | identical | identical | identical | identical | **yes** | all four |
| any other value, or any assessment version other than `1.0.0` | — | — | — | — | **no** | none: `not_verifiable` |

**Why `reasons` is not compared for `score-1.0.0`.** The difference can only occur in sessions
that are already invalid, and invalid sessions never enter calibration. Comparing the field
would label such a session `inconsistent` for a message-only change. The stored reasons are kept
as they are.

**Inputs that make a session `not_verifiable` whatever its version:**
- no trials although the stored status is `completed` or `invalid`. Interrupted and abandoned runs
  store their trials too, so this does not occur for app-created sessions;
- a missing `timeLimitMs` for `symbol_match`, whose `correct_per_min` depends on it;
- trials that do not parse.

**This table must be rechecked** whenever `session-metrics.ts`, the functions it imports, a task
module or the runner's flagging changes. A test pins the list of matching versions
(section 3.4).

## 3. Material-impact criteria (fixed before evaluation)

### 3.1 Datasets

The evaluation runs on these datasets, and on nothing else. No research data is collected.

| ID | Dataset | Expected by design |
|---|---|---|
| D1 | The 60-day demo (`generateDemo`), as stored | Out of policy (section 1): no field changes, no exclusion |
| D2 | A personal-use fixture produced by the current scorer from synthetic trials: about 40 days of four-task batteries, with practice runs, interrupted and invalid runs, and two device changes | All `consistent`; nothing excluded |
| D3 | D2 exported and restored through the real export → `parseExport` → restore path | All `consistent`, provenance `restored` |
| D4 | D2 with stored versions spread over every historical value in section 2.2 | All `consistent` |
| D5 | D2 with a declared set of sessions given an unknown scoring version or assessment version | Exactly those sessions `not_verifiable` and excluded |
| D6 | D2 with a declared set of sessions whose stored metric was altered by a fixed amount | As a pre-existing database: exactly those sessions `inconsistent`, preserved and excluded. As an import: rejected, nothing replaced |

### 3.2 Equality rule

- Counts and integer metrics: exact equality.
- Other metrics: |stored − recomputed| ≤ 1e-9 · max(1, |stored|). This tolerance absorbs
  last-digit differences between JavaScript engines (Hermes and V8) in `Math.log` and `Math.exp`
  inside `dPrime`. It is far below any displayed precision.
- A metric key present on one side only: unequal.
- `status`, `quality` and (where compared) `reasons`: exact equality.

### 3.3 What is measured per dataset

1. Sessions per provenance state and per consistency state.
2. Sessions that were calibration-eligible before and are excluded after.
3. **Baseline changes**, per task: calibration status, the reference session ids, the reference
   median and scale, and the familiarisation used.
4. **Calibration resets**: any task that is calibrated before and calibrating after.
5. **Score shifts**, per scored day: task points and the composite, before and after, and the
   largest absolute shift.
6. Days whose usable task value changes in the descriptive comparisons.
7. Stored fields of pre-existing rows that differ after the migration, apart from the two new
   fields and the migration event.

### 3.4 Criteria

A criterion is **exceeded** if any of the following holds. Then the result goes to the owner for
approval before release, with the measurements. Nothing is tuned to pass.

| # | Criterion | Applies to |
|---|---|---|
| C1 | Any historical row deleted, or any stored field of a pre-existing row changed (item 7). **Blocking**: a violation is a defect to fix, not a matter for approval. | all |
| C2 | Any session classified `not_verifiable` or `inconsistent` | D1–D4 |
| C3 | Any exclusion, baseline change, calibration reset, score shift or comparison change (items 2–6) | D1–D4 |
| C4 | Any classification different from the declared set: a declared session not caught, or an undeclared session caught | D5, D6 |
| C5 | Any calibration reset | D5, D6 |
| C6 | Any score shift ≥ 5 points (half of one typical day-to-day swing) on a day the declared sessions do not belong to | D5, D6 |
| C7 | More than 10 % of scored days with any score shift | D5, D6 |
| C8 | A D6 import that replaces any existing data | D6 |

C5–C7 can be exceeded **by design**: excluding records from a frozen reference can rebuild it.
If they are, that is reported, not hidden, and it is exactly the case where the owner decides
before release.

### 3.5 Scoring-version implication (independent of D-057)

The default exclusion of `not_verifiable` and `inconsistent` sessions from calibration is a new
exclusion rule. It can change a displayed score for an affected history. SCORING_SPEC §10 requires
a bump for "any change that can alter a stored or displayed output ... exclusion rules".
P0-4 therefore bumps `SCORING_VERSION` to **`score-1.7.0`**, whatever the measured size.

- **Already-stored versions are not rewritten.** Sessions keep their stored version.
- **Section 2.2 gains a row** for `score-1.7.0`, because the session-metric code does not change.
- **No forced recalibration.** `baselineFingerprint` includes the version, but no code compares
  stored fingerprints: baselines are computed on display.
- **Chart marker.** The bump and the migration date get the same marker.

D-057 (`compare-1.0.0` without a bump) is unaffected: that change altered no score, and this one
can.
