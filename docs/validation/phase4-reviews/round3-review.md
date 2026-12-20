# Phase 4 audit: independent review, round 3 (verbatim record)

*The owner pasted this review into the session on 2026-12-20. It is kept verbatim apart from Markdown
formatting and a leading paste label. It reviews `docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md` at
revision 2 (commit `79d49be`), in answer to `round3-request.md`.*

---

Phase 4 — Independent review, round 3

Verdict: ACCEPT WITH MINOR REVISIONS.

I reviewed the request and the revised audit at commit "79d49be".

Revision 2 is ready for the owner's Phase 5 decision. No additional comprehensive audit cycle is requested. Record the following corrections as implementation and qualification requirements.

Required corrections

1. §5.B — Missing outcomes. Equal observed missingness rates are compatible with assignment-dependent missingness. Keep any pre-registered rate-difference threshold only as an additional withholding rule. When any outcome is missing, a complete-case randomization p-value must be explicitly conditional on the extended sharp null, not presented as an unconditionally valid result. Prefer bounds in the ordinary user interface.

2. §5.A — Sensitivity analysis. The independent admissible set contains the coupled set, so its extrema cannot produce a narrower bounding interval when all other constraints are identical. The mean and median greedy arguments hold for independent, fixed-count, two-group reassignment. Additional destinations and coupled constraints need their own exact optimization checks. One input step is acceptable as an illustrative sensitivity parameter, not as an established reporting-error bound. Prefer a range of delta values. The outcome-error iff statement requires feasible independent uniform shifts; with clipping or additional constraints, retain the sufficient-condition interpretation.

3. ARC-1 / P0-4 — Provenance. Introduce a third state: unknown provenance. Pre-existing records must not be falsely classified as locally created or verified. Preserve them and their historical presentation, with explicit provenance labels. Exclude unverifiable records from verified calibration by default. Distinguish mathematical consistency of stored metrics from authenticity of the underlying trials. Recompute with matching task and scoring versions where possible. Document the migration and chart discontinuity.

4. §6.1 / §6.2 / P1-V — Independent validation. Participant-level separation is appropriate for validating the scoring procedure across users. Pre-register minimum validation precision, participant counts, replicate counts, and the rule for choosing a held-out versus prospective sample. Account for clustering within participants. MDC95 and replicate-based SEM require explicitly stated error assumptions. If a candidate fails, Version A remains the fallback only where its limitations are acceptable; otherwise withhold qualification. Reliability alone is not sufficient evidence of construct validity.

5. §7.2 — Qualification gates. Make completion of core P1-V and resolution of core qualification failures a hard gate for E3. E0 may proceed in parallel. Experimental E1 remains possible after the specified safety and Version A gates. Resolve the circular dependency for Response Inhibition: an experimental prototype is necessary to collect distinctness evidence, but it must not qualify as a separate assessment before that evidence passes.

6. §7.1 — Cross-task transfer. Running experimental tasks after the core protects against some immediate effects, not anticipation, cross-day fatigue or learning transfer. Record opt-in and opt-out dates, mark them on core charts, and evaluate possible cross-task effects in E2. Do not silently recalibrate affected core scores.

7. §7.4–7.5 — Psychometrics.

   - The difference-score reliability formula and equal-variance simplification require uncorrelated component measurement errors. State the assumptions and account for error covariance where relevant.
   - Attenuation correction requires reliability estimates corresponding to the same within-person, day-level estimand, and assumptions about error independence. Pooled between-person reliability is not a substitute.
   - Propagate uncertainty in both the observed correlation and reliability estimates. Do not silently truncate corrected correlations outside the admissible range.
   - Define the distinctness gate explicitly: for an absolute-correlation threshold tau, the entire appropriate uncertainty interval must lie within (-tau, +tau). Low correlation alone does not establish construct validity or incremental usefulness.
   - The k+1 prospective-memory resolution statement is correct for k fixed, equally weighted binary cues.

8. §7.6 — Schedule arithmetic. The full-adherence calendar calculations are correct. The formula c(n/a−1)+1 represents an expected waiting time under independent, constant-probability adherence, starting with the first scheduled opportunity on day one. Rounded values are planning illustrations, not guaranteed durations. Waves of two are a reasonable starting design, not an empirically established optimum. Validate actual burden, including instructions, practice and memory delays.

9. §7.7 — Schedule states. Retain the deterministic no-catch-up default and exclude unscheduled voluntary sessions from the scheduled baseline. Add an explicit pending/not-yet-due state so that an unfinished current day is not classified as missing. Preserve separate completion, validity and abandonment counts. Define schedule boundaries and date handling without retroactively changing past assignments.

10. §7.9 — Experimental scoring. Raw session metrics without baseline-relative scores are acceptable. Separate experimental scoring versions are acceptable provided that production scores are unaffected, export and restore support them, and the existing global versioning guardrails remain intact.

11. Product workstream. Add early usability testing, onboarding, accessible data visualization, first-session value, weekly and monthly summaries, and retention evaluation to the roadmap. UI/UX work should accompany each implementation stage rather than being deferred entirely to a late phase. Any research or telemetry collection needs separate privacy and consent decisions.

Owner decisions before W1 step 1

- Approve a limited Phase 5 implementation scope.
- Approve descriptive Insights without inferential labels or ranking.
- Correct the privacy statement immediately; defer destructive key changes to a separately reviewed design.
- Approve the three-state provenance policy and its migration/versioning implications.
- Confirm that PRs #14–#17 remain preserved and unmerged, and that production implementation starts from the verified main baseline.

Dependency-graph settings changes require separate approval.

Final status

Phase 4 is accepted subject to recording these limited corrections. No round 4 comprehensive review is required.

Phase 3 remains closed. No new simulations, passive confirmatory methods, production implementation, research collection or merges are authorized by this review itself.

Commit and push the closure documentation, report the SHA and CI status, and obtain explicit owner authorization before starting W1 implementation.
