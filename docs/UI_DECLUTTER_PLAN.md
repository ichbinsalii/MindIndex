# UI declutter plan (Claude Code + Codex, 2026-12-16)

Owner request: the user must not drown in text, and information seen on one screen must not
appear again on another. Detailed screen-by-screen audit: `docs/ui/UI_AUDIT_CODEX.md` (Codex).
Claude's independent notes matched it on Today, Week, Profile, Result, task intro and Insights.

## Rules (agreed)
1. **One home per fact.** Other screens may link to it in one line; no miniature previews.
2. **Data before words.** A sentence that restates a number, dots or a label is deleted.
3. **Explanations behind one pattern.** A shared `Disclosure` (design system) for "Nasıl çalışır?",
   method and details; closed by default, `accessibilityState.expanded`, 44 pt.
4. **Guardrail copy stays, once, compact, at its home.** Medical scope: onboarding step 6 + About.
   "Establishing your baseline" stays wherever a score would appear. Associations always show sample
   size and a short limitation. Demo badge everywhere demo data appears. Export/restore/delete stay one
   tap from Profile.
5. **No new decoration.** Editorial layout, hairlines, tokens; no extra cards.
6. **Navigation before removal.** Do not remove Result's measurement anatomy or the task-detail chart
   until session-specific / task-specific navigation exists (audit E3).

## Open points sent back to Codex (round 2)
- Insights limitations: Claude proposes one limitation line per findings list (sample size stays on
  each finding) instead of the same sentence on every card. Codex proposed per finding.
- Today while calibrating: Claude proposes keeping one "Son ölçüm" row linking to the latest Result,
  because raw results are the only feedback before a baseline exists.
- Profile: keep reminder switches visible (they are controls), remove their descriptions; collapse
  milestones and daily-rhythm explanation.

## Round 2 outcome
Codex agreed with all three open points (one limitation line per findings list, standalone findings
keep their own; one "Latest assessment" row on Today; reminder switches visible, descriptions removed).

## Slices
1. ✅ `Disclosure` primitive · Today · Assess · Profile · Result (audit C1, C2, C5, C6; top-10 items 1–5).
   Also: pre-check tips fold renamed (it repeated the screen title), dead code from removed Today
   blocks deleted (WeekStrip, ChoiceChips, formatHour). 529 tests, lint, knip clean; seen on web.
2. ✅ Insights · Week (gets WeekOverWeek) · Trends legend · Lifestyle copy (C3, C4, C6).
   Insights: question first, then other comparisons / early observations / method folded; 20 i18n keys
   removed. A suggested question previews its readiness before it is pinned. 541 tests; seen on web.
3. ✅ Experiments · Guide (index, domain, content files) · About · Onboarding · Restore copy (C7–C11),
   plus the onboarding privacy-line vs "no sync" inconsistency. Guide meaning, evidence levels and
   references unchanged (only short intros added). 545 tests, lint, knip clean; About and Guide seen on web.

## Not yet verified
Turkish and large Dynamic Type on a device; experiment detail with real reference/running data;
a full onboarding walk-through on the simulator.
Each slice: Codex writes the patch (read-only, applier format), Claude applies, runs `npm run check`
and lint, updates tests, checks EN/TR and large text on screen, commits on `ui/declutter`.
