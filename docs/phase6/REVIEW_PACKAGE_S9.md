# Independent review package, session 9

**For:** an independent reviewer. **Verify, do not trust.** Paper work only: nothing here is a validation, nothing is frozen, no phase is closed.

## 1. Commits

| Commit | Content |
|---|---|
| `e70c45d` | Reviewed state (session 8) |
| `233f0cd` | Review S8 recorded verbatim, files claimed |
| `0656955` | All documents and calculations of session 9 |
| next commit on the branch | This package and the tracking files |

Branch `claude/sleepy-dijkstra-63zq4h`. The Phase 5 branch `claude/phase5-w1` (tip `294d84a`) was read and not changed.

## 2. What was done

| Document | Content | Size limit kept by |
|---|---|---|
| `STATISTICAL_CORRECTIONS_S9.md` | D1 to D6, proof of the size bound | – |
| `09_EFFECT_PLAUSIBILITY_v0.2.md` | Literature, planning table, reopening conditions | Replaces v0.1 |
| `08_TASK_MEASUREMENT_v0.2.md` | Precision, evidence for four tasks, labels of the app | Replaces v0.1 |
| `10_FIRST_DATA_PROTOCOL_v0.1.md` | Analysis protocol, draft | Replaces three older lists |
| `11_LIMITATIONS_AND_NEGATIVE_FINDINGS.md` | Consolidated account | – |
| `12_REPORTING_AND_CLAIMS.md` | Architecture, claim matrix, wording, conclusion | Two deliverables in one |
| `13_INTEGRATION_AND_ROADMAP.md` | Proposal and order of work | Two deliverables in one |

**Read first:** `reviews/S8-response.md`, then `08` §3 to §5, `12` §3 and §8, `10` §6 and §7.

## 3. Response to all findings

`reviews/S8-response.md` §2. All six defects accepted; one part of D3 defended (extremality in the limit).

## 4. Reproduced calculations

| Figure of the review | Result here | Section of `corrections_s9.out` |
|---|---|---|
| d_z 0.23 → 0.325 / 0.282 / 0.230 / 0.145 | Same | A |
| Ten crossing probabilities | Same to four digits, second method | C |
| 46/512, 1152/32768, 0.0625, V = 6 | Exactly the same | C |
| Five 95% quantiles of d′ differences; 0.0084% | Same | D |
| Factor 1.414 | Same; the old limit is exceeded in 0.56% instead of 5% | G |
| 4 to 5%, 12.9%, 28.8%, 35.0%, 80% | Same: 4.5% for the first | B |

## 5. Corrections and consequences

| Correction | What it changes |
|---|---|
| √2 · d_z is no bound; randomized contrast 0.42 (0.07 to 0.78), conditional | "Not plausible" → "not shown and not excluded". The decision stays, on precision |
| Sleep loss in SDs withdrawn | No comparison with sleep loss in numbers any more |
| Bound valid in the limit only | No finite-sample guarantee for weak nulls at 90 to 120 days |
| Observed quantiles instead of d′ "MDC" | Limits smaller (1.3 to 1.6 instead of 1.7 to 2.4), chance to notice real changes low |
| MDC95 = 1.96 · SD of differences | Limits 29% lower than written |
| Residual variance, count model | "One session a day is enough" withdrawn |

## 6. New defects found here

| # | Finding | Class | Where |
|---|---|---|---|
| 1 | The reaction score and the lapse count ignore missed signals | Weakness of the product, not changed | `08` v0.2 §3 |
| 2 | Phase 6 did not take up the timing finding of Phase 5: no valid reaction session on the only phone tested | Mine | `08` v0.2 §3, `13` §7 |
| 3 | Sampling variance of d′ estimated from the same session is 1.16 to 2.84 times too large | Mine | `STATISTICAL_CORRECTIONS_S9.md` §6 |
| 4 | "Below your usual" follows two different rules; "10 points" is right only with complete correlation of the tasks | Product text; my S8 figure was too general | `08` v0.2 §5 |
| 5 | A weekly interval that assumes independent days misfires in 26% of the weeks (example) | Prevented | `12` §4 |

## 7. Literature with identifiers

| Source | DOI | Read | Used for |
|---|---|---|---|
| Tu et al. 2023 | 10.1016/j.psychres.2023.115371 | Abstract | Next-day 2-back family; no size |
| He et al. 2020 | 10.1371/journal.pone.0228756 | Full text | Group × time: none on 2-back |
| Hartmann et al. 2019 | 10.1371/journal.pone.0224893 | Full text | Difference existed before sleep |
| Höhn et al. 2024 | 10.1093/braincomms/fcae173 | Full text | Consolidation unchanged |
| Alaya et al. 2026 | 10.3390/life16020212 | Full text | Restriction alone: no change |
| Harris et al. 2015 | 10.1016/j.sleh.2015.09.011 | Abstract | No improvement |
| Chinoy et al. 2018 | 10.14814/phy2.13692 | Results | Rated sleepiness |
| Chang et al. 2014 | 10.1073/pnas.1418490112 | Abstract | Morning alertness |
| Castelo et al. 2025 | 10.1093/pnasnexus/pgaf017 | Full text | Randomized contrast |
| Basner & Dinges 2011 | 10.1093/sleep/34.5.581 | Abstract | Choice of measures |
| Passell et al. 2021 | 10.3758/s13428-021-01597-3 | As in S8 | Device differences |
| Hedge et al. 2018 | 10.3758/s13428-017-0935-1 | Results | Between is not within |
| Jaeggi et al. 2010 | 10.1080/09658211003702171 | Abstract | n-back |
| Nicosia et al. 2023 | 10.1017/s135561772200042x | Results | Averages over a week |
| Daniëls et al. 2020 | 10.1016/j.invent.2019.100300 | Abstract and one table | Symbol test in daily life |
| Grant 2017, Brunet 2017 | 10.3758/s13428-016-0763-8, …-0802-5 | Abstracts | Short reaction tests |
| Kircher et al. 2026 | 10.1016/j.socscimed.2026.119776 | Abstract | Mood and scores |

Crossref records with corrections and retractions: `crossref_2026-12-22_s9.tsv`, none listed. No systematic review; search and gaps: `09` v0.2 §3.

## 8. Measurement specification: where the 18 elements are

| Element of review §8 | `10` | Element | `10` |
|---|---|---|---|
| 1 construct | §2 | 10 device, system, timing | §4, §7 A1 and A6 |
| 2 trial exclusions, 3 sessions, 4 minimum | §3 | 11 missing | §4, A7 |
| 5 score uncertainty | §4, `08` v0.2 §2 | 12 variance parts | §4, §8 |
| 6 within session | §4 | 13 reliability of change | §6 |
| 7 repeated sessions | §4 | 14 real change and artefact | §6 |
| 8 practice | §4 | 15, 16 interpreting, withholding | §6 |
| 9 dependence | §4 | 17 size, 18 not identified | §8, §9 |

Aspects of review §7: `08` v0.2 §4, 17 per task (within-person reliability and reliability of change share a row).

## 9 to 11. Architecture, matrix, roadmap

- **Architecture** `12` §1 to §6: six levels; today only 1 to 3. Main simplification: **rank among the reference days** instead of bands on a scale.
- **Matrix** `12` §8 and §9: 13 statements; 8 allowed as descriptions, 2 conditional, 3 excluded; English and Turkish wording.
- **Integration and roadmap** `13`: nothing from the inference work goes into the app. First step: the timing measurement (no participants).

## 12. Uncertainties

- Every psychometric property of MindIndex in people: session error, daily variation, practice, change, validity.
- Whether recorded reaction times are right on any phone.
- Correlation of the four tasks within a person, persistence of daily levels, frequency of missed signals.
- Size of any next-day effect of short videos.
- Many cells of `08` §4 and all effort figures of `13` are judgments.
- Text sources marked "abstract" were not checked in their methods.

## 13 and 14. Critique of the review, self-critique

`reviews/S8-response.md` §4 (eight classified points; no substantive disagreement on D2, D4, D5, verdict, boundaries) and §5 (seven points).

## 15. Questions

1. Is the proof in `STATISTICAL_CORRECTIONS_S9.md` §3 correct, in particular the step from clock concentration to the crossing probability and the use of Berry–Esseen for the redraw critical value?
2. Is the rank among reference days a better level 2 than bands? Which misreading or statistical problem do I miss, for example with a frozen reference and slow drift?
3. Is a count model with random effects per day the right replacement for the variance subtraction with only 12 no-go trials and 8 targets a day? Would it be identifiable at all?
4. Should a missed signal count as slowest (rank-based median) or as 0 in the mean of 1/RT? Is there a better established rule?
5. Do you agree that the timing measurement comes before every other step, and that a study without the reaction task would be an acceptable fallback?
6. Is the new text of the conclusion (`12` §10) justified, too strong or too weak?
7. Can you access Tu et al. (2023)? Order of conditions, means and SDs per night, and the standard error of the contrast are needed.
8. Which of the documents of this session is unnecessary?

## 16. Reproduce

```bash
cd docs/validation/phase6-calcs
python3 corrections_s9.py | diff - corrections_s9.out    # under a minute; NumPy only; no seed
cd ../../.. && npm run check
```

## 17. Boundaries

No simulation, no development or confirmation seed, no Check 10 or 12, no target run, pilot, grid or freeze. No change under `src/` or `tests/`. No person asked, recruited or measured. No user export opened. No merge. Phase 5 and Phase 6 stay open. Recommendations are marked as such; the owner's decisions are listed in D-P6-09.
