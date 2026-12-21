# Phase 6, session 1: package for independent review (second frontier model)

**What to review.** Deliverables 1 and 2 of the Phase 6 research track, before any simulation
protocol is written:
- `docs/phase6/01_FAILURE_ANALYSIS.md` (independent root-cause analysis);
- `docs/phase6/02_PROBLEM_FORMULATION.md` (estimands, identification, provisional architecture);
- `docs/validation/phase6-calcs/` (scripts and committed outputs; Python 3 + NumPy, no randomness);
- `docs/phase6/SEED_REGISTRY.md`, `docs/phase6/03_LITERATURE.md`.

Branch `claude/sleepy-dijkstra-63zq4h`, based on `7ca8e3f` (Phase 1–4 record, unmerged PR stack
#14–#17). Production is untouched. No simulation has been run in Phase 6.

**Reproduce.**
```bash
cd docs/validation/phase6-calcs
python3 -I identification_checks.py ../../..   # sections A-F
python3 -I recompute_s5.py ../../..            # S5 from raw pilot records, both tie conventions
python3 -I tie_convention.py ../../..          # verdicts that depend on the tie convention
python3 -I tie_float_emulation.py ../../..     # BH/BY ties in IEEE doubles
```

## Claims to check (highest stakes first)

1. **V8 / Proposition 3.** W:M1 rejects in 22–26% of structurally null E-stress-confound datasets at
   120 days while covering τ_O; this "false confidence" grows with history length. Is the
   interpretation right, and is the normal-approximation extrapolation to 365 days (≈ 0.6) fair?
2. **Proposition 4.** λ_GLS < λ_OLS iff φρ_x > 0 for white exposure error; it reproduces τ_O in
   E-meas-error (0.193 versus 0.196). Check the algebra and its scope (stationarity, partialling).
3. **Proposition 5.** AR(1) + white session error: residual dependence after AR(1) whitening and the
   variance ratio Σ_h ρ_x*(h)ρ_w(h) up to 1.50. Is the use of the pseudo-true φ* = rψ correct for the
   Gaussian ML fit? Is the conclusion "W may undercover for habitual exposures" justified as a
   hypothesis?
4. **Section 3.4.** S5 is "not decidable" from the pilot: is that fair to both explanations?
5. **V1–V4.** The tie-handling defect and its classification as minor and non-reversing.
6. **Section 5.** The claim that E5 (observational within-person effects) is not point-identified
   from MindIndex's passive data, and that the directive's observational Tier 5 should be removed.
7. **Section 6.** Two axes (causal evidence; predictive value) instead of one ladder.
8. **Method screening (§7).** Any rejection that is premature, or any method missing.
9. Literature rows marked **R** in `03_LITERATURE.md`: does each source support the use made of it?

## Critique of the instructions this work answers (the Phase 6 directive)

Classified as the owner asked. Points where I found no substantive disagreement are listed as such.

| # | Point | Class |
|---|---|---|
| 1 | The provisional tier ladder places "validated predictive relationships" (Tier 4) above adjusted associations (Tier 3). Prediction is a different axis: a confounded association can predict well, so predictive validation adds no causal evidence. Proposed: two axes (formulation §6). | Legitimate disagreement |
| 2 | Tier 5 "causal inference under justified identification conditions" is listed for the passive engine. The conditions (sequential exchangeability given recorded history, no reporting error, known ordering) cannot be justified with MindIndex's data model (Propositions 1, 3). Causal claims should be confined to randomized personal experiments. | Unsupported assumption |
| 3 | "Compare against the existing engine": three candidates exist (production Spearman + BH on `main`; descriptive `compare-1.0.0` on `claude/phase5-w1`; the unwired W and C2 prototypes). I will use all three plus simple baselines. | Ambiguous requirement (resolved by assumption) |
| 4 | Required metrics centre on Type I error and power. Given Propositions 3 and 6, the primary safety measure should be the unconditional rate of wrong assertions against the structural truth (including sign and magnitude errors) under the product's real look schedule, with abstention reported alongside. | Methodological weakness |
| 5 | Measurement noise appears as one scenario dimension. Because single-session reliability is unmeasured (Phase 4), session error should be part of the default generator, not a stress case (failure analysis §4.4). | Methodological weakness |
| 6 | Full evaluation of every listed method against twelve criteria spends effort on methods whose decisive assumption visibly fails (causal discovery, MSMs, cross-user hierarchy). A screening step first (formulation §7) is proportionate. | Unnecessary complexity |
| 7 | D-056 (Phase 5 scope) lists simulations and passive confirmatory inference as not authorised, and D-054 closed the Phase 3 route. The directive authorises research simulations on an independent track without saying how it relates to those decisions. I record it as a new owner decision scoped to research only (DECISIONS, D-P6-01). | Ambiguous requirement |
| 8 | Integrity rules (sealed seeds, frozen protocol, no threshold changes after results, exploratory versus confirmatory) | No substantive disagreement |
| 9 | "Do not proceed to large-scale simulations in session 1"; report runtime before expensive runs | No substantive disagreement |

## Critique of earlier reviews (from the record, not from re-reading every review file)

| # | Point | Class |
|---|---|---|
| 1 | The acceptance targets were set by the reviewer in Phase 2 (SPEC §3.4) and kept unchanged through Phase 3.1, without a Monte Carlo operating-characteristic analysis. At R = 200 a calibrated unit passes with probability 0.124 (V6). | Methodological weakness |
| 2 | The Phase 3.1 review's blocking finding (calibrate against τ_O, not the structural truth) was correct for calibration, but the resulting protocol gave Tier E no verdicts, so interpretation errors could not fail any method (failure analysis §3.5). The review did not ask for such verdicts. | Methodological weakness (missed issue) |
| 3 | Phase 3.2 and Track A correctly identified the S5 boundary property and the need to separate safety from adequacy. | No substantive disagreement |

## Critique of my own work in this session

- `calendar-wild.ts`, the v2 engine, the target calculator and the generators were not audited line
  by line; conclusions that depend on them are marked.
- All closed-form checks are stationary Gaussian approximations that ignore clipping, rounding and
  clamping; agreement with the repository targets is within about 0.005, not exact.
- Type S/M figures use the empirical SE of one cell type (P-effect, φ 0.3, no missingness).
- Proposition 5 is a large-sample calculation at the pseudo-true φ; W re-estimates φ in each
  replicate, so the finite-sample effect is a hypothesis (H-1), not a finding.
- The E3 metric problem (OLS versus GLS projection) is diagnosed but not resolved.
- Basing the research branch on the unmerged Phase 4 tip, rather than on `claude/phase5-w1`, is a
  governance choice: it keeps every Phase 1–4 artefact and research module available and keeps
  Phase 6 code out of the Phase 5 branch, whose guard test excludes Phase 3 research code.

## Questions for the reviewer

1. Is there a defensible observational identification strategy for E5 that I have overlooked, given
   that no illness, workload or within-day timing is recorded?
   *Erratum (session 2): this question overstated the gap. Work hours, mood and stress ratings,
   session start time and the log's last-save time are recorded; see formulation §1, timing table.
   The question is kept as it was sent.*
2. Would you keep W as the incumbent, or start Phase 6 from a state-space formulation directly?
3. What Monte Carlo design would you require so that a nominal method passes each gate with
   probability ≥ 0.8 while keeping the total cost within about 20–40 CPU-hours?
