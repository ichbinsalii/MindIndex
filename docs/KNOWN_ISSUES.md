# Known issues and limitations

| Area | Issue | Status |
|---|---|---|
| Timing | Stimulus onset = first animation frame after React commit; responses timed at JS touch-down. Display + touch latency (tens of ms, device-dependent) is not removed. Within-person comparison on one device keeps bias roughly constant; device changes are marked. | By design; evaluate native frame-synchronised timing (Reanimated UI thread / native module) in Milestone 8 |
| Timing | Web preview timing is browser-dependent and must not be used for real measurement. | Dev only |
| Web | The development preview uses unencrypted storage. Production web access to personal results is blocked. | Dev only |
| Storage | The SQLCipher fixture passes on macOS. Real Keychain/Keystore recovery, app restarts on both platforms and interrupted exports still need native checks. | Pending |
| Web | In a hidden/background browser tab, timers and animation frames are throttled; many trials become `timing_unstable` and runs are (correctly) not scored. | Dev only |
| Accessibility | Untimed examples and chart lists are available. Timed visual tasks have no validated nonvisual equivalent. Assistive input is not marked separately. Check navigation, announcements, largest text sizes and modal focus on both platforms. | Device checks pending |
| UI | Before the latest edits, Turkish demo on iPhone 18 Pro showed text under the clock and malformed comparison copy. Code and component tests updated. Recheck the safe inset, log sheet gestures, switches, motion and large text with Metro connected. | Native recheck pending |
| Demo | The demo simulation (D-044) uses invented coefficients. It has no weekday or time-of-day effects, no learning loss after breaks, no subjective ratings on assessment-only days, and no trial-level data (sessions hold only the primary metric). With the fixed seed the sample person adhered fully on only 2 of 14 experiment days (7 partly, 5 no). That is below the 5th percentile of a 200-seed sweep. The seed was kept, not re-chosen. Demo timestamps use the device offset when the demo is switched on, so a later time zone change shifts nothing until it is switched on again. | By design; revisit if the demo misleads in user tests |
| Storage | All writes are serialized through `writeQueue.ts` (D-045), tested with node:sqlite only. Check on a device and on web that a reseed, restore or wipe running alongside a log edit or session save keeps both. Reads during a transaction still see its uncommitted rows. A queued task must not call another queued function (it would wait for itself). | Release validation task in docs/release/STORE_LISTING.md (pending) |
| Launch | The new launch motion has been inspected on mobile web. Native splash alignment, OS and saved theme mismatch, and cold launches with Reduce Motion still need device checks. | Pending |
| Comparison | The shared cursor follows both plots on the iOS simulator. Check physical selection feedback and VoiceOver navigation on hardware. Android still needs visual verification. | Device checks pending |
| Native | Runs on the iOS simulator (2026-12-14): SQLCipher DB opens, onboarding, battery, demo data. Haptics, AppState backgrounding and timing still need a physical device (`docs/release/DEVICE_TIMING_PROTOCOL.md`). | 🟡 needs device run |
| Baseline | Sessions dated after "today" (wrong device clock, travel) are still eligible for baseline construction. Trends no longer counts them. Excluding them from the baseline changes scoring (version bump, chart marker). | Owner decision |
| Code style | Some primitives use raw offsets (`touchTarget + 8`, `gap: 2`, `radius.sm + 2`) instead of named tokens. No visual effect. | Low priority |
| Baseline | Time-of-day effects are not modelled (localHour is stored). | Planned |
| Baseline | Practice effect: familiarisation is extended while a learning trend is visible (up to 6 sessions), but values are never corrected. Threshold (1 scale unit) and cap (6) are assumptions; per-task learning curves need pilot data. | By design until evidence supports more |
| Associations | p-values ignore autocorrelation and detrending degrees of freedom; exploratory only. | Documented in SCORING_SPEC |
| Reminders | Permission prompt and daily scheduling verified on the iOS simulator (system log: request added). Delivery at the set time and Android not yet checked. | 🟡 partly verified |
| Experiments | Before/after comparison does not adjust for practice effects or trends; shown as a caveat next to results. Adherence is self-reported and not used in the comparison. | By design (documented) |
| Time of day | Sessions far from the usual hour are flagged, not adjusted; baseline is not stratified by time of day. | Planned evaluation |
| Sync/AI/Billing | Supabase, AI insights, RevenueCat not implemented. | Milestones 5–7 |
| i18n | English and Turkish. Turkish copy was machine-assisted and needs a native-speaker review before release. The n-back letters are language-neutral consonants; no verbal tasks exist yet. | Needs review |
| Guide | Turkish guide copy needs a native-speaker read. Ciria et al. 2023 has a 2026 Author Correction whose text could not be retrieved yet (docs/GUIDE_SOURCES.md, second audit). Plagiarism was checked against abstracts only. | Needs review |
| Analytics | Opt-in switch hidden: no analytics SDK exists. Restore both together with a privacy-policy update. | By design |
| Release | Privacy policy and store copy are drafts (`docs/release/`), not legally reviewed. | Owner + lawyer |
