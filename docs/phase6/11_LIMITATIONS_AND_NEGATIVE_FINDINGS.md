# Phase 6: limitations and negative findings (v0.1)

**Status.** Session 9, 2026-12-22. A summary of Phases 1 to 3.2 and Phase 6, sessions 1 to 9. **No verdict is changed here.** A failed criterion stays failed, and later arguments about chance or strictness do not turn it into a success. Phase 6 stays open.
Kind of evidence: [M] mathematics or exact calculation, [E] exploratory simulation or records, [V] pre-registered simulation of an earlier phase, [L] literature, [J] judgment, [U] unknown.

## 1. The finding in one paragraph

For one person, a few months of daily data and small next-day effects, no method studied gave directional statements that are at once identified, precise enough and reliable among the people who would see one. The main reasons are not faults of single methods. Hidden causes and measurement error cannot be removed by a better estimator, the information per day is small, and rare true effects make many shown effects false.
Randomising the exposure repairs the first reason only. **What the tasks themselves measure within a person has never been tested.**

## 2. What was tried

| Phase | Attempt | Outcome | Why |
|---|---|---|---|
| Production before Phase 5 | Rank correlation with independence p-values, up to 44 tests | False alarms up to 0.195 instead of 0.05 [V] | Days are not independent |
| 1, 2 | Time windows; long-run variance; block bootstrap | Limits missed, mostly at strong persistence [V] | Too few days for the dependence |
| 2.1 | Autoregressive model with bootstrap | Labelled "qualified", with 73 of 108 verdicts inconclusive [V] | Test data came from the method's own model. Never activated |
| 3 | Adjusted model, bootstrap | **Failed:** false alarms 0.164 with unequal variance; single entry errors undetected [V] | The model assumed equal variance and clean entries |
| 3.1 | Wild bootstrap with refusals (W) | **Stopped by its rule:** false discovery rate 0.145 against 0.10 in one family; scattered entry errors weakened effects by 84% [V] | Partly chance is possible. Not decidable from the pilot, and the stop stands |
| 3.2 | Desk study | Route closed by the owner | — |
| 6, S3–S4 | State-space likelihood (P7), joint models (P3) | P3 **removed** (clearly too many false alarms). P7 usable for null calibration only. No method passed the rule written before the check [E] | Few days, estimated variances |
| 6, S5–S6 | P3R with sequence of looks | One interval passes its calibration check. **Usefulness by day 360 only 0.08 to 0.23; wrong statements 10.4% of those shown, limit 5 to 10%** [E] | Little contrast in habits, rare true effects |
| 6, S5–S8 | Randomized "no short video" days for one person | 120 days need 0.63 to 0.78 SD for 80% power [M] | Information per day |
| 6, S6–S8 | Better filters (FWD, PRED) | Small gain; needs the test before the assignment [M][E] | Error is mostly not removable |

## 3. Mathematical, exploratory, and only measurable in people

| Mathematical (holds under its stated assumptions) | Exploratory (simulated worlds only) | Needs real measurement |
|---|---|---|
| A hidden common cause or an error in the exposure shifts every observational estimate; more days make the wrong value more precise | Usefulness and error rates of every passive and randomized method | Scatter of an unchanged person, per task |
| With 5% false alarms per person and 80% of people without an effect, more than 10% of the shown effects are false, whatever the engine | Display reliability and certified shares w (seen before the rule was written) | Share of real day-to-day change |
| One session a day cannot separate a one-day state from session error | Calibration of P3R, P7, OLS, FWD | Practice curves; effect of phone, form, hour |
| The redraw test is exact for "no assignment changed anything". For weaker nulls it needs conditions; without them the size can grow (limit table, 17-observation example) | | Missing days and why |
| d′ of short tests is coarse and blind to gains near the ceiling | | Validity of every task |
| | | Whether a statement helps anybody |

## 4. Conclusions that had to be corrected

| Said in | Statement | Corrected in |
|---|---|---|
| S1 | Several covariates are missing | S2: work hours, ratings, session time, device are recorded |
| S2 | Budget 60 to 70 CPU-hours | S3: about 91 |
| S4 | A universal statement about how P7 differs from θ_E3 | S5: withdrawn, only for the cells computed |
| S5 | Randomized design reaches 0.44 / 0.87 | S6: only for the sharp null; coherent values 0.36 / 0.81 |
| S5 | Sign and description of assignment and missing days | S6 |
| S6 | "Carryover adds no bias"; forward filter as primary | S7: withdrawn |
| S6 | Interval inversion | S7: intervals were too wide |
| S7 | Different effects make the test conservative | S8: withdrawn, counterexample of the reviewer |
| S7 | Shard limits and conflict rule work as written | S8: code did not follow |
| S8 | √2 · d_z is a lower value; 0.33 SD is the strongest related effect | S9: conditional scenario; the randomized contrast is wider (0.07 to 0.78) |
| S8 | Sleep loss 2.2 to 2.7 SD; d′ "MDC95"; double √2; "state variance"; no next-day study | S9: withdrawn or corrected |

- **Pattern:** most errors are mine and of one kind: a formula or a sentence was used outside its assumptions. Most were found by the independent review and not by tests. For derivations and labels a second reader was worth more than another simulation.

## 5. Open questions no calculation closes

1. All of §3, right column.
2. Size of the next-day effect of short videos (no study found), and how it differs between people.
3. Whether the Phase 3.1 failure was chance. It would change no decision, so it is not pursued.

## 6. Directions not worth active work now

| Direction | Reason | Back only if |
|---|---|---|
| Passive statements about habits and next-day scores | Not identified; usefulness low | A design that randomises, or a much larger effect |
| Personal 120-day experiment on short videos | Precision (`09` v0.2 §4). Owner decision | Conditions in `09` v0.2 §4 |
| Check 10, Check 12, target run v0.3, passive pilot, full grid | They answer questions about designs that are not pursued | The design comes back |
| Better filters, exponential tests, certification rules | They improve a step that is not the bottleneck | Same |
| Longer tests to rescue the experiment | Even an endless test leaves about 0.60 to 0.66 | — |
| Adaptive testing | Needs item parameters nobody has | After P1-R |

All code, records, protocols and seeds stay. Confirmation seeds were never opened.

## 7. What was worth it

- The app no longer shows inferential labels (Phase 5 branch; not yet on `main`).
- Requirements for any future claim are written down: who is counted, which error, which share of shown statements may be wrong.
- The bottleneck is named: measurement, and not inference.
