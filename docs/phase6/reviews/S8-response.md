# Response to independent review S8 (Phase 6, session 9)

- **Review:** `docs/phase6/reviews/S8-review.md`, on commit `e70c45d4577cb84a3a556baae578301600b09bac`.
- **Scope kept:** review §11. Paper, exact enumeration and integration only. **No simulation, no seed, no change under `src/` or `tests/`,** no new estimator, no user data opened.
- One thing to disclose: I read the Phase 5 finding on device timing (`S4A_FINDING_RT_TIMING.md`). It contains counts from the owner's own phone export, published in the repository by an earlier authorised session. I did not open or request the export.

## 1. Verification

**Every figure of the review I could recompute agrees** (`corrections_s9.out`): the four conversions of d_z 0.23; ten crossing probabilities (two methods); the 17-observation example (46/512, 1152/32768, 0.0625); five quantiles of d′ differences; 0.0084%; the 41.4%; the five planning probabilities.
Not verifiable from here: the averages of 7 and 10 test bouts in Basner & Dinges (2011). Only the abstract is accessible to me. The mathematical point holds without it.

## 2. Point by point

| Review | Answer | Class | Where |
|---|---|---|---|
| D1 paired effect sizes | **Right.** "Lower value" withdrawn; no bound can be derived. **I add:** I had converted the before-after change instead of the randomized contrast. That is 0.42 (0.07 to 0.78) under the same conditions, so "not plausible" becomes "not shown, not excluded" | Confirmed defect, mine | `STATISTICAL_CORRECTIONS_S9.md` §1, `09` v0.2 §1 |
| D2 sleep loss | **Right.** Withdrawn without replacement | Confirmed defect, mine | §2 there |
| D3 size bound | **Right.** Restated as a limit theorem with a proof that is uniform in the ratio and the largest increment. A finite-sample version exists and is useless at our sizes. The example is kept as an assertion | Methodological weakness, mine | §3 there |
| D3 extremality | "Worst case" is justified **in the limit class** (proof there) and nowhere else. One column in S8 was mislabelled | Partly defended | §3 there |
| D3 exponential test | All qualifications accepted. Not developed | No substantive disagreement | §3 there |
| D4 d′ differences | **Right.** All 18 rows recomputed, three quantities named separately, finite changes instead of a local slope | Confirmed defect, mine | §4 there |
| D5 MDC95 | **Right.** | Confirmed defect, mine | §5 there |
| D6 state variance | **Right.** Renamed. **I add:** the subtraction itself is biased for d′ by a factor of 1.16 to 2.84 in the daily forms; the count model replaces it | Confirmed defect, mine | §6 there, `10` §4 |
| §5 literature | Tu et al. read as abstract; effect size not accessible. He, Hartmann, Höhn read in full. Six further studies. Search and gaps reported; no systematic review | Missed by me | `09` v0.2 §2, §3 |
| §6 strategy | Figures confirmed as one planning scenario. No scenario found that changes the decision. Reopening conditions made more precise | No substantive disagreement | `09` v0.2 §4 |
| §7 domains | Four tables, 17 aspects each, literature and MindIndex kept apart | – | `08` v0.2 §4 |
| §8 protocol | All 18 elements; no universal threshold | – | `10` |
| §9 A to E | Done, in three documents instead of five | – | `11`, `12`, `13` |
| §10 conclusion | Justified in substance; too weak in one place, too strong in another; new text proposed | Optional improvement | `12` §10 |

## 3. Found in this session and in no earlier review

1. **The reaction score ignores missed signals.** A session with 6 of 15 signals missed can be valid with the usual score and no lapse. *Methodological weakness of the product* [F][D]. `08` v0.2 §3.
2. **The timing finding of Phase 5 comes before everything in this track.** On the only phone tested, all four reaction sessions were invalid and 46% of the trials flagged. My documents since session 6 said only "timing protocol open". *Methodological weakness, mine.*
3. **One wording, two rules.** "Below your usual" on the result screen refers to one task (16 to 18% of ordinary days); on Today and Week to the mean of four (2 to 16%, depending on an unknown correlation). I had given the 16% for "the app's label". *Confirmed defect, mine.* The caption "10 points is one typical swing" is right only if all four tasks move together completely (5.0 points if independent). *Confirmed defect of the app text*, asked for removal in the Phase 4 audit already.
4. **Improvement near the ceiling cannot be seen:** a gain of a whole d′ unit is noticed in 4 to 5% of the pairs.
5. **A weekly mean with an interval that assumes independent days** misfires in 26% instead of 5% of the weeks in a plausible example. No interval is proposed.

## 4. Critique of review S8

1. **The amount of paper.** *Unnecessary complexity.* The review asks for about nine documents and says at the same time that the number of documents is no aim. A claim matrix, an architecture and an integration proposal share most of their content. I merged them. For the next session I suggest no new document at all, only corrections of these.
2. **It treats measurement as a paper question and misses the blocker.** *Methodological weakness.* §7 lists "device and rendering latency" as one of 17 aspects. For reaction time it is not one aspect among others: without a camera measurement the other sixteen cannot be answered for this task. The finding was in the Phase 5 branch and neither of us connected it.
3. **"A credible effect of 0.50 SD may justify reconsideration" has no derivation.** *Unsupported assumption.* In the review's own table 0.50 gives 35%. I read it as a reason for a new calculation, not for a restart.
4. **D6 stops one step early.** *Methodological weakness.* It corrects the name of the difference and accepts the subtraction. The subtracted term is itself biased upwards.
5. **D1 accepts the wrong contrast.** *Methodological weakness.* It names "distinguish pre-post from randomized contrasts" as a task without saying that the numbers in its own table (0.23) come from the pre-post side.
6. **"Avoid claiming a universal worst case unless extremality has been established."** *Legitimate disagreement, small.* It can be established in the limit, and then the word is right there.
7. **He et al. (2020)** is listed as evidence on working memory. *Unsupported assumption.* Its group × time tests show no effect on the 2-back and one nominal result in six.
8. **"Practice-adjusted descriptions where justified".** *Ambiguous requirement.* No criterion for "justified" is given. I found none that could be met before the reliability study and propose none.

No substantive disagreement on D2, D4, D5, the verdict and the boundaries.

## 5. Self-critique

1. *Confirmed defects:* D1, D2, D4, D5, D6 were formulas or labels used outside their assumptions. I had checked the arithmetic and not the question it answers. Tests did not find them; a reader did.
2. *Confirmed defect:* the biased subtraction was my own proposal in session 8, called "main questions, enough with one session a day".
3. *Methodological weakness:* my search missed Tu et al. (2023), the closest study, although I had a query on daily smartphone use.
4. *Unsupported assumption:* "not plausible" in session 8. The recommendation was right for a weaker reason than I gave.
5. *Methodological weakness:* I worked on inference for eight sessions while the only device check on record said that reaction times are not usable on that phone.
6. *Unnecessary complexity:* sessions 6 to 8 refined a test for a design that a unit check of the needed effect would have closed earlier.
7. *Open:* many cells of `08` §4 are judgments. The Turkish example texts have not been read by an independent native reader.

## 6. Decisions

**Taken by the owner** (review §6, relayed): the 120-day individual experiment leaves active development; the paper-only stage is authorised.

**Open, with the owner:**

| Decision | My recommendation |
|---|---|
| Lift the deferral of the timing measurement (D-065) when a second phone is available | Yes, first of all |
| Correct the caption "10 points" and "usual range" | Yes, small copy change, separate approval |
| Is a reliability study wanted at all, or is description enough? | Description as the working assumption; study only if level 4 statements are wanted |
| What a missed signal counts | Show the number now; decide the score after the timing measurement |
| Composite index | Remove it from Today and Week or keep it as experimental without a label |

Phase 5 and Phase 6 stay open. Nothing in this session closes a gate.
