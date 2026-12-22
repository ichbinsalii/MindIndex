# Response to independent review S7 (Phase 6, session 8)

- **Review:** `docs/phase6/reviews/S7-review.md`, on commit `b3487dbba6a6d37b8a20f15d844975b65f6fcd5c`.
- **Scope kept:** parts A, B and C of review §11. **No simulation, no development seed,** no Check 10 or 12, no target run, pilot, grid, freeze, confirmation seed, production change or human-participant work.
- The owner relayed the review without a comment. Owner decisions stay open (§5).

## 1. Verification

Recomputed independently (`review_s7_checks.out`, `corrections_s8.out`, `certification_s8.out`). **Every figure I recomputed agrees:** all eight finite rejection rates of the counterexample; the second interval example with its inputs (0.544543, p 0.05, −2.639534, 0.108327); the four
assignments whose hull contains 0; the certified values 0.70 / 0.70 / 0.73; the information figures with ψ estimated and known; 95 and 20 rejections, 0.99065, 0.91808, 0.7104, 0.9189, 0.5800; the four PRED rates with constant assignments.
The shard limit defect is reproduced by a test. Not recomputed: the two limits for infinite samples and the minimum coverage probability (mine, S7).

## 2. Point by point

| Review | Answer | Where |
|---|---|---|
| D1 weak null | **Confirmed defect, mine.** Withdrawn. Replaced by conditions, a bound on the damage and a test that needs no condition | `STATISTICAL_CORRECTIONS_S8.md` §1, §2 |
| D2 tests of the interval | **Confirmed.** All assignments, scaled tolerance, second example, rule for the direction in code | §5 there |
| D3 shard limit | **Confirmed defect, mine.** Corrected with two tests | §5 there |
| D4 conflict rule | **Confirmed defect, mine.** One state machine. No published value changes | §4 there |
| M1 random target, constant assignments | Accepted | §3 there |
| M2 missing scores | Accepted for the targets. The denominator effect is real and tiny (§3 item 2) | §3 there |
| M3 tuning | Accepted | §3 there |
| M4 test first | Accepted, all seven conditions. The seventh (exposure window) is the most important one | §3 there |
| M5 terms | Accepted | §6 there |
| §4.3 exact binomial | Accepted: stated too broadly. Quantified, and a simple exact design named | §4 there |
| §4.4 unmatched null | Accepted. Values carry the mark "unmatched null" | §4 there |
| §5.1 SD and reliability | Accepted | `08_TASK_MEASUREMENT_PRECISION.md` §3, §6 |
| §5.2 replicate days | Accepted: "weakly identified for r" | `08` §7 |
| §5.3 transient daily state | Accepted. Definition of the construct comes first | `08` §6 |
| §5.4 daily changes | Accepted, with a new figure for the app's own label | `08` §4 |
| §6.2 pause; decision table | Table replaced. **On the pause see §3 item 1** | `08` §7, `09` |
| §7 Check 12 | Figures right. Not revised, because it should not run | `STATISTICAL_CORRECTIONS_S8.md` §7 |
| §11 B, C | Done as far as paper allows | `08`, `09` |

## 3. Critique of review S7

1. **"Pause until the smallest meaningful effect is named" leaves a decision open that can be taken now.** *Legitimate disagreement.*
   - The strongest related trial I found blocked all mobile internet for two weeks and moved tested attention by about 0.33 session SDs. We need 0.63 to 0.78 for one day without short videos.
   - If the owner names a small effect, 120 days cannot show it. If the owner names a large one, it is not plausible. No answer rescues the design. **I recommend to stop it,** with written conditions for re-opening (`09` §4).
2. **The denominator problem (M2 B) is raised without its size.** *Unnecessary complexity.*
   - Exact calculation: 0.40 μ / n, that is 0.003 of the prediction error at 120 days. Selection by the same assignment is 0.40 μ at every n. A fixed denominator, weighting and extra machinery would remove the small one of the two.
3. **"Improve test precision" is given as a priority without asking what it can gain for the experiment.** *Unsupported assumption.*
   - In a scenario from published reliabilities even an endless test lowers the needed effect only from 0.78 to 0.60–0.66. Precision is worth having for the daily display. It does not decide about the experiment.
   - For the display, averaging over days gains more than doubling the test, and costs the user nothing.
4. **D1 is correct, and its example understates it.** *Optional improvement.*
   - The two-stage process reaches 0.053 at 120 days, which a reader could take for harmless. The worst case of the same idea reaches 0.22 (level 0.05) and 0.057 (level 0.01).
   - The review names "additional assumptions" without stating them. They are now written down, with a bound.
5. **One entry of the table in §8 describes a claim that I did not make.** *Ambiguous requirement.*
   - "Seven replicate days contain almost no useful measurement information **of any kind**": `07` §4 says "nearly useless **for r** if the state persists". The addition that k is 50 with ψ known is right and useful.
6. **Twelve requirements for a check that both of us do not want to run** are premature. *Unnecessary complexity.* They are kept on record.

**No substantive disagreement** on D1 to D4, M1, M3, M4, M5, the matched null, the SD of the daily score, the reliability of change, and the shift of weight to measurement.

## 4. Self-critique

- **D1 is my third wrong general statement about an estimator in three sessions.** Each time a correct identity was followed by a conclusion that needed more. The enumeration at n = 12 agreed with me, and I took that as support. It covered four processes that I had chosen myself.
- **The unfavourable literature result was available all the time.** Six sessions went into methods for effects of β 0.20 to 0.40. A short literature search shows that such sizes lack support. The question of plausibility belonged into session 1. I put it off as "[U]".
- The Phase 4 audit calls the median reaction time "reasonable". The authors of the standard test advise against mean and median RT. I had cited that paper (SCIENCE.md) and not used it.
- `09` is a quick review by one agent. The key number 0.33 comes from one trial, and from a unit conversion of mine with assumptions.
- `08` §3 borrows reliabilities from other tasks. If they do not carry over, the figures for longer tests do not either.
- The bound in the corrections document is a large-sample result. I checked the numerical part against an exact walk (0.1673 against 0.1697), not the theorem itself.

## 5. Owner decisions (none taken here)

| # | Decision | My recommendation |
|---|---|---|
| 1 | Individual experiment "no short video on random days" | Stop |
| 2 | Passive statements "X goes with your next-day score" for a single person | Stop as a goal; describe and abstain |
| 3 | Move the weight to measurement: device timing, balanced forms, daily display with averages | Yes |
| 4 | Maximum share of people with a wrong statement | Only needed if 1 or 2 continue |
