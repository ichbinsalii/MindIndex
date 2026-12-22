# Phase 6 target run: amendment 0.3.2 to specification v0.3 (NOT TO BE EXECUTED)

**Status.** Session 7, 2026-12-22, after review S6 D4. Changes to amendment 0.3.1; everything else applies unchanged. `V03_EXECUTION_APPROVED` is still `false`.
**No seed of the pattern `p6target|v0.3|` has been used.** Only smoke seeds were run.

| Gap | Correction |
|---|---|
| The CPU limit was only checked before a cell | `cpuGuard` checks the process CPU **before every dataset** and stops the cell. A stopped cell writes an error line and no record, and the shard ends. 0.1 minutes per shard are kept for the final solve and the exit of the test runner |
| Still no protection against a hanging step after the last check | The run command sets the limit of the operating system as well: `ulimit -t` with 1,800 / n seconds per shard. The kernel then ends the process |
| Shard labels were only counted | The end lines must be **exactly** 0/n to (n−1)/n, with n the number of end lines. Labels such as 2/2, or mixed denominators, are refused |
| CPU figures were not validated | Each must be a positive finite number, carry the correct limit and stay below it. The total must stay below 30 |
| The commit was only compared between lines | The join takes the approved commit as an argument and refuses every other one |

```bash
# n shards; not to be executed for the stage p6target without approval
ulimit -t $((1800 / n)); P6_TARGETS03=run P6_STAGE=... P6_COMMIT=... P6_SHARD=k/n P6_OUT=... npx jest tests/research/phase6/p6-targets-v03.test.ts --runInBand -t 'phase 6 target v0.3 shard'
```

- Tests: the guard with an artificial clock, and eleven kinds of wrong end lines and commits, among them the example of the review. A smoke run of one of two shards went through (7 cells, 20 datasets each,
  0.10 CPU-minutes), and the stage `p6target` was refused.
- `accumulateTargetBlocks` and `runTargetCell` got an optional callback. Without it they do what they did for v0.2.
- Unchanged advice: the run serves the passive engine only. If that engine stops, it is not needed.
