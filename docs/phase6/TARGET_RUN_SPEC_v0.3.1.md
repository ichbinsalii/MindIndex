# Phase 6 target run: amendment 0.3.1 to specification v0.3 (NOT TO BE EXECUTED)

**Status.** Session 6, 2026-12-22. Review S5 §7 accepts the design and defers the execution. This amendment adds the six safeguards it asks for.
**No seed of the pattern `p6target|v0.3|` has been used.** `TARGET_RUN_SPEC_v0.3.md` and the manifest file are unchanged; everything not named here
is as in v0.3.

| # | Requirement | Implementation |
|---|---|---|
| 1 | Pin the reviewed manifest | `V03_MANIFEST_SHA256` in the code. Any other bytes are refused |
| 2 | Allowlist of the 13 new cells | `V03_NEW_CELLS`. The manifest's new cells must equal this list, in this order |
| 3 | The old 47 are never recomputed | `approvedCellIndex` throws for every cell marked `computedIn` |
| 4 | One limit on the total process CPU, start-up included | 30 minutes over all shards. A shard gets 30/n and starts a cell only if the cost of its largest cell still fits. Each shard writes its CPU use. The join refuses a total above 30 |
| 5 | Check of the joined table | `joinTargets`: exactly 60 cells and all their targets. It refuses duplicate, missing or unknown cells, a cell from the wrong run, a wrong key, manifest, stage, size or commit, an error line and a missing shard |
| 6 | Runner and smoke tests before the seeds | `tests/helpers/p6/targetRunV03.ts`, `tests/research/phase6/p6-targets-v03.test.ts` |

**In addition**
- **A switch in the code.** `V03_EXECUTION_APPROVED` is `false`, and the stage `p6target` is refused while it is. Setting it needs an approval and is a
  commit of its own.
- **Cut-off for design-null targets: 5.841.** The exact value is 5.84017. The manifest has 5.84, rounded down. Changing the file would have changed the
  reviewed hash, so the code replaces the value after the hash check.
- The pre-written reading rules of v0.3 §4 stay as they are.

**Execute only if its result can change a decision.** Today it would serve the passive engine alone. If that engine stops, the run is not needed.
