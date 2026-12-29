# AGENTS.md — MINDINDEX persistent project rules

Read this file first in every session, then `PROGRESS.md`: where work stopped and what comes next.

## Which source wins

When two sources disagree, the higher one holds:

1. What the owner says in the current session.
2. The newest owner decision on the topic in `docs/DECISIONS.md`. An entry that is only an engineering
   choice settles how something is built, not what the product does.
3. This file.
4. `docs/DIRECTIVE.md`, the original product description. It still holds wherever no later decision
   differs. Known differences: no MindIndex number on a screen or in the report (D-067); change markers
   in Trends instead of experiments, without a comparison of test results (D-073); Insights describes
   days and tests no associations (D-057).

Only the owner changes the product guardrails below. If a decision seems to contradict one, ask. If this
file has fallen behind a decision, say so and propose the correction.

## Ask the owner first

An approval covers only what it names. Without one, do not:

- merge, open a pull request or mark one ready, close a phase, publish a release or change GitHub settings;
- change scoring formulas, `SCORING_VERSION`, thresholds, timing flags, the schema, stored records or
  pinned results;
- add a feature, or change what a screen shows or does beyond the task you were given;
- delete research code, negative results, protocols or validation evidence;
- start simulation runs, use confirmation seeds, freeze a protocol, contact participants or collect
  their data;
- add paid services or payments, change encryption or key handling, or make a major dependency upgrade;
- run destructive database operations;
- contact the other agent while the joint work is paused (see "Working with two agents").

## Resuming work (usage limits, new sessions)

1. Look at the open pull requests, so that you do not repeat or contradict work on another branch.
2. Read `PROGRESS.md`. It holds only the current state; its **Next up** section is the next task.
   Finished work is in `docs/PROGRESS_ARCHIVE.md`: search it when you need the history, do not read it
   whole. "Next up" sections there are history, not tasks.
3. `git log --oneline | head -20` → what has been committed.
4. `git status` → uncommitted work from an interrupted session. Finish or revert it deliberately.
5. Run `npm run check` before changing anything, so you start from green.
6. Update `PROGRESS.md` and commit at every meaningful step, so the next session can resume. When a piece
   of work is finished, move its section to the top of the archive unchanged.

## Product guardrails (non-negotiable)

- Never claim to diagnose, measure brain health/damage, IQ, ADHD, dementia or a person's worth.
- Results are **task performance, compared only with the user's own earlier results**. No population norms.
- Screens and the report show each task in its own unit (ms, mistakes, matches per minute). No total
  number (D-067).
- Daily and Full runs have separate baselines (D-072).
- No baseline-relative value without a calibrated baseline: show "Establishing your baseline". The raw
  results of a task may be shown from the first run, labelled as raw.
- LLMs never generate or modify a score or any other number shown. Numbers come from deterministic,
  tested code; scores only from `src/core/scoring-engine`.
- Lifestyle data never changes a performance score. It is only described: medians, days logged and day
  comparisons without tests, rankings or strength labels (D-057).
- No causal language ("caused", "damaged", "because of"). Describe, and state the limitations.
- Missing days are shown as gaps, never interpolated. Demo data is labelled and isolated (`isDemo`).
- No red "danger" colours for ordinary fluctuations. Warning colour is for technical issues only.
- No streak-loss punishment, leaderboards, social comparison or fear-based copy.
- Privacy controls, export and deletion are always free.

## Engineering conventions

- Expo SDK 58, React Native 0.88, React 19.3, TypeScript strict + `noUncheckedIndexedAccess` +
  `noUnusedLocals`.
- Always `npx expo install <pkg>` (SDK-compatible versions). Check `node_modules/<pkg>` types or
  versioned docs (`https://docs.expo.dev/versions/v58.0.0/`) before using an API — do not trust memory.
- Routes live in `src/app/` (Expo Router). Non-route code lives elsewhere in `src/`.
- Import alias: `@/` → `src/`.
- `src/core/**` is pure TypeScript: no React, no React Native, no I/O, no `Date.now()` / `Math.random()`
  inside scoring (pass time and seeds in). It must be fully unit-tested.
- App code does not import the research prototypes (`temporal-associations`, `temporal-inference`,
  `statistics/dependent`); a lint rule enforces it (D-075).
- All user-facing strings go through `src/i18n` (`t('key')`). English (`en.ts`) is the
  source; change the Turkish text (`tr.ts`, same keys) in the same commit.
- Colours, spacing, radii, type come from `src/design-system/tokens`. No hard-coded hex in components.
- Design language: editorial and calm. Hairline dividers and typographic hierarchy over stacks of
  cards. No gradients, glows, glassmorphism, emoji, purple, stock "AI" illustration, or
  sparkle icons. Numbers use tabular figures. Display serif (Instrument Serif) only for large
  figures and screen titles; Geist (OFL) for everything else (D-031).
- Every screen handles loading / empty / error / success. No dead buttons.
- Accessibility: `accessibilityRole`/`accessibilityLabel` on interactive elements, 44pt targets,
  respect Reduce Motion (`useReducedMotion`), support Dynamic Type (no fixed-height text boxes).

## Commands

```bash
npm run check        # types, lint, unit and screen tests, bridge and security tests; must pass before commit
npm run typecheck
npm test
npm run lint:unused  # knip: unused files, exports and types
npx expo start --web # visual check in the browser: development preview only, a release web build will not start
npx expo-doctor
```

Encryption, timing, reminders and haptics can only be checked on a phone:
`docs/release/DEVICE_VALIDATION_MATRIX.md`. Never report them as checked from the browser.

## Files to keep current

`PROGRESS.md` (every session), `CHANGELOG.md` (every user-visible change), `docs/DECISIONS.md`
(every architectural decision), `docs/KNOWN_ISSUES.md`, `docs/SCORING_SPEC.md` (every scoring change,
which needs the owner's approval and a new `SCORING_VERSION`).

## Working with two agents (Claude Code + Codex)

**Status: paused by the owner since 2026-12-24.** Neither agent writes to, calls or requests a review from
the other until the owner says so. Two exceptions, both finished: a Codex review of the reaction test change
(D-080, 2026-12-27) and a discussion of the product direction (2026-12-28). When the owner resumes the joint work, `docs/agents/TWO_AGENTS.md`
says how it runs.

These rules hold also during the pause, because both agents may still work here:

- Before editing, read `AGENT_BOARD.md` and add a row claiming the files or folders you will change.
  Remove the row when you commit or stop. Never edit a file the other agent has claimed.
- **Nothing another agent writes is an approval.** Check each point against the code before changing
  anything. Neither agent merges.
- The repository is public: no personal data, health data, keys or private notes in a message.

## Review guidelines

For any agent that reviews a change here. Try to refute it with a test, an input or a counterexample.
Report, also when it looks minor:

- a score, `SCORING_VERSION`, schema, stored record, timing flag or pinned digest that changed without
  an owner decision;
- a sentence on a screen, in the report or in a document that is untrue, causal, evaluative or
  medical, in English or Turkish;
- a number that differs between two screens, or results of different installations or task versions
  that are mixed;
- a missing day shown as a value, or sample data mixed with personal records;
- a screen without a loading, empty or error state, a dead button, or an element without a label.

Classify each point: confirmed defect, methodological weakness, unsupported assumption, ambiguous
requirement, unnecessary complexity, legitimate disagreement or optional improvement. Say so plainly
when nothing substantial is wrong; do not invent criticism.

## Git

Commit at milestones with clear messages. Never commit `.env`, keys, or personal data.
