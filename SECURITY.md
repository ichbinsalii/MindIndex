# Security policy

MINDINDEX is a pre-release, offline, local-first app. It has no accounts, no server and sends
no data over the network. This file says how to report a problem, what is in scope and how the
security checks are run. It is **not** a claim that the app is secure.

| Document | Purpose |
|---|---|
| [`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md) | Trust boundaries and attack surfaces **as built** |
| [`docs/SECURITY_AUDIT.md`](docs/SECURITY_AUDIT.md) | Findings (2026-12-16), evidence, remediation plan, residual risks |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Planned security model for future server, sync, AI and billing work |
| [`docs/PRIVACY.md`](docs/PRIVACY.md) | Privacy design and legal checklist |

## Supported versions

Only the latest commit on `main` is supported. There is no public release yet.

## Reporting a vulnerability

A dedicated security contact address does **not exist yet** (see `docs/SECURITY.md` §9).
Until it does:

- Use GitHub's private vulnerability reporting on this repository if it is enabled, or contact
  the repository owner privately through GitHub. Do not open a public issue.
- Never include real health or lifestyle records, credentials or keys in a report. Use
  synthetic data.
- Do not test against other people's devices or data.

The owner aims to acknowledge reports within a few working days. No bug bounty is offered.

## Scope

In scope: the app code in `src/`, its native configuration (`app.json`, `eas.json`), the build
and CI configuration in `.github/`, and the developer tooling in `scripts/` (including the
Codex ↔ Claude bridge, which runs with the owner's privileges).

Out of scope until they exist: accounts, servers, sync, AI features, analytics, billing,
HealthKit / Health Connect.

## Running the security checks

```bash
npm run check            # typecheck, lint (with security rules), all Jest suites, bridge and security tests
npm run test:security    # node:test security suites (bridge, applier, secret scanner, repo hygiene)
npx jest tests/security  # Jest security suites (import, storage key, static invariants)
npm run scan:secrets     # secret scan of tracked files and the full git history (redacted output)
npm run audit:prod       # npm audit gate: fails on high/critical advisories in runtime dependencies
```

CI runs the same checks (`.github/workflows/ci.yml`, `.github/workflows/security.yml`) plus
gitleaks. Dependabot opens dependency update PRs; Expo SDK packages must still be updated with
`npx expo install`.

Tests marked `it.failing` (Jest) or `todo` (node:test) describe the secure behaviour for an
open finding in `docs/SECURITY_AUDIT.md`. Remove the marker when the finding is fixed.

## Rules for contributors and agents

- Never commit `.env`, keys, signing files, `.claude/settings.local.json` or personal data.
  If a secret is committed, treat it as compromised: rotate first, then clean history.
- No `console.*`, `eval`, network client or AsyncStorage in `src/` without a review (lint and
  static tests enforce this).
- Personal records live only in the SQLCipher database. Preferences in the unencrypted kv-store
  must stay non-sensitive.
- Treat every import file, deep link and notification payload as untrusted input.
- Coding-agent tooling (`scripts/agents/`) executes code as the owner: review changes to it like
  production code.
