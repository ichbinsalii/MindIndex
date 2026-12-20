# Migration impact disclosure: implementation specification

**Status:** revision 0 (2026-12-20), written before any implementation.
**Authority:** owner decision D-059 §3–4.
**Scope:** a minimal transparency feature. It is not a redesign and adds no scoring change.

**One open owner question (§7):** the design needs an **additive schema 9** (one new local
table). D-059 asks to return to the owner before a material architectural change, and S4 speaks
of "subsequently authorized schema changes". Implementation therefore waits for an explicit
yes or no on §7.

## 1. What the disclosure must say, and what it can honestly establish

An *event* is one of two things that can exclude records or change a reference:
- the schema 8 integrity migration;
- a backup restoration.

For each event, the app shows the items in the table below.

| Item | Source | Exact or bounded |
|---|---|---|
| Records retained | Count of personal sessions after the event | Exact. Nothing is ever deleted |
| Records excluded from scoring, by reason | `consistency` / `consistency_reason` labels | Exact |
| Personal reference changed (per task) | Counterfactual comparison (§2) | Exact relative to the counterfactual |
| Historical task scores changed (days) | Counterfactual comparison | Exact relative to the counterfactual |
| Composite scores changed (days) | Counterfactual comparison | Exact relative to the counterfactual |
| Days that lost a score | Counterfactual comparison | Exact relative to the counterfactual |
| Day comparisons no longer available | Counterfactual comparison, `comparisonSource` / `domainComparison` | Exact relative to the counterfactual |
| Software change is not a performance change | Fixed statement | — |

**Exclusion reasons, in user language** (the existing `history.excluded.*` keys, EN/TR):

| Reason | Wording |
|---|---|
| `version` | Recorded by an app version this one cannot check |
| `malformed` | Stored in an incomplete or unreadable form |
| `mismatch` | Stored result does not match its own trial data |

## 2. How before/after impact is determined

**Counterfactual.** Impact is the difference between two runs of the existing `buildAnalytics`
over the same personal sessions:
- *as counted*: the current `score-1.7.0` rule, consistent records only;
- *if every kept record were counted*: the same function with every personal record treated as
  qualified.

This is exactly the evaluation's "before" emulation. Review round 2 (E4) showed it equals the
output of the actual pre-1.7.0 production code (`49d6ddf`) on every evaluation dataset. No new
analytics code, no scoring change, no copy of raw measurements.

**What this does and does not establish (stated in the UI and the docs):**

| Event | What the comparison says |
|---|---|
| Migration | "These scores differ from what this app shows when every kept record is counted." That equals what the previous version showed only if that version was `score-1.6.0` analytics (`49d6ddf`). For updates from older builds the app does not claim more than the counterfactual. |
| Restore | The device's earlier data was replaced, so there is no meaningful "before" on this device. The comparison is "compared with counting every restored record". The app never claims to know what the app that wrote the backup displayed, above all for `version` records from an unknown scorer. |

**Determined or undetermined.** If the computation cannot complete (an exception, or data the
analytics cannot read), the summary is stored as `undetermined`. The UI then says that the
exact effect could not be determined, and still shows the exact counts of retained and excluded
records.

**When it is computed.** Once per event, right after it is committed:
- migration: at the first app start after the migration;
- restore: immediately after the restore transaction.

The result is stored as counts only. If records are added before the computation runs (an
interrupted first start, say), the counterfactual still holds for the data it was computed on.
The stored `computedAtUtc` and `today` say which data that was.

**What counts as a change.**
- A score change is any change of the engine value (task z at the engine's 2-decimal precision;
  composite index): the app never under-reports.
- A day is "lost" when it has a score in the counterfactual and none as counted.
- A comparison is "no longer available" when it is `ok` in the counterfactual and not `ok` as
  counted.
- Gains are recorded too, for completeness. None are expected.

## 3. What needs persistence

New table `integrity_notices` (schema 9, additive):

```sql
CREATE TABLE integrity_notices (
  id TEXT PRIMARY KEY NOT NULL,              -- 'migration-v8' or 'restore-<occurred_at_utc>'
  kind TEXT NOT NULL CHECK (kind IN ('migration','restore')),
  occurred_at_utc TEXT NOT NULL,
  scoring_version TEXT NOT NULL,
  summary_json TEXT,                          -- null until computed (§2)
  acknowledged_at_utc TEXT                    -- null until the banner is dismissed
);
```

**`summary_json` (version 1), counts only:**
- `status`: `determined` | `undetermined`;
- `computedAtUtc`, `today`;
- `retained`, and `excluded` as `{version, malformed, mismatch}`;
- `referenceChanged`: task ids;
- `taskScoreDaysChanged`, `compositeDaysChanged`;
- `taskScoreDaysLost`, `compositeDaysLost`;
- `comparisonsLost`;
- the matching `gained` counts.

No raw measurement, metric value, score or session id is stored.

## 4. Behaviour

**Banner (Today tab).**
- **When it shows:** for the newest unacknowledged notice that is *materially relevant*: at least
  one excluded record, a changed reference, or a changed or lost score or comparison. It never
  shows in demo mode.
- **Tone:** calm and neutral, with no warning colour; uses the existing design-system `Text`,
  `Button` and `Section`.
- **Wording, EN** (owner's text, adapted only to say which event):
  - migration: "Some historical measurements could not be checked for consistency and are no
    longer included in your personal reference. Your original measurements have been retained.
    Historical scores may have changed because the reference was recalculated, not because your
    cognitive performance changed."
  - restore: "Some restored measurements could not be checked…" with the same body.
- **Wording, TR:** a faithful translation.
- **Actions:**
  - "See what changed" opens the explanation screen.
  - "Dismiss" sets `acknowledged_at_utc`. An acknowledged notice never interrupts again, also
    after a restart.

**Explanation screen.** A new route reached from three places:
- the banner;
- the "Kept, not scored" section on Trends;
- a row in Profile → data.

For each current notice (newest first) the screen shows:
- the event (an app update check, or a backup restored) and its date;
- the §1 items, with "could not be determined" where `undetermined`;
- a fixed note that a software-induced change says nothing about performance;
- one sentence on the counterfactual (§2).

It contains no database terms, and no medical or psychometric claims. When there is no notice
it shows an empty state.

**Markers (Trends and the report).** The existing migration marker stays. A restore event gets
its own marker label ("Backup restored"), so the two effects are distinct. Markers come only
from current notices.

**Restart.** Notices, summaries and acknowledgements are in the encrypted database, so they
survive restarts. A notice whose summary is still null is computed at the next start.

## 5. Restore, rejection, interruption, delete-all, demo

| Case | Effect on notices |
|---|---|
| Successful restore | Inside the restore transaction: delete existing notices (they described the replaced personal data) and insert one `restore` notice with a null summary; compute it after commit. `migration_events` (device history, exported for transparency) is untouched |
| Rejected restore (parse or `RestoreRejectedError`) | Nothing written. Notices unchanged |
| Interrupted restore | The transaction rolls back. Notices unchanged |
| Migration | Schema 9's data step inserts `migration-v8` (null summary) only if the v8 event exists with at least one labelled record. Same transaction as the schema step. `INSERT OR IGNORE`, so idempotent |
| Summary write | One `UPDATE … WHERE id = ? AND summary_json IS NULL` through the write queue: idempotent; an interrupted write is retried at the next start |
| Delete-all | `DELETE FROM integrity_notices` in the wipe transaction. The existing test that every table created by any migration is wiped covers it automatically |
| Demo | Notices concern personal data only. Never shown in demo mode. Demo sessions are excluded from the computation |

## 6. Schema, backup format, compatibility

- **Schema 9 is additive:** one new table. No existing table, column or historical value changes.
  Schema 8 stays exactly as evaluated, so the r0/r1 harnesses and outputs are unaffected.
- **Backup format unchanged:** notices are neither exported nor imported. They are device-local
  facts about this device's data.
- **Older app versions:** an older build already refuses a newer database (`migrate` throws on
  `user_version > SCHEMA_VERSION`). Unchanged.
- **S4:** schema 7 → 8 → 9 on device, interruption and idempotence join the S4 matrix.

## 7. Owner question before implementation

**Authorise the additive schema 9 (`integrity_notices`, §3) as specified?**

Alternatives considered and rejected:

| Alternative | Why rejected |
|---|---|
| Store notices in app preferences (AsyncStorage) | Not encrypted, not transactional with restore, not covered by delete-all |
| Reuse `migration_events` rows | It is a record of schema migrations and is exported. Mixing UI state into it would change the export content |
| Recompute impact on every view, without persistence | The impact drifts as new sessions arrive, and "dismissed" still needs storage |

## 8. Forward backup compatibility (D-059 §4), same checkpoint, separate commit

The import keeps rejecting incompatible files before anything is replaced. What changes is the
error code:
- **`unsupported_records`:** a value of the right type outside a closed set that newer app
  versions could legitimately write, such as an unknown task id, mode, status, quality, trial
  outcome, flag or timing quality. Message: "This backup contains records from a newer or
  different version of MindIndex that this version cannot read. Nothing was changed." It never
  says "damaged".
- **`invalid_records`:** wrong types, missing fields, non-finite numbers or broken structure.
  The message keeps its current wording.

Unchanged:
- `newer_version` (`formatVersion` > 2);
- structurally valid records with an unsupported scoring or assessment version are restored as
  `not_verifiable`;
- unknown finite metric keys follow §3.2 (review round 2, I2).

Not built: no conversion, no partial restore.

## 9. Acceptance tests (deterministic)

| D-059 item | Test |
|---|---|
| No excluded records, no score changes | Summary: all zero, `determined`; no banner |
| Excluded records without a reference change | Excluded after calibration: counts > 0, `referenceChanged` empty, banner shown |
| Reference change with score changes | Excluded early record: `referenceChanged` names the task, changed days > 0 |
| Lost score availability | Calibration completes later: `taskScoreDaysLost` > 0 |
| Lost comparison readiness | Comparison group drops below its minimum: `comparisonsLost` > 0 |
| Unknown-version records | `excluded.version` counted, reason text shown |
| Inconsistent historical records | `excluded.mismatch` counted (migration path) |
| Successful restore | Restore notice replaces earlier notices; summary computed after commit |
| Rejected / interrupted restore | Notices and every table unchanged (field by field) |
| Dismissal and persistent access after restart | Acknowledged survives a reopen; explanation still listed |
| Delete-all | Table empty (existing every-table test plus an explicit assertion) |
| Demo isolation | No banner and no computation in demo mode; demo rows never counted |
| EN and TR | Banner and screen strings in both locales; screen tests in both |
| No side effects on scores | Analytics, sessions and trials are field-by-field identical before and after computing and dismissing a notice. Scoring files untouched (the goldens and the evaluation r0/r1 still pass unchanged) |
| Forward compatibility | Unknown task id or outcome gives `unsupported_records` (not "damaged"); wrong type gives `invalid_records`; both leave the database unchanged |

## 10. Out of scope

- Re-including records.
- Recalibration.
- Any scoring or tolerance change.
- Visual redesign.
- Notifications outside the app.
- Exporting notices.
- New simulations or evaluation datasets.
