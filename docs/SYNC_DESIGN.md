# MINDINDEX — Backup and sync design

Status: Phase A design proposal. No cloud implementation is included.
Scope: optional encrypted backup, recovery and multi-device sync.

## 1. Goals

- Keep the app fully usable without an account.
- Let people move their records to another device.
- Keep personal content unreadable to the storage provider.
- Preserve recorded observations and their original dates.
- Prevent silent loss during conflicts, recovery and deletion.
- Keep export, deletion and privacy controls free.

All scoring, calibration, experiments, trends and reports run locally.
The server never calculates or changes a performance score.

## 2. Current file restore

Phase A supports local JSON export and replace-all restore.

- The format is `mindindex-export`, `formatVersion: 1`.
- New exports include `schemaVersion`. Legacy files may omit it.
- The maximum accepted file size is 25 MiB.
- The importer validates the file and shows a preview before replacement.
- Unsupported formats and incompatible versions must fail safely.
- Missing legacy fields use documented defaults.
- Demo rows are rejected.
- Consent records are not restored. Device consent decisions remain local.
- Recalibration events are restored with their original timestamps.
- Sessions retain their trials and recorded scoring versions.
- Replacement runs in one database transaction.
- An ID collision with retained demo records aborts the transaction.
- Any failure leaves the previous database intact.
- A successful restore turns off demo mode.

The current JSON file contains sensitive plaintext.
Show that clearly before export. Encourage private storage and transfer.

File restore replaces personal data. It does not merge independent histories.
It requires no cloud account.

## 3. Data model for future sync

Use stable identifiers generated on the client.
Retain existing record IDs when importing or upgrading.

Every syncable logical record needs the following metadata.

| Field | Purpose |
| --- | --- |
| `sync_id` | Stable, opaque record identity within the vault |
| `created_at_utc` | Original creation time |
| `updated_at_utc` | Last local edit time |
| `deleted_at_utc` | Deletion time, null while present |
| `revision` | Unique signed operation identity |
| `parents` | Revisions observed when making the edit |
| `device_id` | Random identity of the authoring device |
| `schema_version` | Payload interpretation |
| `vault_epoch` | Generation of the synchronized data set |

Use random identifiers with sufficient entropy.
Never derive an identifier directly from a person's name or email.

Keep the original `local_date`, UTC offset and recorded UTC timestamps.
Travel and timezone changes must not reassign historical observations.

Use revision ancestry to distinguish a later edit from concurrent edits.
Wall-clock timestamps alone cannot establish ordering across devices.

Keep table names, local dates and natural keys inside encrypted payloads.
A keyed opaque identifier can represent a logical singleton or compound key.
Separate vaults must produce unrelated identifiers.

The schema above is a future logical model.
It does not reserve a migration number in the current local database.

## 4. Conflict rules

Apply operations idempotently. Receiving the same revision twice is harmless.
A descendant supersedes its ancestor.
Resolve independent field edits when their common ancestor is known.
Preserve incompatible concurrent edits for explicit local resolution.

| Table | Identity | Conflict rule |
| --- | --- | --- |
| `user_profile` | One per vault | Merge independent field edits. Ask about conflicting values. |
| `research_question` | One per vault | Keep concurrent versions until the user chooses one. |
| `assessment_sessions` | Session ID | Preserve finalized sessions. Quarantine divergent content under the same ID. |
| `assessment_trials` | Session ID + trial index | Transfer with the session as one validated unit. Never combine conflicting trials. |
| `lifestyle_logs` | Personal local date | Merge independently edited fields. Preserve conflicting values for review. |
| `baseline_events` | Event ID | Append distinct recalibration events. Reject divergent content under one ID. |
| `personal_experiments` | Experiment ID | Merge independent edits. Resolve incompatible plans, dates or statuses explicitly. |
| `experiment_days` | Experiment ID + local date | Keep one check-in. Ask about concurrent adherence changes. |
| `run_checks` | Battery ID | Preserve the original observation. Flag divergent duplicates. |
| `consent_records` | Device-local | Exclude from synchronization and recovery. |

An explicit cleared value is an edit. Missing fields from an older schema
carry no instruction to erase a newer value.

For `lifestyle_logs`, use the recorded calendar date.
Never sum duplicate durations or average conflicting ratings.

For experiment set-up steps, track changes using stable step IDs.
An explicit unchecked step must survive synchronization.
Two independently started experiments may violate the active-experiment rule.
Preserve both histories and ask which experiment should remain active.

Keep recalibration events in deterministic chronological order.
Break equal timestamps by stable event ID.
Recompute dependent summaries locally after reconciliation.

Historical scoring versions remain attached to their sessions.
Do not upload derived scores as an authoritative source of truth.

## 5. Deletion and offline devices

A deletion creates a signed tombstone for the logical record.
The ordinary record content is removed from the active data set.

A tombstone supersedes earlier revisions and concurrent ordinary edits.
A stale device cannot silently recreate a deleted record.
An intentional recreation requires a new identity or explicit restore action.

Deleting a parent also covers its dependent records.
This includes session trials and experiment check-ins.

Retain tombstones until active devices acknowledge them.
Define a maximum offline period before launch.
A device outside that period must obtain a fresh snapshot before uploading.

Garbage collection requires a verified snapshot and acknowledgement policy.
Keep enough revision information to reject stale operations.

A whole-vault replacement creates a new epoch.
Reject uploads from earlier epochs.

## 6. Encryption and keys

Use reviewed cryptographic libraries and an independently reviewed protocol.
Do not implement custom encryption primitives.

Generate a random vault root key on the first authorized device.
Derive separate keys for records, backups, identifiers and key wrapping.
Use domain separation and versioned derivation parameters.

Encrypt and authenticate every payload before upload.
Use a reviewed authenticated encryption scheme such as XChaCha20-Poly1305.
Generate a fresh nonce for every encryption under a given key.

Authenticate the vault identity, epoch, record identity, revision and
protocol version as associated data.
Sign operations with the authoring device's signing key.

Verify authentication, authorization and schema before applying any payload.
Reject corrupted data, unauthorized authors and conflicting revision reuse.

Store device private keys in platform-protected storage where supported.
Keep local database encryption keys separate from cloud vault keys.
Never log keys, plaintext records or decrypted backup contents.

Use authenticated transport as an additional protection.

## 7. Recovery key and lost devices

Generate a high-entropy recovery secret on the user's device.
Provide a printable representation with an error-detection checksum.
Ask the user to verify it before relying on cloud recovery.

Use a key derived from the recovery secret to wrap the vault root key.
The server stores the encrypted wrapper.
The recovery secret stays with the user.

An authorized device can issue a replacement recovery secret.
Invalidate the previous wrapper after successful verification.
Rotate vault keys if the previous secret may have been exposed.

If a device is lost, the user can recover through another authorized device
or through the recovery secret and account authentication.

Revoke the lost device and rotate keys for future data.
Re-encrypt retained data under the new key generation when required.
Revocation cannot erase material already copied to a lost device.

If every authorized device and recovery secret is lost, encrypted records
are unrecoverable. Account password reset cannot recover the vault key.

Starting a new empty vault requires explicit confirmation.
Never silently discard an inaccessible local database.

## 8. Multi-device authorization

Account authentication establishes access to the account.
A separate cryptographic authorization grants access to the vault.

1. The new device generates encryption and signing key pairs.
2. An authorized device verifies its public-key fingerprint or QR code.
3. The user confirms the device being added.
4. The authorized device signs a membership update.
5. It encrypts the vault key for the new device's public key.
6. The new device verifies membership and downloads a verified snapshot.

Recovery-key enrollment follows a separately reviewed recovery flow.

Maintain a signed device list and key generation.
Show active devices and allow revocation.

Use signed snapshot manifests and previously observed revision checkpoints
to detect replay and rollback where possible.
A fresh device needs a trusted checkpoint from enrollment or recovery.
A malicious server may still withhold updates or present stale histories.
Document these limitations before release.

## 9. Encrypted backups and export envelope

Keep portable exports and synchronization snapshots distinct.

A portable export contains the complete supported local export payload.
A sync snapshot additionally contains revision history, tombstones,
membership information and its vault epoch.

Future encrypted portable files wrap the existing JSON payload.

| Envelope field | Purpose |
| --- | --- |
| `format` | Distinct encrypted export identifier |
| `envelopeVersion` | Encryption container version |
| `algorithm` | Supported authenticated encryption scheme |
| `kdf` | Reviewed derivation method and bounded parameters |
| `salt` | Fresh random derivation salt where required |
| `nonce` | Unique encryption nonce |
| `wrappedKey` | Encrypted random file key |
| `ciphertext` | Encrypted payload with authentication tag |

Use a fresh random file key for each export.
Wrap it using a recovery secret or a separately chosen export passphrase.
For passphrases, use a reviewed memory-hard KDF such as Argon2id.
Set parameters after measuring supported devices.
Reject unreasonable parameters before allocating memory.

Authenticate the complete canonical envelope header.
Keep file contents, dates, record counts and profile information encrypted.

Decrypt locally and verify authentication before parsing the inner JSON.
Apply the existing format validation, preview and transaction rules.
Bound both encrypted input size and decrypted payload size.

Keep support for legacy plaintext v1 files.
Never fall back to plaintext parsing after encrypted authentication fails.

An encrypted portable export must remain recoverable without the service.

## 10. Restore while sync is enabled

Pause synchronization before replacing local data.
Show the consequences for existing cloud and offline device copies.

Restoring a portable file must not automatically overwrite the cloud vault.
Offer a separate explicit choice to replace the synchronized data set.
Require authorization and confirmation before creating a new vault epoch.

Until that choice is resolved, keep the restored data isolated from uploads.
An old export cannot silently recreate previously deleted cloud records.

A cloud recovery snapshot restores its verified revision metadata.
A portable export starts a new local history.

## 11. Server visibility

The server may observe account identifiers, authorized device public keys,
opaque vault and record identifiers, ciphertext sizes, request timing,
network addresses and synchronization activity.

Minimize retained metadata. Publish retention periods before launch.
Avoid plaintext table names, record dates and meaningful storage paths.

The server must not receive plaintext trial data, task results, lifestyle
entries, experiment plans, questions, notes, calibration history, vault keys
or recovery secrets.

Encryption does not conceal all traffic patterns.
It cannot protect an unlocked compromised device.
It cannot guarantee availability of the storage service.

## 12. Account and cloud deletion

Offer separate actions for disconnecting a device, deleting cloud data,
deleting an account and erasing local data.
Explain which copies each action affects.

Require recent authentication for destructive cloud actions.
Revoke active sessions and block further uploads when deletion begins.

Remove encrypted objects, key wrappers, device memberships and account
links according to a published deletion schedule.
Expire backup copies within a documented retention period.
Keep only legally required records with a stated purpose and duration.

Provide deletion status without exposing personal record contents.
Offline devices must learn that the vault was deleted before reconnecting.
They cannot recreate it automatically.

Explain that downloaded exports and disconnected device copies remain
outside the service's control.

## 13. Optional AI boundary

AI explanations require a separate explicit opt-in.
Show the exact minimized information that would leave the device.

Exclude raw trials, personal notes, complete histories, recovery material
and persistent identifiers unless a future reviewed feature requires them
and the user explicitly approves that disclosure.

A remote AI provider can read the information deliberately sent to it.
That request sits outside the encrypted sync boundary.

AI cannot generate, modify or validate scores.
Declining AI leaves local scoring, reports, backup and recovery available.

## 14. Release conditions

Before enabling cloud storage, test interrupted uploads, duplicate revisions,
clock skew, concurrent edits, offline deletion and stale-device recovery.

Test wrong keys, modified ciphertext, replayed snapshots, revoked devices,
lost-device recovery and account deletion.

Verify cross-version export and restore with synthetic fixtures.
Review cryptography, privacy disclosures, retention and operational access.
Document unresolved risks and obtain owner approval before launch.
