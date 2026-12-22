# Phase 6: is the effect we would need plausible? (v0.1)

> **Superseded on 2026-12-22 (session 9) by `09_EFFECT_PLAUSIBILITY_v0.2.md`; corrections in `STATISTICAL_CORRECTIONS_S9.md`.** The text below is unchanged and kept as a record. It contains known errors (√2 conversion as a lower value, sleep loss in SDs of one session, "no study found").

**Status.** Session 8, 2026-12-22, after review S7 §11 C. Literature assessment and calculation. **Not a systematic review:** 39 PubMed queries and four web searches on one day, by one agent, without a second screener. Studies can be missing.
Labels: [L] source, [M] calculation (`measurement_s8.out` E to G), [J] judgment, [U] unknown.

## 1. Answer

**No. An effect of the size that the personal experiment needs is not plausible on present evidence** [J].

| | SDs of one daily score |
|---|---|
| Needed for 80% power in 120 days, level 0.05 / 0.01 | **0.63 / 0.78** |
| Strongest related result found: **two weeks without any mobile internet**, sustained attention [L][M] | **about 0.33** (0.46 if people differ strongly) |
| One day without short videos, measured the next day | No study found [U]. Probably below the row above [J] |

- At an effect of 0.33, 120 days give a chance of 0.13 to state the direction (level 0.01). 80% would take 437 days (level 0.05) or 670 days (0.01), with a test on three of four days.
- The intervention in that study was far stronger than ours: all mobile internet for 14 days, screen time down from 314 to 161 minutes a day.

## 2. What the studies measured

**A. Weeks of reduction, randomized**

| Study | Design | Tested cognition | Result |
|---|---|---|---|
| Castelo et al. (2025) | 467 people, all mobile internet blocked for 2 weeks; the waiting group was treated afterwards | Sustained attention, d′ of a 'gradual onset' task | d_z **0.24** (T1 to T2), none in the waiting group; pooled 0.23; people who complied 0.26. Only 25.5% complied. 59% improved against 46% in the waiting group (p = 0.062) |
| van Wezel et al. (2021) | 76 students, 7 days, 50% against 10% less social media | Two sustained-attention tasks | **No effect** (interaction p 0.998, 0.654, 0.073). The control group cut down as well, so the contrast failed. Participants **felt** more attentive, their tests did not change |

**B. Minutes of watching, then a test at once**

| Study | Design | Result |
|---|---|---|
| Luo et al. (2025), "Swiping Disrupts Switching" | 72 students, 30 min of short videos, documentary or nothing | Less benefit from preparation time in task switching. Overall switching: no difference in speed (p = 0.29), accuracy p = 0.075 |
| Barton & Smyth (2025) | 45 people, three groups | Worse prospective memory after free swiping, better after limited swiping |
| Chiossi et al. (2023) | 60 people | Worse prospective memory after TikTok, not after Twitter or YouTube [search summary only] |

None of these tasks is in MindIndex. All are effects within minutes, not on the next day. Samples per group are 15 to 24.

**C. Habit, differences between people**

| Study | Result |
|---|---|
| Nguyen et al. (2025), 71 studies, 98,299 people | Heavier use goes with poorer cognition (r = −0.34), attention −0.38, inhibitory control −0.41 [abstract] |
| "The Cost to Scroll" (2026, preprint), 395 people with use **read from the device** | Sustained attention: **no** association. Episodic memory: β = −0.15. The study could detect r = 0.14 |

- These are differences **between** people. They say nothing about what one day does to one person. People who find it hard to concentrate may also watch more.
- The gap between −0.38 and "no association" may come from how use and attention were measured. Which of the 71 studies used tests and which questionnaires was not checked here [U].

**D. One person, one day to the next**

- **Short videos and next-day test performance: no study found.** This is exactly the claim of the product idea.
- For comparison, sleep. Older adults, 16 days: 30 minutes more awake at night went with 14 ms slower symbol search. That is **about 0.02 SD** of a single test (SD from another sample) [L][M]. Length of sleep: no association with any of the four tests (Buxton et al. 2026).
- Working memory of 203 adults in daily life: no reliable within-person effect of sleep quality, stress, affect, activity or mental strain (2026) [L].
- Children, 4 weeks: sleep quality and time in bed predicted morning working memory (Könen et al. 2015) [L, abstract]. So such effects can exist.
- A **whole night without sleep** gives about 2.2 to 2.7 SD on the best measures of a 10-minute reaction test, partial sleep loss 1.2 to 1.7 [L][M]. Effects of the size we need are known from sleep loss, not from media.

## 3. How the units were converted

- MindIndex plans in SDs of one daily score **within** a person. Published d values mostly use SDs **between** people or of before-after differences. They cannot be compared directly.
- Before-after with one test each: the difference has the SD √2 × session SD if everybody reacts alike. So effect / session SD = √2 × d_z. **If people react differently this is a lower value.** With half of the variance from such differences it is 2 × d_z = 0.46.
- Even 0.46 gives a chance of 0.29 in 120 days at level 0.01.
- The task of Castelo et al. is not ours, and its session SD contains its own test error. ±50% would not change the conclusion.

## 4. What would change the conclusion

1. A study with tested cognition in which one day of less short video changes the next day by half a within-person SD or more.
2. A subgroup with very large effects. Then the design would have to find the subgroup first. Nothing found points to one: in Castelo et al. no moderator of the effect on attention was found.
3. Another outcome. **How people feel** changed more (well-being d_z 0.45, mental health 0.56). But whoever stops watching knows it, and van Wezel et al. show the trap: attention felt better without testing better.
4. **Another question:** the average effect over many people. For an average of 0.20 SD about 18 to 36 people × 60 days would do, for 0.10 SD 70 to 141 [M] (independent days, optimistic). That is research with people. It needs ethics, consent and an owner decision, and it
   answers "does it work on average", not "does it work for you". **Not proposed now.**

## 5. Consequences (proposals)

| # | Proposal | Label |
|---|---|---|
| 1 | **Stop, do not pause, the individual randomized experiment on short videos and next-day test scores.** Re-open only if point 1 or 2 of §4 is met | [J], for the reviewer and the owner |
| 2 | The "smallest effect that matters" is not needed for this decision. If it is small, 120 days cannot show it. If it is large, it is not plausible | [D] |
| 3 | The same holds, more strongly, for **passive** statements about short videos and next-day scores: less contrast, and confounding on top. The simulated β 0.20 to 0.40 (0.27 to 0.55 SD at r 0.8) are optimistic | [J] |
| 4 | Candidate for the answer to the research question of Phase 6: for one person and small next-day effects of daily habits, the strongest defensible statement is **a description with its uncertainty, and abstention from a direction** | [J], not a closure of the phase |
| 5 | Statistical methods built so far stay as research code and records. PRED, Check 10, Check 12 and the target run v0.3 are not continued | [J] |

## 6. Weak points

- One agent, one day, English sources, mostly abstracts and results sections. The search for "none found" in D is short.
- §1 rests on one trial with 25.5% compliance, and a before-after measure. The practice effect was absent in its control group, which supports the reading.
- "Weaker intervention, smaller effect" is a judgment. An effect right after watching could be larger than one after two weeks, and it could be gone by the next day.
- The unit conversion mixes samples and tasks.

## References

Castelo, Kushlev, Ward, Esterman & Reiner (2025), 10.1093/pnasnexus/pgaf017, results read. van Wezel, Abrahamse & Vanden Abeele (2021), 10.1016/j.abrep.2021.100365, results read. Luo et al. (2025), 10.3390/bs15081070, results read. Barton & Smyth (2025), 10.1080/09658211.2025.2521076, abstract.
Chiossi et al. (2023), 10.1145/3544548.3580778, search summary. Nguyen et al. (2025), 10.1037/bul0000498, abstract. "The Cost to Scroll" (2026), 10.64898/2026.10.07.757368, preprint, methods and abstract. Könen, Dirk & Schmiedek (2015), 10.1111/jcpp.12296, abstract.
Buxton et al. (2026), Basner & Dinges (2011), Sliwinski et al. (2018) and the working-memory study: see `08_TASK_MEASUREMENT_PRECISION.md`. Bibliographic data: `crossref_2026-12-22_s8.tsv`.
A thesis and a dose-response preprint that a web search mentioned (one without, one with an effect of short videos on attention) could not be read and are **not** used.
