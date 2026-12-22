# Independent review of Phase 6 session 4 (recorded verbatim)

- **Received:** 2026-12-22, relayed by the owner in the session. The reviewer's identity was not
  stated.
- **Reviewed commit:** `9908047b149fa76cfb8588ac59e8570a397102be` (as stated in the review).
- **Response:** `docs/phase6/reviews/S4-response.md`.
- The text below is copied from the relayed message without edits, with one exception: the owner's
  first name in section 9 is replaced by `[owner]`. Tables arrived as tab-separated lines and are kept
  that way. Text that the reviewer's tool stripped (for example citations in section 3.6) is not
  restored.

---

Independent Review — MindIndex Phase 6, Session 4

VERDICT: CONDITIONAL APPROVAL FOR SESSION 5

Approve a revised Check 5 and the preparation of manifest v0.3. Defer the passive pilot. Prioritise the randomized-design feasibility investigation.

The most important achievement of Session 4 is the identification of the estimand mismatch and the resulting correction of the usefulness projections. This materially changes the development strategy.

The passive engine remains a scientifically defensible research direction, but its ability to generate useful individual-level statements within a realistic observation period is now the central product risk.

1. Scope and independent verification

Item	Verified status

Repository	ichbinsalii/MindIndex
Branch	claude/sleepy-dijkstra-63zq4h
HEAD	9908047b149fa76cfb8588ac59e8570a397102be
Commits since Session 3	7
Changed files	54
Production changes in Session 4	None
Target manifest	Committed at 3b86a83, unchanged through HEAD
Protocol	Draft v0.2
Phase 5	Open
Phase 6	Open


I inspected the review package, protocol v0.2, S3 response, target specification, exploratory plans, research implementation and committed simulation records.

Reproduction results

I executed all eight requested Python calculations against the committed records.

Calculation	Result

aggregate_targets_v02.py	Exact match
aggregate_s4_remedy.py 4a	Exact match
aggregate_s4_remedy.py 4b	Exact match
k1_rule_check_s4.py	Point estimates match, minor bootstrap endpoint differences
gate_design_v02.py	Main findings reproduced, minor Monte Carlo differences
boundary_v02.py	Exact match
path_usefulness_v02.py	Exact match
budget_v02.py	Exact match


I also independently recalculated the principal results using separate Python, NumPy and SciPy calculations.

- All 47 target records were present.
- All 144,000 target datasets were accounted for.
- All 6,768 recorded MCSE values agreed with their batch estimates to numerical precision.
- All 6,204 scoring-table entries matched the stated classification rules.
- All 699 remedy datasets and 900 oracle datasets had unique record identifiers within their respective checks.
- The target manifest hash matched the committed records.

The records and repository history support the reported chronology. I cannot independently establish the exact time of a push relative to execution, or exclude unrecorded external runs.

I did not regenerate the original simulation datasets, execute Jest or run npm run check.


---

2. Principal findings

Finding 1 — P7's estimand mismatch is confirmed

Classification: Confirmed methodological defect in the previous design.

My independent calculation at look 360 gives the following.

Cell	θ_E3 / β	OLS / β	P7-REML / β

C24	0.8338	0.8179	0.5403
D02	0.8193	0.8448	0.4393
R01	0.9746	0.9573	0.9229


The C24 and D02 discrepancies are substantial. Comparing the interval widths of P7 and P3R as though they estimated the same quantity would produce a misleading efficiency comparison.

Decision

- Retain θ_E3 as the primary passive estimand.
- Retain OLS as its point estimator.
- Restrict P7 to design-null calibration and diagnostic comparisons.
- Retain P3's negative result permanently.
- Keep θ_dyn separately labelled.

One qualification is required. The statement that the coefficients differ everywhere outside the design null is stronger than the evidence supports.

The analytical attenuation argument relies on simplifying assumptions. The implemented generator additionally contains rounding, clipping, observation selection and nonlinear mechanisms.

Replace that universal statement with a description of the demonstrated mismatch and the conditions under which equality cannot be assumed.


---

Finding 2 — P3R remains promising but unqualified

Classification: Unresolved methodological question.

I reproduced the pooled non-coverage rates directly from the individual records.

Look	P3	P3R	Nominal

60	15.94%	6.75%	5%
120	11.99%	5.41%	5%
240	8.76%	5.26%	5%
360	6.98%	4.35%	5%


P3R represents a substantial improvement over P3.

The original K1/K2 verdict must remain FAIL.

I accept the criticism that the pre-written rule had inadequate Monte Carlo precision. The reported 0.82 probability of at least one failure is an approximation under independence. The repeated looks share datasets, so it should remain labelled as an approximate diagnostic.

I also accept responsibility for the ambiguity in my previous bootstrap recommendation. I did not specify a sufficiently powered failure criterion.

The replacement should be designed before opening additional development seeds.


---

Finding 3 — The proposed day-120 boundary needs a corrected tail assessment

Classification: Confirmed inconsistency.

The existing k1_rule_check_s4.py evaluates the adjusted tail associated with the previous constant, approximately 3.032.

I independently calculated the Brownian boundary using Gaussian quadrature.

Schedule	Independent result	Reported

First look 60	3.031667	3.032
First look 120	2.947950	2.948


The boundary calculations are correct.

The proposed nine-look schedule changes the nominal two-sided per-look probability to approximately 0.00320.

I rescored the committed P3R records using this revised boundary and the appropriate t mapping.

Look	Exceedances	Observed rate	Revised nominal

120	11/1,976	0.00557	0.00320
240	2/1,976	0.00101	0.00320
360	4/1,976	0.00202	0.00320


The exceedance counts happen to remain unchanged.

The early adjusted tail remains concerning. The evidence is insufficient to establish a calibration failure or a safety guarantee.

Additional independent check

I evaluated the proposed display logic over the three available looks, using one dataset as the family unit.

Cell	Datasets	Any false statement	With flatQ refusal

C04	140	6	3
D01	149	2	2
C24	160	1	1
D02	90	1	1
R01	160	6	4


These are post hoc exploratory calculations. Six scheduled looks are unavailable, and some cells are diagnostics.

They cannot establish G4F. They provide additional justification for investigating flatQ.


---

3. Decisions requested

Decision	Verdict

1. Check 5	Approve with revisions
2. First analysed look at day 120	Provisionally accept
3. flatQ refusal	Approve as a candidate policy for paired evaluation
4. G5 inference	Use the betting test as the gate
5. Manifest v0.3	Approve preparation with revisions
6. P3R residual degrees of freedom	Retain as benchmark, investigate correction
7. Passive pilot versus A-4	Prioritise A-4 feasibility, defer passive pilot


3.1 Check 5 — Approve with revisions

I independently reproduced the proposed operating characteristics.

For 1,200 independent datasets, with the stated binomial reference:

- PASS through 74 non-coverages.
- Intermediate region from 75 through 86.
- Lower confidence bound exceeds 0.06 from 87 onwards.

True non-coverage	P(PASS) for one comparison

0.050	0.96947
0.055	0.85859
0.060	0.62552
0.075	0.04172


The reported marginal calculations are correct.

However, Check 5 contains twelve domain-by-look comparisons.

If all twelve must pass, the probability of passing the entire check is considerably lower.

Under an illustrative independence assumption:

True rate	P(all 12 pass)

0.050	0.689
0.055	0.160
0.060	0.0036


The actual comparisons are dependent. These figures illustrate the issue and do not estimate the actual joint probability.

Required revisions:

1. Define the overall Check 5 decision rule before execution.
2. Distinguish marginal power from joint power.
3. Report results separately at each domain and look.
4. Estimate joint uncertainty using complete datasets as resampling units.
5. Report refusals separately from successful interval coverage.
6. Treat insufficient eligible analyses as INCONCLUSIVE.
7. Evaluate both flatQ policies on identical datasets.

Important seed issue. The existing runRemedy function constructs seeds from:

p6dev|remedy|<cell id>|<cell key>|<rep>

Reusing this structure from replicate zero would repeat the existing C04 development datasets.

Check 5 requires a new namespace, for example:

p6dev|check5|<spec-version>|<cell id>|<cell key>|<rep>

My recalculation gives approximately 29.20 CPU-minutes using recorded fit timings before additional overhead.

Retain the 30 CPU-minute ceiling. Implement balanced stopping across cells, record actual achieved sample sizes and recompute operating characteristics if the run ends early.

A Check 5 pass supports continued development only. It does not qualify the sequential display policy.

3.2 First analysed look — Provisionally accept day 120

The proposal is reasonable.

The available evidence favours delaying the first inferential statement. The usefulness projection also suggests a small gain from reducing the number of looks.

Requirements:

- Keep days 30, 60 and 90 available for descriptive monitoring.
- Begin candidate inferential statements at day 120.
- Preserve day 90 as an explicitly unevaluated alternative.
- Evaluate the selected schedule on fresh development data.
- Do not claim that day 120 is optimal.

Observation duration and eligible row count must remain separate requirements.

3.3 flatQ — Investigate refusal prospectively

My independent counts at look 120 are:

Check	flatQ	Without flatQ

4a	23/265 = 8.68%	37/891 = 4.15%
4b	11/59 = 18.64%	36/761 = 4.73%


The association is sufficiently concerning to justify an additional evaluation.

There is also substantial cell imbalance. In 4a, 264 of the 265 flagged analyses come from C04. Consequently, the pooled comparison combines the effect of the flag with differences between simulation configurations.

Evaluate two paired policies:

- Policy A: flatQ recorded as a diagnostic.
- Policy B: flatQ causes abstention.

Report conditional coverage, unconditional false-statement probability, refusal frequency, correct directional statements and cumulative usefulness.

The refusal policy must demonstrate an acceptable safety–usefulness trade-off on fresh seeds before adoption.


---

3.4 G5 — Adopt the betting test as the formal gate

The proposed weighted-ratio derivation is valid under its stated independence and fixed-design assumptions.

Let

\[
D_i=\mathbf 1\{\text{at least one display}\},
\qquad
F_i=\mathbf 1\{\text{at least one false display}\}.
\]

Define

\[
W_i=F_i-uD_i.
\]

For fixed nonnegative dataset weights \(a_i\leq1\), under the null hypothesis \(R\geq u\), assuming a positive denominator,

\[
\sum_i a_i\mathbb E[W_i]\geq0.
\]

For fixed \(0\leq\lambda\leq1/(1-u)\), the factors are nonnegative. Independence and AM–GM give

\[
\begin{aligned}
\mathbb E\!\left[\prod_i(1-\lambda a_iW_i)\right]
&=\prod_i(1-\lambda a_i\mathbb E[W_i])\\
&\leq\left(1-\frac{\lambda}{n}
\sum_i a_i\mathbb E[W_i]\right)^n\\
&\leq1.
\end{aligned}
\]

A fixed mixture over λ preserves the expectation bound. Markov's inequality therefore gives the required one-sided error control at threshold 20.

I independently recovered the minimum of 42 error-free displays for the implemented mixture with equal dataset weights.

I also calculated the homogeneous operating characteristic analytically by summing over possible display counts. At 3,200 datasets, display probability 0.05 and conditional error 0.03, the resulting pass probability against \(u\) is approximately 0.7912.

Remaining corrections

The variance identity for the pooled rule is also correct. A smaller variance alone does not establish the required finite-sample tail inequality.

The numerical search provides useful supporting evidence. It cannot supply the missing proof.

Therefore:

- Use the betting test as the primary upper-bound gate.
- Keep pooled Clopper–Pearson as a descriptive comparison.
- Complete the corresponding lower-bound rule for the three-zone decision at \(a=0.05\).
- Pre-specify weights, λ grid, sampling sizes and stopping.
- Keep insufficient displays INCONCLUSIVE.

One additional distinction is essential.

The current G5 measures the probability that a dataset with at least one display contains at least one false display. The mixture metric measures wrong individual statements among individual statements.

These are different estimands.

For the mixture metric, retain the dataset as the independent unit. Aggregate statement counts within each dataset and adapt the bounded betting construction accordingly. Repeated statements cannot be entered independently.


---

3.5 Manifest v0.3 — Approve preparation

Accept the following proposed additions.

Addition	Cells	Purpose

X01	1	Threshold-crossing trajectory
U01–U04	4	Informative and non-informative under-recording
β = 0.40 core grid	8	Usefulness at larger associations
Total additions	13	


The resulting manifest should contain 60 cells if all 47 previous cells are retained, including diagnostics.

X01

Accepted.

The recorded S13 trajectory supports the motivation. The proposed crossing still needs to be established by the target run using the uncertainty-aware classification rule.

U01–U04

The proposed parameters are acceptable as engineering sensitivities.

- Early-saving prevalence of 30%.
- Retained fraction uniform on \((0.3,1)\).
- State-dependent log-odds slope of magnitude 1 per SD.

They have no established empirical prevalence.

Before execution, specify:

- Whether the state is latent, observed or averaged across domains.
- The sign and calibration of the logistic mechanism.
- The order of truncation, reporting error, rounding and under-recording.
- Continuity when the mechanism is disabled.
- Whether each resulting target qualifies as a design null.

The current isDesignNull function must be extended. Informative under-recording cannot be automatically classified as an exact null merely because β is zero.

I inspected the lifestyle screen and database writer. The ordinary workflow supports the early-saving concern. The screen stores the selected date when mounted, so the stronger assertion that an earlier date can never be updated should be qualified.

β = 0.40

Accepted as a sensitivity grid.

This is an investigation of operating characteristics under larger effects. It provides no evidence that effects of this magnitude are common among actual MindIndex users.


---

3.6 P3R — Residual degrees of freedom

The implemented variance calculation is algebraically appropriate for an OLS coefficient under the specified covariance model:

\[
\widehat{\mathrm{Var}}(\hat\theta_{\mathrm{OLS}})
=
\frac{\tilde x^\top\widehat\Sigma\tilde x}
     {(\tilde x^\top\tilde x)^2}.
\]

The REML residual scale

\[
\hat\sigma^2=\frac{RSS_{\mathrm{GLS}}}{n-k}
\]

is a reasonable candidate.

The t(n−k) reference is not generally exact for this estimator.

Even with known covariance shape and Gaussian errors, the OLS coefficient and GLS residual quadratic form need not be independent. Estimating ψ and q introduces further uncertainty.

Additionally, the generator clips and rounds outcomes. The state-plus-noise model is therefore an approximation to the recorded outcomes.

I recommend retaining the current implementation as the reference candidate and comparing it against an estimator-specific Satterthwaite-type approximation.

A possible starting point is

\[
\nu_{\mathrm{eff}}
=
\frac{2\widehat V^2}
{\widehat{\mathrm{Var}}(\widehat V)}.
\]

The denominator must account for uncertainty in the fitted covariance parameters. Special handling is needed near parameter boundaries and flat likelihoods. Satterthwaite methods are established approximations for mixed-model inference, but their validity for this particular hybrid estimator still requires examination. 

Do not automatically substitute a conventional mixed-model degrees-of-freedom implementation.

R01 bias remains unresolved

I independently obtained these P3R results.

Look	Mean bias	Dataset-cluster MCSE

60	+0.0576	0.0279
120	+0.0483	0.0178
240	+0.0071	0.0127
360	−0.0035	0.0104


The day-120 discrepancy deserves investigation.

An inexpensive OLS-only development check can investigate this before spending additional computational resources on REML.

Compare:

- Continuous versus rounded exposure.
- Clipped versus unclipped outcomes.
- Complete observations versus MCAR.
- Population pooled-moment targets versus the mean of finite-sample OLS estimates.
- Fits before and after refusal rules.

A degrees-of-freedom correction cannot resolve point-estimator bias.


---

4. Multiplicity and changing targets

Common interval for both claim types

Accepted.

The logical implication is correct. If every look-specific target is covered, neither a directional nor an equivalence statement can be false under the specified definitions.

This remains true when the target changes across looks.

The outstanding issue is whether the fitted interval process actually achieves the required simultaneous coverage.

Union bound over exposures

Accepted conditionally.

The proposed allocation

\[
a_e=a/E,\qquad u_e=u/E
\]

is a valid conservative approach under arbitrary dependence, provided each exposure receives an appropriate marginal guarantee.

However, a one-exposure short-video generator does not establish the same marginal error guarantee for sleep, stress and total screen time.

Those exposures may have different distributions, persistence, measurement error and confounding structures.

For initial development, I recommend E = 1, pre-specified as short-video exposure.

Additional exposures should receive their own generator specifications and validation before extending any family-wide claim.

The error guarantee must encompass all inferential paths available to the user, including different views of the same analysis.


---

5. Usefulness — Strategic implications

I independently evaluated the planning model through numerical integration.

θ_E3	C04, least favourable	C05, most favourable

0.16	6.15%	23.54%
0.30	25.42%	82.70%


These are probabilities of a correct directional statement at least once by day 360 under the stated approximation.

The reported projections are supported.

The approximation can be optimistic because it omits the full refusal policy and assumes a particular information process. It can also be pessimistic in some configurations because it substitutes median standard errors for their full distribution.

Neither possibility is sufficient to dismiss the current precision problem.

Important correction concerning equivalence

The reported 6–18 years represents the approximate time required for the interval half-width to fall below the equivalence margin, under unchanged assumptions.

That is a necessary condition for displaying equivalence.

It does not establish a high probability of successfully demonstrating equivalence.

Under an illustrative fixed-boundary normal approximation, true θ = 0 and an 80% single-look equivalence probability, the required duration becomes approximately 11–38 years across the same precision extremes.

Extending the sequential schedule could change those figures further.

I recommend removing equivalence from the first production-oriented research objective. Retain it as a methodological diagnostic.


---

6. A-4 should receive priority

Recommendation: Begin with a randomized-design feasibility investigation before committing to the passive pilot.

I identified two additional issues in the randomized-design prototype.

A. Assigned exposure reduction differs from achieved reduction

The generator applies the assignment and subsequently floors exposure at zero.

From the implemented marginal exposure model, I calculate the following approximate expected reductions.

Assigned reduction	Expected achieved reduction

30 minutes	24.78 minutes
60 minutes	39.76 minutes


This occurs even with perfect adherence.

The ITT target must account for the floor, outcome clipping and observation mechanism. It cannot simply be inferred from β multiplied by the nominal assignment shift.

B. Randomization mechanism is inconsistent across documents

The method comparison discusses weekly blocks.

The implementation and v0.1 grid use independent daily Bernoulli assignments.

These are different experimental designs with different operating characteristics.

Resolve this before running A-4. The randomization test must reproduce the actual assignment mechanism.

The feasibility investigation should cover:

- ITT estimand and achieved exposure reduction.
- Daily versus blocked assignment.
- Power at 60 and 120 days.
- Imperfect adherence.
- Carryover.
- Missing outcomes.
- Weak first-stage behaviour for R2.
- Multiplicity across domains.
- Accurate distinction between the effect of assignment and the effect of actual exposure.

A randomized design provides a stronger identification strategy. It does not automatically guarantee adequate power.

No human-participant experiment is authorised.


---

7. Computational budget

The revised passive budget is substantially more credible than the previous estimate.

Stage	Estimated cost	Recommendation

Revised Check 5	29.2 CPU-min	Conditional approval
R01 OLS-only investigation	≤30 CPU-min	Approve
Satterthwaite feasibility check	≤30 CPU-min	Conditional approval
Manifest v0.3 preparation	Minimal	Approve
Additional target run	Recalculate before execution	Defer execution pending specification
A-4 feasibility benchmark	≤30 CPU-min	Approve
Existing lean passive pilot	4.6 CPU-h	Defer
Expanded passive pilot	Approximately 5.7 CPU-h	Defer
Full randomized-design grid	6.9 CPU-h, provisional	Defer
Confirmation run	15.4+ CPU-h	Not authorised


The expanded passive estimate assumes the existing allocation and measured per-dataset costs.

One reporting correction is required. The current runners record elapsed time using performance.now() and Date.now(). These measurements are useful runtime proxies. Actual process CPU time should additionally be recorded, particularly for enforcing strict computational limits.


---

8. Authorisation for Session 5

Proceed with:

1. A written, pre-committed revision of Check 5 and its decision criteria.
2. A fresh-seed Check 5 under the existing 30 CPU-minute ceiling.
3. Paired evaluation of flatQ flagging and refusal.
4. A bounded OLS-only investigation of R01.
5. Preparation of manifest v0.3 and implementation of the under-recording mechanism with continuity tests.
6. Revision of G5 using the betting test as the formal gate.
7. An estimator-specific small-sample correction feasibility assessment.
8. A randomized-design specification and bounded feasibility benchmark.
9. Protocol v0.3 and an updated computational budget.

Each exploratory check remains individually limited to 30 CPU-minutes. Record expectations, reading rules and stopping criteria before each run. Do not split a larger planned simulation into nominally separate checks to circumvent the budget.

Return measured results and the revised protocol for independent review.

The following remain outside the approval:

- Passive development pilot.
- Full A-4 simulation.
- Additional target execution before its specification is reviewed.
- Direct W measurement.
- Protocol freeze.
- Confirmation seeds.
- Human-participant experiments.
- Production integration.
- Merge or phase closure.


---

9. Recommendation to the owner

[owner], benim stratejik değerlendirmem şu an oldukça net.

MindIndex'in bilimsel motorunu geliştirmeye devam etmeliyiz. Ancak ürünün bütün değerini pasif korelasyon motorunun başarısına bağlamamalıyız.

Üç ayrı bilimsel kapasite geliştirmemizi öneriyorum.

Katman	Ürün değeri	Öncelik

Kişisel bilişsel ölçüm	Kullanıcının kendi performansındaki değişimi takip etmesi	Çok yüksek
Pasif gözlemsel analiz	Yaşam alışkanlıklarıyla bilişsel performans arasındaki ilişkileri araştırması	Orta
Randomize kişisel deneyler	Belirli bir davranış değişikliği atamasının etkisini incelemesi	Çok yüksek


Sahip olarak değerlendirmen için geçici U1 önerim, θ_E3 = 0.16 düzeyinde, 360 gün içinde en az %50 doğru yönlü ifade üretme olasılığı. Bunu ürün hedefi olarak öneriyorum. Bilimsel olarak doğrulanmış bir eşik değil.

Mevcut projeksiyonlar bu hedefin oldukça altında kalıyor. Bu nedenle başarı kriterlerimizi sonuca göre gevşetmemeliyiz.

Session 4'ü araştırma açısından başarılı buluyorum. Yanlış parametreyi tahmin eden ve olduğundan daha güçlü görünen bir yöntemi üretime taşımadan önce tespit ettik.

Şimdi önceliğimiz daha fazla simülasyon çalıştırmaktan önce, hangi deney tasarımının kullanıcıya gerçekten yeterli bilgi sağlayabileceğini belirlemek olmalı.

Depoda herhangi bir değişiklik yapmadım. Hiçbir fazı kapatmadım.
