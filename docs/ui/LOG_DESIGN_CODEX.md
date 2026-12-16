<!-- Codex read-only design, 2026-12-16. Agreed plan: docs/LOG_REDESIGN_PLAN.md -->

I haven't checked this design against the repo myself. Codex ran read-only and made no code edits.

## A. Today: the daily home

**Recommendation:** Today shows today's performance and today's actions. Week, Insights, Trends and Result keep the historical interpretation.

`src/app/index.tsx` already redirects onboarded users to `/(tabs)/today`. Keep that redirect and the `Today` component in `src/app/(tabs)/today.tsx` as the entry point.

### Calibrating

```text
Wednesday, 16 December                       ◯
Good morning

─────────────────────────────────────────────
MINDINDEX                              3 of 5
Establishing your baseline
●  ●  ●  ○  ○

[ Start daily assessment              ~3 min ]

Latest assessment                 Yesterday  ›

╭───────────────────────────────────────────╮
│ Log your day                              │
│ Sleep, stress, focus and time spent.      │
│                         [ Open daily log ] │
╰───────────────────────────────────────────╯

How are you today?
Energy                         Not recorded
0 ─────────────────────────────────────── 10
Mood                           Not recorded
0 ─────────────────────────────────────── 10

─────────────────────────────────────────────
Active experiment                           ›
Explore domains                             ⌄
```

### Calibrated

```text
Wednesday, 16 December                       ◯
Good morning

─────────────────────────────────────────────
TODAY'S INDEX                     Provisional

104
Within your usual range
───────────────┬──●──────────────────────────

Daily assessment complete             09:42
Today's assessment                          ›

╭───────────────────────────────────────────╮
│ Log your day                              │
│ Sleep, stress, focus and time spent.      │
│                         [ Open daily log ] │
╰───────────────────────────────────────────╯

How are you today?
Energy                                 7/10
0 ━━━━━━━━━━━━━━━━━━━━━━━●─────────────── 10
Mood                                   6/10
0 ━━━━━━━━━━━━━━━━━━━━●────────────────── 10

─────────────────────────────────────────────
Active experiment                           ›
Explore domains                             ⌄
```

The values are illustrative. Show the provisional tag only when it applies. Keep the existing `todayComposite.status`, `overallBaselineStatus`, `CalibrationTally`, `IndexScale` and missing-index branches. Never carry yesterday's index forward.

### What to add back

| Addition | Why it belongs on Today |
|---|---|
| Completion time next to the daily assessment status | It answers whether and when today's assessment was done. Derive it from the qualifying daily battery, not from an unrelated latest session. |
| Conditional daily-log card | It makes the second daily action easy to find without permanent explanatory copy. |
| Compact saved-log edit row | Corrections stay reachable after the card disappears. |
| Energy and mood scrubbers | They make the existing `DailyCheckIn` quicker to use and revisit. |
| Yesterday comparison after answering | It keeps `compareWithYesterday`, only for comparable ratings. |

Keep the current latest-Result navigation, including its calibration and demo safeguards. `ActiveExperimentRow` stays conditional and the domains stay inside `Disclosure`.

Do not restore WeekStrip, weekly statistics, association previews, research readiness, reminder controls or task score lists. This follows the one-home-per-fact rule in `docs/UI_DECLUTTER_PLAN.md`.

### Daily-log card behaviour

**Important finding:** `DailyCheckIn.rate()` and `LifestyleScreenContent.save()` both write through `lifestyleRepo.upsert()`. A row can therefore exist with only energy and mood recorded.

Add a separate `hasDailyLog(log)` predicate over the eight daily-log inputs.

| Stored state | Today behaviour |
|---|---|
| No row, empty row, or only energy/mood | Show the card |
| At least one of the eight inputs recorded, including zero | Hide the card and show **Edit daily log ›** |
| All eight inputs cleared and saved | Show the card again |
| Loading or failed query | Show loading or retry, never a premature missing-log prompt |
| Demo mode | No personal logging prompt or write action |

Use `logFor(logs.data, a.today)` and the existing `useLifestyleLogs()` query. Refresh after a successful mutation and at local-date rollover. `src/features/data/hooks.ts` already handles the dates behind `useAnalytics()`.

**Suggested copy**

| EN | TR |
|---|---|
| Log your day | Gününü kaydet |
| Sleep, stress, focus and time spent. | Uyku, stres, odaklanma ve gün içindeki süreler. |
| Open daily log | Günlüğü aç |
| Edit daily log | Günlüğü düzenle |

Use one quiet outlined card built from tokens. No urgency, countdown, missed-day language or warning colour. Evening notifications and the Profile reminder controls don't change.

## B. Daily log: one short screen

Replace `FIELDS` ordering, `CORE`, `MoreRow`, question-based sorting, `Stepper` and the five-option `Segmented` in `src/app/lifestyle.tsx`.

```text
Daily log                              Close
Wednesday, 16 December

Sleep quality                          7/10  ×
Poor ━━━━━━━━━━━━━━━━━━━━━●──────── Excellent

Stress                                 3/10  ×
None ━━━━━━━━━●─────────────────── Very high

Mental fatigue                 Not recorded
None ───────────────────────────── Very high

How well you could focus               8/10  ×
Not at all ━━━━━━━━━━━━━━━━━━━━━● Very well

─────────────────────────────────────────────

Sleep last night                   7 h 30 min ×
0 h ━━━━━━━━━━━━━━━━━●───────────────── 14 h

Screen time                        4 h 30 min ×
0 h ━━━━━━━●─────────────────────────── 20 h

Short-form video                       45 min ×
0 min ━━●────────────────────────────── 12 h

Study or work                           6 h  ×
0 h ━━━━━━━━━━━━●────────────────────── 16 h

[                    Save                   ]
```

Use one vertically scrollable `Screen`, compact rows, one section divider and no expansion steps. Let it scroll naturally on small displays and with Dynamic Type. Keep `PersonalOnly`, explicit Save, Close, retry, and the saving and error states.

**Order note:** `longVideoMin` isn't among the eight inputs you listed. I recommend retiring its collection and analysis while keeping its historical values. This is open question 1 in F.

### Shared scrubber spec

Build one reusable nullable scrubber in `src/design-system/`. `LifestyleScreenContent` and `DailyCheckIn` both use it.

The existing dependencies are enough:
- `package.json` has `react-native-gesture-handler` `~3.3.0` and `react-native-reanimated` `4.7.1`.
- `src/app/_layout.tsx` already wraps the app in `GestureHandlerRootView`.

| Input | Range | Snap | Endpoints |
|---|---:|---:|---|
| Sleep quality | 0–10 | 1 | Very poor → Excellent |
| Stress | 0–10 | 1 | None → Very high |
| Mental fatigue | 0–10 | 1 | None → Very high |
| Focus | 0–10 | 1 | Not at all → Very well |
| Energy | 0–10 | 1 | None → Very high |
| Mood | 0–10 | 1 | Very low → Very good |
| Sleep last night | 0–14 h | 30 min | 0 h → 14 h |
| Screen time | 0–20 h | 30 min | 0 h → 20 h |
| Short-form video | 0–12 h | 15 min | 0 min → 12 h |
| Study or work | 0–16 h | 30 min | 0 h → 16 h |

Duration ranges and steps come from the current `FIELDS` configuration. Work in integer minutes inside the control and convert sleep and work back to hours at the persistence boundary.

**Interaction**
- Tap the track or drag horizontally. Snap to the nearest valid step and clamp at both ends.
- Vertical scrolling wins until horizontal intent is clear.
- Reanimated shared values drive the thumb and the live preview. Commit once when the gesture ends. A cancelled gesture restores the previous value.
- When `value === null`, show a quiet track and **Not recorded**. No preselected midpoint, implied zero or default duration.
- Tap the left end to record a real zero. A recorded zero shows a thumb, a numeric value and a Clear action.
- A separate × button sets the value back to `null`, with a localized, field-specific accessibility label.
- Keep off-grid or above-range stored durations as they are until that field is deliberately edited. Never clamp a restored record when the screen loads.
- The eight-field log keeps explicit Save. Energy and mood keep their automatic save on each committed change, including Clear.
- Leave yesterday-copy out of the first version to keep the screen short. If you add it later, limit it to missing screen, video and work durations that the user selects. Never copy ratings or sleep.

**Accessibility and visuals**
- Use `accessibilityRole="adjustable"`, a localized label, `accessibilityValue` with min, max, current and spoken text, and `increment` and `decrement` actions.
- An unset input announces "Not recorded". The first adjustment selects zero, and each later one moves a single snap step. Clear stays reachable on its own.
- Make the track, thumb and Clear at least 44 × 44 pt. Support arrow keys on web.
- Respect `useReducedMotion()`. Finger tracking stays, and the settling animation is off.
- Use existing tokens, Geist labels, tabular figures, neutral tracks and one accent colour. No good/bad colour mapping.
- All labels, endpoints, units, hints and status messages go through `t()` in `src/i18n/en.ts` and `src/i18n/tr.ts`.

## C. Data model, migration, export and restore

### Recommendation: keep the original ratings in separate columns

One `ratingScale` field per row is enough only if rows never change after they are written. Here Today and the Lifestyle screen can each write to the same local date. A legacy row edited after the upgrade could end up with both scales under one flag.

So I recommend parallel storage for legacy and current ratings, with explicit scale metadata in the export.

| Data | Storage and interpretation |
|---|---|
| Existing six 1–5 ratings | Leave unchanged in the existing SQLite columns and expose them as legacy ratings. |
| New six 0–10 ratings | Add six nullable integer columns constrained to 0–10. |
| Durations | Keep the existing columns and units. |
| Activity, caffeine, long-form video | Keep the existing columns and exported values. Don't fill them on new logs. |
| Demo separation | Keep the `(local_date, is_demo)` primary key. |

A user can then record today's energy on the new scale without rewriting yesterday's ratings or discarding an old focus value from the same date.

### Schema migration

`src/services/database/migrations.ts` currently ends at v6. The original table and the v5 migration limit all six rating columns with `BETWEEN 1 AND 5`.

**Proposed v7**
- Append a new migration to `MIGRATIONS` and leave v1–v6 alone.
- Add `sleep_quality_10`, `stress_10`, `fatigue_10`, `focus_10`, `energy_10` and `mood_10`.
- Each is `NULL` or an integer from 0 to 10, with integer storage enforced in the constraint.
- Don't normalize, backfill or rewrite existing data.
- Upgrades run through the existing `migrate()` transaction, with `SCHEMA_VERSION = MIGRATIONS.length`.

This avoids rebuilding the table to drop the old 1–5 constraints.

### Application model

In `src/types/lifestyle.ts`:
- The six ordinary rating properties hold current 0–10 values.
- Add a typed `legacyRatings` object with the six optional historical values, documented as 1–5.
- Separate the exportable keys from the active analysis keys. Today `LifestyleVariable = Exclude<keyof LifestyleLog, ...>` would pick up the new metadata by accident.
- Define the rating keys, daily-log keys and active analysis keys explicitly.
- `emptyLog()` sets both rating sets and the retired fields to null.

In `src/services/database/repositories.ts`, update `LifestyleRow`, `rowToLog`, `writeLog`, `lifestyleRepo` and `exportAll()`.

**Prevent lost updates:** `writeLog()` uses `INSERT OR REPLACE`, and both screens build whole objects from data that may be stale. Add field-scoped transactional updates for live edits. Today writes only energy and mood. The Lifestyle screen writes only the fields it edited. Restore keeps whole-record writes.

### Backup compatibility

`src/features/backup/parseExport.ts` accepts format version 1 and checks ratings with `numOrNull(..., 1, 5)`. `exportAll()` writes version 1, and `src/services/database/restore.ts` restores through `writeLog()`.

| Backup | Proposed behaviour |
|---|---|
| v1, including older files without `schemaVersion` | Treat top-level ratings as legacy 1–5. Absent fields stay null. |
| v2 | Require an explicit current rating scale of 0–10, current ratings, and separately identified legacy 1–5 values. |
| v2 with only legacy records | Keep legacy values exactly. Current ratings stay null. |
| Invalid current ratings, malformed metadata or an unsupported future format | Reject before any restore write. |
| New backup opened by an old app | The existing `newer_version` handling rejects it safely. |

Bump the backup `formatVersion` to 2, separate from database schema v7. Never infer the scale from the number, since 3 is valid on both. Keep accepting and exporting the historical activity and caffeine values within their current validation ranges. v1 keeps its historical validation, including any fractional ratings it accepted before. Those aren't treated as new observations.

`run_checks.focus` stays untouched. It is a categorical assessment pre-check (`focused`, `some`, `distracted`) and is separate from the lifestyle focus rating.

## D. Analytics and exact scoring-spec changes

### One shared eligibility rule

Only active durations and current 0–10 ratings go into lifestyle analysis. Legacy ratings stay available for history display and export. Never pool, rescale, interpolate or swap in old values.

| Consumer | Required change |
|---|---|
| `src/features/analytics/associations.ts` (`buildAssociations`) | Use the active key set in the domain-only and extended loops. Exclude retired variables before testing and the Benjamini–Hochberg (BH) adjustment. Count a paired day only when an eligible lifestyle value exists. |
| `src/core/scoring-engine/analytics.ts` (`analyzeAssociations`, `analyzeAssociationsWithLifestyle`) | The statistical procedures stay the same. Make sure the app's inputs drop legacy and retired values before the engine runs `Object.keys(r.lifestyle)`. |
| `src/core/scoring-engine/observations.ts` (`recent`, `earlyObservations`, `minStep`) | Use current ratings only. Keep historical durations, including duration-only pairs. Update the rating thresholds below. |
| Same file (`weekOverWeek`) | Take stress and focus medians from current ratings only. Duration medians can span the upgrade date. |
| `src/features/rhythm/checkin.ts` (`compareWithYesterday`, `loggedDays`) | Compare current ratings only. Count dates with an eligible active value for analytical progress. Keep zero. |
| `src/features/rhythm/Observations.tsx`, `observationCopy.ts` | Show weekly ratings as `/10`. Keep sample sizes and association-only wording. Review the sort by absolute difference, which compares unlike units. |
| `src/features/analytics/weeklySummary.ts` | Keep historical log-day counts separate from per-metric eligibility. Its `loggedDays` currently counts rows, including empty ones. |
| `src/core/experiments/lifeOutcomes.ts` (`CONFIG`, `compareLifeOutcomes`) | Change the focus bounds from 1–5 to 0–10. Keep 0.1 display precision. Pass current ratings only. |
| `src/app/experiments/[id].tsx` | Pass eligible focus to `compareLifeOutcomes`. Format numeric focus medians without rounding to five-category descriptions. |
| `src/features/analytics/format.ts` (`formatLifestyle`) | Replace the 1–5 translation lookup for current ratings with numeric `/10` formatting. Add separate legacy formatting for history. |
| `src/features/research/questions.ts`, `useQuestion.ts` | Retire the `activity` question. A stored retired selection counts as unselected, and ordinary goal-based suggestions apply. |
| `src/features/history/days.ts`, `DayHistory.tsx` | Keep historical values visible with explicit scale labels. Don't use the narrower analysis list as the archive list. |
| `src/features/demo/generateDemo.ts` | Generate deterministic 0–10 demo ratings and omit retired inputs. Never reclassify old demo ratings as current. |

Also remove the `relatedVariable: 'caffeineCups'` logging link in `src/content/guide/en.ts` and `src/content/guide/tr.ts`. The educational content can stay.

### PDF report

`src/features/report/buildReport.ts` hard-codes `/5` in `logValue()` and in its median formatter. `LOG_COLUMNS` leaves out sleep quality, fatigue and work hours. The logged-day predicate also differs from the visible columns.

Proposed changes:
- Show current ratings as `7/10` and historical ratings as `4/5`, each labelled with its scale.
- If a field and date have both, show the current value in the main table and the legacy value in a compact historical appendix or note.
- Use two narrow tables if needed for legibility, one for ratings and one for durations.
- Weekly medians, early observations and associations use current ratings only. Duration history stays.
- Show `—` for missing values. Show `0/10` and zero minutes explicitly.
- Update `report.logNote` in both locales to explain the scale boundary and the exclusions.
- Leave `src/features/report/shareReport.ts` (personal-only selection) and the assessment summaries in `buildReportHtml()` as they are.

### Proposed `docs/SCORING_SPEC.md` edits

**Header and §10, versioning**

Change `score-1.5.0` to a proposed `score-1.6.0` in the spec and in `SCORING_VERSION` in `src/core/scoring-engine/task-scoring.ts`.

§10 requires a bump when displayed outputs or thresholds change. Document this as a lifestyle-analysis-only revision. Task formulas, normalized metrics, eligibility, calibration, baseline selection and performance scoring stay as they are. Old sessions keep their versions.

**§9.2, add before the complete-pairs procedure**

> Eligible lifestyle variables are sleep hours, sleep quality, stress, mental fatigue, focus, energy, mood, screen minutes, short-form video minutes and study/work hours. Ratings are integer observations from 0 through 10 inclusive. Zero is recorded data. Null is missing. Historical 1–5 ratings are excluded from analysis without conversion. Historical durations remain eligible. Physical activity, caffeine and long-form video are excluded from the tested family. Apply eligibility before calculating complete pairs and the Benjamini–Hochberg adjustment.

The 14-pair minimum, detrending, Spearman calculation, `q < 0.10`, rounded `|ρ| ≥ 0.30` and the combined-family rules stay.

**§9.5, replace the rating threshold sentence**

> Report only absolute differences of at least 2.5 rating points on the 0–10 scale, 0.5 hours or 30 minutes, according to the second variable's unit. Apply the rating threshold to the unrounded difference between group medians. Historical 1–5 ratings do not contribute to paired counts, group medians or agreement counts.

Change `minStep.stress` and `minStep.focus` in `observations.ts` from `1` to `2.5`.

**Rationale:** one point on the old 1–5 scale was a quarter of its four-point span. The same share of a ten-point span is 2.5. Group medians can differ by half-points. This is a proposed engineering assumption that still needs validation.

Keep the four `LIFESTYLE_PAIRS`, the 28-day window, seven paired days and three days per median-split group.

**§9.6, append**

> Stress and focus use only eligible 0–10 ratings. Calculate each metric's valid count independently within each seven-day window. A week containing fewer than three eligible observations for that metric produces an insufficient comparison. Historical duration observations remain eligible across the scale transition.

**§9.7, update the focus row**

| Metric | Accepted range | Display precision | Returned unit |
|---|---|---|---|
| `focus` | 0–10 | 0.1 | self-reported rating |

Replace the existing zero-focus exclusion with:

> Retain valid zero durations and zero focus ratings. Exclude historical 1–5 focus observations from both periods. Missing focus does not exclude other valid metrics from that date.

Keep `WORDING_THRESHOLD = 0.5`. It is a rank-biserial threshold and doesn't depend on rating units.

**§9 threshold summary table, `observations.ts` row**

Replace "≥1 rating point" with "≥2.5 rating points on the 0–10 scale". Keep the other window and sample thresholds.

## E. Implementation slices

Each slice follows `AGENT_BOARD.md` coordination, runs `npm run check`, updates `PROGRESS.md` and is committed on its own. Update `CHANGELOG.md` for visible changes and `docs/DECISIONS.md` for the migration and eligibility decisions.

| Slice | Files | Tests |
|---|---|---|
| **1. Storage and restore** | `src/types/lifestyle.ts`, `src/services/database/{migrations,repositories,restore}.ts`, `src/features/backup/parseExport.ts` | Extend `tests/unit/backup/restore.test.ts` and `tests/screens/restore.test.tsx`. Add real SQLite v6→v7 migration tests, mixed-scale round trips, zero, null, legacy-only dates, retired values and independent same-day writes. |
| **2. Analytical eligibility** | `src/core/scoring-engine/{analytics,observations,task-scoring}.ts`, `src/core/experiments/lifeOutcomes.ts`, `src/features/analytics/{associations,format,insightRows,weeklySummary}.ts`, `src/features/research/{questions,useQuestion}.ts`, `docs/SCORING_SPEC.md` | Extend `src/features/rhythm/observations.test.ts`, `tests/unit/analytics/{insightRows,questionReadiness,practice-isolation}.test.ts` and `tests/unit/experiments/life-outcomes.test.ts`. Test the exact ±2.5 boundaries, old/new overlaps, zero, independent duration eligibility, BH family members dropped from the family, and unchanged task outputs. |
| **3. Shared scrubber and daily log** | A new shared control under `src/design-system/`, `src/app/lifestyle.tsx`, `src/i18n/{en,tr}.ts` | Rewrite `tests/screens/lifestyle-log.test.tsx` for the eight ordered fields, no steppers, no priority reordering, clear/null/zero, snapping, limits, adjustable actions, preserved off-grid values, save errors and retry. |
| **4. Today and check-in** | `src/app/(tabs)/today.tsx`, `src/features/rhythm/{DailyCheckIn.tsx,checkin.ts}`, `src/features/data/hooks.ts` if needed | Extend `src/features/rhythm/checkin.test.ts`. Add Today screen tests for check-in-only rows, partial logs, clearing the last field, save failures, date rollover, demo isolation, the calibrating and no-index branches, and rapid consecutive writes. |
| **5. History, Week, PDF and demo** | `src/features/rhythm/{Observations.tsx,observationCopy.ts}`, `src/features/history/{days.ts,DayHistory.tsx}`, `src/features/report/buildReport.ts`, `src/app/experiments/[id].tsx`, `src/features/demo/generateDemo.ts`, `src/content/guide/{en,tr}.ts`, both locales | Extend `tests/unit/report/buildReport.test.ts`. Check both denominators, no mixed medians, historical visibility, missing-day gaps, no retired findings, deterministic demo data and EN/TR formatting. |

**Release checks**
- Compare identical assessment fixtures before and after the change. Performance metrics, indices, baseline status and score availability must match.
- Walk through Today → Log → Save → Edit in English and Turkish, in light and dark themes, at large Dynamic Type.
- Test vertical scrolling against horizontal scrubbing, VoiceOver and TalkBack, keyboard access and Reduce Motion.
- Confirm the evening reminder settings and scheduling are unchanged.

## F. Risks and open questions for the owner

| Issue | Recommendation |
|---|---|
| **Long-form video** | The final order lists eight fields and omits `longVideoMin`, but you only named activity and caffeine for removal. Retire long-form video collection and analysis as well, and keep its archive. |
| **What counts as a saved day** | Count any one of the eight fields, including zero. Energy and mood alone leave the card visible. An entirely blank save also leaves it visible. |
| **Rating threshold** | Use 2.5 points to keep the old proportional threshold. A lower one would be more sensitive and needs its own justification. |
| **Historical ratings** | Keep them exactly and label them `/5`. New rating-based findings may show insufficient data for a while as eligible observations build up. |
| **Association changes** | Removing variables changes the BH testing family, so adjusted q-values can change even for duration relationships that weren't touched. Note this in the release notes. |
| **Version fingerprint** | §10 says `baselineFingerprint` includes `SCORING_VERSION`. Check that the required version bump can't trigger an unwanted recalibration or invalidate existing references. |
| **Slider usability** | A 15-minute step on short-form video gives 49 positions across the track. Test fine adjustment on small devices before changing the resolution. |
| **Same-day data loss** | Field-scoped writes are essential. Replacing the whole row from stale screen state could erase an answer that was already saved. |
| **Historical exports** | Backup v2 is a deliberate compatibility break. New builds read v1 and v2, and older builds will need an update to restore v2. |

**Please confirm:** retiring long-form video, the 2.5-point observation threshold, and the one-recorded-field completion rule. The rest can go ahead as implementation defaults.