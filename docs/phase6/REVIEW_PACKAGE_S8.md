# Independent review package, session 8

**For:** an independent reviewer. **Verify, do not trust.** Development and paper work only: nothing here is a validation, nothing is frozen, no phase is closed.

## Read in this order

1. `reviews/S7-response.md`: answers, critique of the last review, self-critique
2. `09_EFFECT_PLAUSIBILITY.md`: **the most consequential document of this session**
3. `08_TASK_MEASUREMENT_PRECISION.md`
4. `STATISTICAL_CORRECTIONS_S8.md`

## Main statements to attack

| # | Statement | Evidence |
|---|---|---|
| 1 | The effect needed (0.63 to 0.78 SD) is about twice the strongest related published effect (0.33), which came from a much stronger intervention | `09` §1 to §3 |
| 2 | So the individual experiment should be stopped, not paused | `09` §5 |
| 3 | An endless test lowers the needed effect only to 0.60 to 0.66 | `08` §3, scenario |
| 4 | The label "below usual" appears on about 16% of the days per domain, and on about half of the days in at least one of four domains, if nothing changes | `08` §4 |
| 5 | Without lag-1 effects the size of the redraw test is bounded by a function of how far assignments can move the information | `STATISTICAL_CORRECTIONS_S8.md` §2 |
| 6 | The denominator effect is 0.40 μ / n and can be ignored | §3 there |
| 7 | The exact binomial test is exact if cells are drawn at random, and errs on the safe side in the five fixed-cell examples | §4 there |

## Reproduce

```bash
cd docs/validation/phase6-calcs
python3 review_s7_checks.py    # about 17 s
python3 corrections_s8.py      # about 6 s
python3 certification_s8.py    # about 23 s, needs the committed session 5 and 6 records
python3 measurement_s8.py      # under 1 s
cd ../../.. && npx jest tests/research/phase6/p6-session7.test.ts tests/research/phase6/p6-targets-v03.test.ts
```

Python with NumPy only. No seed of any Phase 6 namespace is used. `corrections_s8.py` part C repeats 160 fixed random noise paths of session 7.

## Questions

1. Is the unit conversion in `09` §3 (√2 × d_z, a lower value if people differ) right, and is 0.33 a fair anchor?
2. Which studies are missing in `09`? In particular: any study of one day's media use and the **next** day's tested cognition within a person?
3. Do you agree with "stop" instead of "pause"? If not, which result would let the design continue?
4. Is the bound of §2 correct, including the reduction to a time-changed Brownian motion?
5. Is the candidate answer to the research question (`09` §5 item 4) justified, too strong or too weak?
6. Are the requests to the first real data (`08` §6) sufficient, and what is missing?
