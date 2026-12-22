# Phase 6 simulation protocol, version 0.5 (DRAFT, NOT FROZEN)

**Status.** Session 7, 2026-12-22, after review S6 (`reviews/S6-review.md`).
- **Written as changes to v0.3 and v0.4.** A section not named here applies as in v0.4, and if not named there, as in v0.3. All earlier versions are kept unchanged.
- **Three documents for one protocol is too many.** Version 1 has to be one complete text before any freeze. That is a task of its own and is not done.
- No pilot, target run, freeze or confirmation run is authorised, and none was run. Session 7 opened **no** development seed.

**Evidence labels:** as v0.3. Calculations: `certification_s7.out`, `review_s6_checks.out`.

## 0. Where each review S6 item is answered

| Review S6 item | Answer | Section |
|---|---|---|
| D1, D2, D3, M1–M4, §6, §7 | Corrected | `A4_DESIGN_SPEC_v0.4.md` |
| D4 target runner | Corrected, not executed | `TARGET_RUN_SPEC_v0.3.2.md` |
| §4.2 uncertainty and matched persistence | Adopted | §8.4 |
| §4.3 Check 10 | Not run, no longer planned | §9.2 |
| §5.1 separate three quantities | Adopted | §8.3 |
| §5.2 conditions for w\* | Adopted | §8.4 |
| §8 measurement | New specification | `07_MEASUREMENT_ANALYSIS_SPEC.md` |

## 8.3 Certification of display reliability (replaces the G5-all rule of v0.3 §8.3 and v0.4 §8.3 for **future** runs)

**Three separate quantities.** v0.4 mixed them in one pair of limits.

| Quantity | Provisional value | Who decides |
|---|---|---|
| Maximum acceptable share u of people with a wrong statement among those who are shown something | 10% | owner |
| Chance to certify a design that is not better than u | 5% | convention |
| Share that a design should aim at, used only for the sample size | 5% | planning |

**Rule.** Unit, denominator and event as in v0.4 §8.3. One balanced block has the same number of datasets from every cell. Both products are read after each complete block, in the order of the dataset
index.
- **CERTIFIED:** the test of "share ≥ u" rejects at 0.05.
- **REFUTED:** the test of "share ≤ u" rejects at 0.05. If both reject, the result is REFUTED.
- **INCONCLUSIVE:** everything else, also when there are too few displays.

**People with a display needed for a certificate at u = 10%** [M]:

| True share | Betting test: power 0.8 / 0.9 | Exact binomial, fixed size: 0.8 / 0.9 |
|---|---|---|
| 3% | 140 / 187 | 90 / 120 |
| 5% | 341 / 434 | 210 / 270 |
| 6% | 574 / 734 | 300 / 430 |
| 8% | 2,592 / 3,291 | 1,350 / 1,830 |

- The betting test needs about 1.5 to 2 times as many people. It pays for unequal weights and for reading after every block. **For w = 0 with equal weights and a fixed size, the exact
  binomial test is simpler and better and is allowed if chosen in advance** [J].
- With the promise "at most 5%" and a true share of 3%: 1,210 / 1,556 people.
- Shares up to 9.8% are certified in an unlimited sample, against 7.8% with the old grid.

**This is a relaxation, and it comes after the results.** Under v0.3 and v0.4 a design with a true share of 8% fails. Under this rule it passes if the sample is large enough. Review S6 recommends the change because the
old limits did not express the promise. So:
- **Every verdict on session 5 records stays as it was: FAIL for the original policy, A and B under 0.05 / 0.10.** They are not judged again.
- The new rule applies only to runs whose plan names it in advance, and only after the owner has chosen u.

## 8.4 Joint requirement: w\* with uncertainty (changes to v0.4)

- **Plug-in value:** w\* = (uD − F) / (uD − F + (1 − u) f0) if uD > F. Otherwise the requirement cannot be met by any composition.
- **Certified value w\*_L:** the certification test is run for w = 0, 0.01, 0.02, … and stops at the first failure. The hypotheses are nested, so no correction is needed for w [D]. A choice among J boundaries or policies
  on the same data needs level 0.05 / J.
- **A claim quotes w\*_L, never the plug-in value.** w = 0 is an engineering reference and supports no claim about users.
- **Always reported:** the composition; f0, D and F; all mixed cells **and** the comparison in which people with and without an association have the same persistence; a configuration with one associated domain. The last one
  exists in no record so far.
- f0 is the measured display probability in null cells. The nominal level is not a substitute.

**Applied to existing records** (exploratory; limits, boundaries and rule all chosen after these data; no correction for the number of rows) [E]:

| Policy | Null and associated cells | w\* plug-in | certified up to | refuted from |
|---|---|---|---|---|
| A (180, 2.948) | all mixed cells | 0.065 | — | 0.14 |
| A | same persistence | — | — | **0** |
| B (120, 3.10), 60 rows | all / same | 0.098 / — | — / — | 0.18 / 0 |
| First look 180, c 3.5 | all / same | 0.41 / 0.19 | 0.06 / — | 0.52 / 0.38 |
| First look 180, c 4.0 | all / same | 0.58 / 0.30 | — / — | 0.82 / 0.72 |
| Randomized, FWD, level 0.01, β 0.40 | — | 0.86 | 0.73 | 0.91 |
| Randomized, FWD, level 0.01, β 0.20 | — | 0.60 | 0.29 | 0.72 |

- **No passive policy that speaks often enough to be useful is certified even without a single person who has no association.** With equal persistence A and B are refuted already there.
- c 4.0 has the better plug-in value and is not certified: it speaks too rarely to prove anything. Its R(0.5) is 0.083 with a standard error of 0.017 (review S6 §4.2, reproduced).
- The randomized design reaches a usable w\*_L at β 0.40 only.

## 9.2 Check 10

Review S6 withdraws its recommendation. **Not planned any more.** The pre-commitments of v0.4 §9.2 stay on record. It would come back only if the owner keeps passive statements **and** a result of the cells with β 0.40 makes
the boundary the open question.

## 9.4 Session 7

Corrections, enumeration and exact calculations on existing records. No new dataset, except smoke runs for the target runner. The one further simulation that could change a decision has its own proposal,
`PROPOSAL_CHECK12.md`, with the recommendation not to run it yet.

## 11. Decisions

| # | Decision | Who |
|---|---|---|
| 1 | Passive statements "there is an association": stop, or keep and test larger associations | owner |
| 2 | "No short video on random days for 120 days": acceptable? | owner |
| 3 | u: how many of the people who are shown something may be shown something wrong | owner |
| 4 | Smallest effect that would matter to a user | owner |
| 5 | Certification rule §8.3, w\*_L §8.4 | reviewer |
| 6 | PRED as the candidate instead of FWD | reviewer |
| 7 | `07_MEASUREMENT_ANALYSIS_SPEC.md`: SD of the daily score instead of r as the planning quantity | reviewer |

## 12. Corrections to version 0.4 (v0.4 itself is unchanged)

| Location | Error | Correction |
|---|---|---|
| §8.3 | "the standard is about 5–6%" | True for this grid, equal weights and an unlimited sample. Not a guaranteed maximum |
| §8.4 implication 2 | R(0.5) of 0.08 at c 4.0 read as "the limit is met" | Point estimate. Upper 95% bound about 0.112 |
| §8.4 implication 3 | f0 replaced by the nominal level | Measured: 0.048 / 0.050 at level 0.05 and 0.012 at 0.01 (primary domain, OLS / FWD). The table changes little |
| §10 item 3 | "no boundary studied meets the joint requirement" | Still true, now with uncertainty. Limited to β 0.20 and the designs studied |
| §9.3 | "met the pre-written rule, one condition without margin" | The verdict stands. With the Student multiplier the lower limit is 0.94998 and the condition fails. An acceptance limit without margin is no evidence |
