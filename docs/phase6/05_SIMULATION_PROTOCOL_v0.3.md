# Phase 6 simulation protocol, version 0.3 (DRAFT, NOT FROZEN)

**Status.** Revised draft for independent review (session 5, 2026-12-22). It answers review S4 (`reviews/S4-review.md`).
- No pilot, target run, freeze or confirmation run is authorised, and none was run.
- Versions 0, 0.1 and 0.2 are kept unchanged. Errors in v0.2 are corrected in §12. Where v0.3 says "as v0.2", that text applies.
- Once version 1 is frozen, any change is a recorded deviation, and no threshold may move after results are seen.

**Evidence labels:** [F] repository fact; [L] verified source; [M] mathematical or exact numerical implication; [D] my derivation;
[T] target run v0.2; [E] exploratory result on development seeds; [P] projection; [H] hypothesis; [J] engineering judgment;
[U] unknown.

## 0. Where each review S4 item is answered

| Review S4 item | Answer | Section |
|---|---|---|
| Finding 1: universal wording on P7 | Replaced by the demonstrated mismatch and the conditions | §2.3 |
| Finding 2, §3.1: Check 5 | Pre-committed, fresh seeds, 8,000 datasets: **PASS** for the unadjusted interval | §9 |
| Finding 3: adjusted tail at look 120 | Elevated by about a third at look 120, not later | §4.2, §9 |
| §3.2: first look | Kept as the default until Check 10. New evidence favours day 180 | §4.1 |
| §3.3: flatQ | Paired evaluation done. Neither policy is recommended; it stays a flag | §6 |
| §3.4: G5, mixture metric | Betting tests for both sides, weights, grid and stopping fixed | §8.3 |
| §3.5: manifest v0.3 | Written, mechanism implemented and tested, not executed | §5 |
| §3.6: degrees of freedom, R01 | t(n − k) stays; R01's bias was mostly noise | §6, §9 |
| §4: exposures | Union bound conditional on a validation per exposure. E = 1 proposed | §4.3 |
| §5: equivalence | Removed from the first objective, kept as a diagnostic | §3 |
| §6: A-4 | `A4_DESIGN_SPEC_v0.2.md` | §7.2 |
| §7: CPU time | Process CPU recorded | §11 |

## 1. Aims and the limits of any claim

As v0.2 §1. One addition, from the owner-facing review: **the passive engine is one of three layers** (personal measurement, passive
association, randomized personal experiment). This protocol covers the second and prepares the third. It validates nothing on real
users.

## 2. Estimands and truth

### 2.1 Estimands

- **θ_E3 (m1), look-specific, stays the only primary passive estimand.** Definition as v0.2 §2.1. θ_dyn, β, forecast gain: as v0.2.
- **ITT effect of an assigned day** for the randomized design: `A4_DESIGN_SPEC_v0.2.md` §3.

### 2.2 Truth used for scoring

- As v0.2 §2.2 for the 47 cells. The 13 new cells are specified in `TARGET_RUN_SPEC_v0.3.md`.
- **The target is a pooled projection, not the mean of a single user's estimates [E].** With reporting error the mean estimate is
  closer to zero: −0.0165 (10%) at look 120 and −0.0054 (3%) at look 360 in C24; at most −0.003 from look 120 on without reporting
  error (R01).
  - *Reason [D]:* each user's own trend and mean are removed from a persistent exposure, so the true exposure loses variance and the
    reporting error does not.
  - *Consequence:* negligible for coverage (0.07 of a standard error), towards caution for direction, against caution for equivalence.
  - The pooled target is kept. Bias tables name this offset.

### 2.3 P7 and θ_E3

- **Demonstrated.** At look 360 the P7-REML mean is 0.54β against θ_E3 = 0.83β in C24, and 0.44β against 0.82β in D02. In R01, without
  reporting error, it is 0.92β against 0.97β [E][T].
- **Equality is shown only at the design null,** where both are 0 [D].
- **Equality cannot be assumed** when at least one of these holds:
  1. the recorded exposure has error and the true exposure persists (Proposition 4, derived for a simplified model);
  2. the effect lasts longer than one day, or changes over time;
  3. which days are observed depends on the state.
  - The generator adds rounding, clipping and floors, which the derivation does not cover. So no general statement about all non-null
    cells is made. v0.2 did make one, and it is withdrawn.
- **The same issue appears in the randomized design [E]:** with carryover GLS returns 0.83 of the lag-1 effect and OLS 0.99.
- P7 stays a design-null diagnostic. P3's negative result is permanent. The K1/K2 verdict of Check 4 stays FAIL.

## 3. Displayed statements

- **Equivalence leaves the first production-oriented objective** (review S4 §5). Two statements remain: the directional statement
  and "Not enough reliable data yet to say", with the wording and truth conditions of v0.2 §3.
- Equivalence is still computed as a diagnostic. None was displayed in 16,000 datasets [E].
- The 6–18 years of v0.2 are only the time after which the half-width falls below SESOI. An 80% chance of showing equivalence would need
  about 11–38 years on the reviewer's calculation, which I reproduced [P].

## 4. Looks, multiplicity and the display sequence

### 4.1 Looks

- **Two separate requirements for any inferential statement:**
  1. the observation period has reached the first analysed look;
  2. there are at least 60 eligible rows [J]. The refusal at 30 rows was never enough: at look 90 (about 51 rows) the adjusted tail is
     1.5 × nominal [E]. In the current cells this condition never binds after look 120. **A sparse-logging cell is needed to test it.**
- Days 30, 60 and 90 are descriptive only. Day 90 as a first inferential look stays an unevaluated alternative for the sequence (only its
  marginal error was measured, in Check 8).
- **First analysed look: day 120 is no longer supported with c = 2.948.** On fresh seeds the family error over the nine looks is 0.076
  [0.067, 0.087] in C04 [E].

| Candidate | First look | c | Worst null cell | Correct by day 360, relative | Status |
|---|---|---|---|---|---|
| v0.2 | 120 | 2.948 | 0.076 | 1.00 | Measured on fresh seeds; outside the limits in C04 |
| **A (proposed)** | 180 | 2.948 | 0.053 | 0.95 | Post hoc |
| B | 120 | 3.10 | 0.052 | 0.78 | Post hoc |

  Candidates A and B were chosen on the same data that produced these numbers. They need Check 10 (§9.2). No candidate is claimed to
  be optimal.

### 4.2 Critical values

- Constant boundary, Bonferroni over D = 4 domains, t(n − k) mapping, as v0.2 §4.2. The constants are correct for their model
  (reviewer's quadrature: 2.94795).
- **The model is not quite right [E][M].** It assumes information proportional to days. The estimates have less information early
  (0.24–0.32 of the final one at look 120, assumed 0.33) and are less correlated across looks. With exact normal margins that raises the
  path rate from 0.0125 to 0.0136–0.0140.
- The second cause is the marginal tail at early looks: 1.34 × nominal at look 120 (Checks 5 and 8 together), about nominal from look
  240.
- For candidate A the nominal seven-look constant is 2.866. Using 2.948 is a safety margin of 3%, not a derivation [J].

### 4.3 Exposures

- **Development uses E = 1, short video, pre-specified.** The product decision on E is the owner's.
- The union bound (limits a/E and u/E) is valid under any dependence, but only if **each** exposure has its own marginal guarantee. The
  short-video generator gives none for sleep, stress or total screen time. Each needs its own generator specification and validation.
- **The family contains every inferential path the user can open,** including other views of the same analysis. An additional habit in the
  Compare screen, a different period or a second conditioning set each count.

### 4.4 Scoring across the sequence

As v0.2 §4.3.

## 5. Cells

- **Manifest v0.3 (draft): 60 cells** = 47 of v0.2 plus X01, U01–U04 and H01–H08 (`TARGET_RUN_SPEC_v0.3.md`). The early-saving mechanism is
  implemented and covered by continuity tests. The targets are not computed.
- **Proposed in addition [J]:** one sparse-logging cell per null family (for example 45% of days complete at half the logging rate), to test the
  60-row condition. Not in the manifest yet.
- **Not covered:** heteroskedastic session noise, seasonal change, a share of early saving that drifts, exposures other than short video.

## 6. Methods

| ID | Role in v0.3 |
|---|---|
| **P3R**, t(n − k) | **Only candidate for θ_E3.** Its unadjusted interval passed Check 5. That supports continued development. It does not qualify the display policy |
| P3R with the integrated reference (T2) | Recorded alternative. Tail 0.0027 at look 120 against 0.0032 nominal, but 5.9% wider at look 180 against a limit of 5%. Not adopted |
| P3R with a Satterthwaite-type df (T1) | Rejected for now: undefined in 27–57% of look 120 fits, up to 14% wider |
| P3 | Removed (permanent negative result) |
| P7-REML-t | Design-null diagnostic only |
| P8 (θ_dyn) | Secondary, separately labelled |
| B1 | Prequential forecast, as v0.1 |
| P1, P2, W | As v0.2 |

- **flatQ stays a recorded flag.** Within a cell flagged analyses miss about twice as often (C04 at look 120: 0.086 against 0.039). A refusal
  brings all four null cells inside the limits but removes 40% of the correct statements (limit 20%). Changing the boundary achieves the
  same for 5–22% [E, post hoc].
- **Refusals:** fewer than 60 eligible rows (new, §4.1), singular design, partial leverage above 0.5.

## 7. Measures

### 7.1 Passive engine

As v0.2 §7, plus:
- **display reliability:** wrong statements among displayed statements, for all four domains, at null shares 0.25, 0.50, 0.75 and 0.90
  (§8.3);
- the offset between the pooled target and the mean estimate (§2.2).

### 7.2 Randomized design

`A4_DESIGN_SPEC_v0.2.md`: size, power for one primary domain, OLS estimate of the ITT effect, achieved reduction, first stage.

## 8. Gates

Three zones as v0.2: PASS if U < u and L ≤ a, one-sided 0.05 bounds. FAIL if L > a. INCONCLUSIVE otherwise.

### 8.1 What a pooled pass means

As v0.2 §8.1. **New evidence that the warning was needed [E]:** the pooled any-false rate over four null cells is 0.0607 [0.056, 0.065], inside
the PASS zone, while C04 alone is in the FAIL zone.

### 8.2 Gate table

| Gate | Unit | a | u | Change |
|---|---|---|---|---|
| G1, G2 | Domain × look, pooled over a family's cells | 0.06 | 0.075 | — |
| G3 | Family event, design-null cells | 0.06 | 0.075 | — |
| G4 | Path | 0.02 | 0.05 | — |
| G4F | Family event over all domains and looks, per family | 0.06 | 0.075 | — |
| **G4F-cell (new)** | The same event in each null cell, at least 2,000 datasets per cell. The gate fails if any cell's lower bound at 0.05/K exceeds 0.06 | 0.06 | — | Added because pooling hid C04 |
| G5 | §8.3 | 0.05 | 0.10 | Betting test |
| **G5-all (proposed)** | §8.3, all four domains | open | open | Needs the owner |

G4F-cell is proposed **after** seeing that C04 would be flagged. On the Check 5 data, C04's lower bound at 0.05/4 is 0.063 [M], so the current
rule would fail it.

### 8.3 G5 and the display-level measures

**G5 (dataset level, effect domains).** R = Σ w_k f_k / Σ w_k d_k: the probability of at least one false display among datasets with at least one
display.

- **The betting test is the formal gate, on both sides.** With W_i(r) = F_i − r·D_i and dataset weights a_i ≤ 1:
  - upper, H₀ R ≥ u: E_U = mean over λ of Π(1 − λa_iW_i(u)), 0 ≤ λ ≤ 1/(1 − u);
  - lower, H₀ R ≤ a: E_L = mean over λ of Π(1 + λa_iW_i(a)), 0 ≤ λ ≤ 1/a.
  - Reject at 20. Error at most 0.05 each (independence, AM–GM, Markov) [D, upper side confirmed by review S4].
- **PASS** if E_U ≥ 20 and E_L < 20. **FAIL** if E_L ≥ 20. **INCONCLUSIVE** otherwise, which includes too few displays.
- **Fixed now:**
  - equal weight for every dataset;
  - λ grid upper: (u − p)/(u(1 − u)) at p = 0, 0.01, …, 0.06; lower: (p − a)/(a(1 − a)) at p = 0.08, 0.10, 0.125, 0.15, 0.20, 0.30, 0.50;
  - stopping only at the end of a balanced block (one dataset of every cell), never inside one.
- **Operating characteristics [M]** (`gate_design_v03.out`):

| Datasets with a display | PASS up to | FAIL from | P(PASS) at a true 0.01 / 0.03 / 0.05 |
|---|---|---|---|
| 37 | 0 | 7 | 0.69 / 0.32 / 0.15 |
| 100 | 3 | 13 | 0.98 / 0.65 / 0.26 |
| 300 | 16 | 28 | 1.00 / 0.99 / 0.67 |
| 1,000 | 69 | 74 | 1.00 / 1.00 / 1.00 |

- **Its price:** false decisions at the boundary occur with probability about 0.001 instead of 0.05. It is valid and very conservative. With
  the new speed the answer is a larger sample, not a weaker test.
- Pooled Clopper–Pearson is shown next to it as a description.

**G5 cannot see the main reliability risk [E].**
- In effect domains a false display is a wrong sign, which happens in at most 1.4% of the datasets with a display. G5 will pass almost
  surely and says little.
- False displays come from the domains **without** an association. In the β 0.20 cells, 5–27% of the datasets with any display contain a
  wrong one. At a null share of 0.90, 16–66% of the displayed statements are wrong.
- This follows from low power, not from a broken error rate: few correct statements compete with a fixed rate of false ones.

**Proposed: G5-all.** The same dataset-level ratio over all four domains. The cell weights set the null share. It has M = 1, so it can be gated
from 37 displays on, if none is wrong. **Its limits and null share are product decisions:** how many of the people who are shown something may be
shown something wrong.

**Mixture metric (statement level).** Wrong statements / all statements, the dataset as the unit, counts divided by the largest possible number M.
- Over the whole sequence M = 36, and a PASS needs 421 error-free datasets with three statements each. It is reported, not gated.
- At one look M = 4 and 49–142 are enough. It can be gated there if wanted.

## 9. Evidence

### 9.1 Session 5 checks (exploratory, `EXPLORATORY_S5_PLAN.md`)

| Check | Result |
|---|---|
| 5 | Unadjusted 95% interval: 24 of 24 comparisons PASS (0.044–0.061). Any false statement over nine looks: 0.049–0.076, C04 outside the limits |
| 6 | flatQ as a refusal: safe, 40% fewer correct statements. No policy recommended |
| 7 | R01 bias at look 120 −0.0030 (0.0013). Session 4's +0.048 was mostly noise |
| 8 | t(n − k) meets the rule, narrowly. No replacement does |
| 9 | Randomization test holds its size. Power at day 120: 0.44 (β 0.20) and 0.87 (β 0.40) with daily "no video" |

### 9.2 Check 10 (proposed, not run, needs approval)

- **Question.** Does a boundary exist that keeps the family error inside the limits in **every** null cell?
- **Design.** Candidates A (180, 2.948) and B (120, 3.10), paired on the same fresh datasets: C02, C04, C06, C08, 3,000 each, seeds
  `p6dev|check10|…`. About 25 CPU-min.
- **Rule.** Per candidate and cell: PASS if the upper 0.05 bound is below 0.075 and the lower bound at most 0.06. A candidate passes if all four
  cells pass. If both pass, the one with more correct statements on the Check 6 data is proposed, which is A.
- **Power [M].** One cell passes with probability 1.00 at a true 0.05 and 0.95 at 0.06.
- **Worth running only if the passive engine is kept** (§10).

## 10. Usefulness

**Measured, no longer only projected [E].** Probability of a correct direction in one effect domain by day 360 at β 0.20 (θ_E3 0.16–0.17), 1,000
datasets per cell, MCSE at most 0.010:

| C17 | C18 | C19 | C20 | C21 | C22 | C23 | C24 | Mean |
|---|---|---|---|---|---|---|---|---|
| 0.124 | 0.102 | 0.130 | 0.079 | 0.232 | 0.164 | 0.229 | 0.081 | 0.143 |

- **Against the reviewer's provisional U1** (0.50 by day 360 at θ_E3 0.16; not confirmed by the owner): not met in any core cell. The largest
  upper bound is 0.25.
- Among the boundaries studied that keep all four null cells inside the limits, none raises the mean by more than 11% of its value (post hoc,
  same data). The limit is the information in the data.
- **The randomized design in the same world:** 0.44 at day 120 for one pre-specified domain with "no video" days, 0.18 with "30 minutes less".

**Recommendation [J].**
1. **Do not run the passive pilot.** Its two main questions are answered at larger sizes than it had planned (120 per null cell, 60 per effect
   cell): the interval is calibrated in four null cells, and usefulness is far below any plausible minimum in eight core cells. The stress and
   near-boundary cells stay open. They matter only if the engine is kept.
2. If the owner wants the passive engine as a rarely speaking layer: Check 10, then the target run, then the stress cells.
3. Put the main effort into the measurement layer (reliability per day) and the randomized design. Both designs gain from the first.
4. Decide what display reliability users must get (G5-all) before any wording work.

## 11. Budget and decisions

**Budget** (`budget_v03.out`; process CPU, start-up included, unless marked):

| Stage | CPU-hours | v0.2 estimate |
|---|---|---|
| Session 5, Checks 5–9 (done) | 1.31 | — |
| Target run v0.3, 13 cells × 4,000 | 0.31 (elapsed-time rate) | — |
| Check 10 | 0.42 | — |
| Passive pilot at v0.2 sizes | 0.26 | 4.6 |
| Passive pilot, 57 cells × 1,000, with B1 | 4.1 | — |
| Confirmation at v0.2 sizes | 0.87 | 15.4 |
| Confirmation, 57 cells × 2,000, with B1 | 8.2 | — |
| A-4 grid, 24 configurations × 2,000 | 1.4 | 6.9 |

- P3R takes 0.127 s per dataset (nine looks, four domains) against 4.38 s before. B1's 0.13 s is an old elapsed-time figure.
- **Cost no longer limits the sample size.** The v0.2 sizes were set by cost: with 120 datasets a null cell passes the family rule with
  probability 0.28 at a true 0.05, with 2,000 it is 1.00 [M]. Sizes should now follow from precision.

| # | Decision | Who |
|---|---|---|
| 1 | U1 (reviewer's proposal: θ_E3 0.16, 50%, day 360) | owner |
| 2 | E = 1, short video | owner |
| 3 | Passive engine: stop, or keep as a rarely speaking layer | owner, reviewer |
| 4 | Randomized design: is "no short video on random days for 120 days" acceptable? | owner |
| 5 | G5-all: tolerated share of users with a wrong statement, and the assumed null share | owner, reviewer |
| 6 | Check 10 and candidate A | reviewer |
| 7 | G4F-cell | reviewer |
| 8 | Execution of the target run v0.3 | reviewer |
| 9 | 60 eligible rows, and a sparse-logging cell | reviewer |

## 12. Corrections to version 0.2 (v0.2 itself is unchanged)

| v0.2 location | Error | Correction |
|---|---|---|
| §2.3 "Elsewhere they differ" | A universal claim from a simplified derivation | §2.3 |
| §4.1 | Day 120 "costs no usefulness" was shown; that it keeps the family error was assumed | Measured: it does not in C04 (§4.1) |
| §4.2 | "Information proportional to rows" taken as harmless | Raises the path rate by 9–12% (§4.2) |
| §5.2 | "An earlier day cannot be completed or corrected later" | A log screen left open past midnight can (`TARGET_RUN_SPEC_v0.3.md` §3) |
| §9 | The tail check used the constant 3.032 while the protocol proposed 2.948 | Counts unchanged (11, 2, 4 of 1,976); nominal 0.0032, not 0.0024 |
| §9 | The proposed Check 5 seeds would have repeated the C04 datasets of Check 4 | New namespace |
| §10 | "About six years" for equivalence read as sufficient | Necessary only (§3) |
| §10, recommendation 3 | "Designs that raise information: the randomized design" | Untested then. Wrong for "30 minutes less"; right for "no video" days, because of the larger contrast (§10) |
| §8.3 | Pooled exact bound as the gate, on a variance argument | Betting test (§8.3) |
| §11 | "CPU-hours" were elapsed time | Process CPU |
| v0.1 §5, v0.2 §5.1 (A-4) | Daily assignment in code, weekly blocks in documents 02 and 04 | `A4_DESIGN_SPEC_v0.1.md` §2 |

## References

As v0.2. New: Satterthwaite (1946) for the approximation behind T1. See `crossref_2026-12-22_s5.tsv`.
