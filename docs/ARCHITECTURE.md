# Architecture

```
┌──────────────── src/app (Expo Router screens) ────────────────┐
│ onboarding · (tabs)/today|assess|trends|insights|profile       │
│ assessment/[mode] · result/[batteryId] · lifestyle · about     │
└───────────────┬───────────────────────────────┬───────────────┘
                │ hooks (TanStack Query)         │ UI primitives
┌───────────────▼──────────────┐   ┌────────────▼──────────────┐
│ src/features                  │   │ src/design-system          │
│  data/hooks  ─ useAnalytics   │   │  tokens · themes · type    │
│  analytics/buildAnalytics     │   │  primitives · charts       │
│  analytics/dayComparisons     │   └────────────────────────────┘
│  assessments/useTaskRunner    │
│  assessments/saveSession      │
└───────┬───────────────┬──────┘
        │ pure calls     │ persistence
┌───────▼────────────┐ ┌▼───────────────────────────────┐
│ src/core (pure TS)  │ │ src/services/database           │
│  assessment-engine  │ │  db.ts (SQLCipher key, open)    │
│   types · tasks/*   │ │  migrations.ts (user_version)   │
│   runner · registry │ │  repositories.ts · exportFile   │
│  scoring-engine     │ └─────────────────────────────────┘
│  statistics         │
│  timing/frameStats  │
└─────────────────────┘
```

## Data flow of one session

1. `assessment/[mode]` picks the battery (`batteryFor`) and builds a plan per task from a fresh
   random seed (`TASKS[id].buildPlan(seed, mode)`).
2. `useTaskRunner` wraps the pure `TaskRunner` with a real scheduler (performance.now,
   setTimeout, requestAnimationFrame aligned to React commit), a frame-interval monitor and an
   AppState listener that interrupts on backgrounding.
3. Each response is classified by the task module (`classify`) → `TrialRecord`.
4. `saveRun` calls `computeSessionMetrics` (scoring engine) and stores session + raw trials in one
   transaction. Unscored runs (interrupted / invalid / abandoned) are stored too, flagged.
5. `useAnalytics` → `buildAnalytics` computes baselines, per-day z-scores (baseline from earlier
   days only), composites and markers. Screens show the stored task results in their own units
   (`shown-results.ts`, SCORING_SPEC §9.11) and never the composite (D-067).

## Boundaries

- `src/core` never imports from `src/features`, `src/services`, React or RN.
- Lifestyle data is only described (`analytics/dayComparisons.ts`, the week, the change markers and Trends);
  it never reaches scoring. `analytics/associations.ts` is not used by any screen (D-057).
- Demo data has `is_demo = 1` and is read only when demo mode is on.
- Future AI insights will consume `AssociationAnalysis` (structured, numeric, de-identified) via a
  server-side Edge Function; LLM output can never write scores.
