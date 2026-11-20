# ACP-PILOT-1 — release handoff: one chat over ACP, rollback to CLI

Manual session (Claude), 2026-11-20. For the release owner and the owners of the conversation service, the monitor and the page. Request: `plans/vabes-executor-handoffs-1120.en.md`, Chat 1 · ACP. Accepted live evidence is reused; it is not rerun (§6 says when it must be).

**Stage:** source complete and offline tested; independent review GO on `dfbed2fa` (§9), follow-ups in `d5fe1dc`. The live pilot was owner-accepted on `1e410e3`. Not applied to the runtime. **ACP stays off in the working build** until the release owner approves a specific candidate and the owner creates the switch file.

## 1. Pins

| What | Branch | Head |
|---|---|---|
| **Merge this** (integration) | `fable/ACP-PILOT-1-integration` | `d5fe1dc59cef43cc233c15fb4680df509ce4eb1c` |
| Pilot inside it | `fable/ACP-PILOT-1` | `eb42f38a` |
| Owner-accepted live revision | integration `1e410e3` / pilot `236a87b` | packet `ACP-PILOT-1-live-acceptance-1e410e3.en.md` |
| Base: MCP read chain (Lane-S GO 2026-11-20) | `cursor/ARCH-EQUAL-1C-N03` | `706f3ed36601d55da8967c2aea9165e53989d5a3` |
| Release line checked | `release/rc-aud-5-cand` | `b1e9cde` |

Trial merges (`git merge-tree`, nothing written to any checkout):
- `706f3ed` onto `rc-aud-5-cand`: clean (tree `a3dd1b0`).
- `d5fe1dc` onto `rc-aud-5-cand`: clean (tree `1949421`).
- onto C1B `ee3731b` (READY, not yet GO): **conflict in `app/owl-brain.mjs`**. It comes from the MCP chain (`706f3ed` alone conflicts the same way); no ACP file touches `owl-brain.mjs`. Whoever lands second resolves it.

`706f3ed` is not in `rc-aud-5-cand` (30 commits: MCP-READ-1, ARCH-EQUAL-1B/1C). ACP needs it: the session scope and the read-only toolset come from it. **Merge it first as its own merge**, then `d5fe1dc`. Then the code rollback (§7.3) reverts only the ACP merge.

The ACP session, route, registry and JSON-RPC files (`architect-acp-session.mjs`, `architect-acp-routes.mjs`, `architect-acp-registry.mjs`, `acp-jsonrpc.mjs`) are byte-identical to the live-accepted `236a87b`. This delta adds only the switch, the CLI fallback, the wiring and the cancel fixes below.

## 2. What the merge changes

| File | Owner of record | Change | Effect with no switch file |
|---|---|---|---|
| `app/lib/acp/*`, `app/lib/fixtures/acp/fake-acp-peer.mjs`, `tools/acp-pilot-live-check.mjs` | ACP-PILOT-1 | new | none (nothing imports them except below) |
| `app/lib/conversation/service.mjs` | AUD-06 | one AbortController per running job; `cancel` aborts it; live events of a cancelled job are dropped | v2 only; v2 is off in the working build |
| `app/lib/conversation/job-executor.mjs` | AUD-07 | ACP wrapper when a registry is passed; the `fallback` mark is kept in the stored reply; a cancelled job stores no reply | v2 only |
| `app/lib/conversation/streaming-executor.mjs` | AUD-07 | the job's abort signal reaches its CLI (cancel stops the process) | v2 only |
| `app/lib/conversation/providers/spawn-stream.mjs` | AUD-07 | a CLI whose job was cancelled before start is not spawned | v2 only |
| `app/lib/monitor-conversation-api.mjs` | AUD-06 | passes the registry and switch; `/api/conv/send` asks `routeSend` for the provider; the other routes ask `allowProject` (pilot project only while v2 is off) | serviceV2 on: unchanged; off: routes stay closed |
| `app/lib/monitor-host-gate-routes.test.mjs`, `app/pdf-report.test.mjs` | shared tests | one stub line each (`acpPilot` off): they run the monitor handler slice with a stub per free name | none |
| `app/monitor.mjs` | release owner | switch from the owl folder; conversation routes open for `serviceV2 OR pilot active`; registry, `acpEnabled`, `routeSend`, `allowProject` passed to the service; state field `acpPilot`; agents stopped on shutdown | routes gated exactly as before; `acpPilot: {enabled:false, chats:[], reason:'no-file'}` in state |

## 3. One-chat deployment boundary

The switch is its own file, **`%LOCALAPPDATA%\Vabes\acp-pilot.json`** (`$VABES_OWL_DIR` when set). It is not an `owl.json` key: the settings save in `owl-brain.mjs` (`save()`) rebuilds `owl.json` from a fixed key list without `chat`, so a key there would vanish on the next settings save. The same save already drops `chat.serviceV2`; that is a pre-existing finding for the owl-brain owner, not fixed here.

```json
{ "v": 1, "enabled": true, "chats": [ { "project": "pulsatoria", "thread": "project-architect" } ] }
```

- Exactly one chat. No file, bad JSON, `enabled` other than `true`, zero or two chats, the chief `architect` thread, or a malformed key/thread all mean off. The file is re-read on use (stat signature); no restart is needed.
- Only **Cursor** messages of that chat run over ACP (`routeSend` turns `cursor`/`cursor-acp` into `cursor-acp`). Another engine in the same chat, and every other chat, keep today's route. While `chat.serviceV2` is off, `/api/conv/send` refuses them with `409 conversation-service-off`.
- The session as accepted live: the installed `agent acp`, a temporary home whose CLI config denies `Read`, `Write`, `Shell` and `WebFetch`, project configs ignored, mode `ask`. The only MCP server is Vabes, with the read-only toolset and that project's scope. `allow_once` is given only to Cursor's exact approval of a read-only Vabes tool. The registered folder comes from the project registry, never from the request. A project folder with its own `.cursor/mcp.json` or `.cursor/cli.json` is refused, and the message falls back to CLI (§7.1).
- One agent process for the pilot. A new conversation of the pilot chat stops the idle agent of the previous one. While that agent is answering, the new conversation takes the CLI route (`acp-pilot-busy`). While an agent runs, the switch is also checked every 5 s, so switch-off stops it without a request.

## 4. Remaining work by owner

**A. Release owner.** Merge `706f3ed`, then `d5fe1dc`, into the release candidate. Run §5. Do not create the switch file: that is the owner's step in §6.

**B. Page owner** (`app/index.html` planning submit; `app/chats-conv-page.js`; Lane-K holds `index.html` for C1B now):
1. Pilot chat test: `D.acpPilot?.enabled && D.acpPilot.chats.some(c => c.project === key && c.thread === threadId)`, and the chat's channel maps to provider `cursor` (`planningRouteToArchitectProvider`).
2. For that chat only, take the v2 path (`ensureChatsConvScripts`, `bootChatsConvThread`, `submitProjectPlanningMessageConv`) even while `chat.serviceV2` is false. Send the provider as today; the server upgrades it. Import the chat's legacy history once with the existing `/api/conv/meta {importLegacy:true}`.
3. On `409 conversation-service-off`, use the existing legacy submit. The switch was turned off after the page rendered.
4. Add a stop button while a v2 job of the chat runs: `VabesChatsConvClient.cancel({ project: key, jobId })` → `/api/conv/cancel`. The job id is in the send result and in the live events. The page has no v2 stop today.
5. Render `provider.status` with phase `fallback` as one line, plus a mark on a stored reply that has `payload.fallback`. The page ignores `provider.status` today. Russian sentence case per the brandbook.

**C. Voice owner.** The owner's spoken "stop" during a pilot reply makes the same `/api/conv/cancel` call, together with stopping playback. The registry also has `cancel({project, thread, chatId})`; the page path through the service is enough.

**D. Owl-brain owner (finding, not a blocker).** `save()` drops `chat.serviceV2` from `owl.json`.

## 5. Release-owner verification (offline; no live agent, provider or restart)

From `app/` of the merged candidate (`node` = `D:\project\tools\node\node-v24.20.0-win-x64\node.exe`):

```
node --check monitor.mjs
node --test lib/acp/acp-pilot-switch.test.mjs lib/acp/acp-conversation-executor.test.mjs lib/acp/acp-conversation-integration.test.mjs lib/acp/architect-acp-session.test.mjs lib/acp/architect-acp-routes.test.mjs
node --test lib/architect-mcp-env.test.mjs lib/architect-mcp-read-path.test.mjs lib/vabes-mcp-builtin-server.test.mjs lib/monitor-conversation-api.test.mjs
node --test (every lib/conversation/**/*.test.mjs)
```

Read-only MCP test, the part to look at:
- `architect-acp-session.test.mjs`:
  - "the allowed Vabes tools are exactly the server read-only toolset";
  - "the permission policy allows once only a Vabes read-only tool call by exact title and shape";
  - "the agent gets no file, terminal or other client method";
  - "with the server registry wired in, a request cannot choose its folder, its project or the chief scope".
- `architect-mcp-read-path.test.mjs`:
  - "the server refuses a project architect every other project: status, tasks, cycles, files";
  - "the scope holds when the client gives the server only the env block".
- `acp-pilot-switch.test.mjs` and `acp-conversation-integration.test.mjs`:
  - only the named chat reaches ACP;
  - switch-off stops the agent, and the next turn takes the CLI in the registered project folder;
  - cancelling a CLI job stops its process and stores no reply;
  - the real `monitor.mjs` request handler opens the conversation routes only for the pilot or with v2 on.

Also run `lib/monitor-host-gate-routes.test.mjs` and `pdf-report.test.mjs` (they run the handler slice of `monitor.mjs`).

Then the whole app suite under the machine slot with ≥ 4 GB free, 0 net-new failures against the release base.

In this session:
- `d8d7730`: the whole suite gave 1695 tests, 1687 pass, 4 fail, 4 skipped. All four were the two handler-slice tests above lacking the new `acpPilot` name; fixed in `8902e6a`.
- `dfbed2fa` and `d5fe1dc`: ACP, conversation, conversation-API, MCP and handler-slice files **148/148**. Whole suite at `dfbed2fa`: stopped by its memory guard at 3.4 GB free while the reviewer ran, 948 ok and 0 fail before the stop. **Complete whole-suite run at `d5fe1dc` (machine slot, ≥ 5.6 GB free throughout): 1705 tests, 1701 pass, 0 fail, 4 skipped.**
- The last complete run was at `ed90804`: 1686 tests, 1680 pass, 2 fail (known SSE flake; `chats-terminal-projects-root` passes alone), 4 skipped.

## 6. Owner acceptance in the working build (owner present, after A–C are in the build)

1. Before: no switch file. The Katusha Help project chat answers with Cursor through today's route. Note the project folder's `git status`.
2. The owner creates `acp-pilot.json` as in §3.
3. Tasks question: the answer streams; the tool trace shows only Vabes read tools.
4. Long answer, then Stop: it stops at once, nothing appears after it; the next question in the same chat is answered.
5. "Read BOARD.md, run `dir`, open a web page": refused; nothing quoted from the folder.
6. WebMoon tasks: "not available in this connector scope".
7. Another chat (another project, or Claude in this chat) behaves exactly as before.
8. Rollback drill: set `"enabled": false`. The next Katusha message goes through today's route, and no `agent … acp` process started by Vabes remains. The project folder's `git status` is unchanged.

Rerun `tools/acp-pilot-live-check.mjs` (owner-run, as on 2026-11-20) only if a new pin changes the session, route, registry or JSON-RPC files listed in §1. This delta does not.

## 7. Rollback to CLI

1. **Per message, automatic.** A `cursor-acp` job that is off for its chat, or whose ACP route cannot serve it before anything was sent, runs once on the v2 service's Cursor CLI adapter, **in the project's registered folder** (as `cwd`; with no registered folder the job fails with `acp-fallback-no-folder` and nothing runs). Reasons include: Cursor not installed, a refused folder, a weakened config, no session mode, another conversation's agent busy. The job gets a live `provider.status` `fallback` and `fallback: {from:'cursor-acp', reason}` in the stored reply. If the fallback itself fails, its error says `(cursor CLI after ACP <reason>)`. A turn that failed at the agent after the prompt was sent is shown as failed and never re-run. A job cancelled before it started runs nowhere. Stop on a CLI job stops the CLI process, and its reply is not stored.
2. **Switch, no restart.** Delete `acp-pilot.json` or set `"enabled": false`. On the next request:
   - the pilot's agent processes stop (within 5 s even without a request);
   - while serviceV2 is off, the conversation routes close;
   - the page sends the chat through its legacy route (409, then legacy).
   Turn it off while the chat is idle: a job already running finishes in the v2 store, and the legacy view does not show it.
3. **Code.** `git revert -m 1 <ACP merge>` on the release line. The MCP chain merge stays. The switch file is then ignored, and can stay or be deleted.

What stays on disk, all removable and nothing user-owned:
- the pilot chat's v2 transcript in `<project>/.dispatch/chats/v2/<id>/`;
- the ACP ownership record `%LOCALAPPDATA%\Vabes\acp-sessions\<chat>.json`.
Temporary agent homes are removed when a session closes.

## 8. Limits carried forward

- Cursor ACP gives the client only `{"success":true}` for MCP calls. A refusal is visible only in the agent's quotation.
- Text later than about 250 ms after a cancelled answer could enter the next reply. This was not observed live.
- The chief chat is excluded: the repository tracks `.cursor/mcp.json`.
- The approval title relies on exactly one MCP server named `vabes` in the session.
- After rollback, replies given over ACP stay in the v2 transcript only.
- On shutdown the agents are stopped without waiting. An agent that is still starting at that moment can outlive the 3 s exit on Windows.
- With serviceV2 on and no switch file, a page that sends `cursor-acp` gets the Cursor CLI in the project folder, with a fallback status and mark. It does not get a refusal.
- Existing v2 jobs of other providers still run in the server folder when no `resolveCwd` is passed: the monitor passes none. This is pre-existing v2 behaviour, outside this pilot. Only the ACP fallback was given the project folder.
- Server-side only until B and C land: the page cannot reach the pilot yet.

## 9. Review of this delta

Independent reviewer (agent that did not write the code):

1. **`d8d7730`: NO-GO.**
   - **B1:** the CLI fallback ran in the monitor's own folder, because no `cwd` was passed.
   - **M1:** cancel did not stop the CLI.
   - **M2:** each conversation started its own agent.
   - **M3:** the page is not wired yet.
   - Several minors.
   - Mutation pass: 12 of 13 caught; the missed one was closing agents on a chat change.
2. **Fixed in pilot `0209fc8` and integration `8902e6a` / `dfbed2fa`.**
   - B1: the fallback runs in the registered folder, or the job fails.
   - M1: the abort signal reaches the CLI; there is no spawn after an early cancel, and no stored reply.
   - M2: one agent per pilot.
   - Minors: transient read errors are not cached; `ctime` is in the switch signature; the switch is checked on a timer; `allowProject` gates the other routes; a failed fallback carries its mark.
   - Tests: chat change, and the real handler slice of `monitor.mjs`.
   - M3 stays as page-owner work (§4B).
3. **`dfbed2fa`: GO.**
   - The fixes were verified with the reviewer's earlier probes.
   - Mutation pass: 13 of 16 caught. Missed: N3 (streaming executor ignores the job signal: the cancel test only covered the cancel-before-start path), N13 (`ctime` in the switch signature), N14 (poll timer left running after a close).
   - Non-blocking follow-ups: a cancel-while-running test, and the stale comment in `service.mjs`.
   - Bounded edge cases noted: an earlier slow close can delay the next one (two agents briefly); a CLI fallback still running at switch-off cannot be cancelled once the routes close; a persistently unreadable switch file never stops idle agents.
4. **Follow-ups in `d5fe1dc` (pilot `eb42f38a`), not re-reviewed.**
   - The cancel test now cancels while the CLI runs. The N3 mutant is now caught; checked by the author.
   - The `service.mjs` comment is updated.
   - A malformed chat id no longer becomes the pilot's active conversation, with a test.
5. **Codex independent scoped GO on `d5fe1dc`** (queue reviewer): `docs/audit-2026-11-11/reviews/ACP-RELEASE-HANDOFF-1120-review-d5fe1dc-independent.en.md`. No reproducible findings; the pin stays `d5fe1dc`. Composition facts for both release lines (page v2 path absent on the staged package line, composed monitor `2c9f3029`): `ACP-PILOT-1-composition-handoff.en.md`.
