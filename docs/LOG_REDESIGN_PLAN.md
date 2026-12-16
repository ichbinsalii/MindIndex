# Today + daily log redesign (Claude Code + Codex, 2026-12-16)

Full design: `docs/ui/LOG_DESIGN_CODEX.md` (Codex). Claude's independent notes agreed on the card,
sliders instead of steppers or 11 buttons, and keeping old ratings out of analyses.

## Owner decisions
- Today is the landing screen and may be a bit more detailed (no repeats of other screens).
- In-app card on Today when today's log is missing; no push changes.
- Logging must feel effortless: one short screen, smooth sliders, no +/- steppers.
- All ratings 0–10 (log + Today energy/mood). Physical activity and caffeine removed.
- Order: sleep quality, stress, mental fatigue, focus; then sleep last night, screen time,
  short-form video, study/work.
- Old 1–5 records are kept and exported but never mixed with 0–10 in analyses.

## Settled with Codex
- Parallel storage: six new 0–10 columns (schema v7); old 1–5 columns untouched; backup format v2,
  v1 still restores. Field-scoped writes so Today and the log screen never overwrite each other.
- Today adds: completion time, the log card / "Edit daily log" row, 0–10 sliders for energy/mood,
  yesterday comparison. No per-task score list (Result owns it). No prefill from yesterday in v1
  (accepted defaults bias data).
- Long-form video also retired (owner's list has eight fields); history kept.
- Observation threshold for ratings: 2.5 points on 0–10 (same share of the range as 1 point on 1–5).
- Card hides once any of the eight fields is recorded (zero counts); energy/mood alone do not.
- `SCORING_VERSION` -> score-1.6.0 for the lifestyle-analysis change; checked: the baseline
  fingerprint is not used for gating, so no recalibration is triggered. Performance scoring unchanged.

## Slices (all done 2026-12-16)
1. ✅ Storage and restore (7a9aa14) · 2. ✅ Analytical eligibility + SCORING_SPEC, score-1.6.0 (818e509) ·
3. ✅ Shared slider + daily log (a67700f) · 4. ✅ Today card + completion time (b235aec) ·
5. ✅ History, PDF, observation order, retired labels. Performance scores unchanged (fixture hash).
