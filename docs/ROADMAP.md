# Roadmap

Updated 2026-12-21. ✅ done · 🟡 partial or unverified · ⬜ not started.

The phases come from the approved plan in `docs/GLOBAL_STRATEGY.md` §4 (owner approval
2026-12-15). Day-to-day state and the exact next task live in `PROGRESS.md`; open technical limits
live in `docs/KNOWN_ISSUES.md`.

## Where we are

Phase A started on 2026-12-15 and is planned for 0–3 months (to about mid-March 2027). Most of the
app exists. The bottleneck is no longer code: it is a real phone, owner decisions and work outside
the code (ethics, legal, brand).

## Phase sequence (owner, 2026-12-21)

This numbering is the owner's current sequence. The lettered phases A–E further down are the
earlier strategy plan (`docs/GLOBAL_STRATEGY.md` §4) and are kept for history. "Done" here means
verified at the stated evidence level; deferred validation is not successful validation.

| Phase | Scope | Status |
|---|---|---|
| 1–3.2 | Statistical engine research (Phases 1, 2, 2.1, 3, 3.1, 3.2) | ✅ closed (D-054); PRs #14–#17 preserved, unmerged |
| 4 | Technical and psychometric audit | ✅ accepted (D-055) |
| 5 | Technical remediation (D-056) | 🟡 in progress: W1 S1–S3 done; S4 Android partial (F-S4A-1/2/3 open, R2/R2-S deferred by D-065), iOS pending (D-063); security finalization items done with local evidence (`docs/SECURITY_HARDENING_PLAN.md` §6); W2 E0 specifications not started; S6 not started |
| 5.5 | Market validation and commercial feasibility (D-061) | ⬜ needs separate authorisation |
| 6 | Sensitivity analysis and randomized personal experiments | ⬜ |
| 7 | Premium UI/UX | ⬜ |
| 8 | Revenue model | ⬜ |
| 9 | Beta and launch | ⬜ |

**Release blockers (unchanged):** timing validation (F-S4A-1, D-065); native-device verification,
including the remaining Android checks; the remaining security remediation (plan §3); final owner
approval (D-059, D-060). An iOS release is also blocked until iOS device validation (D-063). The
C6, C7 and C9 exceedances of P0-4 are recorded and conditionally accepted (D-060), not an open gate.

## Built before and during phase A (original milestones)

| Milestone | Status | Notes |
|---|---|---|
| M0 Foundation, M1 Product shell, M2 Assessment engine | ✅ | Four tasks, scoring engine (`score-1.6.0`), SCORING_SPEC |
| M3 Local-first storage | 🟡 | SQLCipher + SecureStore, export, restore from file, delete. Checked on the iOS simulator; real-device recovery and backgrounding still open |
| M4 Analytics | ✅ | Change markers (formerly personal experiments and habit plans, D-073), weekly summary (`/week`), Trends with Compare, Insights with findings and pinned question, time-of-day flagging (not adjustment) |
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
- Explicit approval of the proposed Phase 5 (below), and the decisions listed at the end of
  Appendix D of `docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md`.

## Phase 5 (approved with limited scope, D-056; open items in `PROGRESS.md`, history in `docs/PROGRESS_ARCHIVE.md`)

The text below is the proposal as written before approval; D-056, D-059 and D-060 record what
was authorised.

Proposed in the Phase 4 audit (`docs/PHASE4_TECHNICAL_PSYCHOMETRIC_AUDIT.md` §6 and §7; review
records in `docs/validation/phase4-reviews/`).
- **Phase 4 is accepted.** Independent review round 3 returned ACCEPT WITH MINOR REVISIONS. Its
  corrections are recorded in audit revision 3 (Appendix D), and no round 4 review is required.
- **Nothing here is authorised.** No production implementation, scoring change, simulation,
  research data collection or merge starts before an explicit owner approval of Phase 5.
- **Phase 3 stays closed** (D-054, D-055).

| Workstream | Work | Status |
|---|---|---|
| **W1** The original four assessments | The remediation plan, in its seven-step order (audit §6.4): descriptive Insights, privacy statement, backup integrity; device pass; temporal alignment and data quality; Version A task and scoring changes; the pre-registered reliability study, then the Version B selection, its independent validation and only then qualification; remaining technical items; optional research | ⬜ awaiting approval |
| **W2** Staged battery expansion, four to nine assessments | Stroop; Task Switching; Response Inhibition (only if shown to be distinct from go/no-go); Verbal Memory; Prospective Memory. Stages: E0 specification → E1 experimental, opt-in → E2 per-task reliability study and independent validation → E3 qualification by owner decision, hard-gated on the core four's independent validation. Waves: Task Switching and Stroop; then Response Inhibition (an experimental prototype collects the distinctness evidence; it cannot qualify before that evidence passes); then Verbal Memory and Prospective Memory | ⬜ awaiting approval |
| **W3** Product and user experience | Early and repeated usability testing in two languages, onboarding, accessible data visualisation (non-colour encodings, chart summaries, visible gaps and discontinuity markers), first-session value before any baseline, weekly and a new monthly summary, retention evaluation without dark patterns. It accompanies every W1 and W2 stage rather than coming late (audit §7.11) | ⬜ awaiting approval |

**Requirements for W2** (audit §7):
- **The original four come first.** Preserve and improve them before any new task is qualified. They
  stay the daily core; new tasks never change them and always run after them.
- **Each new assessment stands alone.** It has its own task specification, validity rules (with
  false-rejection checks), versioning, calibration (per task, variant and locale) and validation
  requirements.
- **Nine tasks are not nine independent constructs.** Distinctness is measured; there is no new
  composite or domain without a structural justification and an owner decision.
- **Nobody completes all nine daily.** The core four daily, plus at most one rotating task from a
  stored, seeded schedule; new tasks are introduced in waves of two.
- **A day on which a task was not scheduled is not missing data.** Only scheduled-and-missing days
  are gaps; completeness counts scheduled days only.
- **No automatic confirmatory testing of new outcomes.** They are descriptive; any confirmatory
  analysis needs its own pre-registration.
- **Experimental assessments are kept apart from qualified ones.** They are opt-in, labelled, and
  excluded from Today, the composite, Insights and reports until qualified.
- **Cross-task effects are watched.** Opt-in and opt-out dates are marked on the core charts and
  evaluated; core scores are never silently recalibrated.
- **Any research or telemetry collection** needs separate privacy and consent decisions.

**Owner decisions before W1 step 1** (review round 3; audit Appendix D):
- approve a limited Phase 5 implementation scope;
- approve descriptive Insights without inferential labels or ranking;
- correct the privacy statement now, and defer destructive key changes to a separately reviewed
  design;
- approve the three-state provenance policy (local, restored, unknown provenance) and its
  migration and versioning implications;
- confirm that PRs #14–#17 stay preserved and unmerged, and that implementation starts from the
  verified `main` baseline.

The dependency-graph setting needs separate approval.

**Recorded limitations from review round 2** (audit Appendix C; refined in round 3, Appendix D):
- Similar missingness rates between randomized arms do not establish assignment-independent
  missingness.
- Sensitivity analysis permits independent entry errors unless coupled corrections are explicitly
  justified.
- Unverifiable historical backup records are preserved, but never silently mixed with verified
  longitudinal scores.
- Scoring candidates selected using reliability-study data need independent validation before
  production qualification.

## Phase 5.5 · Market validation and commercial feasibility (D-061; roadmap only, nothing started)

Purpose: evidence of product-market demand before continuing toward a full commercial release.
Target is about 45 calendar days, in parallel where appropriate. No implementation or recruitment
starts on the basis of the amendment alone. Market research and customer discovery can be
authorised separately from software work.

| Package | Work | Status |
|---|---|---|
| 5.5.1 | Market and competitor analysis | ⬜ |
| 5.5.2 | Target customer segmentation | ⬜ |
| 5.5.3 | Potential customer interviews | ⬜ |
| 5.5.4 | Minimum commercially viable product definition | ⬜ |
| 5.5.5 | 21-day pilot, about 20–30 users. Needs S4, the relevant security remediation, and a consent and privacy decision first | ⬜ |
| 5.5.6 | Activation, retention, abandonment and qualitative feedback analysis | ⬜ |
| 5.5.7 | Willingness-to-pay and pricing experiments. Stated willingness is kept apart from purchases | ⬜ |
| 5.5.8 | Commercial feasibility report: Go / Pivot / Stop | ⬜ |

**Principles (D-061):**
- Not all nine assessments are needed first.
- A convenience sample is not representative market evidence.
- Test whether the value justifies the daily burden.
- Integrity, privacy and local-first stay as they are.
- No acceptance criterion is weakened for commercial reasons.

Phases 6–9 keep their owner-defined scope (table at the top).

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
