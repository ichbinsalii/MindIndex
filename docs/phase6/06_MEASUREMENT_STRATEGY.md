# Phase 6: what the inference layers need from the measurement (strategy draft v0.1)

**Status.** Session 6, 2026-12-22, written because review S5 §9 puts measurement quality first. **Paper only.** It authorises no data collection,
no human-participant work and no change of tasks, scoring or the Phase 5 plan.
- The reliability study itself already has a reviewed outline: **P1-R** in `docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md` §6.2. This document does **not**
  design a second one. It states what that study must deliver so that the inference layers can use it, and which result would change which decision.
- P1-R depends on the Phase 5 item P1-A (frozen task forms), on ethics and consent, and on the owner. Those gates stay as they are.

**Evidence labels:** [F] repository fact, [M] calculation, [E] exploratory simulation, [J] judgment, [U] unknown.
Calculations: `measurement_requirements_s6.out`.

## 1. The quantity that matters

**r = variance of the daily state / (variance of the daily state + error variance of one day's score),** within one person, after the slow trend.
- It is **not** a between-person test–retest coefficient. A task can separate people well and still say little about one person's day.
- Every Phase 6 simulation assumed r = 0.5 or 0.8. **No value has been measured in MindIndex** [F][U].
- The second quantity is ψ, how much of today's state is left tomorrow. It was assumed to be 0.3 or 0.8 [U].

## 2. What reliability can and cannot buy

**Randomized design,** "no video", one domain, β 0.40, day 120, forward-filtered estimate, known covariance (an upper limit; simulated values are
lower, 0.81 instead of 0.92 at r 0.8 and ψ 0.8) [M]:

| r | 0.3 | 0.5 | 0.7 | 0.8 | 0.9 |
|---|---|---|---|---|---|
| ψ 0.3 | 0.35 | 0.53 | 0.68 | 0.74 | 0.80 |
| ψ 0.8 | 0.37 | 0.62 | 0.83 | 0.92 | 0.97 |

- Going from r 0.5 to 0.8 saves the same as 1.6 times as many days at ψ 0.3 and 2.2 times as many at ψ 0.8.
- **A second session on the same day buys less than the same session on another day** [M]. At r 0.5 it cuts the needed days by a factor of 1.35 to 1.54,
  not by 2. It assumes independent errors. So "test twice a day" is not the first remedy.

**Passive engine,** chance of a correct direction by day 360 at β 0.20 [E]:

| Persistence (ψ / ρ_x) | r 0.5 | r 0.8 |
|---|---|---|
| 0.3 / 0.3 | 0.124 | 0.232 |
| 0.3 / 0.9 | 0.102 | 0.164 |
| 0.8 / 0.3 | 0.130 | 0.229 |
| 0.8 / 0.9 | 0.079 | 0.081 |

- **Better measurement does not rescue the passive engine.** It helps, but the best cell stays below 0.25, and when state and habit both persist
  it gains nothing. The case for measurement rests on the randomized design and on the score itself.

## 3. What the reliability study has to deliver for Phase 6

These are requests to P1-R. Each would be a pre-registered amendment made before any data are collected.

| # | Quantity | Why | Precision needed [M][J] |
|---|---|---|---|
| 1 | r per domain, within person and per day, with an interval | §2 | 95% half-width 0.10. That needs at least 217 replicate days at r 0.5 and 100 at r 0.7, summed over people |
| 2 | Split of the error: trial sampling against session-level noise | Longer sessions reduce only the first part. Decides between "more trials" and "more days" | Descriptive |
| 3 | ψ per domain, from runs of consecutive days | Decides whether filtering helps and how long carryover may last | Descriptive, with an interval |
| 4 | Practice curve per task | The trend columns assume log(1 + days) | Shape check |
| 5 | Error correlation between two sessions on one day | §2 assumes independence | Reported |
| 6 | Completion and its predictors, including the previous day's score | Missingness that depends on the state is the open threat to both layers | Rates with intervals |

- **Within-session split-half reliability is an upper limit for r.** It misses session-level noise (sleepiness, setting, time of day). It must not be
  used as r.
- Requirement 1 per person is out of reach: one person would need months of double sessions. r is therefore a group figure, and its spread between
  people has to be reported.

## 4. Which result changes which decision

Proposed before any data exist, so that they can be challenged now [J]:

| Result for the primary domain | Consequence |
|---|---|
| Lower limit of r at least 0.7 | The 120-day "no video" design is worth specifying further, for effects of β 0.40 |
| r between 0.5 and 0.7 | Same design with 180 days, or a longer session if the error is mostly trial sampling |
| Upper limit of r below 0.5 | No personal experiment on this domain. Improve the task first |
| ψ below about 0.3 | OLS and the filtered estimate are the same. Use OLS |
| Completion depends clearly on the state | No directional sentence without bounds for missing days |

The thresholds come from §2 at β 0.40. **If real effects are nearer to β 0.20, even r 0.9 stays below a power of 0.5 in 120 days.** The effect size is
not something P1-R can deliver.

## 5. What reliability is not

- It is not validity. A stable score can measure the wrong thing. Construct validity, distinctness of the four domains and meaning for daily life
  need their own studies (Phase 4 audit §7; `docs/RESEARCH_PROTOCOL.md`).
- It says nothing about diagnosis, brain health or ability relative to others.
- Simulated reliability is not evidence. The r values used here are assumptions.

## 6. What can be done without human data

1. The analysis code for items 1, 3 and 5, tested on synthetic data with known r and ψ, before any pre-registration.
2. A trial-level error calculation per task from its specification: how much of the error would longer sessions remove at best?
3. A draft of the P1-R amendment for the owner and the reviewer.

None of this has been started. Items 1 and 2 need no approval beyond the research track; item 3 touches the Phase 4 and 5 plan and needs the owner.

## 7. Open weaknesses of this draft

- The four thresholds of §4 follow from one assumed effect size and one design.
- Everything uses normal errors with constant variance. Reaction times are not normal, and the variance may differ between people.
- Two sessions 60–120 minutes apart share the day's setting, so r may be overestimated by the replicate design too. P1-R names this confound; it cannot
  be removed by analysis.
