# Phase 4 audit: independent review, round 2 (verbatim record)

*The owner pasted this review into the session on 2026-12-20. It is kept verbatim apart from Markdown
formatting. It reviews `docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md` at revision 1 (commit
`68138a5`).*

---

Phase 4 — Independent review, round 2

Verdict: MINOR REVISION.

The revised audit is substantially improved. No further broad audit or statistical research cycle is requested.

Record the following remaining limitations:

- Similar missingness rates between randomized arms do not establish assignment-independent missingness.
- Sensitivity analysis must permit independent entry errors unless coupled corrections are explicitly justified.
- Preserve unverifiable historical backup records, but do not silently mix them with verified longitudinal scores.
- Scoring candidates selected using reliability-study data require independent validation before production qualification.

Additional roadmap requirement

The owner intends to expand MindIndex from four to nine cognitive assessments.

Add a staged battery-expansion workstream to the proposed Phase 5 roadmap:

- Stroop.
- Task Switching.
- Response Inhibition (subject to demonstrated distinction from the existing go/no-go task).
- Verbal Memory.
- Prospective Memory.

Requirements:

- Preserve and improve the original four assessments first.
- Give every new assessment its own task specification, validity rules, versioning, calibration and validation requirements.
- Do not assume nine tasks represent nine independent cognitive constructs.
- Do not require users to complete all nine assessments daily.
- Design low-burden core and rotating assessment schedules.
- Distinguish scheduled non-assessment from genuinely missing data.
- Do not automatically expand confirmatory statistical testing to all new outcomes.
- Keep experimental assessments separate from qualified production assessments.
- Do not reopen Phase 3.

Record these requirements in the roadmap.

Commit and push the documentation revision. Report the commit SHA, working-tree status and CI status.

No production implementation, scoring changes, simulations, research data collection or merges are authorized yet.

Wait for explicit owner approval of Phase 5.
