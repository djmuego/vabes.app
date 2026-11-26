# Review N24 — CHAT-EVENT-SOUND-ADAPTER-1120 at e9a826c (Lane-S)

Head `e9a826c26afa854def13715dff8e92c02fc5a9e5` on `codex/chat-sounds-1119`, base `7c910388f3e7d5d901db8e96c3ddda7588600f40`. Worktree `.worktrees\_review-B`, `git rev-parse HEAD` = e9a826c, Node 24.20.0.

| Scope item | file:line | Result |
|---|---|---|
| Page-scoped mount, single instance per document (Symbol key), required callbacks validated | `app/lib/chat-event-sound-adapter.mjs` mountChatEventSounds | OK |
| Source progress consumed before ownership/visibility/mute/speech gates (no delayed replay) | observeStatus: `source.observe` first | OK, test 6 |
| Suppression: speech preparing/playing, hidden, bfcache-suspended, muted, volume 0, native audio owner, ineligible event | observeStatus, onSpeech, pagehide/pageshow | OK, tests 3 and 6 |
| Async policy result drained, never queued | observeStatus `asynchronous-policy` | OK |
| Dispose removes all 6 listeners and the mount key; non-persisted pagehide disposes | dispose, pagehide | OK |
| Fixture made injectable (page/sink/listener) for the composed probe | `app/lib/fixtures/chat-sound-staged-integration.mjs` | OK |

## Tests (own worktree, head checked out)
- `chat-event-sound-adapter.test.mjs`: 10/10.
- Probe `CHAT-SOUNDS-1120-composed-adapter.probe.mjs`: exit 0, 0 fail.
- Whole app suite (machine slot): 1618 tests, 1613 pass, 1 fail, 4 skip. The single failure is `main-thread spawn guard allowlist is explicit` — the `execFileSync` in the staged fixture inherited from the N23 base `7c91038` (blocker of review N23-7c91038). It is not in N24 code and is closed at `f9041461` (N23 rework, GO), whose whole suite is 0 fail; that head also carries these adapter files, with later commits on top.
- Mutations (reverted, tree clean): dropped `speechBusy` gate -> tests 3 and 6 fail; dropped the eligibility gate -> test 6 fails. Both caught.

## Notes (not blockers)
- This sha alone is not mergeable: it carries the inherited aud-03 failure. Integrate from `f9041461` or later, never from e9a826c.
- The adapter was revised after this sha (10 lines + 40 test lines by the next commits); those belong to N25 and later reviews.
- Page wiring and audio acceptance remain owner-present.

VERDICT: GO at e9a826c26afa854def13715dff8e92c02fc5a9e5 (scope of N24; the one suite failure is the inherited N23 blocker, closed at f9041461)
