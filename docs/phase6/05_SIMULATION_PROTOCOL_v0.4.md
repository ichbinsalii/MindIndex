# Phase 6 simulation protocol, version 0.4 (DRAFT, NOT FROZEN)

**Status.** Revised draft for independent review (session 6, 2026-12-22). It answers review S5 (`reviews/S5-review.md`).
- **It is written as changes to v0.3.** Every section of v0.3 that is not named here applies unchanged. Versions 0 to 0.3 are kept as they are.
- No pilot, target run, freeze or confirmation run is authorised, and none was run.
- Once version 1 is frozen, any change is a recorded deviation, and no threshold may move after results are seen.

**Evidence labels:** as v0.3.

## 0. Where each review S5 item is answered

| Review S5 item | Answer | Section |
|---|---|---|
| §2 wording of Check 5; causes of the sequential excess | Corrected | §9.1, §4.2 |
| §2 Check 10 | Pre-committed as requested. I recommend against running it | §9.2 |
| §3 G4F-cell | Adopted with a complete three-zone rule | §8.2 |
| §4 G5-all | Adopted as a primary research gate, for **both** layers | §8.3, §8.4 |
| §5 betting safeguards, M = 28 | Adopted | §8.3 |
| §6 wording of Checks 6, 7, 8 | Corrected | §9.1, §12 |
| §7 target run | Safeguards implemented, not executed | `TARGET_RUN_SPEC_v0.3.1.md` |
| §8 randomized design | Sign, targets, test and interval, missingness, wording | `A4_DESIGN_SPEC_v0.3.md` |
| §9 priorities, passive pilot | Pilot dropped. Measurement strategy drafted | §10, `06_MEASUREMENT_STRATEGY.md` |

## 4.2 Critical values (replaces the last three bullets of v0.3 §4.2)

- **A hypothesis with partial support, not an established decomposition [E][M].** Two mechanisms are visible in C04: the estimates have less
  information early than the boundary assumes, and the marginal tail at look 120 is 1.34 × nominal over the four cells (1.67 × in C04 alone, 77 of
  14,400).
- **They do not explain all of it.** In C04 the assumed correlation between looks 120 and 360 is 0.577, the measured information predicts 0.546, and
  0.452 was observed. The path rate is 0.0125 nominal, 0.0140 with exact normal margins and the observed correlations, and 0.0195 observed. The rest is unexplained.
- For candidate A the nominal seven-look constant is 2.866. Using 2.948 is a safety margin, not a derivation [J].

## 8. Gates (changes)

### 8.2 G4F-cell

Kept **next to** the pooled G4F. K cells are named in advance, at least 2,000 datasets each (3,000 preferred).
- **PASS:** in **every** cell the one-sided 0.05 upper bound is below 0.075 and the lower bound at most 0.06.
- **FAIL:** in **any** cell the lower bound at 0.05/K exceeds 0.06.
- **INCONCLUSIVE:** everything else.

| Property [M] | 2,000 per cell | 3,000 per cell |
|---|---|---|
| Chance to flag one cell with a true 0.075 (K = 4) | 0.68 | 0.84 |
| Chance that four cells with a true 0.06 all pass | — | 0.81 |

It applies prospectively. The Check 5 result (C04 0.076) is the reason for the gate and not its first test. The four cells have ρ_x 0.9 only. Cells
with ρ_x 0.3 and one with sparse logging are needed before a broader statement.

### 8.3 G5-all

**Primary research gate for display reliability, limits a = 0.05 and u = 0.10 (provisional).**
- *Unit:* a person's complete sequence (one dataset). *Denominator:* people with at least one displayed statement in any domain. *Event:* at least one
  displayed statement is wrong.
- Both sides of the betting test of v0.3 §8.3. An incomplete balanced block is never evaluated. Weights and grid are fixed in advance. If both sides
  reject, the result is FAIL. The two error guarantees are stated separately. Unequal cell sizes enter as weights per dataset.
- **What these limits really ask [M].** A share between a and u is *shown to exceed a* once the sample is large enough, and then it FAILS. With the
  fixed grid every true share above 0.064 fails in an unlimited sample, and 8% already fails with 2,000 displays. **So the standard is about 5–6%, not
  10%.** u only absorbs imprecision. If the intended promise is "at most 10%", a has to be about 0.10 and u higher. This has to be settled before the
  owner is asked for a number. The same reading holds for 0.06 / 0.075 in the other gates.
- G5 on effect domains stays as a diagnostic of wrong signs only.
- The boundary error of about 0.001 holds for the scenarios computed. It is not a constant of the method.
- Statement-level shares are reported next to it, not gated. For candidate A the largest number of statements is M = 28, and a PASS would need 328
  error-free datasets with three statements each (M = 36: 421).

**Session 5 records under this gate** (eight mixed cells, exploratory; the limits were set after these data) [E]:

| Policy | People with a statement | With a wrong one | Share | Statements wrong | G5-all |
|---|---|---|---|---|---|
| Original (120, 2.948) | 2,144 | 224 | 10.4% | 5.9% | FAIL |
| A (180, 2.948) | 1,999 | 178 | 8.9% | 5.3% | FAIL |
| B (120, 3.10), 60 rows | 1,669 | 136 | 8.1% | 5.0% | FAIL |

### 8.4 Joint requirement on usefulness and reliability (new)

**Neither number is enough alone.** A rule that rarely speaks can be reliable and useless; a rule that often speaks can be useful and unreliable. Both are
judged on the same population model.

**Population model.** w is the share of people without any association; the others have associations in some domains.
- f0: chance that a person without any association is shown something. D and F: chance that another person is shown something, and something wrong.
- **R(w) = (w·f0 + (1 − w)·F) / (w·f0 + (1 − w)·D).** The tables below use the lenient reading R(w) ≤ 0.10. For 0.05 every allowed f0 is
  about half (`joint_requirements_v04.out` E).
- The marginal "null share of domains" does not determine R. The composition has to be written down. In the reference (reviewer's 50%) w = 0 and every
  person has two associated and two null domains. The reviewer's 75% and 90% correspond here to w = 0.5 and w = 0.8.

**Implication 1 [M]: control of the family error at 0.05 cannot deliver G5-all when most people have no association.**

| Largest f0 allowed, F = 0 (best case) | D = 0.3 | D = 0.5 | D = 0.8 | D = 1 |
|---|---|---|---|---|
| w = 0.5 | 0.033 | 0.056 | 0.089 | 0.111 |
| w = 0.8 | 0.008 | 0.014 | 0.022 | 0.028 |
| w = 0.9 | 0.004 | 0.006 | 0.010 | 0.012 |

- At w = 0.8 a rule with f0 = 0.05 fails **even if it finds every real association.** This is arithmetic. No estimator can repair it.
- So "at most 5% false alarms per person" and "at most 10% of the people who see something see something wrong" are different promises. The second
  one is what a reader of the app would assume.

**Implication 2 [E]: at β 0.20 no constant boundary makes the passive engine meet both.** Same records, first look 180:

| c | f0 | Correct direction per associated domain | R(0) | R(0.5) |
|---|---|---|---|---|
| 2.948 (A) | 0.044 | 0.135 | 0.089 | 0.22 |
| 3.3 | 0.016 | 0.071 | 0.047 | 0.15 |
| 3.7 | 0.005 | 0.031 | 0.038 | 0.11 |
| 4.0 | 0.002 | 0.015 | 0.038 | 0.08 |

  At w = 0.5 the limit is met only when 98% of the real associations stay unmentioned. For the reference composition a tighter boundary does bring R
  down, at the price of usefulness below 0.11. *Limits:* post hoc on one set of records, constant boundaries, β 0.20 only. With the numbers of
  candidate A, D would have to reach about 0.6 at w = 0.5. Larger associations (cells H01–H08) could do that and were not run.

**Implication 3 [M from E]: the randomized design must meet the same requirement.** Review S5 applies it only to the passive engine. With "no video", day 120, FWD
and a test at 0.05: R(0.5) is 0.12 (β 0.20) and 0.06 (β 0.40); R(0.8) is 0.36 and 0.20. At level 0.01, R(0.8) is 0.20 and 0.06, with power 0.16 and 0.62.

**Rule for this protocol**
1. The composition is fixed before a run: reference w = 0, mandatory sensitivities w = 0.5 and w = 0.8, and at least one configuration with one
   associated domain instead of two.
2. G5-all is **gated** at the reference. For the sensitivities the report states **w\***, the largest share of people without an association for which
   G5-all still passes. Any claim of display reliability has to name w\*. A failing sensitivity therefore limits the claim and does not silently
   disappear.
3. A usefulness floor U1 is judged on the same runs. PASS needs both.
4. The true w is unknown for real users [U]. No simulation can supply it. **So no display-reliability claim about real users can come from this
   protocol.**

## 9. Evidence

### 9.1 Corrections to the wording of v0.3 §9.1

| Check | v0.3 wording | Correct wording |
|---|---|---|
| 5 | "calibrated in four null cells" | It passed the pre-specified calibration screen in the four cells tested. C04's family rate has a lower bound above 0.06; it is **not** shown to exceed 0.075 |
| 6 | "shown analyses" in `aggregate_s5_check6.out` | These are **eligible** analyses (not refused), not displayed statements. The file is kept; the label is wrong, the numbers are not affected |
| 7 | "mostly noise" | The earlier large positive offset did not reproduce. The fresh development data exclude a practically material average discrepancy under the specified rule. No implementation cause was identified |
| 7 | Reason for the C24 offset [D] | Plausible, treated as empirical until it is derived for the simulator |
| 8 | "meets the rule, narrowly" | Always reported together with the pooled tail at look 120 (246 of 57,600, 1.34 × nominal) |

### 9.2 Check 10 (pre-committed, not run)

As v0.3 §9.2, with these additions from the review, fixed now:
- **Primary:** candidate A (first look 180, c 2.948). **Secondary, paired:** candidate B (first look 120, c 3.10). At least 60 eligible rows for both, on
  identical new datasets.
- *Refusal:* fewer than 60 eligible rows, a singular design, or partial leverage above 0.5. A refused look displays nothing and does not end the
  sequence. *Family error:* any displayed directional statement in any of the four domains at any analysed look, in a null cell. *First crossing:* the
  first analysed look at which a domain is displayed.
- 3,000 datasets in each of C02, C04, C06 and C08. PASS of a candidate by the G4F-cell rule. No new boundary may be proposed from the result.
- **Known in advance [M]:** if all four true rates are 0.06, the candidate passes with probability 0.81 only.

**I recommend not running it.** A pass would show that the family error is controlled. Both candidates already miss G5-all, the gate the review makes
primary, so a pass could not change the decision about the engine. It becomes useful if the owner relaxes the G5-all limit or wants the passive
layer for larger associations only.

### 9.3 Check 11 (session 6, exploratory)

A paired re-analysis of ten Check 9 configurations with estimate, test and interval from one estimator. Plan before the run, results after:
`EXPLORATORY_S6_PLAN.md`. The forward-filtered estimator met the pre-written rule, one condition without margin.

## 10. Order of work (replaces the recommendation in v0.3 §10)

1. **Measurement layer first,** as review S5 proposes. What can be done now is on paper and in code; the reliability itself needs people and the
   gates of Phase 5 (`06_MEASUREMENT_STRATEGY.md`).
2. **Randomized design second,** with the analysis of `A4_DESIGN_SPEC_v0.3.md`.
3. **Passive inferential statements: stop** [J]. Usefulness is 0.08–0.23, better measurement does not raise it above 0.25, and no boundary studied meets
   the joint requirement at β 0.20. Keep the descriptive views without an inferential claim, which is also the direction of Phase 4 item P0-2. The
   negative results stay on record. The pilot is dropped.
4. If the owner keeps the passive layer: first the cells with β 0.40 (H01–H08), because only larger associations could meet §8.4; then Check 10.

## 11. Budget and decisions (changes)

- Session 6: 10.9 minutes of process CPU for Check 11. The calculations took a few minutes more.
- Target run v0.3: 0.31 CPU-hours, deferred.

| # | Decision | Who |
|---|---|---|
| 1 | Passive inferential statements: stop, or keep and test larger associations | owner |
| 2 | "No short video on random days for 120 days": acceptable as a product experience? | owner |
| 3 | How many of the people who are shown something may be shown something wrong, and U1. The limits 0.05 / 0.10 mean about 5–6% (§8.3) | owner |
| 4 | FWD or OLS as the primary randomized analysis | reviewer |
| 5 | Level 0.01 for the directional sentence of the randomized design | owner, reviewer |
| 6 | The composition in §8.4 and the w\* rule | reviewer |
| 7 | The requests to P1-R and the thresholds in `06_MEASUREMENT_STRATEGY.md` §3 and §4 | owner, reviewer |

## 12. Corrections to version 0.3 (v0.3 itself is unchanged)

| Location | Error | Correction |
|---|---|---|
| §4.2, §9.1 | Causes and calibration stated too firmly | §4.2, §9.1 here |
| §7.2 and A-4 v0.2 §3 | Test from GLS, estimate from OLS; "can disagree in rare cases" | At day 120 they disagree in 136 and 104 of 600 datasets (GLS only: 115 and 93). One estimator now serves both |
| §9.1 row 9, §10 | Power 0.44 and 0.87 quoted for the ITT effect | These belong to a test of the sharp null. For the lag-1 effect: 0.36 and 0.81 (FWD), 0.28 and 0.74 (OLS) |
| A-4 v0.1 §3 | ITT with the reversed sign | `A4_DESIGN_SPEC_v0.3.md` §2 |
| A-4 v0.2 §5 row 6 | "MNAR driven by the assignment was not simulated" | The indirect path was. A direct one was not |
| A-4 v0.2 §4 | "days after a day without short video" | "days following a day when you were asked to skip short videos" |
| §8.2 | G4F-cell had a FAIL rule only | §8.2 here |
| §8.3 | "about 0.001" as a general property | Holds for the scenarios computed |
| §11, fast engine | "Identical" results without naming the runtime | Identical on the 10,732 stored fits with Node v22.23.5 on Linux x64. The reviewer found a largest difference of 1.63e-14 |
| `TARGET_RUN_SPEC_v0.3.md` §4 | Cut-off 5.84, rounded down | 5.841 |
