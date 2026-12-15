# Draft — needs owner and legal review

## MINDINDEX personal-baseline pilot protocol

**Status:** Planning draft only. No recruitment, participant contact,
enrolment or study data collection is authorised. This includes informal
friends-and-family testing for research. Obtain owner and legal approval,
independent researcher review, written ethics committee or institutional
review board (IRB) approval or a documented committee determination that
review is unnecessary, and an approved data-management plan before outreach.
Obtain written informed consent before any participation.

This draft develops Phase 1 of `docs/RESEARCH_PROTOCOL.md`. All proposed
numbers and schedules require review before adoption.

## 1. Aims

- Assess whether adults can complete Daily and Full sessions independently
  on their phones and establish their own task-specific baselines.
- Assess usability, accessibility, burden, comprehension of results and
  acceptance of uncertainty and missing days.
- Explore repeatability of task metrics, familiarisation patterns and
  within-person variation to inform a subsequent measurement study.

The pilot concerns task performance relative to each participant's own
baseline. Diagnosis, screening, population norms, comparisons of personal
ability and health claims are outside its scope.

## 2. Proposed design

Prospective, remote, single-arm observational pilot lasting 28 calendar
days. Schedule one Daily session per day, replacing it with a Full session
on two prespecified days each week. Confirm task and variant coverage before
approval. Analyse each variant separately. Some Full-only variants may have
too few observations for an established reference.

Use the same supported phone and a similar time of day where practical.
Participants may skip or stop without penalty. No catch-up sessions,
performance incentives, engagement notifications or prescribed lifestyle
changes. Single-task practice does not contribute to calibration.

Freeze the study build, scoring version and instructions where feasible.
Record changes, dates and affected observations. Exclude demo and simulated
data from participant analyses.

A qualified statistician must determine sample size from the desired
precision of feasibility estimates, expected attrition and availability
of repeated observations. This draft sets no recruitment target.

## 3. Eligibility

Adults aged 18 or over who can provide informed consent in an approved study
language and have a supported smartphone. Confirm ability to participate
with appropriate accessibility accommodations. Record barriers and review
unmet needs. Finalise eligibility and safeguards with the ethics committee.
Do not request medical histories for eligibility.

## 4. Consent and privacy

Provide plain-language study consent separately from app terms. Explain
purpose, duration, procedures, foreseeable risks, lack of guaranteed
benefit, voluntary participation, access, sharing, withdrawal, complaints
and study contacts. Record the consent version and date.

- Keep app records local-first. Privacy controls, export and deletion
  remain free. Participation must not require surrendering these controls.
- Obtain explicit consent for a separate, minimal research transfer.
  No automatic research upload or collection of entire personal backups.
  Verify the approved transfer procedure before enrolment.
- Use pseudonymous study IDs. Store any identity key separately, restrict
  and log access, and encrypt research data in transit and at rest.
- Keep research records separate from product analytics and marketing.
  Do not send participant records to LLMs. Only the versioned scoring
  engine computes performance scores.
- Define retention, destruction, withdrawal and research-copy deletion
  procedures before enrolment. Explain that deleting local records does
  not automatically remove transferred copies. Disclose any limits on
  removing data already irreversibly anonymised or aggregated.

## 5. Minimum proposed data

| Data | Purpose |
|---|---|
| Study ID, consent version, scheduled study day and participation status | Denominators, retention and withdrawal |
| Task, variant, mode, build and scoring version, session status and duration | Completion and reproducibility |
| Required trial outcomes, response times, exclusion flags, session quality and invalid reasons | Measurement quality and repeatability |
| Primary task metrics, calibration state, familiarisation count and reference size | Personal-baseline feasibility |
| Device class, OS, refresh rate where available, timing summaries, interruptions and device changes | Technical comparability |
| Brief usability, accessibility, comprehension and burden responses | Interpretation and acceptability |
| Separately optional lifestyle entries and approximate testing hour | Exploratory within-person associations |

Use relative study days and coarse time categories where possible. Avoid
direct identifiers, precise location, unrelated personal records and
unnecessary free text. Approve the field list and transfer format before use.

## 6. Analysis plan

Date and preferably preregister the analysis plan before examining study
data. Apply `docs/SCORING_SPEC.md` consistently. Preserve missing dates as
gaps. Never substitute zero, interpolate performance or select a better
same-day attempt.

### Primary feasibility and usability outcomes

- Report enrolled, started, completed and withdrawn participant counts.
  Report completed scheduled sessions divided by scheduled sessions,
  plus completed sessions divided by started sessions. Specify separately
  how post-withdrawal days enter each denominator.
- Report usable, limited and invalid task sessions among completed task
  sessions, with reasons. Describe duration, technical interruptions,
  accessibility barriers and burden.
- For each task variant, report participants reaching provisional and
  established references, days to each state and participants still
  calibrating at study end. Keep non-completers visible.
- Assess whether participants understand their own reference, the
  experimental composite, ordinary fluctuations and limited data.
  Record misunderstandings without attaching judgement to performance.

Review the candidate feasibility criteria in `docs/SCORING_SPEC.md` §9.8
before enrolment. They are unapproved planning assumptions.

### Exploratory measurement outcomes

For each task and variant, compare prespecified pairs of usable sessions
on the same device under similar conditions after familiarisation.
Distinguish repeated observations inside the reference from later
observations against a frozen reference. Report paired differences,
absolute differences and within-person spread in original units.
Describe early-session trajectories and unresolved learning trends.

Report participant n, session n and paired n for every estimate, with
95% confidence intervals where estimable. Account for repeated observations
within participants, for example by resampling participants rather than
individual trials. Report insufficient data explicitly. Reserve formal
reliability evaluation and threshold selection for a separately reviewed
measurement study.

For optional lifestyle analyses, use complete within-person pairs and
the exploratory procedure in `docs/SCORING_SPEC.md` §9.2. Report paired
n, association magnitude, uncertainty and multiplicity adjustment.
Discuss self-report error, missingness, practice, timing, confounding
and serial dependence. Draw no causal conclusions.

Summarise technical quality by device class and analyse device switches
separately. Follow `docs/release/DEVICE_TIMING_PROTOCOL.md` for independent
real-phone checks. Simulator and web timings cannot establish device
timing reliability or absolute latency.

Report null findings, uncertainty, deviations and limitations. The pilot
does not establish validity or justify automatic scoring changes.

## 7. Risks and stopping rules

Potential risks include fatigue, frustration, pressure to repeat tasks,
misinterpretation of fluctuations and disclosure of personal records.
Use neutral explanations, optional breaks and clear withdrawal controls.
Explain that results describe performance on these tasks only.

- Stop an individual's session on request, discomfort or distress. Allow
  withdrawal without penalty and follow the approved data-handling plan.
- Pause affected study procedures immediately on suspected unauthorised
  disclosure, consent failure, material data corruption or a scoring defect
  that compromises interpretation.
- Pause use of an affected device class after a normal-condition timing
  failure pending technical review. Do not interpret technical failures
  as poor performance.
- Pause the study for serious unexpected participant concerns or repeated
  reports of distress. The designated study lead documents incidents and
  follows approved escalation and ethics-reporting procedures.

Resume only after documented review, corrective action and any required
renewed approvals. Define responsible contacts and reporting deadlines
before enrolment.

## 8. Owner, legal and ethics decisions

1. Who is the accountable investigator, independent reviewer and statistician?
   Which ethics committee or IRB has jurisdiction?
2. What approvals, legal bases, participant rights and cross-border data
   restrictions apply, including any applicable GDPR or KVKK requirements?
3. Which languages, accessibility accommodations, devices, schedule,
   sample size and feasibility criteria will be approved?
4. What consent wording, transfer mechanism, retention period, deletion
   process and incident response plan will govern research copies?
5. How will complaints, unexpected concerns, withdrawal, compensation
   independent of performance and conflicts of interest be handled?
6. Which results may be shared in aggregate, who reviews them independently,
   and what evidence is required before a subsequent measurement study?

No outreach or research activity begins while the applicable approvals
remain outstanding.
