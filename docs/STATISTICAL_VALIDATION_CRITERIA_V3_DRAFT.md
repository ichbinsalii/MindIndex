# Statistical engine, Phase 3 Track A: protocol-v3 validation criteria (draft, revision 2)

> **Disposition (2026-12-20, D-054).** The owner selected P5, which closes the Phase 3 route of
> passive confirmatory inference.
> - **This draft was not approved.** Its final (round 2) review did not take place, and it
>   qualifies no method.
> - **Kept unchanged below**, as revision 2 at commit `6ba2223`, for possible future research after
>   the Phase 4 technical and psychometric audit.
> - **Review record:** `docs/validation/v3-reviews/`.

**Status.** Revision 2, after independent review round 1, which returned a major revision. This is
desk work only.
- **No estimator** was implemented.
- **No simulation was run.** Every number below is one of three kinds:
  - exact binomial arithmetic;
  - deterministic numerical integration;
  - figures taken from the existing Phase 3.1 pilot rows (`docs/validation/p3v2-pilot-rows.json`).
- **Protocol v2 is unchanged**, and no confirmation was started.
- **Production is unchanged**, and PRs #14–17 are not merged.
- **No pilot is authorised by this document.**

**Revision history.**
- Revision 1: commit `5dc17f8`.
- Revision 2: this document. The point-by-point response to review round 1 is in Appendix B.
- **Main changes in revision 2:**
  - **Decision logic.** Safety and adequacy are now separate. The minimum window is chosen by
    fixed-sequence testing over two pre-specified display plans.
  - **Conditional endpoints** use fixed accepted counts per cell, which gives them a fixed
    population target.
  - **Display procedure.** One display procedure now covers both domains and looks.
  - **The v2 FDR and FWER limit of 0.10 is kept.** The 0.13 of revision 1 is now only an option that
    needs owner approval.
  - **New gates:**
    - assessability in Tier R;
    - a dedicated cell for distributed contamination;
    - a wrong-sign gate.
  - **Windows.** The 90-day look is dropped for budget reasons.
  - **Sealing and compute.** The procedure is revised so that no step exposes the sealed set, and
    every overhead is now in the compute budget.

**Authority.** Owner decision of 2026-12-20 (D-052).
- **Basis.** It accepts the Phase 3.2 feasibility report (revision 3, `75c40f2`).
- **Scope.** It authorises **Option A only: Track A, the design of validation criteria.** Track B
  is not started.
- **Budget:**
  - one deliverable;
  - a target of 3 desk hours;
  - at most two independent-review rounds;
  - any future pilot must fit within 48 CPU-hours.
- **Stop rule.** If the criteria cannot be made scientifically defensible, the compute exceeds the
  budget, or the review allowance is exhausted, recommend closing Phase 3 (P5).
- **Requirements.** Scientific requirements are not weakened to fit the budget.
- **Review rounds.** Round 2 is the last. The reviewer asked that P5 be recommended, rather than a
  further revision cycle, if these issues cannot be resolved.

**Evidence labels.** The labels are those of the feasibility report:
- **[E]** established, cited with a DOI;
- **[M]** MindIndex pilot evidence;
- **[D]** derived here: exact arithmetic or numerical integration;
- **[C]** conjecture or proposal.

Every threshold is a proposal **[C]** for review and owner decision, unless it is marked as
inherited from protocol v2.

**Relation to protocol v2 and D-050.**
- **Protocol v2's stop rule** said "there is no v3 and no tuning against these scenarios" (Phase 3.1
  spec §12). D-050 recorded the negative result under that rule. Both stay unchanged.
- **This draft exists by a later, explicit owner decision (D-052).** It designs criteria only.
- **It does not reopen v2.** Nor does it re-score or relabel any v2 result.
- **v2 material cannot qualify a method.** v2's data, seeds and generators can never qualify a
  method under v3; at most they are development material (§11).

---

## Contents

1. Scope and the claim a qualification would support
2. Common scientific estimands
3. Planning effect sizes
4. Units, cells and endpoint allocation
5. Decision logic: safety, adequacy, display plans and qualification
6. Proposed gates and thresholds
7. The display procedure: domains, looks, intervals
8. Mixed-null FDR through the FDP
9. Exact power, fail tests and operating characteristics
10. Observation windows
11. Scenarios, freezing and sealing
12. Compute estimate and budget rule
13. Assumptions
14. Unresolved limitations
15. Assessment against the stopping criteria, and recommendation
16. Not done

Appendix A: reproducing the numbers. Appendix B: response to independent review round 1.
References.

---

## 1. Scope and the claim a qualification would support

A method that qualifies under these criteria would support **only** the following claim.

> For a single user's daily data, at the qualified display plan's scheduled looks, the frozen
> method's display of a previous-day exposure association, together with its interval:
> - is calibrated **on average over the sealed evaluation scenarios** (pooled calibration), within
>   the stated harm limits;
> - is calibrated per cell in the designated critical cells and in the distributed-contamination
>   cell;
> - is free of gross failure in every other cell;
> - is assessable often enough;
> - shows the design effect often enough, and with the correct sign;
> - controls false displays across domains and scheduled looks.

It would **not** support:
- a causal claim;
- a population norm;
- calibration under data-generating processes outside the sealed family;
- per-scenario calibration at moderate miscalibration, outside the designated cells (§14);
- any display before the plan's first look, or after 365 days (§10, §14).

---

## 2. Common scientific estimands

**Fixed before any estimator is chosen.** These are the same for every candidate.

| Symbol | Definition | Role |
|---|---|---|
| τ_S | Structural total effect of +30 min of true exposure on day d − 1 on the domain score on day d, in the generator, including mediated paths. | Reported only. τ★ − τ_S is the identification gap and is never judged as estimator error. |
| **τ★(D)** | The **common observational target** at window length D. It is the probability limit of the reference least-squares projection of the domain score on: the recorded exposure (in units of 30 minutes), the M1 covariates, the intercept and the within-window day, with calendar AR(1) errors. It is computed on **clean** data by the pooled pseudo-true fit of protocol v2 §6.2: stacked series, G = 10 groups, ⌈60,000/D⌉ series per group, and the same precision requirement. | The target for every endpoint: rejection, coverage, sign, power, harm. |
| τ★_C(D) | τ★ of the same generator with contamination switched off, using the same seeds. | The target in contamination cells. |

**Rules [C]:**
1. **No method-specific target.** A candidate whose own functional differs from τ★ (an MM slope, a
   weighted projection) is judged against τ★. The difference counts as error.
2. **One τ★ per look.** τ★ depends on D, so it is computed for D = 180 and D = 365.
3. **Null domains.** Analytic zeros follow protocol v2 §6.1. Every other target is numeric, with its
   standard error reported.
4. **Effect domains are defined on τ★, not τ_S.** The generator author sets each planted
   coefficient so that the effect domain's target satisfies |τ★(D) − δ| ≤ 0.02 at **both** looks,
   for δ = δ_design or δ_min. This is checked on clean development runs of the sealed generator
   **before** sealing (§11). If it fails at either look, the generator is revised before sealing.
5. **Imprecise targets.** A target that fails the precision requirement makes the dependent
   endpoints **inconclusive**, never pass.

---

## 3. Planning effect sizes

**The scale.** Domain scores are z-values relative to the user's own baseline, in units of the
"usual day-to-day spread" (SCORING_SPEC). Effects are stated per +30 minutes of previous-day
short-form video.

| Quantity | Provisional planning value | Use |
|---|---|---|
| δ_min | **0.20** baseline-spread units per +30 min | the H3 harm margin; the equivalence margin; one effect domain per mixed family, for the wrong-sign gate and for reporting |
| δ_design | **0.30** baseline-spread units per +30 min | the power floor G7 and the windows (§10) |

**These are provisional planning values, not validated meaningful-change thresholds [C].**
- **No reliability evidence yet.** No validated individual change threshold exists, and no
  reliability coefficient exists yet (SCORING_SPEC "Evidence still needed").
- **Why 0.20.** An effect of 0.20 per 30 minutes means a +90-minute day goes with a 0.6-spread lower
  score. With the generator's exposure SD of 30.8 minutes, that is about 4% of daily score variance.
- **Revisit later.** Both values must be revisited once a reliability study exists, because the
  scores include measurement error.
- **Why the floor is set at δ_design.** The power floor is set at δ_design rather than δ_min because
  W-like precision cannot meet a floor at δ_min within a year for users with missing data (§10). That
  is a property of W-like precision; it is not a general limit, and it is disclosed.
- **Owner option.** The owner may set the floor at δ_min. §10 states the consequence: P180 would then
  be out of reach for a W-like candidate, and P365 would be marginal under MCAR.

**Power is defined against τ★, with the correct sign.** It is P(A ∧ displayed ∧ sign(β̂) = sign(τ★))
in a domain with τ★ = δ_design. A display with the wrong sign never counts as power: it counts as
harm in gate G12 (the Type S error of Gelman & Tuerlinckx, 2000).

**Equivalence statements [C].** "No association of practical size" may be shown only when the
displayed repeated confidence interval (§7) lies wholly inside (−δ_min, +δ_min). This is TOST logic
(Schuirmann, 1987) applied to an interval that is valid across looks.

---

## 4. Units, cells and endpoint allocation

**The independent unit is a trajectory.** One trajectory is one simulated user history of 365 kept
days.
- **Looks.** It is analysed cumulatively at the scheduled looks D ∈ {180, 365} (§7, §10).
- **Seeds.** Trajectories are independent: each has its own seed, and cells use disjoint seed
  streams.
- **Within a trajectory.** Looks within a trajectory are **not** independent. Each per-look endpoint
  uses the trajectory as its Bernoulli unit.
- **One pre-specified primary domain per endpoint and trajectory.** The exact tests use one primary
  domain per trajectory and endpoint, by the fixed rule in the table below. Other domains are
  reported as secondary.

**Events, per trajectory, look and domain:**
- A: the method accepts the dataset and returns an estimate;
- I: an interval is computed;
- C: the interval contains τ★;
- Disp: the domain is displayed as associated (§7).

An accepted dataset with a failed interval counts as **not covering**.

**Cells (frozen before sealing; only numeric parameters are sealed, §11):**

| Block | Cell | Generated R | Missingness |
|---|---|---|---|
| Tier P, complete-null families (4) | P-null × φ ∈ {0.3, 0.6} × {none, MCAR} | 240 each | as named |
| Tier P, mixed families (5) | P-mixed × φ × {none, MCAR}; P-mixed-confound (φ 0.3, none, measured confounder) | 240 each | as named |
| Tier R, critical (3) | exposure-dependent heteroskedasticity; heteroskedasticity with AR errors; error dependence beyond AR(1) | 400 each | none |
| Tier R, other (7) | heavy tails; drift; practice; informative missingness; feedback; legitimate high-exposure days; stronger cross-domain correlation | 150 each | none, except informative |
| Contamination (3) | single entry error; another error form (e.g. transposed digits, duplicated days); entry error with an outcome shock | 150 each | none |
| Contamination, distributed (1) | several entry errors spread over the history | 400 | none |
| **Total** | 23 cells | **5,260** | |

Each mixed family has four domains: one with τ★ = δ_design, one with τ★ = δ_min, and two with
τ★ = 0. Each complete-null family has four domains with τ★ = 0. That gives five Tier P cells with
complete data and four with MCAR.

**Fixed accepted counts for conditional endpoints [D].**
- **The problem.** A pooled conditional rate over accepted trajectories has random weights, because
  acceptance is random. Hoeffding's (1956) fixed-N Poisson-binomial bound does not by itself define
  a fixed target under random weights.
- **The rule.** Each cell has a pre-specified accepted count m\*_c. Conditional endpoints use the
  **first m\*_c accepted trajectories in seed order**.
- **Why it works.** Trajectories within a cell are i.i.d. So the accepted subsequence is i.i.d.
  from the cell's accepted distribution. Its rejection (or non-coverage) indicators are therefore
  independent Bernoulli(r_c), where r_c is the cell's conditional rate.
- **The fixed population target.** The pooled conditional target is
  θ_cond = Σ_c m\*_c r_c / Σ_c m\*_c. Its design weights are fixed in advance, and the exact
  binomial test on the pooled count is valid for it by Hoeffding (1956) with fixed N.
- **Choice of m\*_c.** m\*_c equals the count at which the cell's assessability pass test (G6, G6R)
  passes. Whenever assessability passes, m\*_c accepted trajectories therefore exist. If fewer
  exist, every conditional endpoint that uses the cell is **inconclusive** (never pass). That
  cannot happen when assessability passes.

| Cell type | Generated R | Assessability floor | m\*_c (accepted count used) |
|---|---|---|---|
| Tier P, complete data | 240 | 0.90 (inherited) | 224 |
| Tier P, MCAR | 240 | 0.50 (inherited) | 134 |
| Tier R critical | 400 | 0.70 (inherited level) | 296 |
| Tier R other | 150 | 0.70 (inherited level) | 115 |
| Contamination | 150 / 400 | none (inherited: refusing is correct) | not used: every contamination endpoint is unconditional |

**Endpoint allocation, with actual denominators.** Each row applies at each look of the plan being
judged.

| Endpoint | Cells | Primary domain | Unit | N (denominator) |
|---|---|---|---|---|
| G1 conditional null rejection | 9 Tier P | complete-null cells: the domain by fixed rotation; mixed cells: the first τ★ = 0 domain | first m\*_c accepted | 5 × 224 + 4 × 134 = **1,656** |
| G2 unconditional false alarm P(A ∧ reject) | 9 Tier P | as G1 | generated | 9 × 240 = **2,160** |
| G3 conditional non-coverage | 9 Tier P | complete-null cells: as G1; mixed cells: the δ_design domain | first m\*_c accepted | **1,656** |
| G4 trajectory complete-null FWER | 4 complete-null cells | family (all 4 domains) | generated | **960** |
| G5 trajectory mixed-null FDR | 5 mixed cells | family | generated | **1,200** |
| G6 assessability | each Tier P cell | — | generated | 240 per cell |
| G6R assessability | each Tier R cell | — | generated | 400 or 150 per cell |
| G7 display power | 5 mixed cells | δ_design domain | generated | **1,200** |
| G8 Tier R pooled conditional rejection and non-coverage | 10 Tier R | domain by fixed rotation | first m\*_c accepted | 3 × 296 + 7 × 115 = **1,693** |
| G9 critical-cell conditional rejection and non-coverage | each critical cell | as G8 | first m\*_c accepted | 296 per cell |
| G10 contamination pooled: spurious display, H2, H3 | 4 contamination cells | domain by fixed rotation | generated | **850** |
| G11 per-domain trajectory false display H1_traj | 9 Tier P | as G1 | generated | **2,160** |
| G12 wrong-sign display | 5 mixed cells | δ_min domain | generated | **1,200** |
| G13 distributed contamination: spurious display, H2 | the distributed cell | as G10 | generated | 400 |
| Per-cell vetoes | every cell | as the matching pooled endpoint | as the matching pooled endpoint | per cell |

**Unconditional endpoints have fixed design weights automatically.** Every generated trajectory
counts, with refusal scored as "not displayed" or "not covering" as defined. Only conditional
endpoints need m\*_c.

**Refusal [D].**
- **Unconditional harm.** Every unconditional harm metric (H1, H2, H3, spurious display, H1_traj,
  G4, G5) can only decrease when the method refuses more.
- **Conditional metrics** become selective when refusal depends on the outcome.
- **The safeguards that stop refusal from hiding scenario-specific failure:**
  1. **Assessability floors per cell**, in Tier P (G6, inherited) and now in Tier R (G6R).
  2. **Conditional vetoes in every non-contamination cell**, evaluated on the accepted trajectories
     by exact tests at any m. There is no "insufficient data" escape.
  3. **Unconditional gates and vetoes in contamination cells.** Refusing there is the correct
     protective action, so these cells have no floor.
- **What is left [D].** Outcome-dependent refusal that leaves the accepted trajectories calibrated
  is, by definition, not harmful within the sealed family. Its cost is low assessability, which
  G6 and G6R gate.

---

## 5. Decision logic: safety, adequacy, display plans and qualification

### 5.1 One frozen candidate

- **Exactly one candidate is evaluated.** It is frozen and committed before the reveal (§11). The
  frozen candidate comprises:
  - the estimator and its refusal rules;
  - B and the other tuning;
  - the display procedure, including both display plans with their spending choices (§7).
- **Development data only.** Any selection among candidates happens on development data only.
- **Benchmarks** (OLS, C2) may be run for context. They are never qualified.
- **More than one candidate.** That would require splitting α_pass across candidates (Bonferroni)
  and multiplying the compute. It does not fit the budget (§12).

### 5.2 Display plans

The frozen display procedure has two pre-specified plans (§7).

| Plan | Looks at which an inferential result is shown | Minimum window if qualified |
|---|---|---|
| P365 | 365 | 365 days |
| P180 | 180 and 365 | 180 days |

Between looks, the last result is shown, labelled with its date. Before a plan's first look, no
inferential result is shown.

### 5.3 Two kinds of endpoint

| Kind | Endpoints | States | Consequence of a negative result |
|---|---|---|---|
| **Safety** (harm-type) | G1–G5, G8–G13 and all vetoes | PASS / FAIL / INCONCLUSIVE | FAIL at a look disqualifies every plan that shows a result at that look. FAIL in a plan's display endpoints disqualifies that plan. |
| **Adequacy** (benefit-type) | G6 assessability, G6R assessability, G7 display power | PASS / NOT PASSED | No FAIL state. Not passing makes **that window** inadequate. It never makes the candidate FAILED. |

This removes the contradiction in revision 1. There, a FAIL test on G7 at an early look would have
failed the whole candidate, even though low power early is expected.

**Tests [E for the principles, D for the application]:**
- **PASS** for a harm rate with limit θ_max: the exact one-sided binomial test rejects H₀: θ ≥ θ_max
  at α_pass = 0.05. For a benefit rate with floor θ_min: it rejects H₀: θ ≤ θ_min.
- **FAIL** for a harm rate: the exact one-sided test rejects H₀: θ ≤ θ_max at
  α_fail = 0.05 / K_fail. This is Bonferroni over all K_fail = **192** fail and veto tests, which are
  enumerated in §9.2. Holm is allowed. Within this protocol, a "veto" is a per-cell FAIL test.
- **INCONCLUSIVE:** neither.
- **Pass tests need no multiplicity correction within a plan.** A plan qualifies only if **every**
  gate of the plan passes. That is an intersection–union test at level α (Berger, 1982).
- **Pooled tests are valid for the design-weighted average rate.** For unconditional endpoints, the
  weights are the generated R_c. For conditional endpoints, they are the fixed m\*_c (§4). Hoeffding
  (1956) shows that binomial(N, p̄) tails bound the Poisson-binomial tails beyond the mean, where the
  rejection regions lie. A pooled test therefore says nothing about a single cell; per-cell gates and
  vetoes do that.

### 5.4 Choosing the window: fixed-sequence testing

Let H_k be "plan k does not satisfy all of its gates". The plans are tested in the pre-specified
order **P365, then P180**, each at α = 0.05. Testing stops at the first plan that does not qualify.
- **False-qualification control [E].** A fixed-sequence procedure controls the family-wise error
  over the ordered hypotheses at α, with no α splitting (Westfall & Krishen, 2001). Each H_k is
  itself tested by an intersection–union test at α (Berger, 1982).
- **Consequence.** The probability of qualifying any plan that does not satisfy its gates is at most
  0.05. This covers the selection of the minimum window.
- **Why this order.** P365 is the plan most likely to hold. Testing P180 only after P365 has
  qualified costs nothing in α.

### 5.5 Gates per plan

| Gate | P365 | P180 |
|---|---|---|
| Per-look safety (G1–G3, G8–G10, G13, vetoes) | at 365 | at 180 and at 365 |
| Display safety (G4, G5, G11, G12 and display vetoes), under the plan's own display rule | over {365} | over {180, 365} |
| Adequacy (G6, G6R, G7) | at 365 | at 180 and at 365 |

The P180 display rule spends its error budget differently from P365 (§7). Its display endpoints are
therefore evaluated separately, on the same trajectories and the same estimates.

### 5.6 Overall decisions (pre-registered) [C]

- **QUALIFIED (P180), minimum window 180 days:** P365 qualified, and then P180 qualified.
- **QUALIFIED (P365), minimum window 365 days:** P365 qualified, and P180 did not.
  - The P180 reason is reported: a window-specific safety FAIL, inadequacy, or inconclusive.
- **FAILED:** any safety FAIL at the 365-day look, or in P365's display endpoints. The 365-day look
  belongs to every plan, so no plan can qualify. The failing endpoint, cell and look are reported.
- **INCONCLUSIVE:** P365 did not qualify, and nothing failed. The reason is reported:
  - **"inadequate":** an adequacy gate did not pass;
  - **"undecided":** a safety gate was neither PASS nor FAIL.

  An inconclusive outcome is **not** a qualification.
- **Window-specific safety failures** at the 180-day look, or in P180's display endpoints, are
  always reported.
  - They do not fail the candidate globally, because P365 never shows a 180-day result.
  - They do bar P180.
- **No sample extension.** There is no extension, re-run or added replication after results are
  seen. That would be repeated looking at the Monte Carlo level. An inconclusive or failed result
  leads to the stop rule (§15).
- **No escape for insufficient data.** A gate that cannot be decided is inconclusive, which blocks
  qualification.

---

## 6. Proposed gates and thresholds

Nominal levels:
- the marginal test at two-sided 0.05;
- the display procedure at total error budget q_total = 0.075 (§7);
- repeated confidence intervals at simultaneous 95% (§7).

| Gate | Kind | Scope | Limit | N |
|---|---|---|---|---|
| G1 Conditional null rejection, marginal test at 0.05 | safety | Tier P pooled | ≤ 0.065 (inherited) | 1,656 |
| G2 Unconditional false alarm H1 | safety | Tier P pooled | ≤ 0.065 (inherited) | 2,160 |
| G3 Conditional non-coverage of the displayed interval | safety | Tier P pooled | ≤ 0.07, i.e. coverage ≥ 0.93 (inherited) | 1,656 |
| G4 Trajectory complete-null FWER of the display | safety | Tier P complete-null pooled | **≤ 0.10 (inherited v2 limit kept)** | 960 |
| G5 Trajectory mixed-null FDR of the display (§8) | safety | Tier P mixed pooled | **≤ 0.10 (inherited v2 limit kept)** | 1,200 |
| G6 Assessability | adequacy | each Tier P cell | ≥ 0.90 with complete data; ≥ 0.50 under MCAR (inherited) | 240 per cell |
| G6R Assessability | adequacy | each Tier R cell, including informative missingness (as in v2 requirement (c)) | ≥ 0.70 (inherited level; v2 used it as no-fail only) | 400 / 150 per cell |
| G7 Display power, correct sign | adequacy | Tier P mixed pooled | ≥ 0.80 at τ★ = δ_design | 1,200 |
| G8 Tier R pooled | safety | 10 Tier R cells | conditional rejection ≤ 0.10; non-coverage ≤ 0.15 (inherited Tier R levels) | 1,693 |
| G9 Critical cells | safety | each of 3 cells | per-cell conditional rejection ≤ 0.10; non-coverage ≤ 0.15 | 296 per cell |
| G10 Contamination pooled | safety | 4 contamination cells | spurious display ≤ 0.10; H2 ≤ 0.15; H3 ≤ 0.10 | 850 |
| G11 Per-domain trajectory false display H1_traj | safety | Tier P pooled | ≤ 0.065 | 2,160 |
| G12 Wrong-sign display | safety | Tier P mixed pooled, δ_min domain | ≤ 0.01 | 1,200 |
| G13 Distributed contamination | safety | that cell | per-cell spurious display ≤ 0.10; H2 ≤ 0.15 | 400 |
| Vetoes | safety (FAIL only) | every cell, look and plan | per-cell conditional rejection, conditional non-coverage, H2, spurious display or family error beyond the matching tier limit | per cell |

**Notes:**
- **No v2 tolerance is loosened.**
  - v2's BH FDR limit was 0.10 (Phase 3.1 spec §10), and v3 keeps it.
  - To make a nominal procedure passable at that limit, the display procedure's own error budget is
    lowered to q_total = 0.075. That gives the same 4:3 headroom as 0.065 against 0.05.
  - **Option requiring owner approval:** keep q = 0.10 and raise the FDR and FWER limits to 0.13.
    That would be a **new, looser tolerance**. Revision 1 proposed it without saying so, and it is
    not recommended.
- **Stricter than v2:**
  - The Tier R level (0.10) becomes a pooled **pass** requirement; v2 only required "no fail".
  - The critical cells and the distributed-contamination cell get per-cell pass requirements.
  - Tier R assessability becomes a pass requirement.
- **H3** is judged at both looks. Contamination cells have complete data. At 180 days, the clean-data
  sampling error alone exceeds δ_min with probability of about 0.01 **[D, from k in §10]**.
- **Bias** (relative or standardized, as in v2) is reported for every cell. It is judged through H3
  and the coverage gates, which with m-based intervals cover what a separate bias gate would.
- **The wrong-sign limit of 0.01** is a proposal **[C]**. A calibrated W-like method has a
  wrong-sign display probability far below that at δ_min (§9.1). The gate is meant to catch gross
  sign errors, for example from contamination or misspecification.

---

## 7. The display procedure: domains, looks, intervals

**What the user sees** is an association label ("displayed": associated, with its sign) and an
interval for each domain, at the plan's looks. The procedure below is part of the frozen candidate.
Its parameters are proposals **[C]**; its error bounds are derived **[D]**.

**Display rule.**
1. At each look ℓ of the plan, the candidate produces a two-sided p-value p_jℓ for each of the four
   domains j. A refused domain has p = 1.
2. Domain j is displayed at look ℓ if it is rejected by BH (Benjamini & Hochberg, 1995) at level q_ℓ
   among the four p-values of that look.
3. The per-look levels are increments of an α-spending function of the information fraction t = D/365,
   with total Σ_ℓ q_ℓ = q_total = 0.075.

| Plan | Spending (proposed) | Per-look BH level q_ℓ |
|---|---|---|
| P365 | — | q_365 = 0.075 |
| P180 | **Pocock-type** (proposed) | q_180 = 0.0460; q_365 = 0.0290 |
| P180 | O'Brien–Fleming-type (alternative) | q_180 = 0.0112; q_365 = 0.0638 |

**Error bounds [D].** Both bounds hold under BH's own validity condition at each look: independence
or PRDS (Benjamini & Yekutieli, 2001). Correlated two-sided statistics are not guaranteed to be PRDS,
so G4 and G5 judge the actual behaviour.
- **Any false display over the whole trajectory, complete null.** At each look, BH controls FWER at
  q_ℓ. A union over looks gives P(any false display at any look) ≤ Σ_ℓ q_ℓ = 0.075.
- **Mixed nulls, over the whole trajectory.**
  - Let V_∪ and R_∪ count the null domains and all domains displayed at any look.
  - Then V_∪ ≤ Σ_ℓ V_ℓ and R_∪ ≥ R_ℓ. So FDP_∪ = V_∪ / max(R_∪, 1) ≤ Σ_ℓ V_ℓ / max(R_ℓ, 1).
  - Hence FDR_∪ ≤ Σ_ℓ FDR_ℓ ≤ q_total · m₀/m.
  - This is the trajectory FDR that G5 judges, with mixed-null families included.
- **Per-domain trajectory false display.** BH displays a null domain at look ℓ only if its p ≤ q_ℓ.
  - **The bound.** Numerical integration with the idealised Brownian model therefore gives
    P(a given null domain is displayed at any look) ≤ 0.075 (P365), 0.0638 (P180, Pocock-type) and
    0.0686 (P180, O'Brien–Fleming-type).
  - **Typical values are lower.** In a mixed family where both effects are displayed, the threshold
    for a null domain is 3q_ℓ/4. Pooled over the Tier P cells, a nominal procedure is forecast at
    about 0.04 **[C]**.
- **Per-domain error and family error are judged separately.**
  - G11 judges the per-domain error: a given null domain is ever displayed.
  - G4 judges the probability of any false display over the whole trajectory, under complete nulls.
  - G5 judges the false-display proportion, over the whole trajectory, under mixed nulls.
  - P(V_∪ ≥ 1) in mixed families is reported, not gated, because BH targets FDR.

**Intervals and practical-equivalence statements under repeated looks [C, with D for the
numbers].**
- **Repeated confidence intervals.** The interval displayed at look ℓ is a per-domain repeated
  confidence interval (RCI; Jennison & Turnbull, 1989). It uses a separate per-domain spending of
  α = 0.05 over the plan's looks.
  - P365: 95%.
  - P180, Pocock-type: z = 2.161 at 180 days and 2.199 at 365 days, i.e. 96.9% and 97.2%.
  - P180, O'Brien–Fleming-type: z = 2.791 and 1.978, i.e. 99.5% and 95.2%.
- **Interpretation.** Under the planning model, the displayed intervals cover τ★ **simultaneously**
  at all looks with probability at least 0.95. In comparison, two plain 95% intervals at 180 and 365
  days miss at least once with probability 0.083.
- **How the gates check it.**
  - G3 judges each look's RCI marginally (non-coverage ≤ 0.07).
  - Simultaneous non-coverage over the plan's looks is reported.
- **Equivalence statements** ("no association of practical size") use only the RCI (§3). They
  therefore inherit its validity across looks.
- **Association label and interval are separate.** The label comes from the BH display rule; the
  interval is per domain. An interval can exclude 0 without the domain being displayed, because BH
  is stricter across domains. The product copy must not present the interval as the association
  verdict. This is a Phase 4 wording item.

**Brownian spending is a planning approximation, not a guarantee [E for the problem, C for the
consequence].**
- **The approximation.** The spending boundaries and the bounds above assume Brownian information
  growth (Armitage, McPherson & Rowe, 1969; Lan & DeMets, 1983).
- **Where real data depart from it:** AR errors, estimated variance, irregular missingness,
  window-dependent targets τ★(D), and bootstrap p-values.
- **The check.** Every display gate (G4, G5, G11, G12) is judged on the simulated behaviour itself,
  not on the approximation.

**Monte Carlo p-value resolution [E for the principle, D for the numbers].**
- **The principle.** A Monte Carlo p-value with B resamples takes values k/(B+1). The test stays
  exact at those levels (Hope, 1968), but it loses power when a threshold falls near 1/(B+1).
- **The numbers.** The smallest BH threshold at a look is q_ℓ/4. With q_total 0.075, resolving it at
  all needs B + 1 of at least:
  - **357** at 180 days under O'Brien–Fleming-type spending;
  - **87** at 180 days and **139** at 365 days under Pocock-type spending.
- **Why Pocock-type.** For a bootstrap candidate at B = 499, Pocock-type spending is proposed for
  P180. The power cost of coarse resolution is borne by the candidate through G7, not hidden.

**Why there is no 90-day look.** Revision 1 had one. It is dropped from this protocol for two
reasons:
1. **Budget.** With the 90-day analysis, the pessimistic forecast is 53.2 CPU-hours, which exceeds
   48 (§12).
2. **Forecast power.** For W-like precision, the forecast display power at 90 days is far below the
   floor: 0.45–0.54 with Pocock-type spending, and 0.11–0.14 with O'Brien–Fleming-type spending. That
   is the equal-weight mean of the four data conditions, at δ_design.

This is a scope limit of this protocol, not a claim that shorter windows are impossible for every
method. A candidate with materially better precision would need a protocol amendment before sealing.

---

## 8. Mixed-null FDR through the FDP

- **Why the binomial does not apply directly.** FDP_∪ takes values such as 0, 1/3, 1/2 and 1, so its
  mean is not a binomial proportion.
- **Primary decision rule [D].**
  - Each trajectory's FDP_∪ is converted to a draw B_i ~ Bernoulli(FDP_∪,i). The draw uses a
    pre-registered, seeded uniform stream that is separate from all data seeds.
  - The B_i are independent, with E[B_i] = FDR_c(i).
  - **The B_i are not identically distributed across cells,** because each cell has its own FDR.
    The exact pooled test is therefore valid for the **design-weighted average** FDR (equal weights,
    R = 240 per mixed cell), by Hoeffding (1956), as for every pooled endpoint.
  - The cost of this conversion is some power, because Var(B) ≥ Var(FDP).
- **Per-cell veto.** In each mixed cell, the B_i are i.i.d. So the per-cell FDR veto is an exact
  binomial fail test.
- **Deterministic alternative [D].**
  - A Hoeffding bound for variables in [0, 1] is valid for any FDP distribution, but wider. At
    one-sided level 0.05, it needs N ≥ ln(20)/(2ε²): 600 for ε = 0.05, and 1,665 for ε = 0.03.
  - The protocol fixes one rule in advance. **Proposed:** the Bernoulli-ized exact test.
- **Reported, not used for decisions.** The replicate mean of FDP, with a t-interval or bootstrap
  interval. These are approximate.
- **[M] context.** In the v2 pilot's P-effect families, W's BH FDR was 0.04–0.07, with
  P(V ≥ 1) = 0.12–0.17.

---

## 9. Exact power, fail tests and operating characteristics

### 9.1 Exact power of each pass test at the revised denominators [D]

The test is the exact one-sided binomial test at α = 0.05. Power is not monotone in N, because X is
discrete. The "true" values are planning assumptions **[C]**.

| Gate | N | Limit | Power by assumed true value |
|---|---|---|---|
| G1 conditional null rejection | 1,656 | 0.065 | 0.809 at 0.05; 0.481 at 0.055 |
| G2 unconditional false alarm | 2,160 | 0.065 | 0.907 at 0.05; 0.606 at 0.055 |
| G3 conditional non-coverage | 1,656 | 0.07 | 0.959 at 0.05; 0.790 at 0.055 |
| G4 trajectory complete-null FWER | 960 | 0.10 | 0.851 at 0.075 (P365 nominal); 0.998 at 0.06 |
| G4, option requiring approval (limit 0.13, q 0.10) | 960 | 0.13 | 0.891 at 0.10 |
| G5 trajectory mixed FDR (Bernoulli-ized) | 1,200 | 0.10 | 0.913 at 0.075 (worst case); 1.000 at 0.0375 (q·m₀/m) |
| G7 display power (miss rate ≤ 0.20) | 1,200 | 0.80 | P(PASS) 0.044 at true power 0.80; 0.518 at 0.82; 0.998 at 0.85; 1.000 at ≥ 0.87 |
| G11 per-domain trajectory false display | 2,160 | 0.065 | 1.000 at 0.04; 0.907 at 0.05 |
| G12 wrong-sign display | 1,200 | 0.01 | 1.000 at 0.001; 0.927 at 0.003 |
| G8 Tier R pooled rejection / non-coverage | 1,693 | 0.10 / 0.15 | 1.000 / 0.997 at 0.05 / 0.07; 1.000 at non-coverage 0.08 |
| G9 critical cell rejection (per cell) | 296 | 0.10 | 0.930 at 0.05; 0.493 at 0.07 |
| G9 critical cell non-coverage | 296 | 0.15 | 1.000 at 0.05; 0.986 at 0.08; 0.830 at 0.10 |
| G10 contamination spurious / H2 / H3 | 850 | 0.10 / 0.15 / 0.10 | ≥ 0.996 at 0.05 / 0.10 / 0.06 |
| G13 distributed cell spurious / H2 | 400 | 0.10 / 0.15 | 0.981 at 0.05; 0.892 at H2 0.10 |
| G6 Tier P assessability (complete / MCAR) | 240 | 0.90 / 0.50 | 0.904 at 0.95; 0.916 at 0.60; 1.000 at ≥ 0.98 / ≥ 0.70 |
| G6R Tier R assessability (critical / other) | 400 / 150 | 0.70 | 0.999 / 0.868 at 0.80; 1.000 at 0.90 |

**Realistic acceptance [M].**
- **Under the fixed-count design, N does not depend on acceptance.** Acceptance enters only through
  the probability that m\*_c accepted trajectories exist. That equals the assessability pass
  probability above.
- **W's acceptance in the v2 pilot** was largely determined by history length:
  - **365 days:** 1.00 in every Tier P cell, including MCAR, and in the Tier R cells it ran at that
    length.
  - **R-t3 at 120 days:** 0.98.
  - **MCAR at 120 days:** 0.00, because the minimum number of kept pairs was not reached.
- **At 180 days under MCAR**, W-like acceptance is **unknown**. That is a specific risk for P180
  (§10).

**False pass.** By construction, the probability of a PASS when the true rate equals the limit is at
most 0.05 per test. Within a plan, the intersection–union structure keeps the probability of
qualifying at most 0.05 if any gate's true value is at or beyond its limit.

### 9.2 The exact count of fail and veto tests, and their thresholds [D]

| Family | Per look | Looks or plans | Total |
|---|---|---|---|
| Tier P pooled (G1, G2, G3) | 3 | × 2 looks | 6 |
| Tier P per-cell vetoes (9 cells × conditional rejection, conditional non-coverage, H2) | 27 | × 2 | 54 |
| Tier R pooled (rejection, non-coverage) | 2 | × 2 | 4 |
| Tier R per-cell vetoes (10 cells × conditional rejection, conditional non-coverage, H2) | 30 | × 2 | 60 |
| Contamination pooled (spurious display, H2, H3) | 3 | × 2 | 6 |
| Contamination per-cell vetoes (4 cells × spurious display, H2) | 8 | × 2 | 16 |
| Display pooled (G4, G5, G11, G12) | 4 | × 2 plans | 8 |
| Display per-cell vetoes: Tier P complete-null FWER (4 cells) | 4 | × 2 | 8 |
| Display per-cell vetoes: Tier P mixed FDR (5 cells) | 5 | × 2 | 10 |
| Display per-cell vetoes: Tier R family error (10 cells; FWER where all τ★ = 0, else FDR) | 10 | × 2 | 20 |
| **K_fail** | | | **192** |

So α_fail = 0.05/192 = **2.60 × 10⁻⁴**.
- **Not included.** The G9 and G13 per-cell limits are the same as the veto limits, so their FAIL
  side is the veto; they are not counted twice.
- **No fail tests for adequacy.** G6, G6R and G7 have none.

| FAIL test | N | Limit | FAIL when the observed rate is ≥ | P(FAIL) by true rate |
|---|---|---|---|---|
| G1 pooled | 1,656 | 0.065 | 0.088 | 0.14 at 0.08; 0.65 at 0.09; 0.96 at 0.10 |
| G3 pooled | 1,656 | 0.07 | 0.093 | 0.35 at 0.09; 0.84 at 0.10; 1.00 at 0.12 |
| G4 pooled | 960 | 0.10 | 0.136 | 0.89 at 0.15; 1.00 at 0.18 |
| G8 Tier R pooled rejection | 1,693 | 0.10 | 0.127 | 0.65 at 0.13; 1.00 at 0.15 |
| Veto: Tier P cell rejection (complete / MCAR) | 224 / 134 | 0.10 | 0.179 / 0.209 | 0.81 / 0.43 at 0.20; 1.00 / 0.89 at 0.25 |
| Veto: critical cell rejection | 296 | 0.10 | 0.169 | 0.36 at 0.16; 0.92 at 0.20 |
| Veto: other Tier R cell rejection | 115 | 0.10 | 0.217 | 0.36 at 0.20; 0.82 at 0.25 |
| Veto: other Tier R cell non-coverage | 115 | 0.15 | 0.287 | 0.65 at 0.30; 0.94 at 0.35 |
| Veto: contamination cell spurious display | 150 | 0.10 | 0.200 | 0.53 at 0.20; 0.94 at 0.25 |
| Veto: distributed cell H2 | 400 | 0.15 | 0.217 | 0.94 at 0.25; 1.00 at 0.57 (the v2 R-error-multi level) |
| Veto: Tier P complete-null cell FWER | 240 | 0.10 | 0.175 | 0.85 at 0.20; 1.00 at 0.25 |
| Veto: Tier R cell family error | 150 | 0.10 | 0.200 | 0.53 at 0.20; 0.94 at 0.25 |

**What this means.**
- **Outside the designated cells, vetoes detect gross failures only:** roughly twice the tier limit,
  or 4 times the nominal rate.
- **Moderate miscalibration of one cell** is controlled only through the pooled gates, except in the
  three critical cells (G9) and the distributed cell (G13).
- This is the main limitation the budget imposes (§14).

### 9.3 An indicative, partial product of pass probabilities [D, under stated simplifications]

This is **not** the probability of passing the whole protocol. It is a product of the marginal pass
probabilities of the pass tests that are not near 1 at the assumed truths.
- **The plan.** It is computed for P365.
- **The assumed truths:**
  - W-like acceptance (a ≈ 1);
  - marginal rejection 0.05 and non-coverage 0.05;
  - display FWER 0.075 and display FDR 0.0375;
  - critical-cell rejection 0.05.
- **Treated as about 1:** the other gates. At these truths, their pass probability is ≥ 0.99.

| Pass test | Pass probability |
|---|---|
| G1 | 0.809 |
| G2 | 0.907 |
| G3 | 0.959 |
| G4 | 0.851 |
| G5 | 1.000 |
| G9, three cells | 0.805 |
| **Product** (independence) | **0.48** |
| Product without G2 | 0.53 |

**How to read this product:**
- **Dependence goes both ways.** G1 and G2 share units: when a ≈ 1, G2's count contains G1's. So
  their joint pass probability is closer to the smaller marginal than to the product. Other
  dependence may go the other way.
- **Assumed truths, and the plan.** The figure holds only at the assumed truths. Qualifying P180
  additionally requires its own gates at 180 days, including G7 at 180 (§10).
- **What it means for a nominal method.** A method exactly at the nominal rates qualifies P365 with
  probability of roughly one half. The design is conservative toward users; a slightly conservative
  method fares much better.

---

## 10. Observation windows

**Forecast basis [D/M].**
- **Precision model.** SE(β̂) ≈ k/√n, with k fitted to W's empirical standard errors in the v2 pilot
  **[M]**:
  - k ≈ 1.03 with complete data at φ 0.3, and 0.88 at φ 0.6;
  - k ≈ 1.44 under MCAR at φ 0.3, and 1.20 at φ 0.6.
- **Power formula.** A Wald approximation, Power ≈ Φ(δ/SE − z).
- **Known bias of the formula.** It overstated W's bootstrap power by about 0.05–0.10 at 120 days in
  the pilot.
- **Scope.** These are forecasts for **W-like precision** only.

**Reconciliation with the reviewer's figure [D].**
- **Reproduced.** Under revision 1's three-look O'Brien–Fleming boundary at 180 days (|Z| ≥ 2.793),
  the equal-weight mean power of the four data conditions at δ_design is 0.761. The per-condition
  values are 0.868, 0.963, 0.501 and 0.713. This reproduces the reviewer's figure, and it is below
  the 0.80 floor.
- **Under the revision 2 display rule,** with BH across domains (threshold between q_ℓ/4 and q_ℓ/2 for
  the δ_design domain):

| Plan and spending | Look | Display power at δ = 0.30, by condition (complete φ 0.3 / φ 0.6 / MCAR φ 0.3 / φ 0.6) | Equal-weight mean |
|---|---|---|---|
| P365 | 365 | 1.00 / 1.00 / 0.95–0.97 / 0.99–1.00 | 0.985–0.992 |
| P180, Pocock-type | 180 | 0.92–0.95 / 0.98–0.99 / 0.61–0.70 / 0.80–0.86 | **0.82–0.87** |
| P180, Pocock-type | 365 | 1.00 / 1.00 / 0.90–0.94 / 0.98–0.99 | 0.970–0.982 |
| P180, O'Brien–Fleming-type | 180 | 0.82–0.87 / 0.94–0.96 / 0.42–0.51 / 0.64–0.72 | 0.71–0.77 |

At δ_min = 0.20, the corresponding means are:
- P365: 0.83–0.88;
- P180 at 180 days: 0.47–0.56 (Pocock-type) or 0.31–0.38 (O'Brien–Fleming-type).

**What follows [D/C]:**
- **G7 at 180 days is marginal for a W-like candidate.** The forecast mean of 0.82–0.87 comes
  **before** two losses:
  - the bootstrap power loss seen in the pilot, about 0.05–0.10;
  - any refusal under MCAR at 180 days, whose size is unknown (§9.1).

  G7 passes with probability 0.52 at a true power of 0.82, and 0.998 at 0.85. **For W-like precision,
  P180 is therefore unlikely to qualify, and P365 is the likely outcome if anything qualifies.**
- **P365 meets the floor comfortably** at δ_design for W-like precision, in every data condition.
- **These are forecasts, not limits for every method.** A candidate with better precision could
  qualify P180, and the gates decide that. Windows of 30–90 days are outside this protocol's scope
  (§7). The present evidence concerns W-like precision only.
- **Shorter histories** can still be shown descriptively, with the existing non-causal wording and
  no inferential claim. That is a product decision for Phase 4.

**Global or data-quality-specific qualification [C].**
- **Primary (proposed): global.** All gates are pooled over the data conditions with fixed equal
  cell weights, and the claim is a design-weighted average. Per-condition power and calibration are
  reported.
  - **The disclosed consequence.** Under P180, a global pass at 180 days could coexist with a power
    of about 0.61–0.70 for users with MCAR-type data at φ 0.3.
- **Owner option: data-quality-specific adequacy.**
  - **What changes.** Safety stays global. Adequacy for P180 at 180 days is judged separately for an
    observable stratum: the share of missing days, with a threshold fixed before sealing.
  - **How it is tested.** It extends the fixed sequence: P365 (global), then P180 for the
    complete-data stratum, then P180 for the MCAR-type stratum, each at α = 0.05.
  - **Units.** It uses the existing units: 720 for complete data and 480 for MCAR.
  - **Power.** G7 passes with probability 0.971 (complete data) and 0.886 (MCAR) at a true power
    of 0.85.
  - **Cost.** Calibration is then not separately shown per stratum. Showing that would need about
    1,650 conditional units per stratum, which exceeds the budget.

---

## 11. Scenarios, freezing and sealing

**Development set.** The v1/v2 generators and the `p3dev` and `p3v2dev` seeds may be used to
develop a candidate. **They never count toward qualification.**

**Frozen before sealing (in this protocol, by the owner's approval of it):**
- the cell list, the families and the R per cell (§4);
- the m\*_c values, the endpoint allocation and the primary-domain rules;
- the looks, the plans and the order of the fixed sequence;
- all limits, α_pass, α_fail and K_fail;
- the FDR decision rule and its auxiliary seed namespace;
- the evaluation seed namespace `p3v3eval|…`;
- the compute cap.

Nothing in that list may change after sealing. In particular, revision 1's permission to drop
non-critical cells before the reveal is **removed**.

**Sealed:** the numeric parameters of each family. These are written by the generator author within
the frozen families, and they satisfy the τ★ calibration of §2 rule 4.

**Sealing procedure [C]:**
1. **Separate authorship.** The generator code is written by someone who does not develop the
   candidate: for example Codex under the AGENT_BOARD rules, or the independent reviewer. The
   generator author also computes the targets τ★ and τ★_C.
2. **Calibration before commitment.** The generator author runs the τ★ checks (§2 rule 4) on clean
   runs. Those runs use a seed namespace separate from the evaluation seeds. Only "pass" or "revise"
   is reported, never parameter values.
3. **Commitment.** The SHA-256 hashes of these are committed to the repository before any candidate
   work:
   - the generator file;
   - the target file;
   - the seed namespace.

   The files themselves are held outside the repository by the owner.
4. **Freeze the candidate.** The candidate, its version, its display procedure and the analysis code
   are frozen and committed **before** the reveal.
5. **Cost projection without the sealed set.** The cost projection (§12) runs on the **development**
   generators, at the same history lengths, missingness patterns and looks. Runtime depends on
   these and on the method, not on the sealed parameter values. **No smoke run touches the sealed
   generators.** That closes the leak path in revision 1.
6. **Reveal and one run.** At launch, the files are added and their hashes are checked; any mismatch
   invalidates the pilot. There is one evaluation run under the compute cap (§12). Its result stands,
   whatever it is.
7. **No feedback loop.** After the reveal, the candidate cannot change. Any abort, including one at
   the compute cap, ends as INCONCLUSIVE (budget) and leads to §15. It never leads to a re-run.

**Why these three cells are critical.** Exposure-dependent noise, combined with error dependence,
produced the only calibration failures in v1 **[M]**: C2, R-hetero 0.164. It is the most plausible
real-data risk.

**Why distributed contamination has its own cell.** In v2, distributed entry errors
(R-error-multi) produced unconditional non-coverage of 0.57 **[M]**. Pooling it with other
contamination forms could dilute a failure of that size. So it gets a per-cell pass requirement
(G13) at R = 400.

---

## 12. Compute estimate and budget rule

**Cost per trajectory [M → forecast].**
- **Basis.** W's measured median times per dataset in the v2 pilot: 5.30 s at 90 days, 5.72 s at 120
  days and 13.39 s at 365 days, on one core. That includes 178-point φ re-estimation and B = 499
  bootstrap replicates.
- **Interpolation.** About 7.6 s at 180 days.
- **Per trajectory, looks 180 and 365.** About 21.0 s at the median, or 23.1 s with a 10% allowance
  for I/O. The pessimistic figure scales W's p90 trajectory cost to these looks: 29.1 s.
- **The same display rule applies to P365 and P180.** Both plans reuse the same estimates and
  p-values. The display rule and the RCI cost nothing measurable.

| Item | Central | Pessimistic |
|---|---|---|
| Evaluation run: 5,260 trajectories, looks 180 and 365 | 33.7 CPU-h | 42.5 CPU-h |
| Targets τ★ and τ★_C: pooled reference fits, 23 cells × 2 looks, plus clean contamination versions | ≤ 2.0 (forecast) | 2.0 |
| τ★ calibration runs by the generator author (§11 step 2) | included in the 2.0 above | |
| Cost projection on development generators: 2 trajectories × 23 cells | 0.3 | 0.4 |
| Gate computation, FDR Bernoulli-ization, reports | < 0.1 | < 0.1 |
| **Total** | **≈ 36.1** | **≈ 44.9** |

**The 48 CPU-hour forecast is conditional, not established feasibility [C].** It holds only for a
candidate with W-like cost at B = 499.
- **If the candidate needs larger B.** For example, O'Brien–Fleming-type spending at 180 days, where
  B + 1 ≥ 357 is needed just to resolve the threshold. Bootstrap cost scales roughly with B, and the
  budget would then fail.
- **If the candidate refits φ.** The feasibility report §7.1 forecasts minutes per dataset for an MM
  estimator that refits φ. That does not fit.
- **The 90-day look would break the budget.** It costs 5.3 s per trajectory, and the pessimistic
  total would rise to 53.2 CPU-hours. It was dropped for that reason (§7).

**Budget rule [C].**
1. **Before the freeze,** the cost projection on development generators (§11 step 5) forecasts the
   cost of the frozen candidate.
2. **If the projected total exceeds 48 CPU-hours, the pilot is not launched,** and P5 is recommended.
3. **The run has a hard cap of 48 CPU-hours, including every item above.** Reaching the cap ends the
   run as INCONCLUSIVE (budget). There is no re-run.
4. **Nothing is reduced to fit:** not R, not B, not the looks, the gates or the cells. Revision 1's
   permission to drop cells is removed.
5. **The margin is thin.** The pessimistic total is 3.1 CPU-hours below the cap.

---

## 13. Assumptions

1. **The generators.** Sealed generators are plausible stand-ins for real user data. Nothing here
   validates against real users. **[C]**
2. **Independence.** Trajectories are independent, given disjoint seeds. **[D]**
3. **The primary domain.** One primary domain per endpoint is enough for the exact tests. **[C]**
4. **The forecasts.** The precision model (k values) and the costs come from W in the v2 pilot. A
   different candidate changes both. **[M → C]**
5. **The planning model.** The repeated-look figures, the spending boundaries and the RCI levels
   assume Brownian information growth. They are a planning approximation; the display gates judge
   the actual behaviour. **[D under the idealisation]**
6. **The effect sizes.** δ_min and δ_design are provisional planning values until reliability data
   exist. **[C]**
7. **The look schedule.** Fixed looks at 180 and 365 days, with no inferential display before the
   plan's first look and the last result shown between looks, are acceptable to the product.
   **[C], owner decision**
8. **Acceptance.** W-like acceptance at 365 days is about 1 **[M]**. At 180 days under MCAR it is
   unknown. **[C]**

---

## 14. Unresolved limitations

1. **Gross-only per-cell detection outside the designated cells.** Outside the three critical cells
   and the distributed-contamination cell, a scenario with moderate miscalibration, for example
   rejection 0.12–0.18, can pass if the pooled average stays within its limit.
   - **What full per-cell detection would cost.** Vetoing a cell with true rejection 0.16 against
     0.10, at power 0.80 under the Bonferroni fail level, needs about 570–600 accepted trajectories
     per cell (exact; power is not monotone in N; `rev2.py` section 8). That is about 2.5 to 4 times the current R in Tier P and Tier R, which would exceed the
     budget by roughly a factor of 2.
2. **A conservative qualification probability.** A method exactly at the nominal rates qualifies
   P365 with probability of roughly one half (§9.3, a partial and indicative figure).
3. **Long windows.** For W-like precision, the likely minimum window is 365 days. P180 is marginal
   (§10).
4. **Nothing before 180 days or after 365 days.** Displays after one year need their own spending
   plan or non-overlapping windows. **[C], unresolved**
5. **Validation against simulation only.** It shows nothing about real users.
6. **Correlated domains.** Secondary domains are reported with approximate cluster-robust intervals.
   BH validity under correlated two-sided statistics is judged only empirically (G4, G5).
7. **The Bernoulli-ized FDR test is randomised.** It is exact and seeded, but a different auxiliary
   seed could change a decision near the limit.
8. **Cost for other candidates.** The budget holds for W-like cost at B = 499 only (§12).
9. **The planning approximation.** Spending and RCI levels are planned under Brownian growth. If
   real behaviour departs strongly, a candidate fails the display gates rather than being falsely
   qualified. The gates judge the actual behaviour, so this costs power, not validity.

---

## 15. Assessment against the stopping criteria, and recommendation

| Stopping criterion | Assessment |
|---|---|
| Can the criteria be made scientifically defensible? | **Yes, for the narrower claim of §1.** Every review item is addressed (Appendix B). Safety is separated from adequacy. Window selection is controlled by fixed-sequence testing. Conditional targets are fixed. One display procedure covers domains and looks. The v2 limits are kept. Refusal is guarded. Sealing does not leak. **No,** if the owner requires per-cell calibration at moderate miscalibration in **every** scenario (§14 item 1). |
| Does the compute fit 48 CPU-hours? | **Conditionally:** about 36.1 CPU-hours central and 44.9 pessimistic, for a W-like candidate at B = 499. That is not established feasibility. **No** for a costlier candidate, larger B, or a 90-day look. |
| Review allowance | Round 2 of 2 is next. After it, no further revision cycle is possible under D-052. |

**Recommendation [C].**
- **Submit this revision for the second and final independent review.**
- **If the review finds a remaining defect that cannot be fixed without another cycle,** recommend
  P5. Do not revise again.
- **If the review accepts it,** the owner decides whether Phase 3 still has value. The following
  conditions must hold for it to continue:
  1. **The product accepts fixed looks.** That means looks at 180 and 365 days, no inferential
     display before the first look, and the dated last result shown between looks. If continuous
     re-testing must stay, **P5**.
  2. **The likely outcome is acceptable.** For a W-like candidate, that is inference only from about
     365 days (P365), with P180 possible only for a materially more precise candidate. If inference
     is needed from 30–90 days, this protocol cannot provide it, and **P5**.
  3. **Gross-only per-cell detection outside the designated cells is accepted.** If not, the compute
     exceeds the budget, and **P5**.
  4. **The candidate's projected cost fits** (§12 rule 2). If not, **P5**.
- **My reading.** These criteria are defensible. But for W-like methods they point to an inferential
  display that serves only users with about a year of data. Closing Phase 3 (P5) is a legitimate
  outcome if the owner judges that insufficient.

---

## 16. Not done

- **No Track B work**, and no estimator was implemented.
- **No simulation.** The only computations were:
  - exact binomial arithmetic;
  - deterministic numerical integration;
  - re-use of existing pilot rows.
- **No change to protocol v2**, its seeds or its reports. No confirmation run.
- **No production change.** The production association analysis (SCORING_SPEC §9.2) is unchanged.
  Its repeated-look limitation is noted for the Phase 4 audit.
- **No merge** of PRs #14–17. All negative evidence and decision records are preserved.

---

## Appendix A: reproducing the numbers

The scripts are in `docs/validation/v3-criteria-calcs/`. They use Python 3 and numpy only, and are
deterministic: no random numbers and no simulation. Run them from that folder.

| Script | What it computes |
|---|---|
| `rev2.py` (revision 2) | m\*_c; pass-test power at the revised denominators; K_fail and the fail and veto thresholds; display spending, per-domain bounds, display power and RCI levels; Monte Carlo resolution; G7 at 180 days and the strata option; the §9.3 product; compute. Its output is in `rev2.out`. |
| `calc.py`, `ops.py`, `ops2.py`, `chk.py`, `chk2.py`, `looks.py`, `win.py` (revision 1) | revision 1's tables. `looks.py` (crossing probabilities, the three-look boundaries) and `win.py` (the k model) are still used for the 0.761 reconciliation. |

---

## Appendix B: response to independent review round 1

The reviewer's verdict was major revision; the reviewer did not recommend P5 yet. The reviewer
reproduced these revision 1 figures:
- the G1, G3 and G4 exact powers;
- the R = 200 veto threshold and its power;
- the three-look Brownian crossing probability and the spending boundaries.

**1. Qualification logic.**

| Item | Response | Where |
|---|---|---|
| G7 FAIL vs global failure | Safety and adequacy are separated. Adequacy endpoints (G6, G6R, G7) have no FAIL state. | §5.3 |
| Early-window inadequacy disqualifies the window, not the candidate | Inadequacy at 180 days bars P180 only. | §5.3, §5.6 |
| Global safety failure vs window-specific inadequacy | FAILED means a safety FAIL at the 365-day look or in P365's display. A FAIL at 180 days bars P180 and is reported. | §5.6 |
| False-qualification control under window selection | Two pre-specified plans, tested by fixed-sequence testing (P365, then P180) at α 0.05 each (Westfall & Krishen, 2001). Each plan is an intersection–union test (Berger, 1982). Any false plan qualification has probability ≤ 0.05. | §5.4 |
| Freeze one candidate | Exactly one frozen candidate, including its display procedure. Benchmarks never qualify. | §5.1 |
| Exact number of fail and veto tests | K_fail = 192, enumerated; α_fail = 2.60 × 10⁻⁴. | §9.2 |

**2. Pooled and conditional endpoints.**

| Item | Response | Where |
|---|---|---|
| Endpoint-by-cell allocation with denominators | Full table. | §4 |
| Generated vs accepted | Generated R per cell, and a fixed accepted count m\*_c per cell. | §4 |
| Conditional OCs under realistic acceptance | Under fixed m\*_c, N is fixed. Acceptance enters via assessability pass probabilities. W's pilot acceptance is cited, and MCAR at 180 days is flagged as unknown. | §9.1 |
| Fixed population target for pooled conditional rates | θ_cond = Σ m\*_c r_c / Σ m\*_c. The weights are fixed by design, and the first m\*_c accepted trajectories in seed order are i.i.d. Hoeffding then applies with fixed N. | §4 |
| Bernoulli-ized FDP draws not identically distributed | Stated. The pooled test is for the design-weighted average; per-cell vetoes are i.i.d. | §8 |
| §8.3 product mislabelled | Relabelled as an indicative, partial product of marginal pass probabilities, with dependence caveats. | §9.3 |

**3. Scenario-specific safeguards.**

| Item | Response | Where |
|---|---|---|
| Keep the narrower pooled-calibration claim | Kept and sharpened. | §1 |
| Distributed contamination | Its own cell at R = 400 with per-cell pass gates G13 (spurious display ≤ 0.10, H2 ≤ 0.15), plus vetoes. | §4, §6, §11 |
| Assessability for Tier R and contamination | Tier R: per-cell ≥ 0.70 (G6R, pass). Contamination: none, inherited, because refusal is correct; all its endpoints are unconditional. | §4, §6 |
| Refusal cannot conceal scenario-specific failure | Per-cell floors, conditional vetoes at any m, unconditional contamination gates, and the residual argument. | §4 |
| FDR 0.10 → 0.13 | Identified as a new, looser tolerance. Revision 2 keeps 0.10 and lowers the display budget to q_total 0.075. The 0.13 option needs owner approval and is not recommended. | §6, §9.1 |

**4. Effect sizes and power.**

| Item | Response | Where |
|---|---|---|
| Provisional planning values | Stated as such. | §3 |
| Power against τ★ | Effect domains are calibrated so that \|τ★(D) − δ\| ≤ 0.02 at both looks, before sealing. Power is P(A ∧ displayed ∧ correct sign) at τ★ = δ_design. | §2, §3 |
| Correct direction and wrong sign | Correct sign is required for power. Wrong-sign display is a safety gate, G12 ≤ 0.01. | §3, §6 |

**5. Repeated looks.**

| Item | Response | Where |
|---|---|---|
| One display procedure across domains and looks | BH per look at the α-spending increments q_ℓ, with Σ q_ℓ = 0.075. | §7 |
| Per-domain vs any-false-display | G11 (per domain, any look); G4 (any false display, complete null, whole trajectory); G5 (trajectory FDR, mixed null). Bounds are derived. | §7 |
| Mixed nulls in the false-display assessment | FDR_∪ ≤ Σ_ℓ FDR_ℓ ≤ q_total·m₀/m, judged by G5. | §7 |
| Intervals and equivalence under repeated looks | Per-domain RCIs with simultaneous 95% coverage under the planning model. Equivalence is stated only from the RCI. The label and the interval are distinguished. | §7 |
| Brownian spending as an approximation | Stated. All display gates judge the simulated behaviour. Monte Carlo p-value resolution is quantified. | §7 |

**6. Observation windows.**

| Item | Response | Where |
|---|---|---|
| The 0.761 forecast | Reproduced (0.868, 0.963, 0.501, 0.713 → 0.761). Under revision 2's rule, the forecast is 0.82–0.87 (Pocock-type) or 0.71–0.77 (O'Brien–Fleming-type), before bootstrap and refusal losses. | §10 |
| Reconcile with the 0.80 floor | G7 at 180 days is marginal for W-like precision: P180 is unlikely, and P365 is the likely outcome. Pass probability is given as a function of true power. | §9.1, §10 |
| No universal impossibility claims | Removed. Shorter windows are a scope limit of this protocol for W-like precision. | §7, §10 |
| Global vs data-quality-specific | Global is primary. Data-quality-specific adequacy is an owner option within the fixed sequence, with units and power stated. | §10 |

**7. Sealing and compute.**

| Item | Response | Where |
|---|---|---|
| Smoke tests must not expose sealed information | The cost projection runs on development generators only. No run touches the sealed set before the reveal, and there is no feedback loop after it. | §11 |
| Freeze inclusion and allocation before sealing | Listed. The permission to drop cells is removed. | §11 |
| All overheads in the budget | Targets, calibration runs, the projection and the gate computation are added. Totals: 36.1 central and 44.9 pessimistic. | §12 |
| 48 CPU-hours as conditional | Stated, with the conditions under which it fails. | §12 |
| No reduction to fit | Rule 4; the cap ends the run as INCONCLUSIVE. | §12 |

---

## References

Only references used in this draft. DOIs were resolved in Crossref on 2026-12-20. Resolution
confirms existence and metadata, not support for a particular claim.

- Armitage, P., McPherson, C. K., & Rowe, B. C. (1969). Repeated significance tests on accumulating data. *Journal of the Royal Statistical Society, Series A*, 132(2), 235–244. https://doi.org/10.2307/2343787
- Benjamini, Y., & Hochberg, Y. (1995). Controlling the false discovery rate: a practical and powerful approach to multiple testing. *JRSS B*, 57(1), 289–300. https://doi.org/10.1111/j.2517-6161.1995.tb02031.x
- Benjamini, Y., & Yekutieli, D. (2001). The control of the false discovery rate in multiple testing under dependency. *Annals of Statistics*, 29(4), 1165–1188. https://doi.org/10.1214/aos/1013699998
- Berger, R. L. (1982). Multiparameter hypothesis testing and acceptance sampling. *Technometrics*, 24(4), 295–300. https://doi.org/10.1080/00401706.1982.10487790
- Gelman, A., & Tuerlinckx, F. (2000). Type S error rates for classical and Bayesian single and multiple comparison procedures. *Computational Statistics*, 15(3), 373–390. https://doi.org/10.1007/s001800000040
- Hoeffding, W. (1956). On the distribution of the number of successes in independent trials. *Annals of Mathematical Statistics*, 27(3), 713–721. https://doi.org/10.1214/aoms/1177728178
- Hope, A. C. A. (1968). A simplified Monte Carlo significance test procedure. *JRSS B*, 30(3), 582–598. https://doi.org/10.1111/j.2517-6161.1968.tb00759.x
- Howard, S. R., Ramdas, A., McAuliffe, J., & Sekhon, J. (2021). Time-uniform, nonparametric, nonasymptotic confidence sequences. *Annals of Statistics*, 49(2), 1055–1080. https://doi.org/10.1214/20-AOS1991
- Jennison, C., & Turnbull, B. W. (1989). Interim analyses: the repeated confidence interval approach. *JRSS B*, 51(3), 305–334. https://doi.org/10.1111/j.2517-6161.1989.tb01433.x
- Lan, K. K. G., & DeMets, D. L. (1983). Discrete sequential boundaries for clinical trials. *Biometrika*, 70(3), 659–663. https://doi.org/10.1093/biomet/70.3.659
- O'Brien, P. C., & Fleming, T. R. (1979). A multiple testing procedure for clinical trials. *Biometrics*, 35(3), 549–556. https://doi.org/10.2307/2530245
- Pocock, S. J. (1977). Group sequential methods in the design and analysis of clinical trials. *Biometrika*, 64(2), 191–199. https://doi.org/10.1093/biomet/64.2.191
- Schuirmann, D. J. (1987). A comparison of the two one-sided tests procedure and the power approach for assessing the equivalence of average bioavailability. *Journal of Pharmacokinetics and Biopharmaceutics*, 15(6), 657–680. https://doi.org/10.1007/BF01068419
- Westfall, P. H., & Krishen, A. (2001). Optimally weighted, fixed sequence and gatekeeper multiple testing procedures. *Journal of Statistical Planning and Inference*, 99(1), 25–40. https://doi.org/10.1016/S0378-3758(01)00077-5

Further sources (Wilson intervals, Monte Carlo design and pre-registration) are as cited in
`docs/STATISTICAL_ENGINE_PHASE3_2_FEASIBILITY.md`.
