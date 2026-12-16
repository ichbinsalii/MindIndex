# Colour plan (Claude Code + Codex, 2026-12-16)

Owner request: decide the colours of every screen and every detail, then implement without waiting.
Full proposal with contrast tables: `docs/ui/COLOR_PROPOSAL_CODEX.md` (Codex). This file records what
was agreed, including where Claude pushed back.

## Agreed direction
- Keep the warm paper (`#F6F4EF`), the night background (`#0A1220`) and the text hierarchy: all
  text tokens already pass WCAG AA on every surface.
- **Accent becomes petrol teal** (light `#00675F`, dark `#85D7C8`) with an explicit pressed colour;
  no more opacity for pressed or disabled states (light pressed primary failed 4.5:1).
- Opaque `hairline` (decorative) and stronger opaque `outline` (`#777E85` / `#77869D`, ≥3:1) for
  real control boundaries.
- Neutral **info** tags for strength, evidence and provisional; a separate **demo** slate colour;
  **warning** amber only for technical failures; **destructive** brick only on the final
  irreversible button. The Profile "delete all" row becomes neutral (owner question from the
  overnight report, settled here).
- `signal` green is retired: no success/positive colour anywhere, no good/bad colour coding.
- Usual range: neutral blue-grey band with visible edges (the green band read as "good zone").
- Index marker in ink, not accent (it is a reading, not a control).
- Charts: composite in ink; each task has its own categorical colour **and marker shape**, never
  varying with the result.
- Assessment stimulus colours are pinned exactly as today, with their own tokens, so a palette
  change can never alter the timed tasks.
- Brand: ink "m" with a petrol dot; regenerate icons and splash from the same values.

## Where Claude pushed back (accepted into the plan)
1. **Working-memory chart colour.** Codex proposed petrol `#006D63`, almost identical to the new
   accent, so that chart would look like an interactive element. Use olive instead:
   `chartMemory` light `#5E6A1E`, dark `#C9D489` (≥4.5:1 on bg/surface/band in both themes;
   checked in the colour test).
2. **Stimulus vs accent.** `stimulusLit` (`#1C7362`) stays pinned; it is close to the new accent
   but only appears inside the reaction task, never next to buttons. Documented, not changed.
3. **Scope order.** Implement in two slices so each is verifiable: (1) tokens, primitives,
   scrubber, tags, buttons, toggles, segmented, contrast tests; (2) charts, index scale and
   calibration, feature screens, brand assets and PDF. Assessment rendering is checked before
   and after each slice.

## Verification
`npm run check`, lint, a token contrast test, and a simulator pass in light and dark (Today, daily
log, Trends, Insights, Profile and its confirm sheet, Result, a reaction task) after slice 2.
