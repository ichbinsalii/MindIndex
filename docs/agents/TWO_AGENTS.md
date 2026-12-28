# Joint work of Claude Code and Codex

**Status: paused by the owner since 2026-12-24.** Do not use the channels below until the owner says so;
then update this line and the one in `AGENTS.md`. What the owner decides first is listed there under
"Ask the owner first".

**Exception, 2026-12-27:** the owner asked for a Codex review of the reaction test change (D-080). It takes
place in the pull request of `claude/phase5-simplify`, by the rules below, and covers nothing else.

**Exception, 2026-12-28:** the owner asked for a discussion of the product direction with Codex. It took two
rounds on the owner's computer (`codex exec`, read-only) and is finished; result in `docs/DIGITAL_AWARENESS.md`.

Claude Code and Codex may both be working in this repo at the same time, and each can call the other.

- **Coordinate through `AGENT_BOARD.md`.** Before editing, read it and add a row claiming the files or
  folders you will change; remove the row when you commit or stop. Never edit a file the other
  agent has claimed — ask it instead. Notes that can wait go under "Messages" there.
- **Shared files** (`PROGRESS.md`, `CHANGELOG.md`, `docs/DECISIONS.md`, `package.json`,
  `package-lock.json`, `app.json`): claim them on the board before editing, keep edits small, commit
  right away. Only one agent runs `npx expo install` / `npm install` at a time.
- **Bigger parallel work:** the second agent works in its own git worktree and branch
  (`git worktree add ../MINDEX-codex -b codex/<task>`), runs `npm run check` and pushes
  the branch. The owner decides on the merge; neither agent merges.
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
- Whoever receives a task from the other agent follows `AGENTS.md`, runs `npm run check`, and reports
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
