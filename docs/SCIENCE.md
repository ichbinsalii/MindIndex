# MINDINDEX — Scientific Basis, Limits and Evidence Status

Status: working document, version 0.1. Not peer reviewed. No empirical validation of MINDINDEX itself has been performed.

MINDINDEX is a consumer wellness and self-tracking app. It is **not** a medical device and **not** a diagnostic tool. It records performance on short digital tasks and compares each person with their own earlier performance. This document states what the tasks are based on, what they are not, what can distort the numbers, and which statements are supported by literature versus which are engineering assumptions.

Reference numbers in square brackets (for example [4]) point to the References section at the end. Every reference was checked against a bibliographic database (Crossref) for authors, year, title, journal and DOI. Checking a citation confirms that the paper exists and what it is about. It does not mean this document reproduces the paper's findings. Where this document is not sure what a paper found, it says so or leaves the point as an open question.

---

## 1. Measurement rationale per task

All four tasks are original implementations. They are "inspired by" families of laboratory paradigms. They are not copies of, and not equivalent to, any published or commercial test.

### Task A — Simple visual reaction time

| Item | Description |
|---|---|
| Inspired by | Simple reaction-time and psychomotor vigilance paradigms. The portable simple visual RT task of Dinges and Powell [1] and the psychomotor vigilance test (PVT) as analysed by Basner and Dinges [2]. |
| What the app does | A visual stimulus appears after a randomized foreperiod of 1 to 4 s. The user taps. Taps before the stimulus are flagged as false starts. The session score uses the median RT of valid trials. |
| Why randomized foreperiods | A fixed or predictable delay lets the user anticipate the stimulus, which makes RT less informative. This is a design choice in the PVT family [1][2]. |
| Why the median | RT distributions are right-skewed and have occasional very long responses. The median is less affected by these than the mean. |
| Lapses | The PVT literature analyses lapses (very slow responses) as well as central RT [2]. The app records slow outliers but does not currently define a clinical lapse threshold. The exact threshold and the effect of shortening the task are open questions for the pilot. See [3] for work on PVTs shorter than 10 minutes. |
| Differences from the PVT | The standard PVT runs for a fixed duration, often longer than a consumer check-in, on controlled hardware with its own timing. MINDINDEX runs on arbitrary phones with a touchscreen and a JavaScript timer. Results are not interchangeable with PVT results. |

### Task B — Go/No-Go sustained attention

| Item | Description |
|---|---|
| Inspired by | Go/No-Go and continuous-performance-style tasks, including the Sustained Attention to Response Task (SART) of Robertson et al. [4]. |
| What the app does | A stream of stimuli, roughly 80% go and 20% no-go. Metrics: omission errors (missed go), commission errors (responded to no-go), RT variability, and d' (see section 1.5). |
| Why this design | Frequent go trials build a response habit, so a no-go trial tests withholding. RT variability is used as a sustained-attention indicator in this task family. |
| Differences from validated instruments | The stimuli, timing, trial count, and go/no-go ratio are product choices. They differ from the SART as published [4] and from commercial continuous performance tests. The app has no norms and no clinical cut-offs. |

### Task C — Letter 2-back working memory

| Item | Description |
|---|---|
| Inspired by | The n-back paradigm, originating with Kirchner [5]. Brain-imaging literature on n-back is meta-analysed by Owen et al. [6]. |
| What the app does | A sequence of letters. The user responds when the current letter matches the one two positions back. Metrics: hits, false alarms, d'. |
| Open validity question | Whether n-back scores reflect the same ability as other working-memory measures has been studied directly. Jaeggi et al. [7] examine its concurrent validity, and Wilhelm et al. [8] discuss how working memory capacity can be measured. This document does not assume that a 2-back score measures "working memory capacity" in the broad sense. It is "performance on this 2-back task". |
| Difficulty | Level is fixed at 2-back in v1. Scores from different n are never compared. |

### Task D — Symbol-digit matching (processing speed)

| Item | Description |
|---|---|
| Inspired by | The general symbol-digit substitution format. Jaeger [9] reviews the Digit Symbol Substitution Test and its use. |
| What the app does | Symbols are matched to digits using a mapping that is randomized per session. The main metric is correct responses per minute. |
| Original materials | Symbols and mappings are original to MINDINDEX. No proprietary test material is reproduced. |
| Difference | The score is correct matches per minute on a touchscreen with tap input. Published symbol-digit tests use paper or specific computer formats with their own norms. A MINDINDEX score does not map onto them. Because the task is multi-component (visual search, motor response, symbol learning), the score reflects more than "processing speed". |

### Task E (optional, future) — Verbal fluency by speech transcription

Not implemented in v1. If built, the same cautions apply, plus transcription error, accent, language and dialect effects. Speech data must never be used to infer neurological, psychiatric or personality traits. No validation claim is made.

### 1.5 Signal detection and robust scoring

- **d'.** Hit and false-alarm rates are combined into d', a measure of discrimination that separates sensitivity from response bias. Rates of exactly 0 or 1 make d' infinite, so a correction is needed. MINDINDEX uses the log-linear correction discussed by Hautus [10]. The effect of this choice on short sessions with few no-go or non-match trials should be checked in the pilot.
- **Median and MAD.** Median and scaled median absolute deviation are used for the personal baseline. The case for absolute deviation around the median over the standard deviation for outlier detection is made by Leys et al. [11]. Their paper concerns outlier detection. Its use here for baseline scaling is an engineering choice.

### 1.6 Scores and the composite

- Each domain metric is converted to a within-person robust z-score against the person's own reference baseline: median and scaled MAD over the first approximately 14 valid sessions after one or more familiarization sessions (see section 4).
- The composite index is a documented transformation in which 100 equals the person's own baseline and about 10 points correspond to one typical variation.
- **The 14-session window, the familiarization length and its extension rule, the composite scaling and the combination of domains are engineering assumptions.** No source cited here establishes them. They are configurable and will be revisited after pilot data (see RESEARCH_PROTOCOL.md).
- The composite is an arbitrary product scale. It is not brain health, intelligence, a diagnosis or a population percentile. Whether combining the four tasks into one number is defensible is unresolved. Domain results stay visible on their own. **Since D-067 the app does not display the composite.** Each task is shown in its own unit.

---

## 2. Inspired by versus validated clinical instruments

| Question | Answer |
|---|---|
| Are the tasks the same as published tests? | No. They are original implementations of general paradigms. |
| Are there population norms? | No. By design, scores are relative to the user's own baseline only. |
| Are they validated for any clinical use? | No. |
| Reliability known? | Not yet. Test-retest reliability, split-half reliability and the minimum number of trials are to be established (RESEARCH_PROTOCOL.md). |
| Sensitivity to any condition, drug or intervention? | Not established. Papers on related paradigms do not transfer automatically to these implementations, devices or durations. |
| Can a score indicate a disorder? | No. It must never be presented that way. |

---

## 3. Known confounders

A change in score can come from many things other than a change in the underlying ability. The app cannot separate them from a single number.

| Confounder | Direction of concern | Handling today |
|---|---|---|
| Sleep loss or restricted sleep | Sleep loss affects attention, vigilance and other measures. Lim and Dinges [12] meta-analyse short-term total sleep deprivation across cognitive variables. Van Dongen et al. [13] study chronic sleep restriction and total sleep deprivation with neurobehavioral outcomes including PVT performance. | Sleep is logged separately and used only for exploratory associations. It never modifies a score. |
| Time of day | Performance may vary across the day. The size of this in this app's tasks is unknown. | Time of day is recorded. Baseline period evaluates time-of-day differences (planned). |
| Caffeine and other substances | May shift speed and alertness. | Logged by the user, optional. Not used to adjust scores. |
| Device and OS | Touch latency and display refresh differ (section 5). | Device and OS recorded. Device change flagged. |
| Posture, one-handed versus two-handed use, surface | Changes motor time. | Instructions recommend consistent posture. Not measured. |
| Distraction, noise, interruption | Adds lapses. | Backgrounding invalidates the session. Other distraction is not detected. |
| Motivation and effort | Strong effect in self-administered tasks. | Not measurable by the app. Stated as a limitation. |
| Practice | Scores improve with repetition (section 4). | See section 4. |
| Screen refresh rate and frame timing | Quantizes display onset. | Frame-interval monitoring. |
| Mood, stress, illness, medication | Unknown effect. | Not inferred. Optional self-report only. |
| Self-report error | Sleep, caffeine and screen-time entries are estimates. | Labelled "self-reported" everywhere. |

---

## 4. Practice effects

Repeating a cognitive test often improves scores because of familiarity, not because the underlying ability changed. Goldberg et al. [14] discuss practice effects from serial cognitive assessment, and Bartels et al. [15] studied frequent repetitive testing in healthy adults. This document uses these sources to support the general point that practice effects exist and must be considered in repeated testing. It does not claim specific effect sizes for MINDINDEX tasks.

How the product handles them:

1. At least one **familiarization session** is excluded from the baseline (assumption: how many are needed is unknown).
2. The reference baseline is built from the first approximately 14 valid sessions. If scores are still improving across that window (a robust Theil–Sen trend of at least one usual day-to-day spread), the earliest session is treated as familiarization and the window moves forward, up to 6 familiarization sessions in total. If the trend persists past that cap, the app says so. Values are never adjusted; only which sessions form the reference changes (SCORING_SPEC §6.1). The trend threshold and the cap are assumptions.
3. Randomized stimulus sequences and symbol mappings reduce memorization of specific items. They do not remove learning of the task itself.
4. Baselines are versioned and are not silently updated. Recalibration is explicit and visible.
5. No numeric "practice correction" is applied. Any such correction would be speculative until supported by evidence.
6. Task versions are tracked. A change in task difficulty or parameters starts a new version and baseline.

Open question: how many sessions until learning curves flatten for each task, and whether a long break reintroduces practice effects. To be measured in the pilot.

---

## 5. Device-related bias

The tasks are timed in JavaScript with `performance.now()` plus frame-interval monitoring on phones.

- Pronk et al. [16] examined how accurately web applications time stimuli and register response times on commodity touchscreen and keyboard devices. Their abstract reports that RTs were consistently overestimated, that stimulus presentation was less accurate in uncontrolled circumstances especially for brief durations, and that differences in RT overestimation between devices may affect individual-difference measurement, with absolute RTs more affected than relative RTs (differences between conditions).
- Bridges et al. [17] compare timing across several experiment-building tools in lab and online settings. The measured results are in that paper. Their relevance here is that tool, device and browser choice all matter.
- Deber et al. [18] describe a tool for measuring touchscreen latency, which exists because touchscreen latency is a recognized measurement issue.

Implications for MINDINDEX (assumptions, not findings about this app):

- A constant device offset is mostly absorbed when scores are relative to the same device's baseline. It is not absorbed if the user changes phone, OS, case, screen protector, refresh rate or power mode. Device changes must trigger a "device changed" state and, if needed, recalibration.
- Absolute RT must never be compared across users or presented as a precise value.
- Small day-to-day differences may be below the timing noise of the device. Uncertainty states exist for this reason.
- The app's own timing error is currently **unmeasured**. A hardware measurement (for example a high-speed camera or a latency tool such as that in [18]) across a range of devices is required before any statement about millisecond accuracy.

---

## 6. Lifestyle associations

- Lifestyle variables (sleep, short-form video, screen time, stress, caffeine, mental fatigue, activity) are self-reported or optionally imported and are clearly separate from measured task performance. They never change a score.
- Method: within-person Spearman rank correlations on detrended daily series, with Benjamini-Hochberg false-discovery-rate correction [19] across the set of tested pairs. Within-person, repeated-measure designs of this kind are common in ecological momentary assessment research (Shiffman et al. [20]).
- Limits that must be shown to the user: associations are not causes. Reverse direction (poor performance leading to different behavior) and shared third causes are possible. Daily series are short. Missing days are gaps, not interpolated. Self-report is imperfect. Detrending choices affect results. The FDR procedure controls false discoveries only for the family of tests defined, so the family must be fixed in advance and documented.
- Exploratory by design: no hypothesis is pre-registered for an individual user.

### 6.1 Short-form video and attention: evidence is mixed

The app asks about short-form video because users ask about it, not because the app can show that it affects attention.

- Ophir, Nass and Wagner [21] reported differences in cognitive control between heavy and light media multitaskers. That is media multitasking, which is a different exposure from short-form video.
- Wiradhany and Nieuwenstein [22] report two replication studies and a meta-analysis of that work.
- Parry and le Roux [23] synthesized 118 assessments in a meta-analysis a decade later. Their abstract states that the pooled association was small, was moderated by measurement approach and outcome, and concludes that, ten years on, we are no closer to understanding cognitive control in media multitaskers.
- Nguyen et al. [24] published a systematic review and meta-analysis of cognitive and mental-health correlates of short-form video use. This document does not summarize its findings. Anyone who writes product text about short-form video should read it in full first.

Position: the literature is mixed and mostly correlational. The product must not say that short-form video harms attention, memory or the brain. It may show the user their own association, with its limitations.

---

## 7. Validation requirements before any claim

No performance, reliability or validity claim may be made until the following exist and have been reviewed. The design is in RESEARCH_PROTOCOL.md.

1. Test-retest reliability for each metric at the planned session length.
2. Practice-effect curves, used to set or revise calibration length.
3. Timing characterization across a representative set of devices.
4. Convergent and discriminant validity against appropriate established instruments, in an approved study.
5. Within-person variability under normal conditions (the "typical variation" that defines a 10-point composite step).
6. Usability, completion rate and burden.
7. Sensitivity to a known manipulation (for example, sleep restriction) in a controlled study, if any sensitivity claim is ever wanted.
8. Independent review by a qualified researcher.

Simulated data is used only for software testing. It says nothing about validity. Simulation results must never be cited as evidence.

Commercial claims must stay within what the evidence supports. Today that is: "records your performance on short tasks and shows how it compares with your own earlier results."

---

## 8. Consumer wellness versus clinical assessment

| Aspect | Consumer wellness (MINDINDEX) | Clinical assessment |
|---|---|---|
| Purpose | Self-awareness, personal trends | Diagnosis, monitoring of a condition, treatment decisions |
| Reference | The user's own baseline | Normative data, validated cut-offs |
| Administration | Self-administered, uncontrolled setting and device | Standardized, usually supervised |
| Validation | None yet | Reliability, validity, norms required |
| Regulation | Not a medical device (intended use must remain wellness; legal confirmation needed) | Regulated depending on jurisdiction |
| Who interprets | The user, with cautious plain language | A qualified clinician |

Product copy, store listings, marketing and AI output must all keep the wellness intended use. Whether the product falls outside medical-device regulation depends on intended use and claims and needs professional regulatory review. It is not asserted here.

Users who are worried about their memory, attention, mood or health should be told to speak to a qualified health professional. The app does not interpret low scores as a sign of illness.

---

## 9. Claims the product must never make

The product, its store listing, website, notifications, support text and AI-generated text must never say or imply that MINDINDEX:

1. Diagnoses, screens for, detects or rules out any condition, including dementia, ADHD, depression, concussion, or any neurological or psychiatric disorder.
2. Measures brain health, brain age, brain damage, or "brain fitness".
3. Measures intelligence or IQ, or ranks people.
4. Compares the user with other people or with population norms.
5. Gives a percentile.
6. Shows that short-form video, screen time, caffeine or anything else caused a change in performance. No causal verbs ("damaged", "caused", "because of").
7. Shows that sleep loss or any habit lowered the score. Lifestyle data does not alter scores.
8. Measures reaction time with clinical or millisecond-level accuracy.
9. Improves memory, attention or cognition (training claims), or treats anything.
10. Is "scientifically proven", "clinically validated", "validated", or "accurate".
11. Predicts future health, performance, job suitability, academic ability, or risk.
12. Is suitable for use by employers, schools, insurers, banks or governments for any evaluation.
13. Has regulatory clearance or exemption, or is compliant with any law or standard, unless confirmed by professional review.
14. Gives a precise confidence level when no formal method supports it.
15. Is a substitute for medical advice.

---

## 10. Status of evidence

"Literature-supported" here means the general concept is described in the cited source. It does not mean the MINDINDEX implementation is validated.

| Element | Status | Basis |
|---|---|---|
| Simple RT and PVT-type tasks are used to study vigilance and sleep loss | Literature-supported (general paradigm) | [1][2][12][13] |
| Shorter PVTs can be assessed for validity | Literature exists; MINDINDEX duration not assessed | [3] |
| Go/No-Go and SART-type tasks measure sustained attention and response inhibition | Literature-supported (general paradigm); this implementation not validated | [4] |
| 2-back as a working-memory paradigm | Literature-supported (paradigm); validity relative to other working-memory measures is a research question | [5][6][7][8] |
| Symbol-digit tasks as a processing-speed measure | Literature-supported (paradigm); this implementation not validated | [9] |
| d' with log-linear correction | Statistical method supported | [10] |
| Median and MAD for robust scaling | Supported as robust statistics for outliers; use for baselines is an engineering choice | [11] |
| Practice effects exist in repeated testing | Literature-supported (general) | [14][15] |
| Practice effect size for these four tasks | Unknown | none |
| 1–6 familiarization sessions, extended while a learning trend is visible, are enough | Assumption | none |
| 14 valid sessions give a stable baseline | Assumption | none |
| Composite 100 = baseline, +/-10 = typical variation | Assumption (product scale) | none |
| Combining four domains into one index is meaningful | Open question | none |
| Web and touchscreen timing is imperfect and device-dependent | Literature-supported (general) | [16][17][18] |
| MINDINDEX's own timing error | Unmeasured | none |
| BH correction controls FDR | Method supported | [19] |
| Within-person daily-series designs | Established approach in EMA research | [20] |
| Short-form video affects attention | Mixed or unresolved; adjacent media-multitasking literature shows a small pooled association with heterogeneity | [21][22][23][24] |
| Sleep loss affects attention-related performance | Literature-supported (general) | [12][13] |
| Time-of-day, caffeine and device effects on these tasks | Unknown for this app | none |
| Reliability, convergent validity, sensitivity, norms | None established | none |

---

## References

Each entry was verified against Crossref (authors, year, title, journal, DOI). Page numbers are as returned by Crossref.

1. Dinges, D. F., & Powell, J. W. (1985). Microcomputer analyses of performance on a portable, simple visual RT task during sustained operations. *Behavior Research Methods, Instruments, & Computers, 17*(6), 652-655. https://doi.org/10.3758/BF03200977
2. Basner, M., & Dinges, D. F. (2011). Maximizing sensitivity of the psychomotor vigilance test (PVT) to sleep loss. *Sleep, 34*(5), 581-591. https://doi.org/10.1093/sleep/34.5.581
3. Loh, S., Lamond, N., Dorrian, J., Roach, G., & Dawson, D. (2004). The validity of psychomotor vigilance tasks of less than 10-minute duration. *Behavior Research Methods, Instruments, & Computers, 36*(2), 339-346. https://doi.org/10.3758/BF03195580
4. Robertson, I. H., Manly, T., Andrade, J., Baddeley, B. T., & Yiend, J. (1997). 'Oops!': Performance correlates of everyday attentional failures in traumatic brain injured and normal subjects. *Neuropsychologia, 35*(6), 747-758. https://doi.org/10.1016/S0028-3932(97)00015-8
5. Kirchner, W. K. (1958). Age differences in short-term retention of rapidly changing information. *Journal of Experimental Psychology, 55*(4), 352-358. https://doi.org/10.1037/h0043688
6. Owen, A. M., McMillan, K. M., Laird, A. R., & Bullmore, E. (2005). N-back working memory paradigm: A meta-analysis of normative functional neuroimaging studies. *Human Brain Mapping, 25*(1), 46-59. https://doi.org/10.1002/hbm.20131
7. Jaeggi, S. M., Buschkuehl, M., Perrig, W. J., & Meier, B. (2010). The concurrent validity of the N-back task as a working memory measure. *Memory, 18*(4), 394-412. https://doi.org/10.1080/09658211003702171
8. Wilhelm, O., Hildebrandt, A., & Oberauer, K. (2013). What is working memory capacity, and how can we measure it? *Frontiers in Psychology, 4*, 433. https://doi.org/10.3389/fpsyg.2013.00433
9. Jaeger, J. (2018). Digit Symbol Substitution Test: The case for sensitivity over specificity in neuropsychological testing. *Journal of Clinical Psychopharmacology, 38*(5), 513-519. https://doi.org/10.1097/JCP.0000000000000941
10. Hautus, M. J. (1995). Corrections for extreme proportions and their biasing effects on estimated values of d'. *Behavior Research Methods, Instruments, & Computers, 27*(1), 46-51. https://doi.org/10.3758/BF03203619
11. Leys, C., Ley, C., Klein, O., Bernard, P., & Licata, L. (2013). Detecting outliers: Do not use standard deviation around the mean, use absolute deviation around the median. *Journal of Experimental Social Psychology, 49*(4), 764-766. https://doi.org/10.1016/j.jesp.2013.03.013
12. Lim, J., & Dinges, D. F. (2010). A meta-analysis of the impact of short-term sleep deprivation on cognitive variables. *Psychological Bulletin, 136*(3), 375-389. https://doi.org/10.1037/a0018883
13. Van Dongen, H. P. A., Maislin, G., Mullington, J. M., & Dinges, D. F. (2003). The cumulative cost of additional wakefulness: Dose-response effects on neurobehavioral functions and sleep physiology from chronic sleep restriction and total sleep deprivation. *Sleep, 26*(2), 117-126. https://doi.org/10.1093/sleep/26.2.117
14. Goldberg, T. E., Harvey, P. D., Wesnes, K. A., Snyder, P. J., & Schneider, L. S. (2015). Practice effects due to serial cognitive assessment: Implications for preclinical Alzheimer's disease randomized controlled trials. *Alzheimer's & Dementia: Diagnosis, Assessment & Disease Monitoring, 1*(1), 103-111. https://doi.org/10.1016/j.dadm.2014.11.003
15. Bartels, C., Wegrzyn, M., Wiedl, A., Ackermann, V., & Ehrenreich, H. (2010). Practice effects in healthy adults: A longitudinal study on frequent repetitive cognitive testing. *BMC Neuroscience, 11*, 118. https://doi.org/10.1186/1471-2202-11-118
16. Pronk, T., Wiers, R. W., Molenkamp, B., & Murre, J. (2020). Mental chronometry in the pocket? Timing accuracy of web applications on touchscreen and keyboard devices. *Behavior Research Methods, 52*(3), 1371-1382. https://doi.org/10.3758/s13428-019-01321-2
17. Bridges, D., Pitiot, A., MacAskill, M. R., & Peirce, J. W. (2020). The timing mega-study: Comparing a range of experiment generators, both lab-based and online. *PeerJ, 8*, e9414. https://doi.org/10.7717/peerj.9414
18. Deber, J., Araujo, B., Jota, R., Forlines, C., Leigh, D., Sanders, S., & Wigdor, D. (2016). Hammer Time! A low-cost, high precision, high accuracy tool to measure the latency of touchscreen devices. *Proceedings of the 2016 CHI Conference on Human Factors in Computing Systems*, 2857-2868. https://doi.org/10.1145/2858036.2858394
19. Benjamini, Y., & Hochberg, Y. (1995). Controlling the false discovery rate: A practical and powerful approach to multiple testing. *Journal of the Royal Statistical Society: Series B, 57*(1), 289-300. https://doi.org/10.1111/j.2517-6161.1995.tb02031.x
20. Shiffman, S., Stone, A. A., & Hufford, M. R. (2008). Ecological momentary assessment. *Annual Review of Clinical Psychology, 4*, 1-32. https://doi.org/10.1146/annurev.clinpsy.3.022806.091415
21. Ophir, E., Nass, C., & Wagner, A. D. (2009). Cognitive control in media multitaskers. *Proceedings of the National Academy of Sciences, 106*(37), 15583-15587. https://doi.org/10.1073/pnas.0903620106
22. Wiradhany, W., & Nieuwenstein, M. R. (2017). Cognitive control in media multitaskers: Two replication studies and a meta-analysis. *Attention, Perception, & Psychophysics, 79*(8), 2620-2641. https://doi.org/10.3758/s13414-017-1408-4 (Correction: https://doi.org/10.3758/s13414-017-1456-9, participant counts in study 1; does not change how it is cited here.)
23. Parry, D. A., & le Roux, D. B. (2021). "Cognitive control in media multitaskers" ten years on: A meta-analysis. *Cyberpsychology: Journal of Psychosocial Research on Cyberspace, 15*(2), Article 7. https://doi.org/10.5817/CP2021-2-7
24. Nguyen, L., Walters, J., Paul, S., Monreal Ijurco, S., Rainey, G. E., Parekh, N., Blair, G., & Darrah, M. (2025). Feeds, feelings, and focus: A systematic review and meta-analysis examining the cognitive and mental health correlates of short-form video use. *Psychological Bulletin, 151*(9), 1125-1146. https://doi.org/10.1037/bul0000498

### Notes on citation use

- 2026-12-15: every DOI here and in GUIDE_SOURCES.md (49) was resolved on Crossref and each author's initials were compared with Crossref's given names by script. Two wrong initials were corrected (Rainey G. E., Peters J. M.); none is completed from memory any more. Authors, years, titles, journals, volumes, pages and DOIs are from Crossref or PubMed.
- Items considered and not cited because they were not verified: any specific effect size for MINDINDEX-type tasks, any smartphone-specific PVT validation, any named population norm.
