# Response to the independent review of Phase 6 session 1

- **Review:** `S1-review.md`, recorded verbatim. Verdict: conditional approval to proceed to
  session 2.
- **Response:** session 2, 2026-12-21, branch `claude/sleepy-dijkstra-63zq4h`.

**Classification.** Each point is classified as the owner's standing rule asks:
- confirmed defect;
- methodological weakness;
- unsupported assumption;
- ambiguous requirement;
- unnecessary complexity;
- legitimate disagreement;
- optional improvement;
- no substantive disagreement.

## 1. Point by point

| # | Review item | Response and where | Classification |
|---|---|---|---|
| 1 | Redesign Monte Carlo gates: nominal, tolerance, unacceptable and inconclusive regions | **Done.** Three-zone rule with exact one-sided decisions (PASS, MARGINAL, FAIL, INCONCLUSIVE). R is chosen so that P(PASS \| p0) ≥ 0.90, with P(PASS \| p ≥ u) ≤ 0.05 and P(FAIL \| p ≤ a) ≤ 0.05 by construction. A per-cell Bonferroni screen catches single bad cells. Protocol v0 §7; `gate_design.py/.out` | Accepted, no disagreement. **One imprecision in the review:** in the example it cites, the true rate (0.05) is below the ceiling (0.065), not equal to it. There 80% passage is reachable (R ≈ 2,000 under the old rule, R = 650 under the new one). Passage is impossible only where the ceiling equals the nominal rate: the Phase 3.1 FDR gate (T = q = 0.10) passes with probability ≈ 0.02 at any R (`identification_checks.out` B). My session 1 question ("pass each gate with probability ≥ 0.8") was ill-posed for exactly those gates. *Review wording: confirmed defect (minor). My question: confirmed defect* |
| 2 | Keep W as incumbent benchmark; evaluate a state-space model with observation noise, simpler alternatives and dependence-aware inference | **Done.** W is benchmark P5. State-space P7; OLS + fixed-b HAC (P2); OLS + parametric ARMA sandwich (P3); ARDL for θ_dyn (P8). `04_METHOD_COMPARISON.md` §3–4 | No substantive disagreement. **Interaction the review leaves open:** with the OLS-metric estimand (item 3), state-space and GLS are consistent for it only under strict exogeneity. Their bias under non-exogeneity therefore counts against them. Which estimand is primary decides how they fare. *Ambiguous requirement (resolved by proposal, protocol §12 decision 4)* |
| 3 | Common reportable estimand before comparing OLS, GLS and state-space | **Done.** θ_E3: the OLS-metric projection on a fixed pre-exposure conditioning set and a fixed trend basis. Secondary θ_dyn. τ_O kept only for continuity. `04_METHOD_COMPARISON.md` §1; protocol §2 | No disagreement. The choice of the OLS metric is my judgment and is open to review |
| 4 | Accept two axes; remove unsupported observational causal claims | **Done.** Aims A-1 to A-4. Causal statements exist only in A-4 (randomized design) | No substantive disagreement |
| 5 | Structural truth versus observational targets; score the actual wording; an accurate association is not a false causal claim | **Done.** Wording table with each statement scored against its own estimand (protocol §2, §5). **Addition:** a structural discordance rate as a diagnostic, not a gate. An accurate association whose sign differs from β misleads a user who acts on it. Readers may also read "associated with" causally (Adams et al. 2017, title-level only; hypothesis) | Accepted. The diagnostic is an *optional improvement* to the requirement |
| 6 | Sensitivity analysis is assumption-dependent; no classical independent-error formulas under serial dependence | **Done.** The partial-R² bias bound for the point estimate is an algebraic property of the projection and holds under any error dependence. The interval version uses the dependence-aware SE and critical value of the chosen method (`04` §3.3 S1) | No disagreement. Clarification: the restriction applies to the interval part, not to the bias bound |
| 7 | Work-hour records and session-hour metadata: timing and analytical roles | **Done.** Session 1 overstated the gap. Work hours, stress, mood and other ratings, session start time and local hour, the device descriptor and the log's last-save time are all recorded. A timing-role table is in formulation §1. Conclusion: they allow partial adjustment, sensitivity analyses and reporting-error indicators, not identification of E5. The same imprecision exists in the historical Phase 3 DAG (`STATISTICAL_ENGINE_PHASE3.md` §3 lists workload, test time and device as unmeasured); that record is preserved unchanged | *Confirmed defect in my session 1 text*, corrected with dated errata (formulation §1, §2, §3; checkpoint; review package footnote) |
| 8 | Unconditional and conditional error rates plus abstention; always-abstain is safe but useless | **Done.** U-WA, C-WA, abstention, usefulness, Type S and M, path-wise rates, and a usefulness floor U1 that an always-abstaining method fails (protocol §6–7) | No substantive disagreement |
| 9 | Keep Proposition 5 and the 365-day extrapolation labelled; verify the derivation under its exogeneity assumptions; finite-sample behaviour | **Done.** Proposition 5 now states its assumptions: independent stationary processes, factorising fourth moments, pseudo-true φ, T → ∞. Labels: [D] plus exploratory [E]. Exploratory checks (protocol §9; `prop5_check.out`):<br>- the spectral derivation matches the time-domain one;<br>- a fixed-φ* Monte Carlo matches;<br>- with φ̂, the GLS and HC3 tests over-reject as predicted;<br>- H-1 tests W itself and is supported: 0.097 and 0.133 rejection in the worst case at T = 120 and 365.<br>- A new, unpredicted excess (H-2) is recorded.<br>The 365-day figure is labelled "approximation, not validated" in both documents | No disagreement |
| 10 | Randomized experiments: assignment versus exposure effects, carryover, missing outcomes; no human research | **Done in design.** R1 (ITT, Fisher test with the stored seed, weekly blocks) and R2 (IV dose with exclusion and monotonicity stated). Missing-outcome rule and adherence threshold (`04` §3.4; protocol aim A-4). Design simulation only | No substantive disagreement. The constraint was already in D-P6-01 |
| — | Proceed with deliverable 4, protocol v0, inexpensive development-seed checks; no freeze and no expensive runs before review | **Done:** deliverable 4, protocol v0 (not frozen), budget estimate (protocol §10) for review. Development seeds only | **Deviation, disclosed:** the exploratory envelope is about 45 CPU-minutes, not the "few CPU-minutes" my session 1 checkpoint stated. The plan and its reasons were committed before the runs (`EXPLORATORY_S2_PLAN.md`, `a9147b3`) |

## 2. Critique of the review as a whole

| Point | Class |
|---|---|
| The review reports one independent calculation (the gate probabilities). It does not say which derivations it re-checked: Propositions 3–5, the V1–V4 tie-handling defect, the S5 recount. "Accepted in substance" therefore does not tell the owner which claims have been verified by a second party. I suggest the next review lists, per claim in the package, re-derived / re-run / read only | Methodological weakness (minor) |
| Package items 4 (S5 undecidable) and 5 (tie defect) are not addressed. Silence is not acceptance | Ambiguous requirement |
| Items 2 and 3 interact (row 2 above). The review states both without saying which estimand should be primary | Ambiguous requirement |
| The gate example's wording (row 1) | Confirmed defect (minor) |
| Item 7 caught a real error of mine that I had carried into three documents | No disagreement; a useful catch |
| Items 4, 8 and 10 restate positions already in the session 1 documents or in D-P6-01 | No criticism. Restating constraints is reasonable in a gate review |

## 3. Critique of my own session 2 work

- I ran one interim aggregation of the exploratory records (H-1 about 60% complete, S5 about 45%)
  to test the aggregation script. No rule, R or condition was changed after it. Final numbers come
  from the complete run only.
- The estimand's trend term was first defined with the generator's true curve. I corrected it to a
  fixed analysis basis before any result used it (`04` §1).
- Costs for P2, P3 and P7 are estimates, not measurements. Generator v3 does not exist yet.
- H-1 uses a minimal design (y on 1, x): no covariates, practice curve or gaps. Transfer to the full
  v2 model is an inference.
- The method table ranks hypotheses. Most small-sample entries are unknown until development runs
  exist.
