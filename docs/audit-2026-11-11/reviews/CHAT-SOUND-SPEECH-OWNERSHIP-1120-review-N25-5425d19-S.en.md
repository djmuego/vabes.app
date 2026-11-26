# Review N25 — CHAT-SOUND-SPEECH-OWNERSHIP-1120 at 5425d19 (Lane-S)

Head `5425d197f21c49f2390a5379a2952e60047288f0` on `codex/chat-sounds-1119`, base `e9a826c26afa854def13715dff8e92c02fc5a9e5` (N24 GO). Worktree `.worktrees\_review-B`, `git rev-parse HEAD` = 5425d19, Node 24.20.0.

| Scope item | file:line | Result |
|---|---|---|
| Current owner getter is authoritative on every speech callback; stale idle/error cannot release current playing, stale preparing cannot mute an idle owner | `app/lib/chat-event-sound-adapter.mjs` onSpeech | OK |
| Getter throws or returns empty -> quiet (`playing`); no getter -> callback payload kept | onSpeech | OK |
| Mount/restore reads the getter once through the same path | refreshSpeechState -> onSpeech() | OK |
| Fixture accepts an injectable getter; staged fixture reads live `CHAT_MESSAGE_AUDIO.playback` and a `navV2` switch | `app/lib/fixtures/*` | OK |
| Evidence/probe against pinned page hash (refuses a different page) | `docs/.../CHAT-SOUNDS-1120-speech-ownership.probe.mjs` | OK |

## Tests (own worktree, head checked out)
- `chat-event-sound-adapter.test.mjs`: 13/13.
- Probe `CHAT-SOUNDS-1120-speech-ownership.probe.mjs`: 7/7, exit 0.
- Whole app suite (machine slot): 1621 tests, 1616 pass, 1 fail, 4 skip. The single failure is `main-thread spawn guard allowlist is explicit` — `execFileSync` in `chat-sound-staged-integration.mjs`, inherited from N23 base `7c91038`, closed by `f9041461` (N23 rework, GO, whole suite 0 fail), which contains 5425d19 as an ancestor. Not in N25 code.
- Mutations (reverted, tree clean): adapter reset to e9a826c -> both new stale-owner tests fail; getter-throw fallback `idle` -> getter-failure test fails; ignoring the getter (`playback = event`) -> 5 tests fail. All caught.

## Notes (not blockers)
- This sha alone is not mergeable (inherited aud-03 failure); integrate from `f9041461` or later.
- Page wiring (publisher, mount, `onPlayback`) and audio acceptance remain owner-present; the original page still has no publisher.

VERDICT: GO at 5425d197f21c49f2390a5379a2952e60047288f0 (scope of N25; the one suite failure is the inherited N23 blocker, closed at f9041461)
