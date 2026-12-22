# Phase 6 target run: specification v0.3 (DRAFT, NOT TO BE EXECUTED)

**Status.** Prepared in session 5 (2026-12-22) as authorised by review S4 §8 item 5. **Execution needs a separate approval
after this specification is reviewed.** No seed of the pattern `p6target|v0.3|` has been used.

- Manifest: `docs/phase6/target-manifest-v0.3.json`, SHA-256
  `841d138eacaaf606279ee3ba149b85faa4997537f552eeccecdd260ee991009d` at this draft. It is frozen only by approval.
- Calculation of the constants: `docs/validation/phase6-calcs/target_manifest_v03.py` (`.out`).
- Everything not mentioned here is as in `TARGET_RUN_SPEC_v0.2.md`: estimands, the three conditioning specs, looks, batches, the
  classification of targets, strata and failure handling.

Evidence labels: [F] fact, [D] derivation, [M] calculation, [J] judgement, [U] unknown.

## 1. What changes

| Topic | v0.2 | v0.3 |
|---|---|---|
| Cells | 47 | 60: the same 47, marked `computedIn: v0.2` and **not recomputed**, plus 13 new |
| Size | 1,000 datasets, adaptive second stage up to 4,000 | 4,000 fixed for every new cell. No adaptive stage |
| Design-null targets in the run | 3,432 | 792 (24 cell × domain pairs × 11 looks × 3 specs) |
| Bonferroni t(19) cut-off for them, family α 0.01 | 6.54 | 5.84 |
| Cost | 51.7 min | about 18.7 min at the same rate |
| Stop | 90 min | 30 min of process CPU |

**Reasons.** Most v0.2 cells reached the cap of 4,000 or close to it, and the size rule left seven cells slightly above the
MCSE aim. A fixed size is simpler and removes the data-dependent step.

**Runner.** The code validates this manifest in unit tests but executes only v0.2. The switch is one line, to be made after
approval.

## 2. New cells

| Cells | Definition | Purpose |
|---|---|---|
| X01 | Entry slips, β 0.16, r 0.8, ψ 0.8, ρ_x 0.9 | A target that is expected to cross SESOI over the looks. Whether it does, with a decided class on both sides, is an outcome of the run |
| U01–U04 | Early saving at r 0.8, ψ 0.8, ρ_x 0.9: β 0 / 0 / 0.20 / 0.20, slope 0 / 1 / 0 / 1 | Under-recording, unrelated to the state and dependent on it |
| H01–H08 | The eight core combinations of r, ψ and ρ_x at β 0.40 | Operating characteristics at larger associations. No evidence that such effects are common in users |

## 3. The early-saving mechanism

It answers the five points of review S4 §3.5. Code: `tests/helpers/p6/generatorV3.ts` (version 3.1).

1. **Which state.** The latent mean of the four domain states on that day, **without** session error, standardised to unit variance.
   It is neither observed nor domain specific: a bad day is a property of the person.
2. **Sign and calibration.**
   - P(early on day d) = expit(a − s·z_d), where z_d is the standardised state and s the slope.
   - A **positive** slope means that worse days are cut short more often. s = 1 changes the log-odds by 1 per SD.
   - a is solved numerically, so that the average share is exactly 0.30 for every slope [M].
3. **Order of operations** on day d:
   1. true exposure, floored at 0;
   2. multiplied by the retained fraction S, which is uniform on (0.3, 1) on early days and 1 otherwise;
   3. reporting error added;
   4. floored at 0;
   5. rounded to 15 minutes.
   - The part of total screen time that comes from short video is scaled by the same S. Sleep, stress and work are not changed.
   - **The outcome always depends on the full true exposure,** not on the recorded one.
4. **Continuity when off.** The mechanism has its own random stream and draws nothing when it is off. Golden hashes show that the 47 old
   cells and the randomized option are bit for bit those of version 3.0.
5. **Design-null status.** `isDesignNull` now returns false for state-dependent early saving.

| Cell | β | Slope | Design null | Expected θ_E3 [D] |
|---|---|---|---|---|
| U01 | 0 | 0 | yes, all four domains | 0: S is independent of the outcome |
| U02 | 0 | 1 | **no domain** | Positive and small in all four domains: a poor day has less recorded video and tends to be followed by a poor day |
| U03 | 0.20 | 0 | the two β 0 domains | Attenuated in the effect domains |
| U04 | 0.20 | 1 | **no domain** | Attenuated, plus the positive shift of U02 |

- The values 30%, (0.3, 1) and slope 1 are engineering sensitivities [J]. The true share is [U].
- **Not modelled:** an early log is assumed never to be completed later on the same day; early saving of the sleep field; a share that
  changes over weeks.

**Correction to v0.2 §5.2 of the protocol.** It said that an earlier day "cannot be completed or corrected later". The screen stores
its date when it is mounted (`src/app/lifestyle.tsx:52`). So a log screen left open past midnight still writes to the earlier
day. The ordinary workflow, opening the screen on a later day, cannot. The concern stands; the universal wording was wrong.

## 4. Reading rules

1. The design-null check covers the 792 new design-null targets with cut-off 5.84. A failure blocks the cell, as in v0.2 §5.
2. **U02 and U04 are never scored against 0.** Their class comes from the uncertainty-aware rule.
3. X01 enters the family "near boundary" only if its equivalence class is decided on both sides of SESOI. Otherwise it stays a
   reported cell without that role.
4. The old 47 targets keep their v0.2 values and seeds. The scoring table joins both runs by cell key.
5. Known offset, from Check 7: the pooled target is not the mean of a single user's estimate when the exposure has reporting error. The
   difference is 10% at look 120 and 3% at look 360 in C24. Bias is reported against the pooled target with this offset named.

## 5. Questions for the reviewer

1. Is a state averaged over the four domains the right driver, or should the outcome's own domain state be used?
2. Is it acceptable that the old cells are not recomputed?
