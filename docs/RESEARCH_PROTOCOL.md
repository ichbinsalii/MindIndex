# MINDINDEX — Draft Research Protocol for Independent Review

Status: DRAFT 0.1 for review by a qualified researcher and an ethics committee. Not approved. No participant has been enrolled. Written in response to directive section 22.

This document is a plan. It reports no results. Numbers such as session counts and durations are placeholders to be set with a qualified researcher.

Reference numbers like [2] refer to the numbered list in `docs/SCIENCE.md`.

## 0. Ground rules

1. **Simulated data is for software testing only.** It checks that code runs and that scoring is deterministic. It is never evidence of reliability, validity or usefulness, and must not be reported as such.
2. **No human-participant data collection** (including a "friends and family" pilot beyond ordinary product use by consenting adult users) starts before: ethics or institutional review board approval (or a documented determination by the committee that review is not required), written informed consent, and an approved data-management plan.
3. **Sample size is not fixed here.** It must be determined with a qualified researcher (biostatistician or psychometrician) from the intended analyses. Any number in this document is a placeholder.
4. **Commercial claims stay within the evidence.** Results of this protocol limit what may be said (see SCIENCE.md sections 7 and 9).
5. Pre-register the analysis plan before looking at pilot data where feasible.

## 1. Aims

Primary (feasibility and usability pilot, Phase 1):

1. Can adult volunteers complete the daily check-in and full battery on their own phones, unsupervised, at the planned frequency?
2. What are completion rates, invalid-session rates, drop-out and perceived burden?
3. What is the distribution of timing quality across devices?

Secondary (Phase 2, measurement study, only after Phase 1 is reviewed):

4. Test-retest reliability of each task metric.
5. Practice-effect curves and how many sessions are needed before performance stabilises.
6. Within-person variability under ordinary conditions.
7. Device-related timing and score differences.
8. Convergent and discriminant validity against appropriate established instruments.
9. Influence of contextual confounders (sleep, time of day, caffeine, posture, distraction).

Out of scope: diagnosis, screening, norms, treatment effects, any claim about disease. A different protocol and regulatory pathway would be needed for those.

## 2. Phase 1: usability and feasibility pilot

| Element | Draft design |
|---|---|
| Design | Single-arm, remote, observational, prospective. |
| Participants | Adults 18 or over, own a supported smartphone, able to give informed consent in the study language. Exclusion criteria set with the researcher and ethics committee (for example, visual or motor conditions that prevent use is a user-accessibility issue to be recorded, not a reason to hide the problem). |
| Recruitment | Voluntary, no coercion, no payment structure that rewards high scores. |
| Duration | To be set (for example several weeks, long enough to see the planned familiarization and baseline period of about 15 sessions). |
| Schedule | Daily check-in plus a scheduled full battery on some days (to be set). |
| Data collected | Task trials and sessions, device and OS, timing quality, interruptions, optional lifestyle logs, short usability and burden questionnaire, exit feedback. |
| Outcomes | Completion rate (sessions started versus completed), proportion valid, time to complete, drop-out over time, number of technical interruptions, burden and acceptability ratings, accessibility problems, comprehension of the displayed results (do users misread "100 = my baseline" as a health score?). |
| Success criteria | Defined before the pilot (for example thresholds for completion and valid-session rate). Not set in this draft. |
| Product changes during the pilot | Frozen where possible. Any change is versioned and logged. |

### Usability questions
- Do users understand the instructions and the practice trials?
- Do result screens produce misinterpretation (diagnostic, causal or fear reactions)? Test the wording of the "Establishing your baseline", uncertainty and association screens.
- Are notifications experienced as pressure?

## 3. Phase 2: measurement properties

### 3.1 Test-retest reliability
- Repeat the same task under similar conditions at planned intervals (for example same time of day, a few days apart) after the practice period.
- Estimate reliability per metric with an appropriate coefficient (for example intraclass correlation with confidence intervals) and absolute agreement measures (for example standard error of measurement), chosen with the statistician. Report both between-person reliability and what it implies for within-person change detection. Note that the product interprets within-person change, so the smallest change that exceeds measurement noise matters more than between-person reliability alone.
- Also estimate split-half or internal reliability and how it varies with number of trials, to choose session length. Pronk et al. report that device differences can matter more for individual-difference measurement than for group comparisons [16], so reliability must be reported by device class as well as overall.

### 3.2 Practice effects
- Model change over repeated sessions per task (for example mixed-effects models with person-level random effects), starting from the first session.
- Questions: where does the curve flatten, does it differ by task, is one familiarization session enough, does a break of several days reintroduce a practice cost, do alternate stimulus sets matter. Literature on practice effects in serial testing is in [14][15].
- Output: evidence-based decision on the number of familiarization sessions and baseline length (currently assumptions of 1 and about 14).

### 3.3 Device timing differences
- Bench measurement: for a representative set of phone models, OS versions and refresh rates, measure the real stimulus-onset and touch-registration delay using external hardware (for example a high-speed camera or a touchscreen latency tool of the kind described in [18]), compared with the app's recorded timestamps. Browser-style timing studies [16][17] show why this must be measured and not assumed.
- Field measurement: compare score distributions and within-person variability across device classes, controlling for person. Within-person device switches (people who change phone) are especially informative.
- Output: timing-quality thresholds for invalidating sessions, and rules for when a device change requires recalibration.

### 3.4 Within-person variability
- Estimate day-to-day variability per metric after the practice period, including the robust scale (MAD) used in scoring.
- Check whether "+/-10 composite points is about one typical variation" holds, and whether the composite is stable and interpretable. Check whether combining the four domains is justified, for example by examining correlations between domain scores within and between persons. If not, drop or redefine the composite.
- Check false-start and lapse rates and the choice of the log-linear correction for d' with the real distribution of hit and false-alarm counts [10].

### 3.5 Convergent and discriminant validity
Validity must be assessed against established instruments that are appropriate for the construct and for healthy adults. Candidates are only named where a source was verified during drafting. The final choice, and licensing of any proprietary test, must be made with a qualified neuropsychologist or psychometrician.

| MINDINDEX task | Construct family | Candidate comparison (to be confirmed by the researcher) |
|---|---|---|
| A. Simple RT | Vigilance, psychomotor speed | The psychomotor vigilance test in a validated, hardware-timed implementation, as described by Basner and Dinges [2]. |
| B. Go/No-Go | Sustained attention, inhibition | The Sustained Attention to Response Task as in Robertson et al. [4], or another established continuous performance test chosen by the researcher. |
| C. 2-back | Working memory | Established working-memory tasks other than n-back (for example complex-span tasks). The relationship between n-back and other working-memory measures is itself an active research question [7][8], so low correlations would not be surprising and must be pre-registered as a possibility. |
| D. Symbol-digit | Processing speed | An established symbol-digit or digit-symbol substitution test, reviewed by Jaeger [9]. Licensing and administration mode (paper versus digital) to be checked. |

Planned analyses: correlations between MINDINDEX metrics and criterion measures with confidence intervals, expected pattern stated before analysis (convergent: related constructs correlate; discriminant: unrelated constructs correlate less). Report null and negative findings.

Not planned: known-groups comparisons with patient populations. That would require a clinical protocol.

### 3.6 Sensitivity to a manipulation (optional, later)
A controlled within-person study (for example, ethically approved, modest sleep restriction or comparison of rested and not-rested days, as studied for sleep loss in general [12][13]) could test whether the scores move in the expected direction. This carries participant risk and needs specific ethics review. It is not part of the first studies. Without such a study, no claim about sensitivity to sleep or any exposure is allowed.

### 3.7 Lifestyle associations
- Check whether the within-person Spearman-with-BH procedure [19] behaves sensibly: false-positive rate on shuffled or simulated null series (software testing), and stability of findings across time windows in real data.
- Assess logging burden and reliability of self-report (for example by comparing with a device-reported value where the user opts in).
- Short-form video, screen time and caffeine entries are self-reported estimates. Evidence on short-form video and attention is mixed [21][22][23][24]. The study can describe within-person patterns but cannot show effects.

## 4. Confounders to record
Sleep (self-reported), time of day, caffeine, device model and OS, refresh rate, posture and hand used (self-report), setting and distraction (self-report), illness, medication use (only if ethics allows and is justified), motivation (self-report scale), prior experience with similar tasks, accessibility needs. Collect the minimum needed, and document why each is collected.

## 5. Analysis principles
- Statistical analysis plan written and dated before data lock.
- Valid-session rules (technical quality) are defined without looking at performance outcomes, so that "invalid" does not become "low-scoring".
- Missing data handled explicitly and reported. Missing days are not interpolated in product analyses.
- Multiple comparisons: state the family of tests and use FDR control where exploratory [19].
- Report effect sizes and intervals, not just p-values.
- Use robust statistics where justified [11], and show sensitivity to alternative choices.
- All deviations from the plan are reported.

## 6. Ethics and governance

| Item | Requirement |
|---|---|
| Approval | Written approval from an institutional review board or research ethics committee before enrolment. App stores may also require evidence of independent ethics approval for health-related human subject research (Apple guideline 5.1.3, checked at the time of writing; re-check). |
| Informed consent | Plain language, separate from the app's terms. Covers: purpose, what is collected, procedures, duration, risks and benefits, confidentiality and sharing, who can see data, withdrawal and what happens to data on withdrawal, contact point. Consent is voluntary and can be withdrawn without penalty. Consent text and version stored. |
| Risks | Low physical risk. Psychological risks: anxiety about scores, misinterpretation as a health result. Mitigations: wording review, clear "not a health test" statement, signposting to health professionals, no alarming language. Incidental findings policy: the app does not diagnose, and the protocol must say what participants are told. |
| Vulnerable groups | Adults only. Any inclusion of people with impaired decision-making capacity or conditions is out of scope without separate approval. |
| Independence | Researcher independent of commercial interests analyses data, or at least reviews analyses. Funding and conflicts of interest declared. Publication of results regardless of outcome. |
| Data-management plan | Data types and identifiers. Pseudonymous study ID. Separate storage of any link key. Encryption in transit and at rest. Access control and logging. Retention and destruction dates. Data sharing and open-data plan, with re-identification risk review. Relationship to product data: research data is kept separate from product analytics, is not used for marketing, and is never given to employers, schools, insurers or governments. Legal bases and jurisdictional rules (GDPR, KVKK and others) assessed by counsel (see PRIVACY.md section 12). |
| Participant rights | Access, export and deletion on request, consistent with product privacy design. Limits (for example anonymised data already analysed) stated in advance. |
| Incentives | None that reward performance. |
| Safety and monitoring | Defined stopping rules, a contact for complaints, and adverse-event reporting appropriate to a low-risk observational study, as the ethics committee requires. |

## 7. Sample size
Not determined here. The researcher must justify it based on the primary analyses (for example precision of reliability estimates, precision of completion rates, mixed-model power for practice curves) and expected attrition. The Phase 1 pilot is for feasibility and for estimating parameters (such as variability and drop-out) that inform Phase 2 sample size. A pilot is not powered to establish validity.

## 8. Reporting and use of results
- Results will be reported as found, including failures of the assumptions listed in SCIENCE.md section 10.
- The status-of-evidence table in SCIENCE.md is updated only after results are reviewed.
- Product parameters (calibration length, session length, thresholds) change only through versioned releases (`SCORING_VERSION`) with the evidence cited.
- Independent peer review or at least independent expert review is sought before any validation claim is made public.

## 9. Known limitations of this design
- Unsupervised remote testing limits control over setting, effort and device.
- Volunteers who download a wellness app are not representative of all adults.
- Self-reported lifestyle and context data are imperfect.
- Convergent validity against hardware-timed laboratory instruments will itself be limited by device timing noise.
- No gold standard exists for "performance relative to one's own baseline" in this setting, so validity evidence will be indirect.

## 10. Open items
1. Recruit a qualified researcher (psychometrics or neuropsychology) and a statistician.
2. Choose an ethics committee and prepare the submission.
3. Select and license criterion instruments.
4. Choose the device sample for bench timing tests.
5. Write the consent form, data-management plan and statistical analysis plan.
6. Define pre-specified success criteria for Phase 1.
