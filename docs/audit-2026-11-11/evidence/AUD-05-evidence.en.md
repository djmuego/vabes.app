# AUD-05 evidence (source-ready branch)

Date: 2026-11-14  
Branch: `cursor/AUD-05` (worktree `.worktrees/cursor-AUD-05`)  
Base: `baseline/primary-20261114-2153` @ `461b97df63211fe8caa3cc7ba59d222c5df10354`

## Request authorization

- New `app/lib/local-request-auth.mjs`: `hostAllowed`, `authorizeLocalRequest`, Luna read-only CORS after host check.
- `app/monitor.mjs`: global Host gate on every request; token routes use shared `denyUnlessTokenRoute`.
- Module call sites updated: `monitor-chat-api.mjs`, `planning-chat-state.mjs`, `monitor-power-policy-api.mjs`, `monitor-session-token-route.mjs`.

## Process hygiene

- `app/lib/safe-child-env.mjs` used by `planning-architect-cli.mjs` and `chats-terminal.mjs`.
- Claude/Codex prompts on stdin; Cursor prompt argv only with `shell: false` (native path or `.exe`).
- `.cmd` without native entry → `not-installed`; paid API key source on Claude JSON → `paid-mode`.

## Architect modes

- `app/lib/architect-cli-mode.mjs` + `architect-mcp-config.mjs` (Vabes MCP only).
- Page: mode chip in chats header (`chats-hub.mjs` + surgical `index.html` patch).
- `owl-brain.mjs` validates `architectMode` per message.

## Registry

- `project-registry.mjs`: `validateProjectsRoot` on new folders; `folderPolicyWarning` on existing bad paths.

## Owner-present probe

Not run in this agent session (requires owner-present empty temp folder and live CLIs). Cross-review or owner window should run acceptance probe per AUD-05 spec.

## Tests (Node 24)

See BOARD READY line for pass counts.