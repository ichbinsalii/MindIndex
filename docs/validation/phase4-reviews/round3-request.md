# Independent review request, round 3: MindIndex Phase 4 audit, revision 2

**Document:** `docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md` on branch `claude/sharp-hawking-73lsex`,
commit `79d49be` (PR #17). Revision 2 responds to your round 2 verdict (MINOR REVISION) on
revision 1 (`68138a5`).

**Supporting files:**
- `docs/validation/phase4-reviews/round2-review.md`: your round 2 review, recorded verbatim;
- audit Appendix C: the point-by-point response (L1–L4, R1–R10);
- `docs/ROADMAP.md`, section "Proposed Phase 5 (not approved; awaiting owner approval)";
- `docs/validation/phase4-calcs/revision2.py` and `.out`: deterministic, exact arithmetic only (no
  simulation). It covers schedule calendar costs, the difference-score reliability formula with
  illustrative values, and prospective-memory score resolution.

**Scope of revision 2.**
- **Docs only.** No production code, scoring, SCORING_VERSION, configuration, simulation, research
  data, merge or GitHub setting changed.
- **Decisions preserved.** D-054 and D-055 are preserved. Phase 3 is not reopened.
- **No new research.** No literature review or new statistical architecture was added.
- **CI on `79d49be`:** all jobs pass except "Dependency review". That job fails because the
  repository's dependency-graph setting is off (ARC-8). Changing it needs separate owner approval.

## What changed

**The four limitations (your round 2 points):**

| # | Limitation | Where it is now handled |
|---|---|---|
| L1 | Similar missingness rates do not establish assignment-independent missingness | §5.B item 6 and assumptions 3 and 5. Bounds are shown whenever any outcome is missing. The complete-case result is labelled "valid only if the condition did not affect which sessions were missed (not checkable from these data)". A pre-specified rate difference still withholds the test result, but falling within it removes neither the label nor the bounds |
| L2 | Independent entry errors unless coupled corrections are justified | §5.A rule 3 and item 2. Independent per-entry errors are the default, including entries with equal recorded values. Tie-block coupling is a labelled variant that needs a recorded justification, shown beside the primary bound. Because the coupled admissible set is a subset of the independent one, the independent bound is never narrower. The borderline band δ is now an explicit sensitivity parameter |
| L3 | Preserve unverifiable backup records without silently mixing them | ARC-1 (F-06) and P0-4. Not-verifiable records are kept in full in a separate, marked "unverified history". They are excluded from verified baselines, z-scores, bands, the composite, the descriptive comparison and reports by default. Any inclusion is visible and marked. This carries a SCORING_VERSION bump (affected users' scores change) and a schema change (a per-session verification state) |
| L4 | Independent validation of scoring selected on reliability-study data | §6.1 step 3 and new item P1-V. Version B is split into selection (P1-B, no production change), independent validation (P1-V), and qualification with an owner decision. P1-V uses either a participant-level held-out partition of P1-R fixed in the pre-registration, or a prospective sample. A failing candidate keeps the Version A scoring |

**The battery-expansion requirement (new §7).**
- **Workstreams.** W1 is the existing remediation plan for the original four. W2 is a staged
  expansion to nine assessments: Stroop, Task Switching, Response Inhibition (gated on distinction
  from go/no-go), Verbal Memory and Prospective Memory.
- **Stages.** E0 specification → E1 experimental, opt-in → E2 per-task replicate reliability study
  plus independent validation → E3 qualification by owner decision.
- **Gates relative to W1** are in §7.2.
- **Waves.** Task Switching and Stroop; then Response Inhibition after its distinctness gate; then
  Verbal Memory and Prospective Memory.
- **Supporting sections:**
  - §7.3, a per-task specification template;
  - §7.4, task-specific notes;
  - §7.5, distinctness, including the Response Inhibition gate;
  - §7.6, core-plus-rotation schedules;
  - §7.7, scheduled non-assessment versus missing data;
  - §7.8, no automatic confirmatory testing;
  - §7.9, experimental versus qualified assessments.

## What we ask you to check

1. **L1 (§5.B).**
   - Is the argument that equal rates are compatible with assignment-dependent missingness stated
     correctly?
   - Is it coherent to keep a pre-specified rate-difference threshold that withholds the test? Or
     should the complete-case test be reported only as a bounded sensitivity result whenever any
     outcome is missing?
2. **L2 (§5.A).**
   - Is the claim right that the independent bound is never narrower than the coupled bound
     (subset argument)?
   - Do the greedy proofs for the mean (slope argument) and the median (order-statistic dominance)
     still hold unchanged under the independent default?
   - Is δ = one input step a defensible default, or should the primary display already use a range
     of δ?
3. **L3 (ARC-1, P0-4).**
   - **A known gap.** There is no provenance column today, and restore replaces all personal rows.
     So rows restored before the verification state exists cannot be identified. The audit states
     this, but does not yet say which verification state those pre-existing rows should receive at
     migration ("unknown" as a separate state, or "created on this device").
   - Which default is defensible?
   - Is a third state, "unknown provenance", needed?
4. **L4 (§6.1, P1-V).**
   - Is a participant-level held-out split the right unit, given the within-person design?
   - Should the pre-registration require a minimum validation sample, or a rule for choosing
     between the split and a prospective sample?
   - Is "keep the Version A scoring if the candidate fails" the right fallback?
5. **§7.2 gates and waves.**
   - Are the gates strict enough to satisfy "preserve and improve the original four first"? In
     particular, E1 requires the P0 items, the device pass and a frozen Version A. E3 is recommended,
     not required, to follow core P1-V.
   - Should core P1-V be a hard gate for any new task's qualification?
6. **A gap we have identified ourselves.**
   - **Same-session protection is covered.** §7.1 puts rotating tasks after the core four, which
     protects core scores within a session.
   - **Across days it is not.** Opting into an experimental task could shift the core series through
     cross-task practice or added fatigue across days. For example, Stroop practice might transfer
     to go/no-go. The document does not yet require:
     - opt-in and opt-out dates to be marked on core charts;
     - this effect to be examined in E2.
   - Should it be added?
7. **§7.4–7.5, psychometric content.**
   - The difference-score reliability formula and its equal-variance form.
   - The attenuation correction r_obs / √(rel_X·rel_Y) applied to **within-person, day-level**
     scores with replicate-based reliabilities. Is that the right reliability to use?
   - The Response Inhibition gate: "fails if the uncertainty interval of the corrected correlation
     does not exclude near-identity at a pre-registered threshold". Is the logic sound, and is the
     wording unambiguous?
   - Prospective-memory resolution with k cues (k + 1 possible values).
8. **§7.6, schedule arithmetic.** It uses the current baseline counts only as a yardstick:
   familiarisation 1 (maximum 6), minimum 7, reference 14. Check:
   - the formula c·(n/a − 1) + 1;
   - the table, for example a first score at 36 days and a full reference at 71 days at a 5-day
     cadence;
   - whether the conclusion in favour of waves of two follows.
9. **§7.7, schedule and missingness states.**
   - Is the state set complete? It is: not scheduled; scheduled and completed; abandoned or
     interrupted; scheduled and missing; paused.
   - Is "no catch-up, deterministic schedule" the right default?
   - Is excluding unscheduled voluntary sessions from the baseline by default consistent with the
     rest of the plan?
10. **§7.9, experimental assessments.**
    - Experimental tasks show the session's own raw results, labelled, with no baseline-relative
      score. Is that consistent with the guardrail that no score is shown without a calibrated
      baseline?
    - Is an experimental scoring version that does not bump the global SCORING_VERSION acceptable?
11. **Anything over-claimed or missing.** In particular: any causal wording, any construct claim
    for a new task, or any imported coefficient presented as a MindIndex property.

## Constraints

- **No imported figures.** Do not import reliability coefficients or norms from other applications
  or published paradigms as MindIndex properties.
- **Burden and continuity.** Minimising daily burden and protecting the continuity of the original
  four are mandatory.
- **No promised findings.** No promise of valid findings within any horizon without demonstrated
  measurement reliability and power.
- **Nothing is authorised.** No implementation, scoring change, simulation, research data collection
  or merge is authorised. Phase 5 needs explicit owner approval.
- **Phase 3 stays closed.** Do not reopen Phase 3, and do not reinterpret D-050, D-051 or D-054.

## Requested output

- **A verdict:** ACCEPT, ACCEPT WITH MINOR REVISIONS, MINOR REVISION or MAJOR REVISION.
- **Required corrections, numbered,** each with the section it concerns.
- **A statement on whether revision 2 is ready for the owner's Phase 5 decision,** and, if not,
  what blocks it.
- **A short list of the owner decisions** that you consider must be made before W1 step 1 starts.
