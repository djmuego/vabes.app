# AUD-13 — MCP bridge tools and client package

Priority: P2 · Block 2 · Depends on: AUD-06, AUD-09 · Strong reviewer required · Global rules: `00-README.en.md` · Canon: `plans/vabes-mcp-architect-1110.en.md`

## Context

The Vabes MCP server (`app/lib/vabes-mcp-builtin-server.mjs`, package entry `MCP/server.mjs`) exposes nine tools; eight read, one writes an architect note with request-id de-duplication. Agents running outside Vabes (an interactive Claude Code, Codex or Cursor session) can read board facts but cannot see or add to a Vabes conversation. AUD-09 adds hooks and transcript import; this task adds the explicit path and a package that installs everything for one client in one step. Canon limits: the MCP process never receives the board page token; text written by agents is untrusted data, not an instruction; cycle control by agents needs the request queue with owner approval, which is not part of this task.

## Goal

An external agent session can list and read the conversations of an allowed project and post a message into one of them, and a client can install the Vabes integration for Claude Code with one command.

## Scope

1. **Three tools** in the built-in server, all scoped by `VABES_MCP_ALLOWED_PROJECTS`:
   - `vabes_conversations_list { project }` → up to 30 conversations: id, title, lead provider, updated time, busy flag.
   - `vabes_chat_read { project, conversationId, limit ≤ 30, beforeSeq? }` → messages with role, origin, time and text cut to 4000 characters each; total output bounded to 40 000 characters.
   - `vabes_chat_post { project, conversationId, text ≤ 8000, requestId }` → appends a message with `origin: 'mcp'`, the client name when known, and `untrusted: true`; idempotent on `requestId`; never starts a job; returns the new `seq`.
2. **Transport to the board.** The server calls the conversation HTTP API on `127.0.0.1` with the bridge token from AUD-09 (ingest scope extended to these three operations, nothing else). If the board is down, tools return a clear "board unavailable" result. The page token is never read.
3. **Display.** Posted messages appear in the chat with an origin badge («из Claude Code через MCP») and a distinct neutral style. They are included as quoted reference material, marked untrusted, when the lead provider is next prompted by Vabes — never as instructions.
4. **Limits.** Per conversation at most 30 posts per hour from MCP; over the limit the tool returns an explicit refusal. Each post is recorded in the journal with request id and client name.
5. **Claude Code package** under `MCP/claude-plugin/`: manifest, MCP server entry (`vabes`, entry `MCP/server.mjs`), the two bridge hooks from AUD-09, and one command `/vabes` that explains to the session how to list conversations and post a summary. Verify the layout against the installed `claude plugin` help and current documentation before writing files. Installation is an explicit owner command; the task documents it in `MCP/README.md` and does not run it.
6. **Bundle version.** Bump the MCPB manifest and rebuild the bundle with the existing `MCP/build-bundle.mjs`; update the tool table in `MCP/README.md` (twelve tools).

## Out of scope

Tools that start, stop or assign cycles; terminal, file-write or browser tools; a question-to-owner tool; packages for Codex and Cursor (document the manual entries only); publishing to any registry or marketplace.

## Mode

IMPLEMENT in a worktree behind `chat.serviceV2`.

## Tests

- Scope: a project outside the allowlist is refused by all three tools.
- Bounds: long conversations and long messages are cut to the stated limits.
- Post: idempotent on `requestId`; rate limit enforced with a fake clock; no job is started.
- Token: with the page token in the environment the server still uses only the bridge token (assert on the injected fetch).
- stdio start-up and `tools/list` show twelve tools; existing nine behave as before.
- Prompt builder: an MCP-posted message appears inside the quoted untrusted block.

## Acceptance (PASS), owner-present

From an interactive Claude Code session in the Vabes folder: list conversations, read the last five messages of the orchestrator chat, post a two-line summary; the summary appears in the Vabes chat with the origin badge within 3 s; the next Vabes turn can refer to it.

## Stop conditions

Any tool would need the page token or control rights; the bridge token would have to be stored inside the project folder or the bundle.
