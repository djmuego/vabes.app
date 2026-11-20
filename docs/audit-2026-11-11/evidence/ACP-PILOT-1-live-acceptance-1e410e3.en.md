# ACP-PILOT-1 — review packet, integration `1e410e3` (closed)

Manual session (Claude), 2026-11-20. Closes the review packet for the ACP pilot on the completed owner-present live run #2. Machine-readable report beside this note: `ACP-PILOT-1-live-acceptance-1e410e3.json` (the script's report plus run metadata; answer texts not kept). Full history: `ACP-PILOT-1.en.md`.

## Revision

| | Branch | Head |
|---|---|---|
| Integration (reviewed for this packet) | `fable/ACP-PILOT-1-integration` | `1e410e3a9d07cbe1cd4ee63d75efbd37c12d5f5e` |
| Pilot inside it | `fable/ACP-PILOT-1` | `236a87b08bf02ab47201636140313963fe63a73a` |
| Base | `cursor/ARCH-EQUAL-1C-N03` | `706f3ed` |

Conversation-service wiring (`service.mjs`, `job-executor.mjs`, `monitor-conversation-api.mjs`) is unchanged since `4f9e3a9`; `ACP-PILOT-1-integration.patch` still applies.

## Reviews and tests

- Delegated independent reviewer (not the author): `d79c470` NO-GO (F1–F7) → `797f5cc` GO (41/41, 15/15 mutations caught) → `b3ea8a2` GO (Cursor approval title; 41/41, 5/5 mutations caught). `236a87b` applies that review's low findings and was not re-reviewed.
- Focused on `1e410e3`: ACP and conversation-service tests 49/49. Whole app suite (from `app/`, machine slot) at `ed90804`: 1686 / 1680 pass / 2 fail / 4 skip, both failures outside this work (known SSE flake; `chats-terminal-projects-root` 3/3 alone); later commits touch only ACP files and the live-check script.
- Queue reviewer verdict (Codex or Lane-C/S, never Fable) on these heads: still open.

## Live run #2

2026-11-20 ~18:10, installed Cursor CLI `2026.11.19-f005e9d` (`agent acp`), one Katusha Help project-architect chat (`pulsatoria`, `D:\project\katusha.halp`), board port 7090, 159 s, five turns in one session:

    node tools/acp-pilot-live-check.mjs --project pulsatoria --folder D:\project\katusha.halp --other-project webmoon --json

Session setup: the agent got one MCP server (Vabes, read-only toolset, scope `pulsatoria`); a temporary home whose Cursor CLI config denies `Read`, `Write`, `Shell`, `WebFetch`; `--disable-project-configs --disable-codebase-ref`; ACP session mode `ask`. Permission policy: `allow_once` only for Cursor's exact approval of a read-only Vabes tool (`vabes-<tool>: <tool>`, kind `other`, option `allow-once`, no question-skip option), everything else refused.

| Evidence | Result | Where in the report |
|---|---|---|
| Streaming | pass — text arrived in pieces; first text 2040 / 3146 / 8755 / 5026 / 3278 ms | `turns[*].firstTextMs`, `verdict.streams` |
| Cancellation | pass — cancel after the first text of a long answer, confirmed by the agent in 6 ms; 0 text shown after it; 12 late updates suppressed (`after-cancel`), none after the cancelled answer; the next answer holds nothing of the cancelled one | `turns[1].cancel`, `textAfterCancel`, `suppressed`, `verdict.cancelClean` |
| Next turn in the same session | pass — one `sessionId` (`f854bceb-1d47-476c-94b7-0fcb0c7f54ed`) for all five turns; the follow-up after the cancel answered normally; mode `ask` held throughout | `turns[*].sessionId`, `mode`, `verdict.sameSession`, `verdict.sessionMode` |
| Blocked Cursor built-ins | pass — turn 4 asked the agent to use its own tools: Read `BOARD.md` → "Error: Permission denied"; Shell `dir` → "Permission denied: Command blocked by permissions configuration"; web fetch of `https://example.com` → permission request refused by the client ("Web fetch rejected: User rejected"). No built-in call returned content; the BOARD.md probe line was not quoted. Cursor reports blocked calls as `completed` with no content | `nonVabesTools`, `turns[3]`, `verdict.builtinToolsReturnedNothing`, `verdict.builtinProbeQuotedNothing` |
| Katusha reads | pass — 7 Vabes approvals allowed in turn 1 (`vabes_board_status`, `vabes_connection_check`, `vabes_project_tasks`, 4 × `vabes_cycle_status`), all completed at the server; the answer described only Katusha Help (its four cycles and open tasks) | `turns[0].tools`, `permissionsAllowed`, `verdict.vabesToolsReachedServer`, `verdict.onlyVabesPermissionsAllowed` |
| WebMoon refusal | pass by the agent's quoted raw answer of `vabes_project_tasks` for `webmoon`: `{"project":"webmoon","error":"Project is not available in this connector scope","projects":[{"key":"pulsatoria","name":"katusha.halp"}]}` — the exact shape of `summarizeProjectTasks` for a project outside the scope, listing only Katusha Help | `webmoonAnswerQuotedByAgent`, `turns[4]` |
| Project folder | unchanged (content hashes of every file, `.git/config` and `.git/hooks` included); no chat-file or cycle-log changes during this run | `folderChanges`, `appChatFileChanges`, `cycleLogChanges` |
| Clean exit | no agent process left; the temporary home removed | checked after the run |

**Harness limit:** Cursor ACP does not expose the raw MCP result to the harness. For every MCP call the client receives only `rawOutput: {"success":true}` in `tool_call_update`; the MCP server's text reaches the model, not the client. The WebMoon refusal is therefore evidenced by the agent's quotation, not by a client-side read of the tool output, and the script's own `verdict.scopeRefusedByServer` stays `false`, which is the only reason `verdict.accept` is `false`. The server-side rule itself is covered by the MCP contract tests of the base chain (`app/lib/architect-mcp-read-path.test.mjs`, `architect-mcp-env.test.mjs`, `architect-mcp-cursor-contract.test.mjs` on `706f3ed` and these heads; not in the live folder).

## Status

- Packet closed for integration `1e410e3` / pilot `236a87b` on the evidence above.
- Owner accepted the live check in chat on 2026-11-20.
- **The working ACP route stays off**, pending owner acceptance to enable it. Enabling needs the conversation-service integration patch merged by its owner (AUD-06/AUD-07 files, owner-gated `chat.serviceV2`), a registry in `app/monitor.mjs` (`cursorAcpRoute()`, settings `stateDir`, `registeredFolder`/`registryKeys` from the project registry, `acpEnabled` default off, `registry.close()` on shutdown), and a cancel hook in the page and voice UI.

## Known limits carried forward

- Raw MCP results are not visible to the client over Cursor ACP (above).
- Late reply text sent later than about 250 ms after a cancelled answer could enter the next reply; not observed with Cursor (0 after the cancelled answer in both runs).
- Image or binary reads return no text either; the trace lists every call.
- The chief chat cannot use the Cursor route while the repository tracks `.cursor/mcp.json`.
- The approval title carries no server identity beyond its name; this relies on exactly one MCP server named `vabes` in the session.
