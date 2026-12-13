# Known issues and limitations

| Area | Issue | Status |
|---|---|---|
| Timing | Stimulus onset = first animation frame after React commit; responses timed at JS touch-down. Display + touch latency (tens of ms, device-dependent) is not removed. Within-person comparison on one device keeps bias roughly constant; device changes are marked. | By design; evaluate native frame-synchronised timing (Reanimated UI thread / native module) in Milestone 8 |
| Timing | Web preview timing is browser-dependent and must not be used for real measurement. | Dev only |
| Web | Web build stores data unencrypted (no SecureStore). | Dev only |
| Web | In a hidden/background browser tab, timers and animation frames are throttled; many trials become `timing_unstable` and runs are (correctly) not scored. | Dev only |
| Accessibility | Screen-reader activation (`onAccessibilityTap`) works, but RTs from assistive input are not comparable with touch RTs and are not yet marked separately. | Planned |
| Native | SQLCipher, SecureStore, haptics and AppState backgrounding not yet verified on a device: no Xcode/Android SDK on the dev machine. | 🟡 needs device run |
| Baseline | Time-of-day effects are not modelled (localHour is stored). | Planned |
| Baseline | Practice effect only reported (Theil–Sen slope), not corrected. | By design until evidence supports a correction |
| Associations | p-values ignore autocorrelation and detrending degrees of freedom; exploratory only. | Documented in SCORING_SPEC |
| Reminders | Notification reminders not implemented (no control shown). | Planned |
| Experiments | Personal experiments not implemented yet (engine function exists). | Milestone 4 |
| Sync/AI/Billing | Supabase, AI insights, RevenueCat not implemented. | Milestones 5–7 |
| i18n | English only; Turkish planned once English copy is stable. | Planned |
