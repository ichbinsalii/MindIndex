# Phase 4 audit: independent review, round 1 (verbatim record)

*The owner pasted this review into the session on 2026-12-20. It is kept verbatim apart from Markdown
formatting. It reviews `docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md` at commit `f1b05e6`.*

---

Independent review — Phase 4 technical and psychometric audit

Verdict: MAJOR REVISION.

The audit's overall direction is accepted, but the remediation plan requires targeted corrections before implementation approval.

This is a documentary and targeted source-code review, not a complete independent device or security certification.

Required revisions

1. Psychometrics

- PSY-1 through PSY-3 are materially supported by the inspected scoring and analytics code.
- Specify how Daily and Full sessions can be made comparable without assuming that an arbitrary Full-session prefix is equivalent to a balanced Daily form.
- Treat the sampling-error-based scale floor as a candidate requiring validation, not an established correction.
- Evaluate the false-rejection consequences of an above-chance binomial validity rule, particularly for genuinely impaired or low-performing users.
- Account for balanced stimulus forms, response dependence, and response-dependent stopping when justifying the binomial model.
- Correct the median standard-error approximation: the constant 1.2533 applies to Gaussian sampling, not arbitrary symmetric distributions.
- Define whether the 26 n-back letters include initial non-scored positions and verify the actual scored target/non-target counts.
- Do not import external reliability coefficients.

2. Reliability study

A once-daily observational series cannot generally separate measurement error from genuine day-to-day cognitive variation.

Propose a preregistered study with scheduled replicate assessments in a consenting research subsample, while retaining the existing low-burden daily battery for ordinary users.

Distinguish:

- Trial-sampling variation.
- Within-day measurement error.
- Genuine between-day variation.
- Practice and form effects.
- Device effects.
- Minimum detectable change.

Resolve the dependency between scoring design and the reliability evidence required to choose scoring parameters.

3. Data quality

- Sliders reduce decimal-entry errors but do not eliminate incorrect duration reports.
- Input quantisation steps are not validated bounds on total measurement error.
- Lag pairing must use exact calendar dates, never the previous available observation.
- Handle sleep timing, midnight sessions, time-zone changes, log revisions, and missing calendar days explicitly.
- App-level usage must not be represented as measured short-form video consumption.
- Preserve separate self-reported and device-measured variables.

4. Production analytics

P0-2 is accepted as release-blocking.

- Remove inferential flags, q-values and unsupported strength labels.
- Preserve descriptive associations and all four cognitive domains.
- Specify group thresholds, ties, minimum group sizes, window boundaries, missingness and update semantics.
- A weekly refresh is a presentation decision, not statistical error control.
- Correct AN-2: revisiting unchanged data does not constitute a new statistical look. Changed or accumulated data do.
- The idealised 36.4% calculation is an illustration, not a demonstrated lower bound on production false-display risk.
- Correct AN-1 and AN-4 to distinguish illustrative Pearson-based approximations from calibrated inference for detrended Spearman correlations.
- Do not assume all real-user daily series are necessarily autocorrelated.
- Correct AN-7: scaled-MAD z values do not necessarily have unit variance. The composite variance calculation is conditional on illustrative assumptions.

5. Security and architecture

- Promote P1-4 backup validation to P0.
- Recompute or verify imported metrics using their appropriate scoring and task versions. Do not reject valid historical backups merely because the latest scoring algorithm differs.
- Review read isolation in addition to the FIFO write queue. Concurrent reads may observe intermediate transaction states on a shared connection.
- Review delete-all, key lifecycle, WAL cleanup and recovery together.
- Distinguish inclusion in the source import graph from demonstrated inclusion in a release bundle.
- Verify actual bundle contents before claiming bundle-size reductions.
- Correct the complexity description: there are O(n) per-day baseline rebuilds, with at least O(n²) aggregate filtering work; additional baseline computation may change the total complexity.
- Distinguish test counts on main from test counts on the stacked audit branch.
- Preserve PRs #14–17 without merging.

6. Future research

Sensitivity analysis:

- Prove the borderline reassignment optimization separately for means and medians.
- Specify admissible assignments, ties, empty groups and coupled constraints.
- For missing-day bounds, account for unknown exposure membership as well as unknown outcome values.
- Keep all results explicitly finite-history and descriptive.

Randomized experiments:

- Specify the sharp null required for exact randomization inference.
- Distinguish sharp-null testing from inference on average treatment effects.
- Complete-case randomization tests are not automatically exact under assignment-dependent missingness.
- Define treatment carryover and washout assumptions.
- The exact randomization-set counting and variance calculations are useful.
- Normal-approximation MDE values are planning illustrations, not verified finite-sample power.
- Do not promise a finding after 84 days.

7. Revised priorities

Recommended order:

1. P0-2 descriptive Insights, P0-3 privacy accuracy, and promoted P0 backup integrity.
2. Physical-device verification.
3. Temporal alignment, completeness and data-quality improvements.
4. Reviewed, versioned scoring and task-form changes.
5. Preregistered psychometric reliability study.
6. Remaining technical improvements.
7. Optional sensitivity and randomized-experiment research.

Resolve the versioning and study-design dependencies before approving scoring changes.

Authorization

Prepare one targeted documentation revision and a point-by-point response.

Do not implement production changes, modify scoring versions, run simulations, collect research data, merge PRs, or reopen Phase 3.

Preserve D-054 and D-055.

No additional broad literature review or new statistical architecture is requested.

Implementation requires a separate explicit owner decision.
