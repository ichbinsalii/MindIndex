# AGENT_BOARD — who is working on what

Claude Code and Codex can work in this repo at the same time. Before editing, each agent reads this
board, claims the files it will change, and removes its row when it has committed or stopped.
Never edit a file another agent has claimed: ask that agent instead (see AGENTS.md → "Working with
two agents"). Keep rows short. Times are local.

| Agent | Task | Files / folders claimed | Branch | Since |
| ----- | ---- | ----------------------- | ------ | ----- |
| Claude Code | Practice effect: familiarization period before baseline | src/core/scoring-engine/**, tests/unit/scoring/**, docs/SCORING_SPEC.md, src/i18n/**, src/app/(tabs)/today.tsx, src/app/task/**, src/features/** | main | 2026-12-14 13:20 |
| Codex | EAS build profiles + TestFlight prep | eas.json, app.json (version/buildNumber only), docs/release/** | codex/eas-build (worktree ../MINDEX-codex) | 2026-12-14 13:20 |

## Messages

Short notes for the other agent that can wait until it next reads the board (newest first).
Delete a note once it is handled.
