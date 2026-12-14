# MINDINDEX builds and internal testing

## Owner setup

Run from the repository root with Node, npm and an Expo account. The shell function runs
EAS CLI through npx without a global install. Define it again in each new shell.

```sh
eas() { npx eas-cli@latest "$@"; }
eas login
eas init
```

Confirm the intended Expo account or organization before linking or creating the project.
No account IDs or EAS project ID are checked into this configuration. Review the project ID
that init writes to the app config. Keep signing keys, passwords and service account files
outside Git. Confirm availability of `app.mindindex.client` for both stores before signing.

## Preview

```sh
eas build -p ios --profile preview
eas build -p android --profile preview
```

Both builds use internal distribution and bundle the app JavaScript. Install the iOS artifact
in Xcode's Simulator on macOS. It requires no Apple Developer membership and cannot run on an
iPhone. Open the APK download link on an Android device or install it on an emulator.

There is no development profile. A custom development client would require installing
`expo-dev-client` and adding a profile with `developmentClient: true`.

For local iOS work, run `export LANG=en_US.UTF-8` in the same shell before invoking CocoaPods
to avoid encoding errors. This shell setting applies only to local processes.

## Store builds

EAS manages iOS build numbers and Android version codes remotely so builds from different
checkouts share the counters. Production increments them automatically. The owner still
sets the public release version in `app.json`. If either store already has builds, initialize
the corresponding remote counter with `eas build:version:set -p ios` or
`eas build:version:set -p android` using the last uploaded number before building.

### TestFlight

Use a paid Apple Developer Program membership with signing access. Register the bundle ID,
create the matching app record in App Store Connect and confirm upload permissions.
Follow the signing prompts for a distribution certificate and provisioning profile.

```sh
eas build -p ios --profile production
eas submit -p ios --profile production
```

Select the completed production build and the matching app record. Use the record's numeric
Apple ID if prompted and authorize App Store Connect access. After processing, complete any
compliance questions and assign the build to an internal TestFlight group.

### Google Play internal testing

Create the app in the owner's Play Console developer account. Use the existing upload key
for an existing app. For a new app, EAS can generate a keystore during the first build.

```sh
eas build -p android --profile production
```

For the first release, download the production AAB and upload it manually in Play Console
under Internal testing. Complete Play App Signing setup, configure testers and roll out the
internal release. Share the opt-in link with testers.

For subsequent releases, give a Google service account release access to this app, enable
the Google Play Android Developer API and provide its key securely through EAS credentials.
Build a fresh AAB and select that build during submission.

```sh
eas build -p android --profile production
eas submit -p android --profile production
```

The Android submit profile targets the internal track. Verify release status and tester
access in Play Console.

## Expo references

[SDK 58](https://docs.expo.dev/versions/v58.0.0/) ·
[Build profiles](https://docs.expo.dev/build/eas-json/) ·
[Version management](https://docs.expo.dev/build-reference/app-versions/) ·
[iOS submission](https://docs.expo.dev/submit/ios/) ·
[Android submission](https://docs.expo.dev/submit/android/)
