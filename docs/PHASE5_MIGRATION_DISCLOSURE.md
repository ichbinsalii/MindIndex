# Migration impact disclosure: implementation specification

**Current revision: 1** (2026-12-20), authorised by D-060.

| Revision | Date | Status | Reference |
|---|---|---|---|
| 0 | 2026-12-20 | Superseded, preserved below unchanged | `05ca9fd` |
| 1 | 2026-12-20 | Current | This section |

**Review history.** The independent review of revision 0 returned MINOR REVISION with corrections
M1–M6. Revision 1 incorporates them. Under D-060 the owner authorised schema 9, the corrections,
separate engine-value and displayed-value counts, the replacement of active notices on restore,
the `unsupported_records` classification and the extra tests.

**Unchanged by this feature:**
- scoring, rounding and tolerances;
- strict consistency eligibility;
- the frozen P0-4 protocol, D1–D6, C1–C9 and the r0/r1 evidence;
- the historical goldens.

# Revision 1

## R1.1 Events, identity and attribution (M1, M2)

An **event** is an integrity migration (schema 8) or a successful backup restore. Each event has
exactly one row in `integrity_notices` (schema 9, additive):

```sql
CREATE TABLE integrity_notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,      -- never reused, even after delete-all
  event_key TEXT UNIQUE,                     -- 'migration-v8' for the migration; NULL for restores
  kind TEXT NOT NULL CHECK (kind IN ('migration','restore')),
  occurred_at_utc TEXT NOT NULL,             -- event time
  scoring_version TEXT NOT NULL,
  attribution TEXT NOT NULL CHECK (attribution IN ('established','unknown')),
  event_fingerprint TEXT,                    -- dataset identity at the event
  event_counts_json TEXT,                    -- record counts at the event (no measurements)
  summary_json TEXT,                         -- impact summary; NULL until computed
  computed_at_utc TEXT,                      -- computation time (distinct from event time)
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  acknowledged_at_utc TEXT,
  CHECK ((attribution = 'established') = (event_fingerprint IS NOT NULL AND event_counts_json IS NOT NULL))
);
```

- **Identity.**
  - Restores get a fresh `AUTOINCREMENT` id, so two restores with the same timestamp are distinct.
  - The migration has the fixed `event_key` `migration-v8`. It is inserted with
    `INSERT OR IGNORE`, so repeated starts and re-runs are idempotent.
  - Ids are never reused after delete-all. SQLite keeps the `AUTOINCREMENT` high-water mark in
    `sqlite_sequence`; it is an integer, not user data.
- **Dataset fingerprint.** Computed in the same transaction as the event. It covers the
  analytics inputs of the personal data:
  - every personal session row (all columns, ordered by id);
  - every personal lifestyle-log row;
  - every baseline event.

  It is serialised canonically and hashed with two independent 32-bit FNV-1a passes, prefixed
  with the row counts. It identifies a dataset generation and is not a security control.
- **Event counts.** Stored at the event: total personal sessions, consistent, and excluded by
  reason (`version`, `malformed`, `mismatch`), plus the excluded records that would otherwise
  count toward scores.
- **Attribution (M2):**

| Situation | Attribution |
|---|---|
| Schema 7 (or older) → 8 → 9 in one `migrate` call. The migration is one transaction, so the dataset at step 9 is exactly the step-8 dataset | `established`. Fingerprint and counts are taken in step 9 |
| An existing schema-8 installation upgraded to 9. Data may have been added, restored or deleted since the step-8 event | `unknown`. No fingerprint, no counts |
| A schema-8 history wiped by delete-all before the upgrade | The step-8 event row was wiped, so no notice is created |
| A schema-8 history replaced by a restore before the upgrade | `unknown`, as above. The restored data is never attributed to the migration |
| No labelled record at the migration (`unknown` count 0) | No notice |
| Successful restore | `established`. Old notices are deleted and the new one inserted inside the restore transaction, with fingerprint and counts taken after the inserts. `migration_events` (technical history) is untouched |
| Rejected or interrupted restore | Nothing written. Notices (including acknowledgements) and every table are unchanged |
| Delete-all | Notices are deleted in the wipe transaction |

## R1.2 Computation lifecycle and concurrency (M1)

`computePendingNotices(nowUtc)` runs as **one queued write task** (`serializeWrite`). Every
session, log, restore and wipe write goes through the same FIFO queue, so no write can interleave
with the computation's reads. Its snapshot is coherent and a mixed-generation summary is
impossible.

For each notice with a NULL summary, in id order:
1. If `attempts >= 3`, write the `undetermined` summary with reason `failed`. This bounds retries.
2. Otherwise increment `attempts`, then compute:

| Condition | Summary |
|---|---|
| `attribution = unknown` | `undetermined`, reason `attribution`. No current-data figures are presented as the event's impact |
| Current fingerprint equals `event_fingerprint` | `determined`. Full impact (R1.3), computed with `today` = the event's local date, so a later computation gives the same result as an immediate one |
| Fingerprint differs and `event_counts.excluded = 0` | `determined` with zero impact, basis `no_excluded_at_event`. The consistency filter had nothing to remove at the event, so its absence of effect is established independently of later data |
| Fingerprint differs and `event_counts.excluded > 0` | `undetermined`, reason `changed_since_event`. The exact counts at the event are still shown |

3. Write the summary and `computed_at_utc` with
   `UPDATE … WHERE id = ? AND summary_json IS NULL`.

**Why stale writes cannot land:**
- The update is keyed by id, and ids are never reused, so a stale computation can never update a
  newer notice.
- Every summary or acknowledgement write is an `UPDATE`, never an insert. A notice removed by
  delete-all or a restore cannot be resurrected.
- An exception leaves the summary NULL with `attempts` already incremented. The next start retries
  at most three times in total, then gives up with `failed`.

**When it runs:**
- at the first data load after the database opens;
- right after a successful restore.

Acknowledgement is `UPDATE … SET acknowledged_at_utc = ? WHERE id = ? AND acknowledged_at_utc IS NULL`,
also queued.

## R1.3 Mechanical comparison (M3, M4)

**Definition.** The comparison applies the existing analytics rules
(`buildAnalytics`, `comparisonSource`, `domainComparison`) twice to the event's personal data:
- **as counted:** the production `score-1.7.0` rule;
- **without the additional consistency-eligibility filter:** every personal record is treated as
  qualified. All ordinary eligibility rules stay in force: daily mode, valid status, usable
  metrics, practice excluded, first session per day, calibration minimum.

The relabelling happens in memory and is never stored.

**What it means.**
- It measures the mechanical effect of the consistency filter, and nothing more. It is not an
  alternative estimate of performance, and the second version is not a validated measurement.
- Numbers from unknown-version records are not necessarily comparable in meaning. A successful
  computation does not establish scientific validity.
- When unknown-version records exist, the summary carries their count, and the user text says that
  their numbers may not be comparable.
- The app never claims to know what an older or unsupported app version displayed.

**Counts (M4).**

| Item | Engine value | Displayed value (production formatting) |
|---|---|---|
| Task score change | Task z at the engine's 2-decimal precision | Points, `zToPoints` (`dayComparisons.ts`: round(10·z)) |
| Composite change | `zMean` (2 decimals) | Composite index (integer) |

Also counted:
- task days and composite days that lost or gained a score;
- domain comparisons (`COMPARISON_VARIABLES` × `COMPARISON_DOMAINS`) that lost or gained `ok`;
- tasks whose reference changed (baseline status, reference session ids, median or scale).

User-facing statements about visible score differences use only the displayed counts. Engine
counts are shown as technical detail.

**Summary JSON, version 1:**

```json
{
  "v": 1,
  "status": "determined",
  "basis": "full | no_excluded_at_event",
  "eventDate": "...",
  "event": { "total": 0, "qualified": 0, "version": 0, "malformed": 0, "mismatch": 0, "otherwiseEligible": 0 },
  "referenceChanged": [],
  "task": { "engineChanged": 0, "displayedChanged": 0, "lost": 0, "gained": 0 },
  "composite": { "engineChanged": 0, "displayedChanged": 0, "lost": 0, "gained": 0 },
  "comparisons": { "lost": 0, "gained": 0 }
}
```

An undetermined summary has the form
`{ "v": 1, "status": "undetermined", "reason": "attribution | changed_since_event | failed", "eventDate"? }`.
It never contains a measurement, a score or a session id.

## R1.4 User-facing communication (M5)

**Materiality.** The banner shows for the newest unacknowledged notice whose summary is either:
- `undetermined`; or
- `determined` with at least one excluded record, a changed reference, or a displayed change, lost
  or gained score, or lost or gained comparison.

It never shows in demo mode, or while the summary is still being computed.

**Wording rules.**
- **Migration:** "measurements kept". The migration deletes nothing.
- **Restore:** "measurements restored from the backup", plus an explicit line that the data
  previously on this device was replaced (sample data excepted). No "nothing is deleted" for
  restores.
- **Exclusion:** "could not be checked for consistency, or did not match their own trial data".
  This covers both unverifiable and inconsistent records. The screen also shows how many would
  otherwise count toward scores.
- **Undetermined:** says explicitly that the exact effect could not be determined, with the reason,
  even when no excluded record is known. The only exception is the independently established case
  (basis `no_excluded_at_event`).
- **Always stated:** the differences come from how the software counts records, not from a change
  in performance, and the comparison is not a measurement.
- **Not used:** database terms, medical or psychometric claims, warning colours.
- **Languages:** English and Turkish.

**Entry points:**
- the Today banner, with "See what changed" and "Dismiss";
- the explanation screen `/data-checks`;
- the Trends "Kept, not scored" section;
- Profile → data;
- a distinct "Backup restored" chart marker on Trends and in the report, besides the existing
  consistency-check marker.

## R1.5 Forward backup compatibility (M6), separate commit

| Code | When | Message |
|---|---|---|
| `newer_version` | `formatVersion` > 2 | Unchanged |
| `unsupported_records` | A value of the expected type outside a closed set (unknown task id, mode, status, quality, trial outcome, flag, timing quality) | Says this version cannot read some records. It does **not** claim they come from a newer authentic MindIndex version, and does not say "damaged". Nothing changed |
| `invalid_records` | Wrong types, missing fields, non-finite numbers, broken structure | Unchanged |
| `not_verifiable` / `version` | Structurally compatible records with unsupported scoring or assessment versions | Restored and excluded, unchanged |

Rejection always happens before anything is replaced. Not built: partial restore, coercion,
speculative scorers, conversion.

## R1.6 Acceptance conditions (exact)

Each condition is a deterministic test; "unchanged" means a field-by-field table dump comparison.

| # | Condition | Pass if |
|---|---|---|
| A1 | No excluded records, no change | Summary `determined`, all counts 0; no banner |
| A2 | Excluded records, no reference change | Exclusion counts > 0, `referenceChanged` empty; banner shown |
| A3 | Reference change with score changes | `referenceChanged` names the task; displayed and engine changes > 0 |
| A4 | Lost score availability | `task.lost` > 0 |
| A5 | Lost comparison readiness | `comparisons.lost` > 0 |
| A6 | Unknown-version records | `event.version` > 0; screen shows the comparability note |
| A7 | Inconsistent historical records | `event.mismatch` > 0 via the migration path |
| A8 | Successful restore | Restore notice replaces earlier notices; `established`; summary computed |
| A9 | Rejected restore, incl. after acknowledgement; interrupted restore | Every table unchanged, acknowledgement kept |
| A10 | Dismissal and access after restart | Acknowledgement survives a reopen; screen still lists the notice; no banner |
| A11 | Delete-all, incl. during pending computation | Table empty; a stale summary write afterwards changes nothing |
| A12 | Demo isolation | Demo rows never counted; no banner or screen content in demo mode |
| A13 | EN and TR | Banner and screen strings exist and render in both locales |
| A14 | No side effects | Sessions, trials, logs and analytics are identical before and after computing and dismissing; goldens and r0/r1 pass unchanged |
| A15 | Delayed summary after new sessions | `changed_since_event` (or `no_excluded_at_event` when nothing was excluded) |
| A16 | Delayed summary after log changes | Same as A15 |
| A17 | Overlapping computations during consecutive restores | Each summary bound to its own notice; the stale one writes nothing |
| A18 | Consecutive restores with identical timestamps | Distinct ids; only the latest notice remains |
| A19 | Schema-8 history replaced before schema 9 | Migration notice `unknown`, summary `attribution` |
| A20 | Direct 7 → 8 → 9 | `established` with counts; repeated `migrate` adds nothing |
| A21 | Engine change without displayed change | `engineChanged` > `displayedChanged` in a constructed case |
| A22 | Score losses and gains together | Both `lost` and `gained` > 0 in a constructed case |
| A23 | Undetermined without known excluded record | Banner and screen say "could not be determined" |
| A24 | Migration retention versus restore replacement | Different strings per kind; the restore text names the replacement |
| A25 | Bounded retries | After three failed attempts the summary is `failed`; no further attempts |
| A26 | Forward compatibility | Unknown task id or outcome gives `unsupported_records`; wrong type gives `invalid_records`; database unchanged |

Where feasible, the concurrency and transaction tests (A11, A17, A18, A25) are shown to be
sensitive by a controlled mutation, which is then reverted.

---

## R1.7 Implementation notes (stages B–E; recorded at stage F)

Departures from, or additions to, revision 1, for the reviewer:

1. **`otherwiseEligible`** is stored in the summary only, not in `event_counts_json`. It is known
   only for basis `full`; for `no_excluded_at_event` it is `null` and it is not shown.
2. **P0-4 harnesses.** Schema 9 adds a table, which changed the r0 table listing and made r1 C8
   fail. Both harnesses now dump only the tables created by the first eight migrations
   (`P0_4_TABLES`). This is a change to harness code; the pinned outputs
   (`p0-4-evaluation.json`, `p0-4-evaluation-r1.json`) are byte-for-byte unchanged and pass.
3. **Exports** now carry `schemaVersion: 9`. `parseExport` does not read `schemaVersion`, as before.
4. **References** are named by task (`tasks.<id>.name`), since the reference is per task.
5. **`unsupported_records`** applies to every closed set in the file (experiment status,
   adherence, run-check answers, baseline-event kind as well as the session fields listed in
   R1.5). This follows the R1.5 definition ("a value of the expected type outside a closed set").
   Trial outcome, flags and timing quality are now checked in the parser, before the consistency
   check. The A26 "database unchanged" test is structurally guaranteed (parsing writes nothing);
   it is kept as a regression guard.
6. **Restore screen.** The new notice is summarised right after a successful restore. A failure
   there is swallowed: the restore has succeeded, and the summary is retried when notices are read.
7. **Report.** The S3 summary said the consistency-check marker was in the PDF report; it was not
   (the dates reached analytics, but the report never printed them). The report now prints a
   context line with both the consistency-check and restore dates.
8. **Not done here:** a browser or device run of the banner and the screen (S4).
9. **Fingerprint (review R1, D-062).** The dataset fingerprint is two 32-bit non-cryptographic
   hashes plus row counts. It is an identity check that can collide, not a proof of equality, and
   it does not protect against deliberate tampering. A collision would describe a changed dataset
   as unchanged.
10. **`otherwiseEligible` (review R2, D-062).** Excluded records that, with the filter removed and
    every other rule unchanged (daily or full mode, completed, not invalid, the daily variant,
    first session of the day), would be their task's counted measurement for their day. Computed
    from the selected points of the analytics without the filter. The first implementation
    ignored the variant and the daily selection and could overstate.
11. **`newer_version` (review R3, D-062)** no longer states that the file came from a newer
    MindIndex; it says the format cannot be read, and that updating may help if it did.

# Revision 0 (superseded; preserved unchanged)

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
