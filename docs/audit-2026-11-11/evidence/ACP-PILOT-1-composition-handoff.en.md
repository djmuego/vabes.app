# ACP-PILOT-1 — composition handoff (page, voice, release owners)

Manual session (Claude), 2026-11-20. Follows the Codex scoped GO on the exact integration revision. That review had no reproducible findings to fix, so the code stays pinned and nothing is committed after it. Detailed boundary, checks and rollback: `ACP-PILOT-1-release-handoff.en.md`. This note adds the composition facts for the two release lines and the exact work left to each owner.

**Stage:**
- Source complete, offline tested, independently reviewed GO.
- Not composed, not installed.
- **No installed enablement.** No agent creates the switch file; the owner does, in the owner smoke (§6).

## 1. Pins (frozen for review and composition)

| What | Ref | Revision |
|---|---|---|
| ACP integration, **compose this** | `fable/ACP-PILOT-1-integration` | `d5fe1dc59cef43cc233c15fb4680df509ce4eb1c` |
| ACP pilot inside it | `fable/ACP-PILOT-1` | `eb42f38a443bca750f8176593519f7b86149eb17` |
| MCP read chain, base of the above (Lane-S GO) | `cursor/ARCH-EQUAL-1C-N03` | `706f3ed36601d55da8967c2aea9165e53989d5a3` |
| Owner-accepted live run | integration `1e410e3`, pilot `236a87b` | `ACP-PILOT-1-live-acceptance-1e410e3.en.md` |

Reviews:
- Delegated reviewer: NO-GO on `d8d7730`, then GO on `dfbed2fa`.
- **Codex independent scoped GO on `d5fe1dc`**: `docs/audit-2026-11-11/reviews/ACP-RELEASE-HANDOFF-1120-review-d5fe1dc-independent.en.md`.

Whole app suite at `d5fe1dc`: 1705 tests, 1701 pass, 0 fail, 4 skip.

## 2. The two release lines (checked read-only with `git merge-tree` and `git merge-file`)

| | Line A: `release/rc-aud-5-cand` `b1e9cde` | Line B: staged package `PROJECT-RELEASE-PACKAGING-1120` (source `665f860e`, page `d48976fa`, package `83794f3c`) |
|---|---|---|
| `706f3ed`, then `d5fe1dc` | clean (tree `1949421`) | clean (tree `d40eae1`) |
| Server v2 conversation service (`app/lib/conversation/*`, `/api/conv/*`) | present | present |
| **Page v2 conversation path** (`app/chats-conv-page.js`, `chatServiceV2Enabled`, `submitProjectPlanningMessageConv`, `bootChatsConvThread`) | present | **absent**: `d48976fa` and `665f860e:app/index.html` have none of them, and `app/chats-conv-page.js` is not in `665f860e`. Only the legacy planning submit (`submitProjectPlanningMessage`) exists. |
| C1B `ee3731b` (READY) | conflict in `app/owl-brain.mjs` from the MCP chain, not from ACP | not checked (C1B is on line A) |

Consequence:
- **Line A:** the page work is a few pilot hooks (§4).
- **Line B:** the pilot is unreachable from the page until the v2 conversation page path is composed into the release page. That is a page and release decision, not an ACP code change. With no switch file, both lines behave as before (§5).

### Line B monitor composition (exact)

The staged package overlays `payload/app/monitor.mjs` `6a6573a7` (source monitor `f0446ea3` plus the local `/api/tts` route). The ACP and MCP merge also changes `app/monitor.mjs`. Three-way merge, scratch only:

    git show 665f860e:app/monitor.mjs > base.mjs                     # sha256 f0446ea3…
    copy <package>/payload/app/monitor.mjs ours.mjs                   # sha256 6a6573a7…
    git show d40eae181a226e6adc00abbd19810241f5b29415:app/monitor.mjs > theirs.mjs   # merge-tree of 665f860e + d5fe1dc
    git merge-file -p ours.mjs base.mjs theirs.mjs > composed-monitor.mjs

Result: **0 conflicts, `node --check` passes, sha256 `2c9f3029d4855b6e1bc758f2b4049353969e3b9f739a269aa1cf5c0e6d4b6dbe`** (LF, no BOM). It holds both the `/api/tts` route and the ACP wiring (`createAcpPilotWiring`, gate `conversationApiEnabled(...) || acpPilot.active()`). Write the redirects with a shell that keeps bytes; Windows PowerShell 5.1 `>` re-encodes them.

The handler-slice VM tests (`app/lib/monitor-host-gate-routes.test.mjs`, `app/pdf-report.test.mjs`) need a stub for each free name of the composed handler: `acpPilot` (added in `8902e6a`) and whatever the `/api/tts` route uses.

Runtime files that the line B merge changes relative to `665f860e`, excluding tests, fixtures and docs (28):
- **ACP:** new `app/lib/acp/{acp-conversation-executor,acp-jsonrpc,acp-pilot-switch,architect-acp-registry,architect-acp-routes,architect-acp-session}.mjs`; changed `app/lib/conversation/{job-executor,service,streaming-executor}.mjs`, `app/lib/conversation/providers/spawn-stream.mjs`, `app/lib/monitor-conversation-api.mjs`, `app/monitor.mjs`; new owner tool `tools/acp-pilot-live-check.mjs`.
- **MCP chain:**
  - new `app/lib/{architect-mcp-cursor-workspace,architect-mcp-env,architect-provider-models,planning-architect-mcp-status}.mjs`;
  - changed `app/lib/{architect-channel-journal,architect-cli-errors,architect-cli-mode,architect-mcp-config,architect-provider-health,planning-architect-cli,vabes-connector-executor,vabes-mcp-actions,vabes-mcp-board-status,vabes-mcp-builtin-server}.mjs`;
  - changed `app/owl-brain.mjs`.

An overlay package must carry all of them, or be cut from the composed git revision. The merge does not change `app/index.html`. The page pin `d48976fa` changes only through the page work in §4.

## 3. Checkout and release order (explicit)

1. Pick the line (A or B) and check out its exact pin in a fresh worktree. The primary checkout and the installed runtime stay untouched.
2. Merge `706f3ed` (MCP chain) as its own merge commit.
3. Merge `d5fe1dc` (ACP) as its own merge commit.
4. Line B only: use the composed monitor (§2, expected `2c9f3029…` when the inputs are unchanged) and add the runtime files above to the package.
5. Page work (§4), then a new page pin and its own page acceptance. Voice work (§4).
6. Offline checks (§5) on the composed revision. Then install with **no switch file**: nothing changes for any chat.
7. Owner smoke with the switch (§6). Only the owner creates the file.

Steps 2 and 3 are separate so that a code rollback reverts only step 3. If C1B lands first on line A, resolve its `owl-brain.mjs` conflict with the MCP chain at step 2.

## 4. Owner work

**Page owner** (line A: `app/index.html`, `app/chats-conv-page.js`; line B: first the v2 conversation page path from line A, then the same):
1. Pilot chat: `D.acpPilot?.enabled && D.acpPilot.chats.some(c => c.project === key && c.thread === threadId)`, and the chat's channel maps to provider `cursor`. The monitor state already carries `acpPilot: { enabled, chats, reason }`.
2. For that chat only, take the v2 path even while `chat.serviceV2` is false. Send the provider as today; the server turns `cursor` into `cursor-acp`. Import the legacy history once: `/api/conv/meta { importLegacy: true }`.
3. On `409 conversation-service-off`, use the legacy submit: the switch went off after render.
4. Stop button while a v2 job of the chat runs: `POST /api/conv/cancel { project, jobId }` with the page token. Contract:
   - a running job answers `{ ok:true, pending:true }`;
   - it then ends with `job.failed` and message `cancelled`;
   - no reply is stored, and no live event of that job follows;
   - a queued job answers `{ ok:true }`; an unknown job answers `{ ok:false }`.
5. A `provider.status` with phase `fallback`, and a reply whose payload has `fallback: { from:'cursor-acp', reason }`: show one quiet line, Russian sentence case, e.g. "Ответ через обычный запуск Cursor". The page ignores `provider.status` today.

**Voice owner** (`VOICE-ACP-STOP-ACCEPTANCE-1120` is claimed by Codex). A spoken stop during a pilot reply does two things:
- stops playback locally at once;
- sends the same `POST /api/conv/cancel { project, jobId }`.

Expected timing and behaviour:
- Over ACP, the agent confirmed a cancel in 6 ms live; text after the cancel is dropped by the service.
- On the CLI fallback, the CLI process is killed.
- The next spoken turn goes to the same chat; on ACP it reuses the same agent session.

**Release owner.** §3, §5, and the line B package contents in §2.

**Owl-brain owner (finding, not a blocker).** `save()` rebuilds `owl.json` without `chat`, so `chat.serviceV2` is lost on any settings save. That is why the pilot switch is its own file.

## 5. Offline checks on the composed revision

From `app/`:

    node --check monitor.mjs
    node --test lib/acp/*.test.mjs (listed explicitly)
    node --test lib/conversation/**/*.test.mjs lib/monitor-conversation-api.test.mjs
    node --test lib/architect-mcp-env.test.mjs lib/architect-mcp-read-path.test.mjs lib/vabes-mcp-builtin-server.test.mjs
    node --test lib/monitor-host-gate-routes.test.mjs pdf-report.test.mjs

Then the whole app suite under the machine slot with ≥ 4 GB free: 0 net-new failures against the line's base. The read-only MCP proof is named test by test in `ACP-PILOT-1-release-handoff.en.md` §5. With no switch file, `acpPilot` reads `{ enabled:false, reason:'no-file' }`. While `chat.serviceV2` is off, the conversation routes stay closed.

## 6. One-chat switch and owner smoke (installed build, owner present)

Switch (owner only): `%LOCALAPPDATA%\Vabes\acp-pilot.json`

    { "v": 1, "enabled": true, "chats": [ { "project": "pulsatoria", "thread": "project-architect" } ] }

- Exactly one project chat. Anything else is off.
- Read on use, no restart.
- One agent process for the pilot.

Smoke:
1. Before the switch, the Katusha Help chat answers through today's route. Note `git status` of `D:\project\katusha.halp`.
2. Create the switch.
3. A tasks question streams, and only Vabes read tools appear.
4. Long answer, then Stop: nothing appears after it, and the next question is answered.
5. Read `BOARD.md`, run `dir` and open a web page: all refused.
6. WebMoon: "not available in this connector scope".
7. Other chats, and Claude in this chat, behave as before.
8. Rollback drill: `"enabled": false`. The next message goes through today's route, no Vabes-started `agent … acp` process remains within 5 s, and `git status` of the project is unchanged.

The scripted live check is not rerun: the session, route, registry and JSON-RPC files are byte-identical to the accepted `236a87b`.

## 7. Rollback to CLI (unchanged)

1. **Per message, automatic.** The CLI fallback runs in the registered project folder; with no registered folder it does not run. It is marked, never re-runs a turn that reached the agent, and Stop kills it.
2. **Switch.** Delete the file or set `enabled:false`. No restart; agents stop within 5 s.
3. **Code.** Revert the step 3 merge. On line B, restore the package monitor `6a6573a7` and drop the ACP runtime files.

The v2 transcript of the pilot chat and `%LOCALAPPDATA%\Vabes\acp-sessions\<chat>.json` can stay; both are removable.

## 8. Open gates (none is ACP code)

- Line choice, and on line B the v2 conversation page path.
- Page hooks and the new page pin with its acceptance.
- Voice stop acceptance (Codex claim).
- C1B and MCP chain `owl-brain.mjs` conflict on line A.
- The `chat.serviceV2` settings-save finding.
- Installed owner smoke.

Chats 2 and 3 keep their own integration follow-ups. This note takes none of their scope.

## 9. Supersession, 2026-11-21: compose `165455e2` instead of `d5fe1dc`

`ACP-STOP-LINK-1121.en.md` fixes two server-side breaks in the Stop chain found after the voice handoffs:
- the conversation routes refused the page client's token header (403);
- the final reply was missing from the live stream (no final callback, page stuck busy).

What changes here:
- Compose `fable/ACP-STOP-LINK-1121` `165455e292bd33048ae9d3cd3cebdb12db40533f` (child of `d5fe1dc`; reviewed source `ff757d5d` plus test-only commits; rounds `67674956` and `62987980` superseded after review) at step 3 of §3.
- Merges stay clean on both lines: Line A tree `1ed1a6fb`, Line B tree `11f13008`. Line B runtime files gain `app/chats-conv-client.js`.
- The Line B composed monitor is unchanged (`2c9f3029…`).
- The page/voice event contract in §4 gains `jobId` on live chunks, `messageId` on `job.finished`, and `text` on the live `job.finished` only (the stored one has none, so replays never repeat the final).

New page-owner gate: `chats-conv-page.js` reads a free `root` (a `ReferenceError` in the browser). Everything else in this note stands.