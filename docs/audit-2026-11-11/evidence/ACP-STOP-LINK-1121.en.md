# ACP-STOP-LINK-1121 — the chat Stop chain between the page client, the conversation service and playback

Manual session (Claude), 2026-11-21. Follows the voice handoffs `VOICE-ACP-STOP-COMPOSITION-1121`, `VOICE-ACP-STOP-OWNER-1121` and `VOICE-ACP-STOP-ATTACH-1121` (Codex, `codex/voice-cpu-playback-1` `5f1408a7`). Those handoffs named the open dependencies on the page/monitor and conversation side. This slice isolates and fixes the ones in the conversation server and browser-client boundary that the ACP integration owns.

**Stage:**
- Source complete and offline tested.
- Independent review: see §7.
- Not composed, not installed. **No installed enablement**: no switch file, no restart, no live agent or provider run.

## 1. Revision

| What | Ref | Revision |
|---|---|---|
| **This fix, compose this instead of `d5fe1dc`** | `fable/ACP-STOP-LINK-1121` | `165455e292bd33048ae9d3cd3cebdb12db40533f` |
| Reviewed source (final-delta GO); later commits change tests only (§7) | same branch | `ff757d5d5dbff350c3d1ca7a5b4a7671c57393aa` |
| Round 2 (review GO with two optionals, both done in `ff757d5d`) | same branch | `62987980723909fb123617376ba7838b47f907ae` |
| Round 1 (review NO-GO, superseded) | same branch | `67674956d043b88c097cd918b08ff3f9b50c5178` |
| Parent, the reviewed integration (unchanged, still at its branch) | `fable/ACP-PILOT-1-integration` | `d5fe1dc59cef43cc233c15fb4680df509ce4eb1c` |
| MCP read chain, merged first | `cursor/ARCH-EQUAL-1C-N03` | `706f3ed36601d55da8967c2aea9165e53989d5a3` |

Changed files, `d5fe1dc..165455e2`:
- `app/lib/monitor-conversation-api.mjs`
- `app/lib/conversation/service.mjs`
- `app/lib/conversation/job-executor.mjs`
- `app/chats-conv-client.js`
- NEW `app/lib/acp/acp-stop-chain.test.mjs`
- `app/lib/acp/acp-conversation-integration.test.mjs` (comment line only)
- `app/lib/conversation/service.test.mjs` (`spinUntil` bounded by time, §7)
- `app/lib/monitor-conversation-api.test.mjs` (Codex's released CONV-SSE-CATCHUP-TEST-1120 version, byte for byte, §7)

`app/monitor.mjs`, the page module and every ACP module are unchanged.

## 2. What was missing

The chain:
1. Stop on the page.
2. Playback goes silent.
3. `POST /api/conv/cancel {project, jobId}`.
4. The agent turn stops.
5. No late text.
6. The next turn's reply reaches the page's final callback once.
7. Playback.

With `d5fe1dc` it broke here:

1. **Token header: Stop never reached the agent.**
   - The browser client `app/chats-conv-client.js:112` and the Line A page's legacy import (`chats-conv-page.js` `ensureLegacyImport`) send the page token as `x-vabes-page-token`.
   - The conversation routes required `x-loops-token`.
   - So send, cancel, history and the live stream from the page all answered **403**.
2. **Final reply missing from the live stream: no final callback, page stuck busy.**
   - The job executor appended `assistant.message` straight to the store, bypassing the service's emit.
   - The live stream jumped from `job.started` (N) to `job.finished` (N+2). The client store needs contiguous sequence numbers, so it stopped at N and stayed busy.
   - `job.finished` carried no text, so `handleConvEvent` never called `onAssistantFinal`.
   - Live chunks carried no job id.
3. **Duplicate deliveries (found by the independent review of the first round, §7).**
   - The browser client kept reading a replaced subscription's stream. The Line A page re-subscribes on every chats render, so after a re-render each live event, and so each final, arrived twice.
   - Concurrent writes of one conversation could share a sequence number.
   - A subscriber joining mid-write could get an event twice.

## 3. Fix

- **`monitor-conversation-api.mjs` `authorized()`:**
  - The conversation routes take the page token under `x-vabes-page-token` only when `x-loops-token` is absent.
  - The view is the request itself with only its headers replaced. Token, host, origin and fetch-site checks are unchanged.
  - A wrong `x-loops-token` is not rescued.
- **`service.mjs`:**
  - Writes of one conversation run one after another, so sequence numbers are unique and the live stream sees them in order.
  - The executor stores the reply through the service, so it is emitted live in sequence.
  - The **live** `job.finished` carries the reply `text`. The **stored** one carries only `jobId` and `messageId`, so a replay (re-render, reload, reconnect) never repeats the final.
  - The final text is decided when `job.finished` is shown. A reply write whose turn comes after a cancel is skipped, and the job ends `job.failed` / `cancelled`. A job cancelled at any point before its end is shown, including while its reply or its `job.finished` is being written, shows no final.
  - Live-only events carry the `jobId` of their job.
  - `subscribe()` gives each stored event once and in order. Live events that arrive during the replay wait for it. Queued live text of a job whose end the replay already gave is dropped. A subscriber whose replay gave a stored `job.finished` (no text) still gets the live copy that carries the final, once. A throwing subscriber does not wedge it. Nothing is delivered after unsubscribe.
- **`job-executor.mjs`:** stores the reply through the service when offered; otherwise straight to the store, as before. Returns `{ text, messageId }`.
- **`chats-conv-client.js`:** a stopped or replaced subscription aborts its stream and delivers nothing more, even if the fetch ignores the abort.

Unchanged guarantees:
- A job cancelled before its reply is written stores none, and nothing of it is shown after the cancel.
- The cancel answers are unchanged:
  - running job: `{ ok:true, pending:true }`;
  - queued job: `{ ok:true }`;
  - unknown job: `{ ok:false }`.

## 4. Fixture and results

`app/lib/acp/acp-stop-chain.test.mjs` uses:
- the real conversation routes over loopback HTTP, with the page token;
- the browser client;
- the real pilot switch and wiring;
- a real ACP session over stdio with the scripted fake agent;
- a small page harness for the page hooks. Silencing local audio before the cancel is the voice owner's module and is not tested here.

| Test | Covers |
|---|---|
| Stop chain, late chunk **during** the agent's cancel answer, next message sent right after Stop | Streaming: chunks carry the job id; the chat is busy. Stop: `{ok:true,pending:true}`; `job.failed cancelled`. The late chunk is dropped by the session (`after-cancel`) and never on the wire. No final for the stopped job. The next turn reuses the agent session, and its final reaches the callback once. Live stream equals stored history, with unique sequence numbers; the stored `job.finished` has no text. A re-render (re-subscribe after the last message row) repeats no final, and a third turn's final arrives once. A reload replays no final. No CLI fallback. |
| Stop chain, late chunk **after** the agent confirmed the cancel | The same chain. The chunk is dropped (`after-cancel-answer`). The session is marked `broken`, and the next turn gets a fresh session with the same binding (accepted pilot rule). |
| Cancel before, while and after the reply write | Never a final text. Before the write: no reply stored, `job.failed cancelled`. |
| Cancel while `job.finished` itself is written | `{ok:true,pending:true}`; no final text. |
| Subscriber joining inside the live emit of `job.finished`, after the last message row | The final once; a later re-subscribe repeats none. |
| Back-to-back sends; a send right after Stop | Unique sequence numbers; every stored event live, once, in order; one final, for the job that was not stopped. |
| Subscriber joining while a job is written, with a throwing first callback | Each stored event once and in order; the running job's live text; one final. |
| Stopped subscription whose fetch ignores the abort | Nothing delivered after unsubscribe. |
| Page token header | Token under either header: 200. Wrong token, a wrong `x-loops-token` with a right alias, no token, or a foreign origin: 403. |

Results (Node v24.20.0, 2026-11-21):
- **Baseline at `d5fe1dc`: fails** (send and cancel `403 forbidden`).
- **At `ff757d5d`: 9/9**, three consecutive runs (about 6 s each). Round 2 `62987980`: 7/7; round 1 `67674956`: 4/4.
- **Mutation pass:** each change reverted alone fails at least one test (`62987980` table below; at `ff757d5d` also: final text decided before the `job.finished` write → 8/9 "no final text after the cancel"; live final after a replayed end dropped → 8/9 "the final once").

| Mutation | Result | First failure |
|---|---|---|
| Token alias | 4/7 | `forbidden` |
| `service.mjs` → `d5fe1dc` | 2/7 | (not recorded) |
| `job-executor.mjs` → `d5fe1dc` | 4/7 | no final for the next turn |
| `chats-conv-client.js` → `d5fe1dc` | 4/7 | "each final once after a re-render" |
| Seq dedupe off | 6/7 | (not recorded) |
| Job id tag | 5/7 | (not recorded) |
| Final text stored | 5/7 | (not recorded) |
| Final after cancel | 6/7 | (not recorded) |
| No skip of a cancelled write | 6/7 | (not recorded) |
| Write chain off | 6/7 | (not recorded) |

Not load-bearing alone: removing only the outer `stopped` check in the client. The per-event check and the abort cover it.

Not exercised: the drop branch of the job-id rule in `subscribe()`. It needs a job to end before a replay read finishes.

- **Focused suites at `ff757d5d`:** 26 files, **160/160 pass**, 0 fail, 0 skip (158/158 at `62987980`). Files: `lib/acp/*`, `lib/conversation/**`, `monitor-conversation-api`, `chats-conv-client`, `monitor-host-gate-routes`, `pdf-report`, `architect-mcp-env`, `architect-mcp-read-path`, `vabes-mcp-builtin-server`.
- **Whole app suite:** see §7.

## 5. The real Line A page module (scratch check, not committed)

`ACP-STOP-LINK-1121-page-vm-check.mjs` sits next to this note. It loads, in a DOM-less VM:
- the unchanged Line A `app/chats-conv-page.js` (blob of `release/rc-aud-5-cand`);
- a client file.

It runs them against the real routes of a server checkout, with the pilot switch and the fake agent. The page has no v2 Stop hook yet, so a second client plays Stop.

| Run | Result |
|---|---|
| Fixed server, page as shipped | Boot fails: `ReferenceError: root is not defined` (page-owner gate, §6) |
| `d5fe1dc` server, `root` bound | Boot fails: `POST /api/conv/meta 403` → `import-failed` |
| `ff757d5d` server + client, `root` bound (same at `62987980`) | Meta, history and send answer 200. Chunks carry the job id. Cancel `{ok:true,pending:true}`, `job.failed cancelled`, no final after Stop, no late text. The next turn's `onAssistantFinal` ran once (`next answer`); store `busy:false`, `lastSeq:7`. After a re-render, a third turn gave `["next answer","third"]`. A reload replayed nothing. |
| `62987980` server, `d5fe1dc` client, `root` bound | After a re-render the third final arrived **twice** (`["next answer","third","third"]`): the client fix is needed |

The reviewer's own probe (unchanged page, re-render, reload) went from finals 1, 2, 3 at `67674956` to 1, 1, 1 at `62987980`.

Usage: `node ACP-STOP-LINK-1121-page-vm-check.mjs <server checkout> <client.js> <page.js> <bindRoot 0|1>`.

## 6. Composition facts and remaining gates

Order (replaces step 3 of `ACP-PILOT-1-composition-handoff.en.md` §3): merge `706f3ed`, then `165455e2`, each as its own merge commit. Read-only `git merge-tree`:
- **Line A** `release/rc-aud-5-cand` `b1e9cde`: clean, tree `1ed1a6fbf10773c03c989f678c1d2f25d096b8d1`.
- **Line B** source `665f860e`: clean, tree `11f1300872965a661d27e153386cf3a987234e4d`.
- `app/monitor.mjs` is not touched, so the Line B composed monitor recipe and its sha256 `2c9f3029…` are unchanged.
- Line B runtime files gain `app/chats-conv-client.js`. The other three files were already in the list.

Event contract for the page and voice owners:
- `job.started { jobId, clientId }`
- `assistant.delta { text, jobId }` and `provider.status { phase, label, jobId }` (live only)
- `assistant.message { text, source, fallback? }`, live in sequence
- Live `job.finished { jobId, messageId, text }`. The stored and replayed `job.finished` has no `text`.
- `job.failed { jobId, message:'cancelled' }`
- The page token is accepted under the client's header.

Remaining gates (none is server or client code):
1. **Page owner, `app/chats-conv-page.js`:**
   - The factory reads a free `root`. In the browser that is a `ReferenceError`; Line A `index.html` declares no top-level `root`. Proposed fix: pass `root` into the factory.
   - The `job.finished` handler should cancel the stream throttle, so a deferred preview cannot redraw a pending row after the final (reviewer note, unverified in a browser).
   - The pilot hooks of the composition handoff §4: routing, the Stop button bound to the captured `{project, jobId}`, the fallback line.
2. **Voice owner:**
   - wire `acp-stop-owner.mjs` / `acp-voice-submit.mjs` (`codex/voice-cpu-playback-1` `5f1408a7`) to the page's submit, Stop and final callback;
   - recognize a spoken Stop while the assistant speaks.
3. **Release owner:** Line B still lacks the v2 page path (`d48976fa`).
4. **Owner:** installed owner smoke with the switch file (composition handoff §6). Not done; no installed enablement here.

Known limits:
- A page whose own stream is down when the live `job.finished` is emitted gets the reply from history on its next boot, not as a spoken final.
- The browser client aborts the old stream before the new one is registered on the server (a re-render); an end that falls exactly in that gap is caught by the replay rule above only when the replay sees it. A stream reused across re-renders would close this fully (client change, recorded for the client owner).
- `import-legacy` writes with `appendEvent` outside the service's write chain. Only the service's own writes are ordered.

## 7. Review and whole suite

1. **Round 1, `67674956`: NO-GO.** Delegated independent reviewer (did not write the code; not a queue verdict). Confirmed the header alias is safe (raw HTTP probes, all refusals hold). Three required findings:
   - the stored final was replayed on re-subscribe or reload;
   - a final could come after Stop when the cancel landed during the reply write;
   - store sequence collisions were dropped by the new dedupe.

   Optional findings: the `from` drop rule, subscriber errors and unsubscribe during replay, the auth view. All addressed in `62987980` (§3).
2. **Round 2, `62987980`: GO** as a source-complete, offline-tested fix. Required findings 1 and 3 closed; finding 2 narrowed. Two optionals:
   - a cancel during the `job.finished` write still gave the final text;
   - a page joining exactly at the end of a turn could lose the final.

   Both fixed in `ff757d5d` with the reviewer's proposed changes.
3. **Final delta, `ff757d5d`: GO.** The reviewer reran its probes:
   - Stop during the `job.finished` write: no text.
   - Joiner with a slow store read: one final.
   - A stale re-subscribe: no final.
   - A failed write does not block later writes.
   - The unchanged Line A page: one final after a turn, a re-render and a reload.
   - A re-render at the end of a turn (2 × 36 trials): never more than one final; 2 finals lost in run 1, both at 16 ms. This is the client handoff gap in §6 (recorded on BOARD for the client owner).

   Suggested hardening, not done: `typeof how.live === 'function'` in `persist()`; the only caller passes a function.
4. **Whole app suite** under the machine slot. Every run on this branch: 1712–1714 tests, 4 skips. Before the last commit, each loaded run had failures, and the causes were addressed one by one:

| Revision | Result | Failures and what was done |
|---|---|---|
| `62987980` | 1712 / 1708 / 0 / 4 | none |
| `ff757d5d` | 1714 / 1709 / 1 / 4 | `service.test.mjs` fixed-tick wait. Fixed in `de84c450`; 0/30 alone. |
| `de84c450`, run 1 | blocked | No slot: 2.7–2.8 GB free for 45 min. |
| `de84c450`, run 2 | 1714 / 1708 / 2 / 4 | The fixed-tick SSE wait in `monitor-conversation-api.test.mjs`: 6/15 alone at `de84c450`, 2/16 before this branch. In `4f22b610` it is replaced by Codex's released time-bounded version, 0/20. Also `architect-mcp-codex-contract.test.mjs`: fake Codex MCP "connection closed"; no branch file involved; 5/5 alone. |
| `4f22b610`, run 1 | 1714 / 1709 / 1 / 4 | `project-registry.test.mjs` `createCycle` under load; no branch file involved; 8/8 alone. |
| `4f22b610`, run 2 | 1714 / 1709 / 1 / 4 | This fixture's "late chunk after the cancel answer" case timed out. Under load the 1.5 s agent script could finish before Stop. Fixed in `165455e2`: about 10 s script; the session's same-read classification accepted; 9/9 alone ×3 and 6/6 concurrent copies. |
| **`165455e2`, run 1** | 1714 / 1709 / 1 / 4 | `chats-terminal.test.mjs` "two live terminal sessions execute and isolate real commands" (real shells); no branch file involved, nothing it imports changed. |
| **`165455e2`, run 2** | **1714 / 1710 / 0 / 4** | none |

The baseline at `d5fe1dc` was 1705 / 1701 / 0 / 4. At `165455e2` that is +9 tests (this fixture), with one clean whole run. The other runs' failures were each in a different area this branch does not touch, and each passed alone.