# MINDINDEX — Security Model

Status: working document, version 0.1. Written against `docs/DIRECTIVE.md` section 16 and section 15.

> As-built view and audit (2026-12-16): `docs/THREAT_MODEL.md`, `docs/SECURITY_AUDIT.md`. That audit
> is AI-assisted and is not the external review planned in section 7.

Labels: **planned** = decided but not built or not tested. **implemented** = in the codebase and covered by passing tests. At the time of writing, this document does not verify that any mitigation is implemented, so everything below is **planned** unless an engineer changes it after checking the code. No security audit or penetration test has been done. No security claim is made to users from this document.

---

## 1. Assets

| Asset | Sensitivity |
|---|---|
| Task trials, results, baselines | High (cognitive performance data) |
| Lifestyle logs | High (self-reported health-related habits) |
| Account identity and sessions | High |
| Local database encryption key | Critical |
| Subscription entitlements | Medium (financial integrity) |
| AI provider key, service-role key, third-party keys | Critical |
| Consent and deletion records | High (legal evidence) |
| Source code, build and signing credentials | High |

## 2. Trust boundaries and attackers

- Boundary 1: user device (untrusted-by-server). The app can be modified, rooted, proxied or replayed. Never trust client-side scores, entitlements or user ids.
- Boundary 2: Supabase (Postgres, Auth, Edge Functions) as the trusted server.
- Boundary 3: third parties (AI provider, PostHog, Sentry, payment/entitlement provider).
- Attackers considered: other app users, a person with brief access to an unlocked or lost phone, network attacker, malicious API client, malware on the device, a compromised dependency, a curious or compromised vendor, and an attacker who tries to bend AI output.

---

## 3. Threat model

Each threat from directive section 16 is listed with assets, mitigations (all planned unless stated), residual risk and the tests required.

### T1. Unauthorized access (device or account)

Implemented for local native storage only. Startup checks for SQLCipher and verifies schema access
before migration. Tests cover the failure paths and a synthetic encrypted file on macOS.
SecureStore lifecycle on physical devices and the remaining controls below still require testing.

| Field | Detail |
|---|---|
| Threat | Someone reads data from a lost, shared or unlocked phone, or signs in to another person's account. |
| Assets | Local database, key, session tokens, account. |
| Mitigations (planned) | Optional app lock using device biometrics or passcode. Secure token storage (not AsyncStorage). Short-lived access tokens with refresh. Rate limiting and lockout on sign-in. Email verification. Sign-out and "sign out everywhere". No data in screenshots or app-switcher previews on sensitive screens (privacy blur). |
| Residual risk | A rooted or compromised device, or an unlocked phone with the app open, defeats local protections. Weak user passwords. Keychain behaviour across backup and restore is untested. |
| Tests required | Confirm DB file is not readable without key. Confirm key is absent from files, logs, and backups produced by the app. Token storage test. Auth rate-limit test. App-switcher blur test. Manual test on lost-key (reinstall, restore) path. |

### T2. Cross-user data leakage

| Field | Detail |
|---|---|
| Threat | User A reads, changes or deletes user B's data through the API, a missing policy, a view, a function, or a cache. |
| Assets | All user-owned tables listed in directive section 15. |
| Mitigations (planned) | Row Level Security enabled on every user-owned table, deny-by-default. Policies tie rows to `auth.uid()`. See section 4 for principles. Edge Functions run with the caller's JWT by default and use the service role only where unavoidable. Per-user cache keys. |
| Residual risk | A new table or view added without a policy. Misconfigured functions with service-role access. Human error in migrations. |
| Tests required | Automated authorization tests per table and per operation (select, insert, update, delete) as user A against user B's rows and as anonymous: all must fail. CI check that fails when a table in the public schema has RLS disabled or no policy. Test that views and RPCs respect RLS. Test that deleting user A leaves user B intact. |

### T3. Credential theft

| Field | Detail |
|---|---|
| Threat | Passwords, tokens or session cookies are phished, guessed, intercepted or stolen from the device. |
| Assets | Account, tokens. |
| Mitigations (planned) | Use a managed auth provider. No custom password storage. TLS everywhere with no cleartext fallback. Optional passkey or OAuth sign-in. Breached-password and minimum-strength checks if supported. Refresh-token rotation and revocation. Tokens never logged. Deep-link and OAuth redirect validation. |
| Residual risk | Phishing, SIM swap, credential reuse, device malware. |
| Tests required | Verify no tokens in logs or crash reports. Test that revoked sessions stop working. Redirect-URI allow-list test. |

### T4. API key exposure

| Field | Detail |
|---|---|
| Threat | A secret key (AI provider, service-role, Sentry auth token, signing keys) is leaked via the app bundle, the repository, logs or CI. |
| Assets | All secrets. |
| Mitigations (planned) | See section 5. Only the Supabase anon (public) key and public DSNs are in the app, and they are safe only because RLS is enforced. All other keys live server-side. |
| Residual risk | Anything in the shipped bundle can be extracted. Developer mistakes. |
| Tests required | Secret scanning in CI and pre-commit. Bundle inspection step that fails if a forbidden key pattern is present. Key rotation drill documented. |

### T5. Malicious inputs

| Field | Detail |
|---|---|
| Threat | Crafted data via sync, import, Edge Function requests or deep links causes injection, crashes, resource exhaustion, forged results or poisoned statistics. Also a user submitting fabricated trials. |
| Assets | Database integrity, availability, score integrity. |
| Mitigations (planned) | Schema validation (for example Zod) on all inbound payloads at the Edge Function and on import. Parameterized queries only. Database constraints (types, ranges, foreign keys, uniqueness). Payload size and rate limits. Idempotent sync with client-generated UUIDs. Strict deep-link parsing. Server never trusts client-computed scores for anything beyond that user's own display. Scores are per-user and not shared, which limits the impact of forged results. |
| Residual risk | A user can always fake their own data. This only harms that user's own view. Resource exhaustion by an authenticated user within limits. |
| Tests required | Fuzz and property tests on parsers and sync payloads. Oversized, malformed and out-of-range inputs rejected. SQL injection attempts on every text field. Import of crafted JSON or CSV. |

### T6. Subscription fraud

| Field | Detail |
|---|---|
| Threat | A user unlocks paid features by editing local state, replaying a receipt, sharing an account, or spoofing a webhook. |
| Assets | Entitlements, revenue. |
| Mitigations (planned) | Server-authoritative `subscription_entitlements`. Entitlements are written only by the server from verified store or provider webhooks, with signature verification. The client reads entitlements and never writes them (RLS: no client write). Paywall checks on the server for server-side features (AI). Privacy controls, export and deletion are never gated. |
| Residual risk | Some fraud on purely local features is unavoidable offline. The product accepts this. Sharing an account. |
| Tests required | Client cannot insert or update entitlements. Webhook with bad signature is rejected. Replayed webhook is idempotent. Expired entitlement blocks server features. |

### T7. Prompt injection and unsafe AI output

| Field | Detail |
|---|---|
| Threat | User-controlled text (for example a lifestyle note or experiment name) or poisoned data steers the model to reveal data, ignore rules, make diagnoses or causal claims, or invent numbers. |
| Assets | User trust, safety of claims, private data in the prompt. |
| Mitigations (planned) | AI calls only from Edge Functions. No free text from the user goes into the prompt. Input is a fixed schema of numbers and enumerated labels computed by the analytics engine. The model gets no tools and no access to user records. Output must pass a strict schema (observation, supporting metrics, limitations, optional suggestion). **Numeric-claim rejection:** every number in the output must be matched against the set of numbers supplied in the input, with a documented tolerance for rounding. Unmatched numbers cause rejection. Also a denylist and classifier for diagnoses, causal verbs, medication advice, fear language, ranking and employment or insurance profiling. A rejected output falls back to a deterministic template. Rate limits and a per-user and global cost cap. Cache valid results. Model never creates or alters scores. |
| Residual risk | Subtle misleading wording that passes filters. Number-matching does not catch wrong interpretation. Vendor-side issues. |
| Tests required | Red-team suite of injection strings in every field that reaches the prompt. Output validator tests with fabricated numbers, causal wording, diagnostic wording, medication wording. Test that no identifiers appear in the outbound payload. Test that the app works with the AI function disabled. Test of cost and rate-limit enforcement. |

### T8. Sensitive logging

| Field | Detail |
|---|---|
| Threat | Scores, lifestyle values, tokens, email or raw payloads end up in console logs, server logs, Sentry, PostHog or build logs. |
| Assets | All user data, tokens. |
| Mitigations (planned) | No `console.log` of user data in production builds (lint rule). Central logger with redaction. Sentry scrubbers and analytics allow-list (PRIVACY.md sections 8 and 9). Edge Function logs exclude bodies and headers. Log retention limited. |
| Residual risk | A developer adds an unsafe log. Third-party SDK captures data by default. |
| Tests required | Unit test of the redaction function. Test that feeds sensitive sample data through error and analytics paths and asserts nothing sensitive is emitted. Review of each SDK's default capture settings at each upgrade. |

### T9. Third-party data exposure

| Field | Detail |
|---|---|
| Threat | A vendor (AI, analytics, errors, billing, hosting) leaks data, is breached, changes terms, or an SDK collects more than intended. A malicious dependency enters the supply chain. |
| Assets | Any data sent to vendors. Build integrity. |
| Mitigations (planned) | Vendor list with data sent to each, kept in PRIVACY.md. DPAs. Minimal data to vendors. No SDK that collects an advertising id. Pin and audit dependencies. Lockfile committed. Dependency scanning in CI. Review of Expo and RN permissions in the final manifest. |
| Residual risk | Vendor breach. Zero-day in a dependency. |
| Tests required | Network traffic inspection of a release build, listing every host contacted, compared with the allow-list. Dependency audit in CI. |

### T10. Account deletion failure

| Field | Detail |
|---|---|
| Threat | Deletion silently fails, leaving data in tables, backups, caches, analytics, error reports or vendors. Or deletion is triggered by an attacker. |
| Assets | User data, legal obligations. |
| Mitigations (planned) | `deletion_requests` table with states. Deletion by foreign-key cascade plus an explicit checklist job covering every user-owned table, storage objects, caches, and vendor deletion APIs. Re-authentication before deletion. Confirmation email. A completion check that counts remaining rows for the user id. Retry and alert on failure. Backup expiry documented. |
| Residual risk | Backups until expiry. Vendor retention. Data already exported by the user. |
| Tests required | Integration test: create a user with data in every table, delete, assert zero rows remain anywhere. Test failure in the middle of the job and recovery. Test that a request without recent authentication is refused. Test that deletion of one user does not affect another. |

### T11. Additional threats recognised

| Threat | Mitigation (planned) | Tests |
|---|---|---|
| Local data tampering to alter baselines | Treat as user's own data. Integrity checks flag impossible values. Scoring engine validates inputs. | Property tests on scoring with malformed data. |
| Replay or duplicate sync | Idempotency keys and unique constraints. | Duplicate-submit test. |
| Insecure export file | Warn the user. Optional encrypted export. Export is generated only for the signed-in user. | Export contains only own data. |
| Insecure deep links and intents | Strict scheme and host allow-list. No sensitive actions via link without re-auth. | Link-fuzz test. |
| Backups (iCloud/Google) exposing the DB | Decide per platform whether to exclude the DB or key from OS backup. Never store personal health information in iCloud (Apple guideline 5.1.3). | Platform backup and restore test. |

---

## 4. Row Level Security principles

1. RLS is enabled on every table in an exposed schema. A table without RLS is a release blocker.
2. Deny by default: no policy means no access. Add the smallest policy that works.
3. Ownership column: every user-owned table has `user_id uuid not null references auth.users`, and policies compare it to `auth.uid()`.
4. Separate policies per operation (select, insert, update, delete) with both `USING` and `WITH CHECK` where applicable, so a user cannot insert or update a row into someone else's ownership.
5. Child tables (trials, results) are protected by their own `user_id` or by a join to a parent whose ownership is checked. Do not rely on UUID secrecy.
6. No client write access to server-authoritative tables (`subscription_entitlements`, `score_versions`, `assessment_definitions` as read-only reference data, deletion state beyond user-created requests).
7. `SECURITY DEFINER` functions and views bypass RLS by default. Avoid them. If needed, set a fixed `search_path`, check `auth.uid()` inside, and test them.
8. The service-role key is used only in server code and never in the client. Functions that use it must re-implement ownership checks.
9. Policies and tables are in versioned migrations. Each migration has authorization tests. CI fails if a public table has no policy.
10. Anonymous (unauthenticated) role has no access to user data.
11. Storage buckets (if any) follow the same ownership rules.

These principles follow general Postgres and Supabase practice. Specific syntax must be checked against current Supabase documentation when written.

---

## 5. Secret management

- Never commit `.env`, keys or personal data (see AGENTS.md). `.gitignore` and secret scanning (pre-commit and CI) are required.
- Client bundle contains only public values (Supabase URL and anon key, public DSNs). Everything prefixed as public in Expo is visible to anyone who unpacks the app.
- Server secrets (AI provider key, Supabase service-role key, webhook signing secrets) are stored in the platform's secret store (Supabase secrets, EAS secrets, CI secret store), never in code or in `app.json`.
- Least privilege and separate keys per environment (dev, staging, production). Separate AI keys with spending caps.
- Rotation: documented procedure and a schedule. Rotate immediately after any suspected leak, or after a contributor leaves.
- Build and signing credentials restricted to a small set of people, with 2FA on all vendor accounts.
- If a secret is ever committed, treat it as compromised: rotate first, then clean history.

## 6. Edge Function-only AI calls

- The mobile client calls an Edge Function with the user's JWT. The function verifies the JWT, checks entitlement and consent (AI processing consent must be granted), applies rate limit and budget, builds the payload from server-side computed statistics, calls the provider, validates output, then returns it.
- Request validation: the client may send only identifiers of which insight to generate. It never sends statistics or text that go into the prompt (the server reads or recomputes them), or if it must send statistics, the function recomputes or bounds them.
- Output validation: schema, numeric-claim rejection, banned-content checks (T7), then fallback template.
- No provider call from the device. No provider key on the device.
- Provider is behind an interface so it can be swapped. Timeouts and circuit breaker so the app stays useful if AI is down.
- Logs record only counts, status and latency, not content.

## 7. Secure development and release

- Dependencies updated through `npx expo install`. Lockfile reviewed. Automated vulnerability scanning in CI.
- Code review for any change to auth, RLS, sync, AI function, logging, analytics.
- Release builds: disable debug tooling, strip console logs, enable code obfuscation where available (this is not a security boundary).
- Threat model reviewed at each milestone and before launch.
- Penetration test or external review before public launch: planned, not done.

## 8. Incident response

- Named owner and contact. Steps: contain, rotate secrets, assess scope, preserve evidence, notify users and authorities where law requires (legal review needed for deadlines under GDPR, KVKK and US state laws), publish a post-incident note.
- Breach-notification timelines are not stated here because they depend on legal advice.

## 9. Vulnerability reporting

- Planned: a `security.txt` at the website and a dedicated security contact address (to be created and monitored) and a short responsible-disclosure policy: report privately, no public disclosure until fixed, acknowledge within a few working days, and good-faith research will not be pursued.
- Do not include user data in reports. Do not test against other people's accounts.
- Contact address: **not yet established.** Until it exists, this document must not be published as if it were a working channel.

---

## 10. Test checklist summary

| Area | Required automated or manual test | Status |
|---|---|---|
| RLS | Per-table, per-operation cross-user and anonymous denial; CI policy-existence check | planned |
| Local encryption | DB unreadable without key; key not in files or logs | planned |
| Auth | Rate limit, revocation, redirect allow-list | planned |
| Secrets | Secret scanning; bundle inspection | planned |
| Inputs | Schema validation, fuzzing, SQL injection, size limits | planned |
| Entitlements | No client write; webhook signature and replay | planned |
| AI | Injection suite; numeric-claim rejection; banned content; no identifiers in payload; fallback when disabled | planned |
| Logging | Redaction; Sentry and analytics scrubbing | planned |
| Third parties | Traffic inspection against host allow-list; dependency audit | planned |
| Deletion | End-to-end deletion with zero remaining rows; failure recovery | planned |
