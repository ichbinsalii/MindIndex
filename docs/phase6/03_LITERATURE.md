# Phase 6, deliverable 3 (started): verified literature base

**Status.** Session 1 (2026-12-21). This is a verified reading list organised by the questions of
the research problem, not yet the full review. Every DOI below was resolved in Crossref on
2026-12-21; the raw records are in `docs/validation/phase6-calcs/crossref_2026-12-21.tsv`
(script inputs in `crossref_dois.txt`).

**What verification means here.** A resolved DOI confirms that the work exists and that its
bibliographic data are right. It does not confirm that the work supports the use made of it. The
"used for" column is my reading of each source; the independent reviewer is asked to check the rows
marked **R** (the ones a recommendation depends on). Earlier phases' references (verified in their
own documents) are not repeated unless Phase 6 uses them directly.

## 1. Serial dependence and spurious association

| Source | DOI | Used for | R |
|---|---|---|---|
| Bartlett (1935), *JRSS* 98(3) | 10.2307/2342284 | Variance of correlations of autocorrelated series; production miscalibration | |
| Granger & Newbold (1974), *J. Econometrics* 2(2) | 10.1016/0304-4076(74)90034-7 | Spurious regression between persistent series | |
| Kiefer & Vogelsang (2005), *Econometric Theory* 21(6) | 10.1017/S0266466605050565 | Fixed-b HAC (Phase 2 method) | |
| Sun, Phillips & Jin (2008), *Econometrica* 76(1) | 10.1111/j.0012-9682.2008.00822.x | Bias–variance trade-off of HAC bandwidths; finite-sample limits | R |
| Shao (2010), *JASA* 105(489) | 10.1198/jasa.2009.tm08744 | Dependent wild bootstrap (alternative to independent multipliers) | |
| White (1980), *Econometrica* 48(4) | 10.2307/1912934 | Heteroskedasticity-consistent variance (v1 R-hetero failure) | |

## 2. Measurement error

| Source | DOI | Used for | R |
|---|---|---|---|
| Granger & Morris (1976), *JRSS A* 139(2) | 10.2307/2345178 | AR(p) + white noise is ARMA(p, p) (Prop. 5) | R |
| Staudenmayer & Buonaccorsi (2005), *JASA* 100(471) | 10.1198/016214504000001871 | Measurement error in autoregressive models | R |
| Schuurman, Houtveen & Hamaker (2015), *Front. Psychol.* 6 | 10.3389/fpsyg.2015.01038 | Measurement error in n = 1 autoregressive models | R |
| Schuurman & Hamaker (2019), *Psychol. Methods* 24(1) | 10.1037/met0000188 | Person-specific reliability in autoregressive models | |
| Griliches & Hausman (1986), *J. Econometrics* 31(1) | 10.1016/0304-4076(86)90058-8 | Differencing amplifies errors-in-variables bias (Prop. 4 analogue) | R |
| Carroll et al. (2006), CRC | 10.1201/9781420010138 | Measurement error principles and correction | |
| Parry et al. (2021), *Nat. Hum. Behav.* 5(11) | 10.1038/s41562-021-01117-5 | Logged versus self-reported media use (between-person context only) | |

## 3. Causal inference for one person over time

| Source | DOI | Used for | R |
|---|---|---|---|
| Bojinov & Shephard (2019), *JASA* 114(528) | 10.1080/01621459.2018.1527225 | Potential outcomes and exact randomization tests for time-series experiments (E6) | R |
| Boruvka et al. (2018), *JASA* 113(523) | 10.1080/01621459.2017.1305274 | Proximal (excursion) effects with time-varying treatments (E5/E6 definitions) | R |
| Qian, Klasnja & Murphy (2020), *Stat. Sci.* 35(3) | 10.1214/19-STS720 | Endogenous covariates in within-person models | |
| Klasnja et al. (2015), *Health Psychol.* 34(Suppl) | 10.1037/hea0000305 | Micro-randomized trials | |
| Liao et al. (2016), *Stat. Med.* 35(12) | 10.1002/sim.6847 | Sample size for micro-randomized trials | |
| Daza (2018), *Methods Inf. Med.* 57(S 01) | 10.3414/ME16-02-0044 | Counterfactual framework for self-tracked series | R |
| Robins, Hernán & Brumback (2000), *Epidemiology* 11(5) | 10.1097/00001648-200009000-00011 | Marginal structural models (screened, rejected for production) | |
| Hernán & Robins (2016), *Am. J. Epidemiol.* 183(8) | 10.1093/aje/kwv254 | Target-trial framing of observational analyses | |
| Angrist, Imbens & Rubin (1996), *JASA* 91(434) | 10.1080/01621459.1996.10476902 | Encouragement designs and IV assumptions (E6b) | R |
| Eichler (2012), Wiley chapter, pp. 327–354 | 10.1002/9781119945710.ch22 | Causal inference in time series (Granger causality versus causal effects) | |
| Granger (1969), *Econometrica* 37(3) | 10.2307/1912791 | Predictive (Granger) causality, E4 | |
| Runge et al. (2019), *Nat. Commun.* 10 | 10.1038/s41467-019-10105-3 | Time-series causal discovery (screened, rejected) | |
| Brodersen et al. (2015), *Ann. Appl. Stat.* 9(1) | 10.1214/14-AOAS788 | Bayesian structural time series for intervention effects (screened, rejected for passive data) | |
| Hamaker, Kuiper & Grasman (2015), *Psychol. Methods* 20(1) | 10.1037/a0038889 | Within- versus between-person effects | |
| Molenaar (2004), *Measurement* 2(4) | 10.1207/s15366359mea0204_1 | Idiographic science; ergodicity | |
| Fisher, Medaglia & Jeronimus (2018), *PNAS* 115(27) | 10.1073/pnas.1711978115 | Group-to-individual generalizability (supports "no population norms") | |

## 4. N-of-1 designs and reporting

| Source | DOI | Used for | R |
|---|---|---|---|
| Duan, Kravitz & Schmid (2013), *J. Clin. Epidemiol.* 66(8) | 10.1016/j.jclinepi.2013.04.006 | Single-patient trials as a decision method | R |
| Vohra et al. (2015), *BMJ* 350 | 10.1136/bmj.h1738 | CENT reporting standard for N-of-1 trials | |
| McDonald et al. (2017), *Health Psychol. Rev.* 11(4) | 10.1080/17437199.2017.1316672 | Observational and experimental n-of-1 methods in behaviour research | |
| Schork (2015), *Nature* 520 | 10.1038/520609a | One-person trials (context) | |
| Senn (2016), *Stat. Med.* 35(7) | 10.1002/sim.6739 | Variance components and the limits of personalised claims | R |

## 5. Sensitivity analysis

| Source | DOI | Used for | R |
|---|---|---|---|
| Cinelli & Hazlett (2020), *JRSS B* 82(1) | 10.1111/rssb.12348 | Omitted-variable-bias sensitivity, robustness value (A3 layer) | R |
| VanderWeele & Ding (2017), *Ann. Intern. Med.* 167(4) | 10.7326/M16-2607 | E-value | |
| Ding & VanderWeele (2016), *Epidemiology* 27(3) | 10.1097/EDE.0000000000000457 | Assumption-light bounds | |

## 6. Prediction, repeated looks, reporting

| Source | DOI | Used for | R |
|---|---|---|---|
| Dawid (1984), *JRSS A* 147(2) | 10.2307/2981683 | Prequential evaluation (E4) | R |
| Gneiting & Raftery (2007), *JASA* 102(477) | 10.1198/016214506000001437 | Proper scoring rules (E4) | |
| Howard et al. (2021), *Ann. Stat.* 49(2) | 10.1214/20-AOS1991 | Time-uniform confidence sequences (repeated looks) | R |
| Ramdas et al. (2023), *Stat. Sci.* 38(4) | 10.1214/23-STS894 | Anytime-valid inference | |
| Gelman & Carlin (2014), *Perspect. Psychol. Sci.* 9(6) | 10.1177/1745691614551642 | Type S and Type M errors | |
| Button et al. (2013), *Nat. Rev. Neurosci.* 14(5) | 10.1038/nrn3475 | Low power inflates effect estimates | |
| Lakens, Scheel & Isager (2018), *AMPPS* 1(2) | 10.1177/2515245918770963 | Equivalence testing and SESOI | |
| Wasserstein & Lazar (2016), *Am. Stat.* 70(2) | 10.1080/00031305.2016.1154108 | Limits of p-value thresholds | |
| Gelman, Hill & Yajima (2012), *J. Res. Educ. Eff.* 5(2) | 10.1080/19345747.2011.618213 | Partial pooling instead of multiplicity corrections | |

## 7. Models and simulation methodology

| Source | DOI | Used for | R |
|---|---|---|---|
| West & Harrison (1997), Springer | 10.1007/b98971 | Bayesian dynamic linear models | |
| Durbin & Koopman (2012), OUP | 10.1093/acprof:oso/9780199641178.001.0001 | State-space methods, gaps via the Kalman filter | |
| Gasparrini, Armstrong & Kenward (2010), *Stat. Med.* 29(21) | 10.1002/sim.3940 | Distributed lag non-linear models | |
| Morris, White & Crowther (2019), *Stat. Med.* 38(11) | 10.1002/sim.8086 | ADEMP simulation design | |
| Rubin (1976), *Biometrika* 63(3) | 10.1093/biomet/63.3.581 | Missing-data mechanisms | |
| VanderWeele (2019), *Eur. J. Epidemiol.* 34(3) | 10.1007/s10654-019-00494-6 | Confounder selection | |

## Still to do for the full review (session 2+)

- Read and summarise the R rows against the specific claims made in deliverables 1–2.
- Add: state-space models with measurement error for short single-subject series; finite-sample
  behaviour of Kalman-filter-based inference at n = 60–365; carryover modelling in N-of-1 designs;
  Bayesian N-of-1 analysis; robust regression with AR errors (from Phase 3.2's list).
- No source is cited for a MindIndex-specific effect size, reliability or autocorrelation; none
  exists.

## Added in session 2 (Crossref 2026-12-21, `docs/validation/phase6-calcs/crossref_2026-12-21_s2.tsv`)

| Source | DOI | Used for | Reading status |
|---|---|---|---|
| Bradley (1978), "Robustness?" | 10.1111/j.2044-8317.1978.tb00581.x | The liberal criterion 0.5α–1.5α behind u = 1.5α in the size gate (protocol §7) | R: confirm the criterion's wording |
| Adams et al. (2017), readers' understanding of causal and correlational headline expressions | 10.1037/xap0000100 | Hypothesis that users read associations causally (protocol §5) | Title-level only; R |
| Politis & Romano (1994), stationary bootstrap | 10.1080/01621459.1994.10476870 | Method P4 | Standard reference |
| Künsch (1989), block bootstrap for stationary observations | 10.1214/aos/1176347265 | Method P4 | Standard reference |
| Diebold & Mariano (1995), comparing predictive accuracy | 10.1080/07350015.1995.10524599 | Axis B (B1) | Standard reference |
