# Statistical engine, Phase 3 Track A: protocol-v3 validation criteria (draft for review)

**Status.** Draft. It is desk work only.
- **No estimator** was implemented.
- **No simulation was run.** Every number below is one of three kinds:
  - exact binomial arithmetic;
  - deterministic numerical integration;
  - figures taken from the existing Phase 3.1 pilot rows (`docs/validation/p3v2-pilot-rows.json`).
- **Protocol v2 is unchanged**, and no confirmation was started.
- **Production is unchanged**, and PRs #14–17 are not merged.
- **No pilot is authorised by this document.**

**Authority.** Owner decision of 2026-12-20 (D-052).
- It accepts the Phase 3.2 feasibility report (revision 3, `75c40f2`) as the basis for the decision.
- It authorises **Option A only: Track A, the design of validation criteria.** Track B is not
  started.
- **Budget:**
  - one deliverable;
  - a target of 3 desk hours;
  - at most two independent-review rounds;
  - any future pilot must fit within 48 CPU-hours.
- **Stop rule.** If the criteria cannot be made scientifically defensible, the compute exceeds the
  budget, or the review allowance is exhausted, recommend closing Phase 3 (P5).
- **Scientific requirements are not weakened to fit the budget.**

**Evidence labels.** The labels are those of the feasibility report:
- **[E]** established, cited with a DOI;
- **[M]** MindIndex pilot evidence;
- **[D]** derived here: exact arithmetic or numerical integration;
- **[C]** conjecture or proposal.

Every threshold in this draft is a proposal **[C]** for review and owner decision, unless it is
marked as inherited from protocol v2.

**Relation to protocol v2 and D-050.**
- **Protocol v2's stop rule** said "there is no v3 and no tuning against these scenarios" (Phase 3.1
  spec §12). D-050 recorded the negative result under that rule. Both stay unchanged.
- **This draft exists by a later, explicit owner decision (D-052).** It designs criteria only.
- **It does not reopen v2.** Nor does it re-score or relabel any v2 result. v2's data, seeds and
  generators can never qualify a method under v3: they are development material at most (§10).

---

## Contents

1. Scope and the claim a qualification would support
2. Common scientific estimands
3. Minimum practically meaningful effect size
4. Units, events and endpoints
5. Decision logic: pass, fail, inconclusive, and qualification
6. Proposed thresholds
7. Mixed-null FDR through the FDP
8. Exact Monte Carlo power and operating characteristics
9. Repeated looks in a continuously updated analysis
10. Defensible minimum observation windows
11. Scenarios: development set, sealed evaluation set, sealing procedure
12. Compute estimate and budget rule
13. Assumptions
14. Unresolved limitations
15. Assessment against the stopping criteria, and recommendation
16. Not done

---

## 1. Scope and the claim a qualification would support

A method that qualifies under these criteria would support **only** the following claim.

> For a single user's daily data over the qualified window, the method's test of the
> previous-day exposure association is:
> - calibrated on average over the sealed evaluation scenarios, within the stated harm limits;
> - free of gross scenario-specific failure;
> - assessable often enough;
> - powered at the stated design effect;
> - and it controls false displays across the scheduled looks.

It would **not** support:
- a causal claim;
- a population norm;
- calibration under data-generating processes outside the sealed family;
- per-scenario calibration at moderate miscalibration, except for the designated critical cells
  (§6, §14).

---

## 2. Common scientific estimands

**Fixed before any estimator is chosen.** These are the same for every candidate (feasibility report
§3.2 item 6).

| Symbol | Definition | Role |
|---|---|---|
| τ_S | Structural total effect of +30 min of true exposure on day d − 1 on the domain score on day d, in the generator, including mediated paths. | Reported only. τ★ − τ_S is the identification gap and is never judged as estimator error. |
| **τ★** | The **common observational target**: the probability limit of the reference least-squares projection of the domain score on the recorded exposure (in units of 30 minutes), the M1 covariates, the intercept and the within-window day, with calendar AR(1) errors. It is computed on **clean** data by the pooled pseudo-true fit of protocol v2 §6.2: stacked series, G = 10 groups, ⌈60,000/D⌉ series per group, and the same precision requirement. | The calibration target for every candidate (rejection, coverage, bias, harm). |
| τ★_C | τ★ of the same generator with contamination switched off, using the same seeds. | The target in contamination cells. |

**Rules [C]:**
1. **No method-specific target.** A candidate whose own functional differs from τ★ (an MM slope, a
   weighted projection) is judged against τ★. The difference counts as bias and may be reported
   separately.
2. **One τ★ per window.** τ★ depends on the window length D, because of trends, practice and
   finite-window design. The targets are computed for each look D ∈ {90, 180, 365} (§9).
3. **Null domains.** Analytic zeros follow protocol v2 §6.1. Every other target is numeric, with
   its standard error reported.
4. **Imprecise targets.** A target that fails the precision requirement makes the dependent
   endpoints **inconclusive**, never pass.

---

## 3. Minimum practically meaningful effect size

**The scale.** Domain scores are z-values relative to the user's own baseline, in units of the
"usual day-to-day spread" (SCORING_SPEC). Effects are stated per +30 minutes of previous-day
short-form video.

| Quantity | Proposed value | Use |
|---|---|---|
| δ_min, the minimum practically meaningful effect | **0.20** baseline-spread units per +30 min | the harm tolerance Δ in H3; interpretation; the disclosure of what the method can miss |
| δ_design, the design effect for the power floor | **0.30** baseline-spread units per +30 min (the v1/v2 generator's planted effect) | the power floor (§6) and the minimum window (§10) |

**Rationale [C]:**
- **What δ_min means.** An effect of 0.20 per 30 minutes means a +90-minute day goes with a
  0.6-spread lower score.
  - The exposure SD in the generator is 30.8 minutes, so δ_min corresponds to about 4% of daily
    score variance.
  - An effect much smaller than that would be hard to act on for an individual.
- **No validated individual change threshold exists.** No reliability coefficient exists yet either
  (SCORING_SPEC "Evidence still needed"). The scores include measurement error, so true-score
  effects are larger than observed ones. **δ_min must be revisited once the reliability study
  exists.**
- **Why δ_design is larger than δ_min.** δ_design is set above δ_min because, with W-like
  precision, a power floor at δ_min cannot be met within 365 days for users with typical
  missingness (§10). That is a property of the data, not of these criteria. It is disclosed, not
  hidden.
- **Owner choice.** The owner may set the power floor at δ_min = 0.20 instead. The consequence is
  stated in §10: defensible windows would become about 1 year or more, and P5 is likely for users
  with missing data.

**Equivalence reporting (optional, for the product) [C].** "No association of practical size" may
be stated only when the whole interval lies inside (−δ_min, +δ_min). This is the
two-one-sided-tests logic (Schuirmann, 1987). It is evaluated like any other interval, under the
repeated-look rules of §9.

---

## 4. Units, events and endpoints

**The independent unit is a trajectory.** One trajectory is one simulated user history of 365 kept
days, analysed cumulatively at the scheduled looks D ∈ {90, 180, 365} (§9).
- Trajectories are independent: each has its own seed, and cells use disjoint seed streams.
- Looks within a trajectory are **not** independent. Each endpoint is evaluated per look, with the
  trajectory as the Bernoulli unit.
- **One pre-specified primary domain per endpoint and trajectory.** Domains within a trajectory are
  correlated, so the exact binomial tests use one primary domain per trajectory and endpoint. The
  primary domain rotates across cells by a fixed rule. All other domains are reported as secondary,
  with cluster-robust intervals.

**Events, per trajectory, look and domain** (feasibility report §6.5):
- A: the method accepts the dataset and returns an estimate;
- I: an interval is computed;
- C: the interval contains the target;
- an accepted dataset with a failed interval counts as **not covering**.

| Endpoint | Definition | Denominator |
|---|---|---|
| Assessability a | P(A) | trajectories |
| Conditional null rejection | P(reject \| A), null domain | accepted trajectories, m |
| Unconditional false alarm H1 | P(A ∧ reject), null domain | trajectories |
| Conditional coverage CC | P(I ∧ C \| A). It is undefined when m = 0 and is then reported as undefined. | m |
| Unconditional non-coverage H2 | P(A ∧ ¬(I ∧ C)) = P(A)·(1 − CC) | trajectories |
| Unconditional estimation harm H3 | P(A ∧ \|β̂ − τ\| > δ_min) | trajectories |
| Unconditional power | P(A ∧ reject), domain with τ★ = δ_design | trajectories |
| Complete-null FWER | P(at least one BH rejection), family with all τ★ = 0 | trajectories |
| Mixed-null FDR | E[FDP], FDP = V / max(R, 1) for the BH family | trajectories (§7) |
| Trajectory false display H1_traj | P(a null domain is displayed as an association at **any** scheduled look) | trajectories (§9) |

**Refusal [D].**
- Every unconditional harm metric (H1, H2, H3, H1_traj) can be improved by refusing more.
- Every conditional metric becomes selective when refusal depends on the outcome.
- Therefore no endpoint is sufficient alone. Qualification uses joint gates (§5).

---

## 5. Decision logic: pass, fail, inconclusive, and qualification

**Per endpoint.** Each endpoint has a pre-specified limit and gets one of three states.

| State | Rule for a harm-type endpoint with limit θ_max (larger is worse) | Rule for a benefit-type endpoint with floor θ_min (assessability, power) |
|---|---|---|
| **PASS** | The exact one-sided binomial test rejects H₀: θ ≥ θ_max at α_pass = 0.05 | The exact test rejects H₀: θ ≤ θ_min at α_pass = 0.05 |
| **FAIL** | The exact one-sided test rejects H₀: θ ≤ θ_max at α_fail = 0.05 / K_fail (Bonferroni over all fail and veto tests) | The exact test rejects H₀: θ ≥ θ_min at α_fail |
| **INCONCLUSIVE** | neither | neither |

**Why these two levels [E for the principles; D for the application].**
- **Pass tests need no multiplicity correction.** Qualification requires that **every** gate
  passes. This is an intersection–union test: if each component is tested at level α, the overall
  claim "all gates hold" is tested at level α (Berger, 1982).
- **Fail tests are corrected.** One fail ends qualification, so the chance of a false fail is the
  chance of a union of events. Controlling it needs a family-wise correction. The v2 rules had none,
  and they produced the "coin-flip" false fails that the feasibility report §6.2 quantifies.
  Bonferroni is used for planning; Holm is allowed and is uniformly more powerful.
- **Pooled tests across cells are valid for the average rate.** For independent Bernoulli units
  with unequal rates p_i and mean p̄, Hoeffding (1956) shows that the binomial(N, p̄) tails bound the
  Poisson-binomial tails beyond the mean: P(X ≤ c) for c ≤ Np̄ − 1, and P(X ≥ c) for c ≥ Np̄ + 1.
  The rejection regions of the pass and fail tests lie in these regions. So the exact binomial pass test on a
  pooled count remains valid, and conservative, for the **average** rate over cells. It says nothing
  about a single cell, which is why per-cell vetoes exist.

**Overall decisions (pre-registered) [C].** Let L* be the set of looks {90, 180, 365}.
- **QUALIFIED with minimum window n_min** if all of the following hold:
  1. every global gate passes: Tier R pooled, the critical cells, contamination and the repeated-look
     gate;
  2. no FAIL and no veto occurs anywhere;
  3. n_min is the smallest look in L* at which every Tier P gate passes **at that look and at every
     larger look**.
- **FAILED** if any FAIL or veto occurs. The failing endpoint, cell and look are reported.
- **INCONCLUSIVE** otherwise. An inconclusive outcome is **not** a qualification. It is reported as
  such.
- **No sample extension.** There is no extension, re-run or added replication after results are
  seen. That would be repeated looking at the Monte Carlo level. An inconclusive result leads to
  the stop rule (§15), not to more replications.
- **No escape for insufficient data.** v2 let conditional endpoints with m < 100 drop out
  ("insufficient data"). In v3, a mandatory gate that cannot be decided is **inconclusive**, which
  blocks qualification. This closes the gap through which F3 went unjudged.

---

## 6. Proposed thresholds

Nominal levels: two-sided tests at α = 0.05, 95% intervals, BH at q = 0.10.

| Gate (all mandatory) | Scope | Limit | Kind | Units per look (planned) |
|---|---|---|---|---|
| G1 Conditional null rejection | Tier P, pooled | ≤ 0.065 (inherited from v2) | pass/fail | 1,800 |
| G2 Unconditional false alarm H1 | Tier P, pooled | ≤ 0.065 (inherited) | pass/fail | 1,800 |
| G3 Conditional coverage | Tier P, pooled | ≥ 0.93, i.e. non-coverage ≤ 0.07 (inherited) | pass/fail | 1,800 |
| G4 Complete-null FWER (BH) | Tier P null families, pooled | ≤ 0.13 (1.3 × q, the same ratio as 0.065/0.05) | pass/fail | 800 |
| G5 Mixed-null FDR (BH) | Tier P mixed families, pooled | ≤ 0.13 (§7) | pass/fail | 800 |
| G6 Assessability | each Tier P cell | ≥ 0.90 with no missingness; ≥ 0.50 under MCAR (inherited) | pass/fail | 200 per cell |
| G7 Power floor | Tier P effect cells, pooled | P(A ∧ reject \| τ★ = δ_design) ≥ 0.80 | pass/fail | 800 |
| G8 Tier R null rejection and coverage | Tier R, pooled over all 10 cells | rejection ≤ 0.10; coverage ≥ 0.85 (inherited Tier R levels) | pass/fail | 2,250 |
| G9 Critical cells | each of 3 critical Tier R cells (§11) | **per-cell** rejection ≤ 0.10 and coverage ≥ 0.85 | pass/fail | 400 per cell |
| G10 Contamination | pooled over contamination cells | spurious H1 ≤ 0.10; H2 ≤ 0.15; H3 ≤ 0.10 at looks ≥ 180 | pass/fail | 600 |
| G11 Trajectory false display | Tier P null domains | H1_traj ≤ 0.065 over the scheduled looks (§9) | pass/fail | 1,800 |
| V Per-cell vetoes | every cell, endpoint and look | rejection > 0.10; non-coverage > 0.15; FWER > 0.20; H2 > 0.15 | fail only | per cell |

**Notes:**
- **Inherited values are kept.** No v2 tolerance is loosened. The Tier R level (0.10) becomes a
  pooled **pass** requirement: v2 only required "no fail" in Tier R. The critical cells add a
  per-cell pass requirement that v2 did not have.
- **H3 is judged only at looks ≥ 180.** At 90 days the sampling error alone exceeds δ_min often:
  the clean-data SE is about 0.12 **[M]**, so P(|error| > 0.20) ≈ 0.10. H3 at 90 days is reported,
  not judged.
- **Equivalence margins are not used for false-positive rates.** Conservativeness is judged through
  G7, as the feasibility report recommends.
- **Bias** (relative or standardized, as in v2) is reported for every cell and judged through H3
  and the coverage gates. No separate bias gate is added: with m-based intervals, a bias gate
  duplicates coverage and H3.

---

## 7. Mixed-null FDR through the FDP

- **Why the binomial does not apply.** In a mixed-null family, FDP = V / max(R, 1) takes values
  such as 0, 1/3, 1/2 and 1, so its mean is not a binomial proportion.
- **Primary decision rule, exact [D].** Each replicate's FDP is converted to an independent
  Bernoulli draw B_i ~ Bernoulli(FDP_i), using a pre-registered, seeded uniform stream that is
  separate from all data seeds.
  - Then E[B_i] = FDR, and the B_i are i.i.d. across trajectories.
  - The exact binomial tests of §5 apply to Σ B_i with no approximation.
  - The cost is some power, because Var(B) ≥ Var(FDP).
- **Deterministic alternative [D].** A Hoeffding-type bound for variables in [0, 1] is valid for any
  FDP distribution, but wider.
  - At one-sided level 0.05, it needs N ≥ ln(20)/(2ε²): 600 trajectories for ε = 0.05, and 1,665
    for ε = 0.03.
  - The protocol fixes one of the two rules in advance. **Proposed:** the Bernoulli-ized exact test.
- **Reported, not used for decisions.** The replicate mean of FDP, with a t-interval or bootstrap
  interval. These intervals are approximate and give no exact finite-sample guarantee.
- **[M] context.** In the v2 pilot's P-effect families, W's BH FDR was 0.04–0.07, while P(V ≥ 1)
  was 0.12–0.17. So the cruder bound FDR ≤ P(V ≥ 1) would be too loose to pass at 0.13, and it is
  not used.

---

## 8. Exact Monte Carlo power and operating characteristics

### 8.1 Exact power of each pass test [D]

The test is the exact one-sided binomial test at α = 0.05: reject H₀: θ ≥ θ_max when X ≤ c, where
c is the largest value with P(X ≤ c | θ_max) ≤ 0.05.
- Power is not monotone in N, because X is discrete.
- "Stable from" means power stays at or above the target for **every** N from that value up to
  5,000, the numerically checked range. Nothing is claimed above 5,000.

| Endpoint | Limit | True value assumed | Power 0.80: smallest N / stable from | Power 0.90: smallest N / stable from | Power at planned N |
|---|---|---|---|---|---|
| G1/G2 null rejection | 0.065 | 0.05 | 1,508 / 1,625 | 2,073 / 2,188 | 0.848 (N = 1,800) |
| G3 non-coverage | 0.07 | 0.05 | 882 / 961 | 1,213 / 1,291 | 0.968 (1,800) |
| G4 complete-null FWER | 0.13 | 0.10 | 708 / 767 | 974 / 1,032 | 0.842 (800) |
| G5 mixed FDR (Bernoulli-ized) | 0.13 | 0.10 (worst case) / 0.05 (pilot-like) | 708 / 767; 89 / 98 | 974 / 1,032; 108 / 127 | 0.842 / 1.000 (800) |
| G7 power floor (miss rate ≤ 0.20) | 0.80 | true power 0.90 / 0.85 | 82 / 94; 365 / 398 | 112 / 124; 501 / 528 | 1.000 / 0.982 (800) |
| G8 Tier R pooled rejection | 0.10 | 0.05 / 0.07 | 179 / 203; 549 / 593 | 239 / 263; 748 / 792 | 1.000 / 0.994 (2,250) |
| G6 assessability | 0.90 | 0.98 | 61 / 61 | 76 / 89 | 1.000 (200) |
| G9 critical cell rejection | 0.10 | 0.05 / 0.07 | — | — | 0.981 / 0.625 (400) |
| G9 critical cell non-coverage | 0.15 | 0.05 / 0.08 / 0.10 | — | — | 1.000 / 0.997 / 0.892 (400) |
| G10 spurious / H2 / H3 | 0.10 / 0.15 / 0.10 | 0.03 / 0.08 / 0.04 | — | — | 1.000 each (600) |

**False pass.** By construction, the probability of a PASS when the true rate equals the limit is
at most 0.05 per test. For example, a critical cell with true rejection 0.16 passes G9 with
probability below 10⁻⁴ at N = 400.

### 8.2 Fail tests and vetoes [D]

- **Planning size.** K_fail ≈ 207 fail and veto tests: 23 cells × 3 endpoint types × 3 looks.
  Bonferroni then gives α_fail = 0.05/207 = 2.4 × 10⁻⁴.
- **Pooled fail tests** at N:

  | Endpoint | Fail when the observed rate is ≥ | P(FAIL) by true rate |
  |---|---|---|
  | G1 null rejection (N = 1,800) | 0.087 | 0.16 at 0.08, 0.70 at 0.09, 0.98 at 0.10 |
  | G3 non-coverage (1,800) | 0.092 | 0.38 at 0.09, 0.87 at 0.10, 1.00 at 0.12 |
  | G4 FWER (800) | 0.175 | 0.66 at 0.18, 0.97 at 0.20 |
  | G8 Tier R rejection (2,250) | 0.123 | 0.84 at 0.13, 1.00 at 0.15 |

- **Per-cell vetoes:**

  | Endpoint | R per cell | Veto when the observed rate is ≥ | P(veto) for a calibrated cell | Power by true rate |
  |---|---|---|---|---|
  | null rejection | 150 / 200 | 0.200 / 0.185 | < 10⁻¹⁰ | 0.53 / 0.73 at 0.20; 0.94 / 0.99 at 0.25 |
  | non-coverage | 150 / 200 | 0.267 / 0.250 | < 10⁻¹⁷ | 0.84 / 0.95 at 0.30 |
  | FWER | 150 / 200 | 0.327 / 0.310 | < 10⁻¹³ | 0.75 / 0.90 at 0.35 |
  | H2 | 150 | 0.267 | < 10⁻¹⁷ | 0.84 at 0.30; 1.00 at 0.57 (the v2 R-error-multi level) |

- **What this means.** Per-cell vetoes detect **gross** failures only, roughly 4–5 times the
  nominal rate. Moderate cell-specific miscalibration is controlled in only two ways:
  - on average, by the pooled gates;
  - per cell, only in the three critical cells (G9).

  This is the main limitation the budget imposes (§14, §15).

### 8.3 Operating characteristics of the whole decision [D]

**Probability that a method qualifies**, approximated as the product of the pass probabilities.
This assumes independence between endpoints, which the shared trajectories make only approximate.
It covers two Tier P looks (180 and 365) and the critical cells.

| Truth assumed | Per look (G1–G5) | Two looks | Critical cells | Overall |
|---|---|---|---|---|
| Exactly at nominal (rejection 0.05, FWER 0.10) | 0.69 | 0.48 | 0.89 | **≈ 0.43** |
| Pilot-like (rejection 0.05, FWER 0.096) | 0.75 | 0.57 | 0.89 | ≈ 0.51 |
| Slightly conservative (rejection 0.045, FWER 0.09) | 0.93 | 0.86 | 0.97 | ≈ 0.83 |

- **For a harmful method, qualification probability is at most 0.05.** If any gate's true value is
  at its limit, the intersection–union test bounds the qualification probability by 0.05. This
  holds whatever the other gates do.
- **The design is deliberately conservative.** A method that sits exactly at the nominal rates
  qualifies only about half the time. Raising each pass test's power to 0.95 would roughly double
  the Tier P size, from 1,800 to 2,700 units for G1. That exceeds the budget (§12).

---

## 9. Repeated looks in a continuously updated analysis

**The problem [E].** Repeating a fixed-level test as data accumulate inflates the probability of a
false finding (Armitage, McPherson & Rowe, 1969). An app that recomputes its association on every
visit is exactly this setting. SCORING_SPEC §9.2 already lists it as a limitation of the
production analysis.

**Size of the inflation [D].**
- **Method.** Numerical integration of a Brownian motion with an exact recursive grid. It is
  idealised: i.i.d. Gaussian information increments, known variance, and one null domain.
- **Check.** It reproduces the known equal-spacing values: 0.083, 0.107, 0.142, 0.194 and 0.248
  for 2, 3, 5, 10 and 20 looks.
- **P(|Z| > 1.96 at any look) for one null association:**

  | Look schedule | Looks | P(ever falsely significant) |
  |---|---|---|
  | One fixed look | 1 | 0.050 |
  | 90, 180, 365 days | 3 | 0.114 |
  | Every 30 days from 90 to 365 | 11 | 0.165 |
  | Weekly from 90 to 365 | 41 | 0.201 |
  | Daily from 90 to 365 | 276 | 0.228 |
  | Daily from 14 to 365 (current production minimum of 14 pairs) | 352 | 0.364 |

**Requirement for v3 [C].**
1. **A fixed look schedule.** The user-facing inferential result is updated only at pre-specified
   information milestones. Proposed: 90, 180 and 365 days of kept data. Between milestones the
   last result is shown, labelled with its date. Continuous re-testing is not validatable within
   the budget, because every look multiplies the cost (§12).
2. **Alpha spending across the looks.** For example, a Lan–DeMets O'Brien–Fleming-type spending
   function (Lan & DeMets, 1983; O'Brien & Fleming, 1979). Computed here for information fractions
   90/365, 180/365 and 1:
   - two-sided boundaries |Z| ≥ 3.947, 2.793 and 1.978;
   - nominal p ≤ 0.0001, 0.0052 and 0.0479.

   A Pocock-type function (Pocock, 1977) gives 2.372, 2.372 and 2.222. Anytime-valid confidence
   sequences are an alternative that tolerates any look schedule (Howard, Ramdas, McAuliffe &
   Sekhon, 2021). Their efficiency at these sample sizes is **[C]**.
3. **G11 judges the behaviour the user actually sees.** H1_traj, the probability that a null
   domain is displayed at any scheduled look, must pass ≤ 0.065. A candidate that tests at a fixed
   level at each look would fail G11 by design: 0.114 > 0.065.
4. **After 365 days.** Not covered. Continuing beyond one year needs its own spending plan, or
   non-overlapping yearly windows. **[C], unresolved.**

**Consequence for power [D].** Spending moves power to the last look. Under the O'Brien–Fleming-type
boundaries, the 90-day look has almost no power. See the next section.

---

## 10. Defensible minimum observation windows

**Rule.** n_min is the smallest scheduled look at which every Tier P gate passes, including the
power floor G7, at that look and all later looks (§5).

**Forecast from existing evidence [D/M].**
- **The precision model.** SE(β̂) ≈ k/√n, with k fitted to W's empirical standard errors in the
  v2 pilot **[M]**:
  - k ≈ 1.03 with no missingness at φ 0.3, and 0.88 at φ 0.6;
  - k ≈ 1.44 under MCAR at φ 0.3, and 1.20 at φ 0.6.
- **The power formula.** Power ≈ Φ(δ/SE − z_crit), a Wald approximation.
- **Cross-check against the pilot.** At 60 days the formula agrees with W's pilot power. At 120 days
  it overstates it by about 0.05–0.10: W's bootstrap test is less powerful than a Wald test. Pilot
  values: 0.48–0.49 at 60 days and 0.76–0.77 at 120 days (φ 0.3, no missingness); 0.62–0.68 and
  0.95–0.97 at φ 0.6.

**Power by look**, with a fixed 1.96 critical value | with the O'Brien–Fleming-type boundary of §9:

| Data | δ | 90 days | 180 days | 365 days |
|---|---|---|---|---|
| No missingness, φ 0.3 | 0.30 | 0.79 \| 0.12 | 0.97 \| **0.87** | 1.00 \| 1.00 |
| No missingness, φ 0.6 | 0.30 | 0.90 \| 0.24 | 1.00 \| **0.96** | 1.00 \| 1.00 |
| MCAR, φ 0.3 | 0.30 | 0.51 \| 0.02 | 0.80 \| 0.50 | 0.98 \| **0.98** |
| MCAR, φ 0.6 | 0.30 | 0.66 \| 0.06 | 0.92 \| 0.71 | 1.00 \| **1.00** |
| No missingness, φ 0.3 | 0.20 | 0.45 \| 0.02 | 0.74 \| 0.43 | 0.96 \| **0.96** |
| MCAR, φ 0.3 | 0.20 | 0.26 \| 0.00 | 0.46 \| 0.18 | 0.76 \| 0.75 |

**Days needed for power 0.80 with one fixed look** (two-sided 0.05):

| Data | δ = 0.20 | δ = 0.30 |
|---|---|---|
| No missingness, φ 0.3 / 0.6 | 209 / 152 | 93 / 68 |
| MCAR, φ 0.3 / 0.6 | 407 / 283 | 181 / 126 |

**What follows [D/C]:**
- **Windows of 30–60 days are not defensible** for inferential display at δ_design = 0.30, whatever
  the calibration. Power there is about 0.5 even with one look and no missing data [M].
- **With repeated-look control, the earliest defensible window is about 180 days** for users with
  complete data, and **365 days** for users with MCAR-type missingness.
- **At δ_min = 0.20, only 365 days** reach the 0.80 floor, and only with complete data.
- **Shorter histories can still be shown descriptively,** with the existing non-causal wording and
  without an inferential claim. That is a product decision for Phase 4, not part of these criteria.
- **These are forecasts for W-like precision.** A different estimator changes k. G7 in the pilot
  decides.

---

## 11. Scenarios: development set, sealed evaluation set, sealing procedure

**Development set.** The v1/v2 generators and the `p3dev` and `p3v2dev` seeds may be used to
develop a candidate. **They never count toward qualification.**

**Sealed evaluation set (proposed families) [C].** New generator code, written before any candidate
method work. The families below are fixed now; their parameters are sealed.

| Tier | Cells | R per cell | Contents (families, not parameters) |
|---|---|---|---|
| P | 9 | 200 | null and mixed-effect families (effects at δ_min and δ_design in different domains) × φ ∈ {0.3, 0.6} × {none, MCAR}; one measured-confounding cell |
| R, critical | 3 | 400 | exposure-dependent heteroskedasticity; heteroskedasticity together with AR errors; error dependence beyond AR(1) |
| R, other | 7 | 150 | heavy tails; drift; practice; informative missingness; feedback; legitimate high-exposure days; stronger cross-domain correlation |
| Contamination | 4 | 150 | single entry error; several entry errors; a different error form (for example transposed digits or duplicated days); an entry error with an outcome shock |

**Why these three cells are critical.** Exposure-dependent noise, combined with error dependence,
produced the only calibration failures in v1 **[M]** (C2, R-hetero 0.164). It is the most plausible
real-data risk. Those cells therefore get a per-cell pass requirement (G9) rather than only a gross
veto.

**Sealing procedure [C]:**
1. **Separate authorship.** The generator code is written by an agent or person who does not
   develop the candidate method, for example Codex under the AGENT_BOARD rules, or the independent
   reviewer.
2. **Commitment.** Before any candidate work, the SHA-256 hash of the generator file and of the
   seed namespace `p3v3eval|…` is committed to the repository. The file itself is held outside the
   repository by the owner.
3. **Reveal at launch.** At pilot launch the file is added, and its hash is checked against the
   commitment. Any mismatch invalidates the pilot.
4. **Freeze first.** The method, its version and the analysis code are frozen and committed before
   the reveal.
5. **One run.** One evaluation run. Its result stands, whether qualified, failed or inconclusive.

---

## 12. Compute estimate and budget rule

**Cost per trajectory [M → forecast].**
- **Basis.** W's measured median times per dataset in the v2 pilot: 5.30 s at 90 days, 5.72 s at
  120 days and 13.39 s at 365 days, on one core. That includes 178-point φ re-estimation and
  B = 499 bootstrap replicates.
- **Interpolation.** About 7.6 s at 180 days. A trajectory analysed at 90, 180 and 365 days costs
  about 26.3 s at the median, or **29 s with a 10% overhead allowance**. At the 90th percentile it
  costs about 36.4 s.
- **Benchmarks.** Not run, apart from a cheap OLS reference.

| Block | Cells × R | Trajectories |
|---|---|---|
| Tier P | 9 × 200 | 1,800 |
| Tier R critical | 3 × 400 | 1,200 |
| Tier R other | 7 × 150 | 1,050 |
| Contamination | 4 × 150 | 600 |
| **Total** | 23 cells | **4,650** |

| Scenario | CPU-hours |
|---|---|
| Central (29 s per trajectory) | 37.5 |
| Pessimistic (p90 cost for every trajectory, 36.4 s) | 47.0 |
| Reference targets (pooled GLS fits, forecast) | ≤ 1 |
| **Central total / pessimistic total** | **≈ 38.5 / ≈ 48.0** |

**Budget rule [C].**
1. A smoke run on the sealed generators, with 2 trajectories per cell and seeds separate from the
   evaluation, projects the cost of the actual frozen candidate.
2. **If the projection exceeds 48 CPU-hours, the pilot is not launched.**
3. R, B, the looks and the gates are never reduced to fit.
4. The only permitted adjustment is to drop whole non-critical cells, with a written scientific
   justification, before the reveal. Otherwise P5 is recommended (§15).
5. **A candidate costlier than W.** For example, MM with φ re-estimation by refitting, which the
   feasibility report §7.1 forecasts at minutes per dataset, would not fit. That is a constraint on
   Track B, not a reason to change these criteria.
6. The pessimistic total already sits at the 48 CPU-hour limit, so the margin is **thin**.

---

## 13. Assumptions

1. **The generators.** Sealed generators are plausible stand-ins for real user data. Nothing here
   validates against real users. **[C]**
2. **Independence.** Trajectories are independent, given disjoint seeds. **[D]**
3. **The primary domain.** One primary domain per endpoint is enough for the exact tests. The other
   domains are secondary. **[C]**
4. **The forecasts.** The precision model (k values) and the per-dataset costs come from W in the v2
   pilot. A different candidate changes both. **[M → C]**
5. **The repeated-look model.** The figures assume Brownian information growth. Real data with AR
   errors and estimated variance follow it only approximately. **[D under the idealisation]**
6. **The effect sizes.** δ_min and δ_design are planning assumptions until reliability data exist.
   **[C]**
7. **The look schedule.** A fixed schedule (90, 180, 365) is acceptable to the product. If it is
   not, the repeated-look gate cannot be validated within budget. **[C], owner decision**

---

## 14. Unresolved limitations

1. **Gross-only per-cell detection.** Outside the three critical cells, a scenario with moderate
   miscalibration, for example rejection 0.12–0.18, can pass if the pooled average stays within its
   limit.
   - Vetoing a cell with true rejection 0.16 against 0.10, at power 0.80 under the Bonferroni fail
     level, needs about 590–600 trajectories per cell (exact; power is not monotone in R).
   - For all 20 non-critical cells, that adds about 8,550 trajectories, for a total of about 107
     CPU-hours. That is roughly 2.2 times the budget.
2. **A conservative qualification probability.** A method exactly at the nominal rates qualifies
   with probability of only about 0.4–0.5 (§8.3). This protects users, but it can reject a good
   method.
3. **Long windows.** Defensible inferential windows are about 180–365 days, and longer for small
   effects with missing data (§10). This is a property of daily single-user data at these effect
   sizes, not of any method.
4. **Nothing past one year.** The repeated-look rules cover only the first 365 days.
5. **Validation against simulation only.** It shows nothing about real users. Real-data checks
   would need the reliability study and consented data, outside Phase 3.
6. **Correlated domains.** Domains within a trajectory are correlated. Secondary domains are
   reported with cluster-robust intervals only, which are approximate.
7. **The Bernoulli-ized FDR test is randomised.** It is exact and reproducible (seeded), but two
   analysts with different auxiliary seeds can reach different decisions near the limit. The
   Hoeffding alternative is deterministic but wider.
8. **Cost for other candidates.** The forecasts hold for W-like candidates only. A robust estimator
   with φ re-estimation by refitting would not fit.

---

## 15. Assessment against the stopping criteria, and recommendation

| Stopping criterion | Assessment |
|---|---|
| Can the criteria be made scientifically defensible? | **Yes, for the narrower claim of §1.** Average calibration within inherited tolerances; per-cell calibration for the three critical cells; gross-failure vetoes elsewhere; joint gates; control of repeated looks; sealed generators. **No,** if the owner requires per-cell calibration at moderate miscalibration in **every** scenario. |
| Does the compute fit 48 CPU-hours? | **Yes, narrowly,** for a W-like candidate: 38.5 CPU-hours central and 48.0 pessimistic. **No** for a candidate several times costlier. |
| Review allowance | Round 1 of 2 is pending. |

**Recommendation [C].**
- **Accept the criteria for independent review** with the narrower claim in §1. This draft does not
  pre-judge any method.
- **Decide three product-level questions before any further phase.** They determine whether
  Phase 3 still has value:
  1. **Fixed look schedule (90, 180, 365) and spending.** If continuous re-testing must stay, the
     user-facing behaviour cannot be validated within the budget, and **P5 is recommended**.
  2. **Inferential display only from about 180 days** (complete data) or 365 days (MCAR-type data).
     If inference is needed from 30–90 days, no design can provide adequate power at δ_design, and
     **P5 is recommended**.
  3. **Accept gross-only per-cell detection outside the critical cells.** If not, the compute exceeds
     the budget, and **P5 is recommended**.
- **My reading.** These criteria are defensible, but they show that a qualifying method would serve
  only users with about 6–12 months of data, at moderate effects. Whether that justifies Track B is
  an owner decision. Closing Phase 3 (P5) is a legitimate outcome if it does not.

---

## 16. Not done

- **No Track B work**, and no estimator was implemented.
- **No simulation.** The only computations were:
  - exact binomial arithmetic;
  - deterministic numerical integration for the repeated looks and the spending boundaries;
  - re-use of existing pilot rows.
- **No change to protocol v2**, its seeds or its reports. No confirmation run.
- **No production change.** The production association analysis (SCORING_SPEC §9.2) is unchanged.
  Its repeated-look limitation is noted for the Phase 4 audit.
- **No merge** of PRs #14–17. All negative evidence and decision records are preserved.

---

## Appendix: reproducing the numbers

The scripts are in `docs/validation/v3-criteria-calcs/`. They use Python 3 and numpy only, and are
deterministic: no random numbers and no simulation. Run them from that folder.

| Script | What it computes |
|---|---|
| `calc.py` | exact pass-test power (§8.1); per-cell veto thresholds and power (§8.2) |
| `ops.py`, `ops2.py` | critical-cell and contamination power; operating characteristics; pooled fail tests (§8.2, §8.3) |
| `chk.py`, `chk2.py` | R needed to veto 0.16 against 0.10 (§14); N for power 0.95 (§8.3) |
| `looks.py` | repeated-look crossing probabilities and spending boundaries (§9) |
| `win.py` | power by look, and days needed (§10) |

---

## References

Only references used in this draft. DOIs were resolved in Crossref on 2026-12-20. Resolution
confirms existence and metadata, not support for a particular claim.

- Armitage, P., McPherson, C. K., & Rowe, B. C. (1969). Repeated significance tests on accumulating data. *Journal of the Royal Statistical Society, Series A*, 132(2), 235–244. https://doi.org/10.2307/2343787
- Benjamini, Y., & Hochberg, Y. (1995). Controlling the false discovery rate: a practical and powerful approach to multiple testing. *JRSS B*, 57(1), 289–300. https://doi.org/10.1111/j.2517-6161.1995.tb02031.x
- Berger, R. L. (1982). Multiparameter hypothesis testing and acceptance sampling. *Technometrics*, 24(4), 295–300. https://doi.org/10.1080/00401706.1982.10487790
- Hoeffding, W. (1956). On the distribution of the number of successes in independent trials. *Annals of Mathematical Statistics*, 27(3), 713–721. https://doi.org/10.1214/aoms/1177728178
- Howard, S. R., Ramdas, A., McAuliffe, J., & Sekhon, J. (2021). Time-uniform, nonparametric, nonasymptotic confidence sequences. *Annals of Statistics*, 49(2), 1055–1080. https://doi.org/10.1214/20-AOS1991
- Lan, K. K. G., & DeMets, D. L. (1983). Discrete sequential boundaries for clinical trials. *Biometrika*, 70(3), 659–663. https://doi.org/10.1093/biomet/70.3.659
- O'Brien, P. C., & Fleming, T. R. (1979). A multiple testing procedure for clinical trials. *Biometrics*, 35(3), 549–556. https://doi.org/10.2307/2530245
- Pocock, S. J. (1977). Group sequential methods in the design and analysis of clinical trials. *Biometrika*, 64(2), 191–199. https://doi.org/10.1093/biomet/64.2.191
- Schuirmann, D. J. (1987). A comparison of the two one-sided tests procedure and the power approach for assessing the equivalence of average bioavailability. *Journal of Pharmacokinetics and Biopharmaceutics*, 15(6), 657–680. https://doi.org/10.1007/BF01068419

Further sources (Wilson intervals, BH and BY under dependence, Monte Carlo design and pre-registration)
are as cited in `docs/STATISTICAL_ENGINE_PHASE3_2_FEASIBILITY.md`.
