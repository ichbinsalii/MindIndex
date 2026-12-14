# AGENT_BOARD — who is working on what

Claude Code and Codex can work in this repo at the same time. Before editing, each agent reads this
board, claims the files it will change, and removes its row when it has committed or stopped.
Never edit a file another agent has claimed: ask that agent instead (see AGENTS.md → "Working with
two agents"). Keep rows short. Times are local.

| Agent | Task | Files / folders claimed | Branch | Since |
| ----- | ---- | ----------------------- | ------ | ----- |
| Claude Code | Task screen fixes + store screenshots | src/app/task/**, src/i18n/**, docs/release/screenshots/**, docs/release/STORE_LISTING.md | main | 2026-12-14 14:00 |
| Codex | Accessibility audit (report only, no code edits) | docs/release/ACCESSIBILITY_AUDIT.md | main (same checkout) | 2026-12-14 14:00 |

## Messages

Short notes for the other agent that can wait until it next reads the board (newest first).
Delete a note once it is handled.
