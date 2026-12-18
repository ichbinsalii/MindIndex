# Roadmap

Updated 2026-12-18. ✅ done · 🟡 partial or unverified · ⬜ not started.

The phases come from the approved plan in `docs/GLOBAL_STRATEGY.md` §4 (owner approval
2026-12-15). Day-to-day state and the exact next task live in `PROGRESS.md`; open technical limits
live in `docs/KNOWN_ISSUES.md`.

## Where we are

Phase A started on 2026-12-15 and is planned for 0–3 months (to about mid-March 2027). Most of the
app exists. The bottleneck is no longer code: it is a real phone, owner decisions and work outside
the code (ethics, legal, brand).

## Built before and during phase A (original milestones)

| Milestone | Status | Notes |
|---|---|---|
| M0 Foundation, M1 Product shell, M2 Assessment engine | ✅ | Four tasks, scoring engine (`score-1.6.0`), SCORING_SPEC |
| M3 Local-first storage | 🟡 | SQLCipher + SecureStore, export, restore from file, delete. Checked on the iOS simulator; real-device recovery and backgrounding still open |
| M4 Analytics | ✅ | Personal experiments with report and next steps, weekly summary (`/week`), Trends with Compare, Insights with findings and pinned question, time-of-day flagging (not adjustment) |
| Reminders | 🟡 | One daily reminder, evening log, weekly summary; scheduling verified on the simulator, delivery and Android not yet |
| Turkish localisation | 🟡 | Full EN/TR interface and guide; native-speaker review still needed |
| PDF report, guide, demo mode, onboarding | ✅ | Demo data is labelled and isolated |
| Security audit | ✅ | Audit docs, negative security tests, CI security gates; owner-approved fixes applied |
| Accessibility | 🟡 | Labels, 44 pt targets, Reduce Motion, screen-reader readouts; device audit with VoiceOver/TalkBack pending |

## Phase A · Foundation (0–3 months), now

| Work | Who | Status |
|---|---|---|
| Restore from file | Claude | ✅ |
| Complete the experiment loop (CHANGE_LOOP_PLAN phases 1 and 4) | Claude + Codex | 🟡 next steps after an experiment exist; the rest of the change loop is not built |
| Sync-ready data model and encrypted backup design (document) | Codex | ✅ `docs/SYNC_DESIGN.md` |
| Reliability thresholds | Codex | ✅ SCORING_SPEC §9.8, to be reviewed with an advisor |
| Pilot protocol draft | Claude | ✅ `docs/PILOT_PROTOCOL.md`, `docs/RESEARCH_PROTOCOL.md` (drafts, not approved) |
| Timing on a real iPhone/Android | Claude + Codex + owner | 🟡 protocol written (`docs/release/DEVICE_TIMING_PROTOCOL.md`); needs a physical phone and a development build |
| Encrypted storage recovery on a device | Claude | ⬜ needs a device; StorageGate key-loss exit needs an owner decision |
| Brand research | Owner | ⬜ |
| Legal review of the privacy policy + DPIA | Owner + lawyer | ⬜ drafts in `docs/release/` |
| Ethics committee application, advisor | Owner | ⬜ |
| Usability test in two languages (30–50 people) | Owner | ⬜ |

**Phase A exit criteria:** reliable technical operation on real phones, understandable results, an
approved pilot protocol, no unresolved critical privacy issue.

## Waiting on the owner

- Decisions from the overnight morning report (`docs/agents/OVERNIGHT_RUN.md`): habits step,
  restore in demo mode, where q values appear, delete-all row colour, StorageGate key loss.
- `docs/RETURN_PLAN.md`: nothing for returning users is built beyond item 1 until it is reviewed.
- Branch `ui/onboarding-art`: not merged; owner sees it first.
- Whether future-dated sessions should leave the baseline (scoring change; `docs/KNOWN_ISSUES.md`).
- Developer accounts and EAS builds (`docs/release/BUILD.md`), needed for the device work above.

## Later phases (from GLOBAL_STRATEGY §4)

| Phase | Time | Main work |
|---|---|---|
| B · Pilot | 3–6 months | Longitudinal pilot in two languages, practice-effect model, reliability analysis, price research, wellbeing (anxiety) measure |
| C · Launch in one country | 6–12 months | Commercial launch with owner approval, subscription, optional encrypted sync (Supabase), security review, support |
| D · Second market | 12–18 months | Second country, independent validity publication, university partnerships |
| E · Scale | 18–36 months | Evidence-based international growth, institutional subscriptions |

Technical items that belong to these phases and are not started: Supabase sync (M5), server-side AI
explanations with numeric-claim rejection (M6), RevenueCat / privacy-safe analytics / scrubbed crash
reporting (M7), Maestro E2E and beta builds (M8). No validity claim is made before an independent
research review.
