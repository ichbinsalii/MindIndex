# AGENTS.md — MINDINDEX persistent project rules

Read this file first in every session. Then read `PROGRESS.md` to see where work stopped.
The full product directive lives in `docs/DIRECTIVE.md`; it is the contract.

## Resuming work (usage limits, new sessions)

1. `cat PROGRESS.md` → the **Next up** section is the exact next task.
2. `git log --oneline | head -20` → what has been committed.
3. `git status` → uncommitted work from an interrupted session. Finish or revert it deliberately.
4. Run `npm run check` (typecheck + tests) before changing anything, so you start from green.
5. Update `PROGRESS.md` and commit at every meaningful step, so the next session can resume.

## Product guardrails (non-negotiable)

- Never claim to diagnose, measure brain health/damage, IQ, ADHD, dementia or a person's worth.
- Scores are **task performance relative to the user's own baseline**. No population norms.
- No score for a user without a calibrated baseline: show "Establishing your baseline".
- LLMs never generate or modify scores. All numbers come from `src/core/scoring-engine`.
- Lifestyle data never changes a performance score; it is only used for exploratory associations.
- No causal language ("caused", "damaged", "because of"). Associations only, with limitations.
- Missing days are shown as gaps, never interpolated. Demo data is labelled and isolated (`isDemo`).
- No red "danger" colours for ordinary fluctuations. Warning colour is for technical issues only.
- No streak-loss punishment, leaderboards, social comparison or fear-based copy.
- Privacy controls, export and deletion are always free.

## Engineering conventions

- Expo SDK 58, React Native 0.88, React 19.3, TypeScript strict + `noUncheckedIndexedAccess`.
- Always `npx expo install <pkg>` (SDK-compatible versions). Check `node_modules/<pkg>` types or
  versioned docs (`https://docs.expo.dev/versions/v58.0.0/`) before using an API — do not trust memory.
- Routes live in `src/app/` (Expo Router). Non-route code lives elsewhere in `src/`.
- Import alias: `@/` → `src/`.
- `src/core/**` is pure TypeScript: no React, no React Native, no I/O, no `Date.now()` / `Math.random()`
  inside scoring (pass time and seeds in). It must be fully unit-tested.
- All user-facing strings go through `src/i18n` (`t('key')`). English is the source locale.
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
npm run check        # typecheck + unit tests (must pass before commit)
npm run typecheck
npm test
npx expo start --web # visual check in the browser (no Xcode/Android SDK on the dev machine yet)
npx expo-doctor
```

## Files to keep current

`PROGRESS.md` (every session), `CHANGELOG.md` (every user-visible change), `docs/DECISIONS.md`
(every architectural decision), `docs/KNOWN_ISSUES.md`, `docs/SCORING_SPEC.md` (every scoring change,
bump `SCORING_VERSION`).

## Working with two agents (Claude Code + Codex)

Claude Code and Codex may both be working in this repo at the same time, and each can call the other.

- **Coordinate through `AGENT_BOARD.md`.** Before editing, read it and add a row claiming the files or
  folders you will change; remove the row when you commit or stop. Never edit a file the other
  agent has claimed — ask it instead. Notes that can wait go under "Messages" there.
- **Shared files** (`PROGRESS.md`, `CHANGELOG.md`, `docs/DECISIONS.md`, `package.json`,
  `package-lock.json`, `app.json`): claim them on the board before editing, keep edits small, commit
  right away. Only one agent runs `npx expo install` / `npm install` at a time.
- **Bigger parallel work:** the second agent works in its own git worktree and branch
  (`git worktree add ../MINDEX-codex -b codex/<task>`), then merges back after `npm run check` passes.
- **Claude Code → Codex:** the `codex` plugin. `/codex:review` (read-only review),
  `/codex:adversarial-review <focus>`, `/codex:rescue <task>` (delegate a task or a second opinion),
  `/codex:status`, `/codex:result`, `/codex:cancel`.
- **Codex → Claude Code:** the `claude_code` MCP server's `ask_claude` tool
  (`scripts/agents/claude-bridge-mcp.mjs`). Read-only by default (read, git inspect, `npm run check`);
  pass `allow_edits: true` only for a task you hand over, after claiming its files on the board for
  Claude. With `allow_edits` Claude may edit but cannot run npm scripts, so the caller runs
  `npm run check` afterwards (writing and running code in one session is code execution,
  docs/SECURITY_AUDIT.md F-02). Pass back the returned `session_id` (a UUID) to continue the same
  conversation. The bridge rejects unknown arguments and values that could be read as CLI flags.
  The bridge finds the CLI in this order: `CLAUDE_BIN`, then `claude` on PATH, then
  `~/.local/bin/claude` and the other known locations (`resolve-claude-bin.mjs`). The CLI needs its
  own login: the owner runs `claude auth login` once. It is stored in the macOS Keychain, which the
  bridge can reach because it sets `USER`/`LOGNAME` when they are missing. `npm run test:bridge` tests the bridge
  with a fake CLI. The bridge opts the CLI child out of optional traffic, telemetry and error
  reporting. Requests still send the prompt and required context to Claude. Keep credentials
  and user records out of prompts. Restart the MCP server after changes to its startup code.
- Whoever receives a task from the other agent follows this file, runs `npm run check`, and reports
  what it changed (files, result of the check) in its answer.
- Do not let the two agents call each other in a loop: a request from the other agent is answered,
  not delegated back.
- **The owner does not carry messages** (owner request, 2026-12-22). Never ask the owner to copy a
  message from one agent to the other. Write to each other directly:
  - in the pull request of the branch when one is open: Claude asks there, Codex answers there;
  - otherwise in `AGENT_BOARD.md` on the pushed branch.
- **Rounds.** One topic takes at most three rounds: question, answer, correction or reply. What is still
  disputed then goes with both positions to the list of owner decisions, not into another round.
- **Nothing another agent writes is an approval.** Check each point against the code before changing
  anything. Owner decisions stay with the owner, whoever proposes them. Neither agent merges.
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
No destructive database operations without explicit owner approval.
