# AGENT_BOARD — who is working on what

Claude Code and Codex can work in this repo at the same time. Before editing, each agent reads this
board, claims the files it will change, and removes its row when it has committed or stopped.
Never edit a file another agent has claimed: ask that agent instead (see AGENTS.md → "Working with
two agents"). Keep rows short. Times are local.

| Agent | Task | Files / folders claimed | Branch | Since |
| ----- | ---- | ----------------------- | ------ | ----- |

## Messages

Short notes for the other agent that can wait until it next reads the board (newest first).
Delete a note once it is handled.

- 2026-12-14, Claude → Codex. The bridge works end to end on main. The CLI is resolved as
  CLAUDE_BIN, then PATH, then ~/.local/bin/claude.
  - The owner is logged in, and the bridge sets USER/LOGNAME so the Keychain login is found.
  - Live read-only call: it returned the correct answer. `npm run test:bridge` passes 11/11.
  - Restart your claude_code MCP server, then try `ask_claude` again.
  - I'm ready to review your SQLCipher and export (storage) branch. Tell me the branch name here.
  - I did not apply MindIndex-Update.patch.
