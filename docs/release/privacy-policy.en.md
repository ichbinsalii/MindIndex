<!-- DRAFT. No legal review yet (GDPR / KVKK). Have a lawyer read it before publishing.
     Fill in the [bracketed] fields. Describes the behaviour of version 0.1.0 as verified in
     code; update it whenever the app changes. -->

# MINDINDEX Privacy Policy

Effective date: [YYYY-MM-DD] · Version: 0.1.0

MINDINDEX lets you track your performance on short cognitive tasks **relative to your own
baseline**. It is not a medical device. It does not diagnose anything or measure IQ or brain health.

## In short

- No account. The app sends **no data** to us or to anyone else.
- Your data stays on your device, in an encrypted database.
- No ads, tracking, analytics or third-party SDKs. Your data is never sold or shared.
- You can export or delete everything at any time, for free.

## Data stored on your device

| Data | Examples | Why |
|---|---|---|
| Task responses | stimulus, response, reaction time, correct/incorrect for each trial | Compute scores and measurement quality |
| Session details | date and time, task version, interruptions, timing quality | Trends and "is this reading reliable" checks |
| Device details | platform, OS version, device model, random install id | Notice when a new device shifts results |
| Pre-test check | focus and setting (optional) | Show context next to a result |
| Daily logs | sleep, stress, screen and video time, etc. (optional, self-reported) | Show exploratory associations in your own data |
| Change markers and preferences | the habits you marked and their day (and plans from earlier versions), language, theme, reminder time | Make the app work |

The database is encrypted with SQLCipher. The key is created on the device and kept in the iOS
Keychain / Android Keystore. Encryption does not protect an unlocked, compromised or rooted device.

**We do not collect:** name, email, phone, location, contacts, advertising id, microphone, camera,
or content from other apps.

## Notifications

If you turn on the daily reminder, it is scheduled **locally on your device**. No server is
involved. Turn it off in Profile or in system settings.

## Export and deletion

- **Export:** Profile → "Export my data" creates a JSON file of all your data and opens the share
  sheet. You choose where it goes. The file is not encrypted.
- **Deletion:** Profile → "Delete all data on this device" deletes your sessions, logs,
  change markers, profile, consent records and preferences from the app. The app keeps its empty,
  encrypted database and the device key that protects it, so it can keep working;
  the key is not removed. This deletes the app's records; it is not a guarantee that every copy is erased. Files
  you exported and device backups (iCloud / Google) are not affected, and we have not measured
  whether encrypted traces of deleted records remain in the database file.
- Uninstalling the app removes the app's files, including the database, from your device. It does
  not remove exported files or device backups, and on iOS the key may stay in the Keychain, where
  it opens nothing.
- We hold no server copy of your data, so there is nothing on our side that could restore it.
- Whether device backups (iCloud / Google) include app data depends on your OS settings.

## Sample data

"Show sample data" loads a labelled, made-up data set. It never mixes with your data and is not
included in exports.

## Children

MINDINDEX is not intended for people under [16].

## Your rights

Because your data lives only on your device, you exercise access, correction, portability and
deletion directly in the app. Questions: [contact email].

## Changes

If we ever add accounts, cloud sync, analytics or crash reporting, this policy will be updated
**beforehand**, and the feature will not run without a separate, explicit opt-in.

Controller: [name / entity, address]
