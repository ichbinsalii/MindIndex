# Phase 6: integration proposal and roadmap (v0.1)

> **Amended in session 10 (2026-12-22, review S9):** release work, experiments, level 4 (§7, §8). Where Part 1 says "rank", read `12` §3. Record: `reviews/S9-response.md`.

**Status.** Session 9, 2026-12-22, for independent review. **Architecture and order of work only.** No code was changed. Every step below "needs" its own approval by the owner. Phase 5 decisions (D-056 to D-066) and its open release blockers stay as they are.
Read in the code of `origin/claude/phase5-w1` (tip `294d84a`), which is ahead of this branch.
Labels: [F] code or recorded decision, [M] calculation, [J] judgment, [U] unknown. Effort is an estimate [J]: S = up to 2 working days, M = up to 2 weeks, L = more.

# Part 1. Integration proposal

## 1. The proposal in one paragraph

**Take almost nothing over from Phase 6 into the app.** No estimator, no test, no interval, no state-space model. The useful results are a smaller set of words and a simpler comparison: the place of today among the person's own reference days instead of bands on a scale. It needs no new library, no migration of the database and no network.

## 2. What stays, what is isolated, what would change

| Part | Decision proposed | Why |
|---|---|---|
| Trials, session metrics, validity rules, provenance and consistency labels | **Keep** | They store what was observed. Sound and tested |
| `compare-1.0.0` (two groups of days) and its fixed sentence | **Keep** | It already is level 3 and does not test |
| Baseline of 14 sessions with dates | **Keep as a list of days**, no longer as median and scale for labels | Rank needs only the list |
| Labels at ±1, shaded range, caption "10 points" | **Replace** by rank and task units | `08` v0.2 §5 |
| Composite index | **Remove from Today and Week, or keep behind "experimental"**. Owner decision | One number for four unrelated uncertainties; its label means something else than the same label per task |
| Inferential labels on `main` | **Do not release.** The Phase 5 branch has removed them | D-057 |
| `tests/helpers/p6*`, `tests/research/phase6/`, `validation-runs/phase6/`, `docs/phase6/` | **Stay outside `src/`** | Research record. `src/` must never import from them |
| W, P2, P3, P3R, P7, FWD, PRED, certification | **Not integrated** | No pass, or no use left |

## 3. Production files a rank comparison would touch [F]

| File | Change |
|---|---|
| `src/core/scoring-engine/scores.ts` | New pure function `referenceRank(value, referenceValues, higherIsBetter)` → better / equal / worse counts. `relativeScore` stays for old views until they are gone |
| `src/features/analytics/buildAnalytics.ts` | Pass the reference days instead of `z` and band |
| `src/app/result/[batteryId].tsx`, `src/app/(tabs)/today.tsx`, `src/app/week.tsx`, `src/app/task/[id].tsx`, `src/app/(tabs)/trends.tsx` | New sentences, points instead of a band |
| `src/features/analytics/weeklySummary.ts`, `src/features/guide/suggestion.ts` | They count days "below"; both need a new rule or go |
| `src/features/dashboard/IndexScale.tsx`, `src/design-system/charts/TrendChart.tsx` | Scale and shaded range |
| `src/features/report/buildReport.ts`, `src/i18n/en.ts`, `src/i18n/tr.ts` | Same words in the PDF report and both languages |

Size: M. Risk: moderate, many screens and few calculations. A smaller first step exists: **change the wrong caption and the words "usual range", nothing else** (S).

## 4. Uncertainty through the layers

| Layer | Carries | Rule |
|---|---|---|
| Trial | Flags: interrupted, unstable timing, anticipation | Never repaired or guessed |
| Session | Score, counts, step of one answer, validity with *all* reasons | A score never travels without its number of usable trials |
| Day | First usable session | No average of several sessions without saying so |
| Reference | List of days, dates, phone, versions | New list after a change of phone or task version |
| Period | Median, number of days, missing days | No interval before persistence is known |
| Sentence | Its level (`12` §2) as a field in code | The text function accepts only levels 1 to 3. Level 4 needs a stored, dated and validated session error of that task |

The last row is the main safeguard: **a level is a type, not a habit of the author.** A test can then prove that no text of a higher level can be built.

## 5. Versions, old results, privacy

- **Versions.** Rank is a new way of showing and no new score. `SCORING_VERSION` stays; a separate `REPORTING_VERSION` names the rules of display. Any change of a metric (missed signals, guessing correction) is a new `SCORING_VERSION` with a new reference.
- **Old results.** Nothing is recomputed or deleted. Stored metrics are enough for the rank of old days [F: `assessment_sessions.metrics_json`]. The day the display changes is shown once, in words. Old PDF reports stay as they were.
- **Backup and restore.** No new field is needed. Records marked `not_verifiable` or inconsistent stay out of the reference as now.
- **Privacy and offline.** All on the device, no new permission, no server, no library.
- **Study data** never come from the app's users by default. A study build has its own consent, export and storage.

## 6. Validation of the change itself

1. Exact tests of the rank: ties, missing days, capped scores, both directions.
2. A type-level test that no sentence of level 4 to 6 can be produced.
3. A check that old and new view agree on the raw numbers of the demo data and the fixed test records.
4. Reading test with a few people in both languages: what do they think "lowest of 15 days" means? This involves people and needs approval.

# Part 2. Roadmap

## 7. The order in short

1. **Decide about timing** (R2 with a second phone as camera). It blocks release, the reaction task and every study.
2. **Make the words of the app true** (caption, "usual range", later the rank).
3. **Balanced task forms**, then freeze them.
4. **Reliability study with consenting adults**, only if the owner wants more than description.
5. No further statistical research until 4 has data.
6. **Release work of Phase 5** (device storage tests, security plan, one release candidate) runs beside 1 and 2 and stays a gate (review S9 §10).

**Best next investment: step 1** [J]. It needs a second phone, one filming session and hand coding of about 260 trials, and no participants. It is deferred because equipment and time were missing (D-065), and it can change the plan more than anything else: if the times are wrong, reaction time has to be rebuilt or dropped, and if they are right, a flag throws away half of the good data.

## 8. Tasks

"Value" = scientific value. "Information" = what we would know that we do not know now.

### A. Without participants and without a device

| Task | Value | Information | Effort | Depends on | Risk | Decision it could change |
|---|---|---|---|---|---|---|
| A1 Correct the caption "10 points" and "usual range" | Middle | None, repairs a wrong statement | S | Owner: copy change | Low | – |
| A2 Decide what a missed signal counts | High | How the score behaves on constructed sessions | S | Owner: scoring decision | A wrong rule changes all old comparisons | Reaction metric |
| A3 Balanced task forms (Version A of the audit) | High | None by itself; removes a known source of scatter | M | Owner; timing first | New reference for everybody | – |
| A4 Someone with library access reads Tu et al. (2023) and the methods of Basner & Dinges (2011) | Middle | Whether direct next-day evidence has a usable size | S | A library | None | Reopening condition 1 |
| A5 Analysis code of `10` on constructed examples with known answers | Middle | Whether the models can return "not shown" when they should | M | Review of `10`; **needs an approval for synthetic data** | Effort lost if there is no study | Size of the study |

### B. Technical validation on devices

| Task | Value | Information | Effort | Depends on | Risk | Decision it could change |
|---|---|---|---|---|---|---|
| **B1 R2 and R2-S on the S23 FE** (finding F-S4A-1 §8) | **Very high** | Bias and scatter of the times, right or wrong flags, true display time of letters | M; about 260 trials coded by hand, a quarter of them twice | A second phone with 240 frames per second; approval of the criteria | Result can be inconclusive with about 120 trials | Keep, repair or drop reaction time; rule of the flag |
| B2 A low-cost Android phone and an iPhone | High | Whether results transfer | M each | B1; access to phones; iOS build (D-063) | More flags or other faults | Supported devices, comparisons after a change of phone |

### C. Psychometric validation (people, consent, ethics)

| Task | Value | Information | Effort | Depends on | Risk | Decision it could change |
|---|---|---|---|---|---|---|
| C1 Reliability study P1-R (`10`) | Very high | Session error, daily variation, practice, best score per task | L; planning example 33 people with 12 repeated sessions [M] | B1, A3, ethics, consent, owner, budget | Daily variation may not exceed the error. Then daily views end | Daily or weekly view, level 4, Version B |
| C2 Independent check P1-V | High | Whether C1 holds in other people | L | C1 | As C1 | Final choice of the score per task (no level 4) |
| C3 Comparison with established tests | High | Whether names like "attention" are deserved | L | C1; specialist; test licences | Low agreement | Names of the tasks |
| C4 Reading test of the words | Middle | Do people read a rank as a verdict? | S to M | Consent; draft texts | – | Wording |

### D. Future statistical research

| Task | Status | Problem it would solve |
|---|---|---|
| D1 Interval for a period with estimated persistence | **Waits for C1** | An uncertainty for weekly values |
| D2 Pooling between people for the session error | Waits for C1 | Little data per person |
| D3 Anything on exposure and score | **No** | None that matters before the measurement is known |

### E. Product integration

| Task | Depends on | Effort |
|---|---|---|
| E1 Rank instead of bands, sentence levels as types (§3, §4) | Phase 5 closed or an owner exception; review of `12` | M |
| E2 Decision on the composite | Owner | S |
| E3 Number of missed signals beside the reaction result | Owner | S |
| E5 Remove the test-score comparison from personal experiments; keep plan, notes and days followed | Approved (D-P6-11), plan in `14` | S to M |
| E4 Level 4 sentences | **Not planned.** Certification needs hundreds to thousands of people (`10` §8) | – |

## 9. Reopening closed directions

| Direction | Opens again if |
|---|---|
| Personal 120-day experiment | `09` v0.2 §4. An effect of 0.50 SD justifies a new calculation only |
| Passive statements about habits | A design with random assignment, or evidence that hidden causes are small. No amount of days replaces that |
| Check 10, Check 12, target run v0.3, pilot, grid, filters, certification | One of the two rows above first |
| Longer or adaptive tests | C1 shows that trial sampling is the largest part of the error |

## 10. If only description is wanted

Then C1 to C3, D and E4 are not needed. B1, A1, A3 and E1 are enough for an honest product: "a private log of short tests, with your own days as the measure". **This is the simplest scientifically defensible version, and I recommend it as the working assumption** until the owner decides whether a study is worth its cost [J].

## 11. Weak points

- Effort figures come from an agent's reading of the code. Nobody has tried them.
- Whether users value a rank is unknown.
- B1 on one phone says nothing about others.
- Part 1 rests on the Phase 5 branch, which is not merged. Files can still change.
