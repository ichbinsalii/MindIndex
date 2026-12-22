# Phase 6: is the effect we would need plausible? (v0.2)

> **Amended in session 10 (2026-12-22, review S9):** Tu et al. order groups, status of the standardized interval. Record: `reviews/S9-response.md`.

**Status.** Session 9, 2026-12-22, after review S8. **Replaces** `09_EFFECT_PLAUSIBILITY.md` (v0.1), which stays unchanged as a record. Tables A to C and the sleep rows of v0.1 §2 stay valid unless corrected here.
**Not a systematic review:** 39 + 46 PubMed queries and 4 + 3 web searches in two sessions, by one agent, no second screener, English and abstracts first. Labels: [L] source, [M] calculation (`corrections_s9.out`), [P] planning approximation, [J] judgment, [U] unknown.

## 1. Answer

**An effect of the size the 120-day personal experiment needs has not been shown by any study found. It is also not excluded** [J]. v0.1 said "not plausible"; that was too strong for the evidence.

| | SDs of one daily score within a person |
|---|---|
| Needed for 80% power in 120 days, level 0.05 / 0.01 | 0.63 / 0.78 [P] |
| Two weeks without mobile internet, sustained attention, **randomized contrast** (conditional, approximate) | 0.42 (0.07 to 0.78) **if** effects are equal and the two test errors are uncorrelated; 0.30 (0.05 to 0.55) if they correlate 0.5 [L][M] |
| One night without the phone in bed, next afternoon, 2-back family (Tu et al. 2023) | Improvement reported. **Size not accessible** [U] |
| One day without short videos, tested the next day | No study found [U] |

- The scenarios 0.33 and 0.46 of v0.1 stay as conditional examples. They are no bounds (`STATISTICAL_CORRECTIONS_S9.md` §1).
- The numbers for sleep loss in SDs of one session are withdrawn (§2 there).

**Chance to state the correct direction in 120 days** [M][P]. One OLS planning scenario: 25% missing days, known covariance, normal errors. No universal limit.

| True effect | Level 0.01 | Level 0.05 | Days for 80%: level 0.01 / 0.05 |
|---|---|---|---|
| 0.20 | 4.5% | 14% | 1,825 / 1,191 |
| 0.33 | 12.9% | 31% | 670 / 437 |
| 0.42 | 23% | 46% | 414 / 270 |
| 0.46 | 28.8% | 53% | 345 / 225 |
| 0.50 | 35.0% | 60% | 292 / 191 |
| 0.63 | 57% | 80% | 184 / 120 |
| 0.78 | 80% | 93% | 120 / 78 |

The reviewer's five values are confirmed.

## 2. Studies added in this session

R = randomized, W = within person, B = between groups. "Next day" means tested on the day after the exposure.

| Study | Design | Time scale | Tested cognition | Result | Limits |
|---|---|---|---|---|---|
| **Tu et al. (2023)** abstract | W, order and randomization not stated in the abstract. 156 students with problematic use; 3 nights without, 2 with the phone in bed | **Next day** | n-back every afternoon | "Improved next-day working memory" | Selected sample, all bedtime use and not short video. **Contrast, effect size, uncertainty, method of assignment and carryover not accessible.** The reviewer of session 9 read on the publisher's page that 78 people began with each condition; I cannot open it. With 5 tests in 6 days practice can imitate an effect if conditions were not balanced |
| **He et al. (2020)** full text | R, B, 38 poor sleepers, no phone 30 min before bed | 4 weeks | 0-, 1-, 2-back: accuracy and speed | Group × time: F(1,36) 0.09, 0.60, 0.26 (accuracy), 2.59, **4.89**, 0.20 (speed). One of six is nominally significant (p about 0.033; the limit for six tests is 0.0083). **2-back: none** | The abstract's "improved working memory" rests on changes inside the group. The control group got faster too (815 → 731 ms): practice |
| **Hartmann et al. (2019)** full text | W, 18 men, 5 h shooter game against Monopoly, order nearly balanced (10 / 8) | Next morning | Word list, reaction time, pupil | Recall 9.6 against 11.8 words (p 0.005). **Recall was lower before sleep already** (10.6 against 12.2, p 0.016). Reaction time p 0.65 | Extreme dose. The memory difference exists before the night |
| **Höhn et al. (2024)** full text | W, 68 males, 90 min reading on a phone with or without filter, or in a book | Next morning | Memory consolidation | Melatonin lower, **consolidation unchanged** (F(2,116) 0.71, p 0.50) | Reading, not videos; phone away 50 min before sleep |
| **Harris et al. (2015)** abstract | R, B, 85 athletes, no media after 22:00 | 4 weeks | Reaction time, accuracy | No improvement of sleep, tests or mood | Good sleepers |
| **Alaya et al. (2026)** full text | R, B, 30 students with nomophobia, 2-h restriction before bed against the same built up in steps plus education and relaxation | 2 weeks | 5-min reaction test, choice reaction | Restriction alone: no significant change. Multi-part program: better in the afternoon | No untreated group; 15 per group |
| **Chinoy et al. (2018)** results | R order, W, 9 adults, 5 evenings with tablet or print | Next morning | None in these results; **rated** sleepiness | Sleepier after the tablet (p < 0.001) | Self-report, light and later bedtime |
| **Chang et al. (2014)** abstract | W, e-reader or book | Next morning | "Alertness" | Lower after the e-reader | As above |
| **Castelo et al. (2025)** full text | R, B, 467 enrolled, about 244 with tests | 2 weeks | Sustained attention d′ | Contrast +0.20 d′ (0.03 to 0.37); interaction p 0.016 | 25.5% complied; assignment effect. Pairs of single tests; people wanted to cut down |

**What this changes**
1. Direct next-day evidence is no longer empty. There is one study, on a selected group, without an accessible size. v0.1 missed it, although it had a query on daily smartphone use.
2. Where the randomized contrast is visible, tested 2-back and reaction time mostly did **not** change after bedtime restriction. Sleep and how people feel changed more.
3. A result inside one group is not a contrast. Two of the abstracts read stronger than their own tables.

**Individual variation of the effect** [U]. Two tests per person cannot separate different effects from test error. Castelo et al. found no moderator of the attention effect. No study found gives the SD of individual effects on a tested score.

**Do short tests on a phone show anything in daily life?** [L] Yes for strong states and for differences between people: 3-minute reaction tests react to 35 to 38 h without sleep (Grant et al. 2017, 16 people; Brunet et al. 2017). For ordinary days the effects are small or absent (v0.1 §2 D; in 260 adults a worse mood went
with slightly worse scores, Kircher et al. 2026).

**Publication status.** Crossref lists no correction or retraction for any DOI in this table and PubMed links none (2026-12-22). That is a check of two registers and not a proof.

## 3. Search, in short

- Topics: short video or phone restriction and next-day tests; evening media and next-day vigilance; within-person phone interventions; exposure reduction and working memory; individual differences in response; validity and reliability of short phone tests.
- Many narrow queries had no hit, among them short video × bedtime × next day, and phone × evening × next-morning vigilance × crossover.
- **Not reachable from here:** the full text of Tu et al. (publisher site blocked) and the methods of Basner & Dinges. **The most useful single step for this question is somebody with library access reading Tu et al.** It needs: order, practice, means and SDs per night, correlation or standard error of the contrast.

## 4. Decision and re-opening

The owner has accepted that the 120-day individual experiment leaves the active roadmap (review S8 §6). **I found nothing that contradicts this.** Reasons in order of weight:
1. The smallest effect with 80% power is larger than, or at the edge of, everything reported for much stronger interventions [L][M].
2. If the effect is about 0.4, three of four people who have it would see no direction after four months.
3. Doubling or even perfecting the test does not repair that (0.78 → about 0.60 to 0.66, scenario) [P].

**Conditions for a new calculation**

| # | Condition of the review | More precise version proposed |
|---|---|---|
| 1 | Credible direct evidence of a large next-day effect | Randomized order, tested cognition, effect in SDs **within** a person, practice handled. Estimate ≥ 0.50 with a lower limit clearly above 0 |
| 2 | A subgroup that can be named in advance | Named before the outcome data are seen, and confirmed in a second sample |
| 3 | Better measurement or design | Reliability data that bring the needed effect of a named design below the effect shown under 1 |
| 4 | Another product question | For example an average over many people. Needs ethics, consent and an owner decision |

**0.50 SD justifies a new calculation, not a new start of the same design:** 120 days would still state the direction in 35% of the cases; 80% needs 292 days at level 0.01 [M][P]. 0.50 is a judgment, no derived limit.

## 5. Weak points

- The most relevant study is known from its abstract only.
- The contrast of Castelo et al. is computed from rounded means, t values and complete cases. The original data could give another interval.
- Unit conversions mix samples and tasks and rest on unverifiable correlations.
- Absence of hits in narrow PubMed queries is weak evidence of absence.

## References

Tu, He, Wang, Wang, Tian & Tang (2023), 10.1016/j.psychres.2023.115371. He, Tu, Xiao, Su & Tang (2020), 10.1371/journal.pone.0228756. Hartmann et al. (2019), 10.1371/journal.pone.0224893. Höhn et al. (2024), 10.1093/braincomms/fcae173. Harris et al. (2015), 10.1016/j.sleh.2015.09.011.
Alaya et al. (2026), 10.3390/life16020212. Chinoy, Duffy & Czeisler (2018), 10.14814/phy2.13692. Chang, Aeschbach, Duffy & Czeisler (2014), 10.1073/pnas.1418490112. Castelo et al. (2025), 10.1093/pnasnexus/pgaf017. Grant et al. (2017), 10.3758/s13428-016-0763-8. Brunet et al. (2017), 10.3758/s13428-016-0802-5.
Kircher et al. (2026), 10.1016/j.socscimed.2026.119776. Bibliographic data: `crossref_2026-12-22_s9.tsv`; the remaining ones as in v0.1.
