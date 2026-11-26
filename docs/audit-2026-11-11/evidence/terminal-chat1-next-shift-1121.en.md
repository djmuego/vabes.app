# Cursor Chat 1: W211 next-shift handoff

Recipient: **Cursor Chat 1**, owner of `CURSOR-TERMINAL-EMBEDDED-2CHAT` / W211 per BOARD. Delivery is through the authoritative BOARD; no external-app message or provider invocation was performed.

Status: **READY** for isolated implementation; terminal acceptance **WAITING** on the three concrete cases below. This is an acceptance handoff, not an integration or deployment approval. Product ownership is unchanged. Codex owns only this new note and the adjacent regression fixture; those claims are released in BOARD after publication.

## Evidence and current source

The previous evidence remains unchanged at:

`C:/Users/alex/Documents/Codex/2026-11-19/explorer-terminal-start-plan-plans-vabes/outputs/terminal-acceptance-1121.json`

SHA256 `075ca431110d405666c29cc7b75a51db7b3bc0f5ba76d043357bc667793da3bb`.

Current primary source hashes were rechecked before this handoff:

| File | SHA256 |
| --- | --- |
| `app/chats-terminal-ui.js` | `dd731ee100b59a6b1ea87798801ca6ea4f84c14adfb2e70f0ce6a1d9346c1cc9` |
| `app/lib/chats-terminal.mjs` | `40522b6f2f7e32694c5837d3d16b9f5799db114ae977a16c64b5d74b918d72fc` |
| `app/index.html` | `ccd1cb9ff3cc2416b8e2aeb56bd7e958254bb7afddc627b8a3a5ab85c07cfbca` |
| `app/monitor.mjs` | `1fac89d05a86cd5f3574edb613095d52886d1ba30380b2ff7e5f777f9fe2570e` |
| Terminal worktree `app/monitor.mjs` | `bdaeaecd3e99445a8ca07989e3202427ab0854106d657e5cfe0ceb70e35958d2` |

Primary HEAD was `de92a2728f4b33163519af6996c0cb6d666e3d21`, terminal checkout HEAD `6c04fd0f5be8cf6190e26ddbc5175ba4b325da3b`; both working trees contain additional changes, so source hashes define this evidence. The terminal worktree UI and API are byte-identical to the primary files above. Its location remains `.worktrees/cursor-terminal-embedded-start`.

## Case 1: restore terminal by owning chat

Reproduction: in project `demo`, chat A selects shell `one`; chat B selects shell `two`; reopening chat A selects **`two`**, expected **`one`**. Navigation emits zero create or close requests. This is a selection/ownership failure, not a process-death incident.

Exact source locations:

- `app/index.html:25981`: `syncChatsTerminal` passes only project, token and language to `mount`.
- `app/chats-terminal-ui.js:49`: mount has no chat identity; `projectSelections` at lines 3, 52, 297, 302 and 364 is keyed by project. The same-host fast return must also account for a changed owner.
- `app/lib/chats-terminal.mjs:259`, `:262`, `:351`: lookup, project validation and new shell records contain no owning-chat identity.
- Existing stable named-chat identity is already available in `app/index.html:25923` through `getPlanningActiveThread`, `planningBackupProjectKey`, `planningHistoryScope` and `VabesChatsHub.ensureActiveChatId`; use the canonical `named.chatId`, not a label or selected terminal ID.

Expected implementation boundary: carry the resolved project and canonical chat identity from the page through terminal mount, selection state and API requests; associate shell sessions with that owner, validate it for roster/read/write/resize/close, and retain the captured owner for queued input. Preserve the existing explicit project/global views and cycle attach behavior. Switching owners must neither close a sibling process nor silently start a replacement.

The adjacent **`terminal-chat-owner-regression-1121.mjs`** reuses the existing DOM/terminal fixture and evaluates the actual UI source in a VM. It checks A → B → A against the desired result, so it deliberately exits **1** on the current source. It does not encode the incorrect result as a passing expectation. Current receipt: `outputs/terminal-chat-owner-regression-1121.json` in the Explorer workspace; expected `one`, observed `two`; zero create/close requests, zero denied/native call attempts, unchanged source. Runtime about 0.53 seconds including Node startup.

Run this single file directly against the chosen isolated checkout:

```powershell
node 'D:\project\vabes.app\docs\audit-2026-11-11\evidence\terminal-chat-owner-regression-1121.mjs' 'D:\project\vabes.app\.worktrees\cursor-terminal-embedded-start'
```

The fixture uses `{ project, chatId }` as the proposed mount contract. If the owner chooses an equivalent canonical owner object, update only the fixture adapter and keep the A/B/A assertions. Passing this UI test alone does not prove page forwarding or API isolation; add those exact seams with fake dependencies as part of the implementation.

## Case 2: concurrent attach duplicates one cycle tab

Reproduction in the existing isolated acceptance harness: issue two `run-cycle` requests with `{lane: 9, mode: 'attach'}` for the same project, hold both mocked `cycles.open` calls behind one promise, then release them together. Both requests return different terminal session IDs; `cycles.open` is called twice. Sequential attach already returns the same ID. No real worker is started in either case.

`app/lib/chats-terminal.mjs:177-214`: `startingCycles` guards only `!attach`. Both calls can pass the existing-session lookup before the await at line 201 and each publishes a new session at line 206.

Expected: serialize or share in-flight attach by project/cycle identity and recheck before publishing a session. Both successful attaches should resolve to the same live session with one attach operation. Preserve the current one-shot conflict, STOP/HOLD and detach semantics; do not fix it by starting, stopping or restarting a worker. Keep cycle identity distinct from the owning chat's selected view.

## Case 3: reviewed launch change is not in primary

Primary monitor `1fac89d0` lacks `hiddenLaneLaunchOptions`; the terminal candidate `bdaeaecd` contains it. The previous fake group replay covers seven direct/managed/imported lanes plus one legacy lane: all request hidden detached children and numeric durable stdout/stderr handles. The primary normal/group path still lacks that candidate wiring. This is a source-composition gap, not proof of a currently visible native console.

Expected handoff: the monitor/page/release owner composes the reviewed terminal change onto one explicit baseline after rechecking active exact-file claims. Keep durable output and lifetime behavior; do not reinstate unconsumed pipes or replace the entire shared monitor/index. No merge into primary, restart or live acceptance is requested by this note.

## Constraints and next shift

- The current BOARD has no later W211 completion or reassignment. Shared page/monitor work remains owned by existing lanes; recheck BOARD and `.dispatch/claims` before any implementation write. The new regression and this note had no existing file or competing claim when claimed.
- Free RAM was **3.06 GiB**, below the documented **4 GiB** heavy/browser gate. No browser, app boot, full test suite, native PTY, real attach, shell window, cycle, provider or network request was used in this work window. Heavy slot availability was not inferred or needed for the single in-process VM.
- Do not reuse the previous broad test command with an exclusion name filter. That old run unexpectedly included disposable native shell tests and had a ConPTY timeout; it is not acceptance evidence. Use the direct isolated command above.
- Existing source evidence for navigation/quoted input and sequential cycle streams remains valid at the recorded hashes. Actual Windows window absence and live/installed integration remain unaccepted.

**One safe next step:** Cursor Chat 1 claims the exact owner-binding files in the existing isolated terminal checkout, implements case 1 and turns the single A/B/A regression green with fake dependencies. Return the exact source hashes/revision and page/API owner-binding evidence to the reviewer; leave primary and running processes untouched.
