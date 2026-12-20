# Independent review request: MindIndex Phase 4 technical and psychometric audit

**Document:** `docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md` on branch `claude/sharp-hawking-73lsex`,
commit `f1b05e6` (PR #17). Supporting calculations:
- `docs/validation/phase4-calcs/psychometrics.py` and `.out`;
- `docs/validation/phase4-calcs/feasibility.py` and `.out`.

Both scripts are deterministic, exact arithmetic or closed form, with no simulation.

**Authority and scope.** Owner decision D-055.
- **Read-only.** The audit changed only documentation: no production code, scoring,
  SCORING_VERSION, configuration, simulation, merge or GitHub setting.
- **Baselines.** The production baseline is `origin/main` at `49d6ddf`. PRs #14–#16 were inspected
  separately. The Phase 3 closure checkpoint is `604b87f` (D-054).
- **Earlier results stand.** Previous negative qualification decisions (D-050, D-051, D-054) are not
  reinterpreted.

**Evidence labels used.**
- **[F]:** a demonstrated defect, with file:line.
- **[R]:** a potential risk.
- **[S]:** verified from official documentation, with URL and retrieval date 2026-12-20.
- **[D]:** derived arithmetic.
- **[C]:** a proposal.

## What we ask the reviewer to check

1. **Correctness of each [F] finding.** Does the cited file and line show the claimed behaviour on
   `49d6ddf`? Has anything been labelled [F] that should be [R], or the reverse?
2. **Psychometrics (§1).**
   - **PSY-1:** pooling Daily and Full sessions into one baseline.
   - **PSY-2:** d′ coarseness and ceiling, and the 0.15 scale floor producing z ≈ −4 from one trial.
   - **PSY-3:** symbol match passing random responding at 54–55 %.
   - **PSY-4:** the timing protocol was never run.

   Are the exact computations right? Are the remediations proportionate, given the daily-burden
   constraint?
3. **Data quality (§2).**
   - **DQ-4:** same-date pairing mixes time order. Is it correctly identified?
   - **The proposed lag pairing:** is it sound?
   - **§2.2:** are the [S] platform statements quoted accurately, and is anything over-inferred,
     especially "app-level usage does not identify short-form video"?
4. **Production analytics (§3).**
   - **AN-1 to AN-5:** are they fair? These are independence p-values, uncontrolled repeated looks,
     BH under dependence, "Clear pattern" at n = 14, and "no clear pattern" read as an absence of an
     effect.
   - **The §3.3 descriptive alternative:** is it honest, does it preserve all four domains, and does
     it avoid reintroducing multiplicity by selection?
5. **Composite (AN-7).** Is the √((1 + 3ρ̄)/4) argument against the "10 points is about one typical
   day-to-day swing" caption correct, given that domain z uses a scaled-MAD reference?
6. **Repository (§4).**
   - **Severity:** ARC-1 (gaps confirmed by the repository's own `it.failing` tests), ARC-2 (restore
     onto a new device without the key) and ARC-6 (unwired prototype statistics in the production
     bundle).
   - **The PR stack (§4.3):** is the recommendation to keep it out of the app's import graph
     correct?
7. **Future research (§5).**
   - **§5.A:** are the exact sensitivity conditions correct? These are |D| > 2ε, the borderline
     enumeration, the Kendall bound |S| > 2[k(n−k) + k(k−1)/2], and the Manski-type bounds.
   - **§5.B:** check the randomization p-floors (for example, weekly paired blocks over 28 days have
     a minimum two-sided p of 0.5), the closed-form variance under AR(1) plus a linear practice
     trend, and the normal-approximation MDE table.
   - **The conclusion** is that about 84 days are needed for effects of about 0.7–1.0 SD, and that
     nothing should be promised within 30–90 days. Is that stated with appropriate caveats?
8. **Remediation plan (§6).**
   - Are the P0–P3 classes right? In particular: is P0-2 (removing the inferential layer from
     Insights) truly release-blocking, and should anything be promoted to P0?
   - Are the version-change flags right, and the batching of scoring changes into one
     SCORING_VERSION bump?
   - Is any necessary audit area missing?

## Constraints the reviewer should respect

- **Imported reliability figures.** Do not import reliability coefficients from other applications
  or published paradigms as MindIndex properties.
- **Daily burden.** Minimising daily burden is a mandatory product constraint.
- **The four domains.** All four cognitive domains must be preserved, and must not be silently
  replaced by a composite.
- **No promises in 30–90 days.** No promise of valid findings within 30–90 days without demonstrated
  power and measurement reliability.
- **No new methods.** No new statistical estimator, simulation, merge or production change is
  authorised by this review.

## Requested output

- **A verdict:** ACCEPT, MINOR REVISION or MAJOR REVISION.
- **A finding-by-finding list:** each item agreed, disputed (with the reason and evidence), or
  missing.
- **Suggested changes** to the priorities or the order in §6.
