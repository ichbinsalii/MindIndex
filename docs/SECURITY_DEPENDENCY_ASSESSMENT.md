# Security and dependency assessment (D-059 package; D-063: in parallel with S4-A)

**Date:** 2026-12-20 · **Branch:** `claude/phase5-w1` · **Status:** assessment and plan only.

> **Superseded plan (2026-12-21).** §6 is replaced by `docs/SECURITY_HARDENING_PLAN.md` (D-065). That
> document also adds: a red security gate on `main` (gitleaks false positive), the repository being
> public, and the Android backup, key-management and transaction-isolation review. §1–§5 still stand.
- Nothing has been upgraded, merged or reconfigured.
- Every change proposed in §6 needs the owner's approval.
- D-059 restrictions apply: no blind `npm audit fix --force`, no automatic merge of Dependabot
  PRs, no uncontrolled major upgrades, no GitHub settings changes without explicit authorisation.

## 1. Snapshot (facts, 2026-12-20)

**Lockfile.** `package-lock.json` is lockfile v3 with 1,486 packages. All 1,486 resolve from
`registry.npmjs.org`. `npm ls --all` exits cleanly: nothing is missing, invalid or extraneous.

**Expo SDK alignment.** These versions match `node_modules/expo/bundledNativeModules.json` exactly
(Expo 58.1.3):

| Package | Installed | Expo 58 expects |
|---|---|---|
| react / react-dom | 19.3.0 | 19.3.0 |
| react-native | 0.88.2 | 0.88.2 |
| react-native-reanimated | 4.7.1 | 4.7.1 |
| react-native-worklets | 0.13.0 | 0.13.0 |
| react-native-svg | 15.16.0 | 15.16.0 |
| gesture-handler / screens / safe-area | ~3.3.0 / ~4.31.0 / ~5.11.1 | same |
| jest-expo | ^58.0.16 | ~58.0.16 |

**CI.**
- Node 22. Actions are pinned by SHA: checkout and setup-node v4.4.0, dependency-review v4.9.0, gitleaks v2.3.9, CodeQL v4.39.7.
- The security workflow fails only on **high or critical production** advisories (`npm audit --omit=dev --audit-level=high`).

## 2. Advisories (`npm audit`, 2026-12-20)

- **All dependencies:** 26 moderate, 0 high, 0 critical.
- **With `--omit=dev`:** 24 moderate.
- These are the same three root advisories recorded as SECURITY_AUDIT F-11 on 2026-12-16; nothing new.

| Root | Advisories | Path | Ships in the app? | Assessment |
|---|---|---|---|---|
| css-what < 8.1.0 | GHSA-4x64-245j-54h4 and two others | react-native-svg → css-select → css-what | Yes, as code | Reached only when SVG `<style>` CSS is parsed. The app renders only its own SVG: `src/` has no `SvgXml`, `SvgCss`, `SvgUri` or `LocalSvg`. No upstream fix (`fixAvailable: false`). **Not reachable with current code; monitor.** |
| minimatch 7–11.0.7 | GHSA-g3hv-75wg-m249 and others | @expo/fingerprint; @typescript-eslint (via eslint-config-expo) | No: build and lint tooling | ReDoS on attacker-supplied patterns; the patterns here are our own. **Not exploitable in the app.** |
| glob ≤ 14.0.5 | GHSA-3g3m-2fjr-6pw4 and others | Jest, babel-plugin-istanbul | No: test tooling | Developer and CI machine only. |

**npm's suggested fixes are downgrades** (`expo@52.0.49`, `jest@30.4.2`, `jest-expo@56.0.0`) and
semver-major. They would break SDK 58 and must not be applied.

**Classification noise.**
- `--omit=dev` still lists the Jest chain. `npm explain @jest/core` shows only dev roots (jest, jest-expo), so this looks like peer-dependency resolution in npm's classification. That is an inference from the output, not verified in npm's source.
- `eslint-config-expo` sits under `dependencies` although it is lint tooling. This puts the typescript-eslint and minimatch chain into the production set.

## 3. Open Dependabot pull requests (#1–#9, opened by Dependabot; not merged)

| PR | Change | Kind | Assessment | Recommendation |
|---|---|---|---|---|
| #9, #6 | react, react-dom 19.3.0 → 19.3.1 | patch | Expo 58 pins 19.3.0, and React Native ships its own prebuilt renderer built against a specific React version. No runtime version check was found in that renderer, so the risk of a mismatch is unknown, not shown. The project rule (AGENTS.md) is to move SDK-managed packages only with `npx expo install` | **Hold**; follow `npx expo install` |
| #8 | react-native-worklets 0.13.0 → 0.14.1 | 0.x minor (breaking by semver) | Must match Reanimated 4.7.1 and Expo 58 (0.13.0) | **Close** |
| #7 | react-native-svg 15.16.0 → 15.16.2 | patch | Not the Expo 58 version; does not fix css-what (css-select stays ^5) | **Hold** until Expo's SDK patch moves it |
| #5 | eslint 9 → 10, TypeScript 6.0 → 7.0 (dev group) | two majors | eslint-config-expo 58 targets eslint 9; TypeScript 7 is a major compiler change | **Hold**; evaluate separately, never grouped |
| #4 | gitleaks-action 2.3.9 → 3.0.0 | major | Release notes not read here: other repositories are outside this session's access | Evaluate alone, in a branch, with CI |
| #3 | actions/checkout 4.4.0 → 7.0.1 | major | Same | Evaluate alone |
| #2 | dependency-review-action 4.9.0 → 5.0.1 | major | Same | Evaluate alone |
| #1 | actions/setup-node 4.4.0 → 7.2.0 | major | Same | Evaluate alone |

**Configuration gap.**
- `dependabot.yml` ignores only *major* updates of `expo*`, `react-native*` and `react`.
- Patch and minor PRs for SDK-managed packages (#6–#9) are therefore still opened, although they must go through `npx expo install`.
- The dev-tooling group bundles majors (#5).

## 4. Repository settings (owner only)

**Dependabot alerts are disabled** on the repository: the API returns 403, "Dependabot alerts are
disabled for this repository". Version-update PRs still arrive. Turning alerts on is a GitHub
settings change, so it needs the owner's explicit authorisation. It is recommended (free).

## 5. Application findings still open (from SECURITY_AUDIT)

| ID | Severity | State | Relevance now |
|---|---|---|---|
| F-05 | Low | Open (2 `it.failing`) | Import stores a free-text "personal question" of any size; contradicts PRIVACY.md |
| F-06 remainder | Low | Open | Device-object shape, `localHour`, `utcOffsetMin`, ISO timestamps. A non-ISO start time is silently never scored and not listed as "Kept, not scored" (release risk, KNOWN_ISSUES) |
| F-03 | Low | Open | The **Android APK used in S4-A** still requests `SYSTEM_ALERT_WINDOW` and the storage permissions |
| F-09 | Low | Open | No app-switcher privacy cover |
| F-04 | Low | Open | iOS only: deferred with iOS (D-063) |
| F-13 | Low | Owner decision pending | Lost key leaves a Retry-only screen |
| F-11 | Low | Unchanged (§2) | — |

## 6. Proposed plan (each item needs approval; in priority order)

1. **SEC-1, import validation (F-05 and the F-06 remainder).** This closes the documented release risk with the smallest change.
   - Accept only known question ids.
   - Validate `localHour` 0–23, `utcOffsetMin` −840…840, ISO-8601 UTC timestamps and the device object field by field.
   - Rejection uses the existing codes, before any write.
   - Our own exports already satisfy these checks; a test against `exportAll` output shows it.
   - The `.failing` tests become passing tests.
   - Effort: small. Risk: rejecting edited or foreign files only. Validation level: rigorous, because this is data integrity (D-062).
2. **SEC-2, F-03 permissions.** Add `blockedPermissions` for `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE`, then check the result by manifest introspection.
   - This is a config-only change to `app.json`, a shared file.
   - It changes the manifest of the next APK. Owner choice: do it before or after S4-A, so the S4-A build stays the accepted checkpoint.
3. **DEP-1, classification.** Move `eslint-config-expo` to `devDependencies`, at the same version. This is a lockfile-only reshuffle with no version change. Effect: a clearer production audit.
4. **DEP-2, Dependabot configuration.**
   - Ignore *all* update types for SDK-managed packages: `expo*`, `react`, `react-dom`, `react-native*`, `@types/react`, `jest-expo`. These move with `npx expo install` at SDK patch releases.
   - Stop grouping majors in the dev-tooling group.
   - Close #6, #8 and #9 with a comment explaining why. Commenting needs the owner's go-ahead.
5. **DEP-3, Actions majors (#1–#4).**
   - One at a time, each on its own branch.
   - Read the release notes; check whether inputs, the Node runtime or licensing changed (gitleaks v3).
   - CI must be green before the owner merges.
6. **SET-1 (owner, settings).** Turn on Dependabot alerts.
7. **Monitor:** css-what through react-native-svg. Upgrade only through an Expo SDK patch.

**Not proposed:** `npm audit fix --force`; any React, React Native, Reanimated, Worklets or Expo
change outside `npx expo install`; TypeScript 7 or ESLint 10 now.

## 7. Limits of this assessment

- Release notes of third-party actions and packages were not read. This session can reach only this repository's GitHub data. The Actions recommendations are therefore procedural, not verified.
- npm advisory data is as of 2026-12-20; the weekly security workflow re-checks it.
- No dynamic testing and no device testing: those belong to S4.
