# Review N23 (rework) — CHAT-SOUNDS-STAGED-WIRING-1120 at f904146 (Lane-S)

Head `f9041461f693474c871720fa2ed4f1c422bedce6` on `codex/chat-sounds-1119`, base `828b673`. Short form against `CHAT-SOUNDS-STAGED-WIRING-1120-review-N23-7c91038-S.en.md`. Reviewer worktree `.worktrees\_review-B`, `git rev-parse HEAD` = f904146, Node 24.20.0. Note: the head also carries the N24/N25 commits stacked on the N23 head; only the N23 blocker is closed here.

| Blocker of review 1 | Where | Result |
|---|---|---|
| `execFileSync` in `app/lib` fixture (aud-03 spawn guard) | `app/lib/fixtures/chat-sound-staged-integration.mjs`: import removed; speech sources pinned by SHA-256 (`speechSha256`), control handoff read from `evidence/pins/chat-sound-staged-e5cd789-message-control-handoff.mjs` pinned by SHA-256 (`controlHandoffPin`), via `assertPinnedBytes` | Closed; no spawn API left in `app/lib/fixtures/*.mjs` |

## Tests (own worktree, head checked out)
- Staged probe `CHAT-SOUNDS-1120-staged-integration.probe.mjs`: exit 0, 0 failures.
- Whole app suite in the machine slot: 1621 tests, 1617 pass, 0 fail, 4 skip = 0 net-new vs control (empty list).
- Mutations (reverted, tree clean): one hex digit of the `message-playback.mjs` pin changed -> "Speech source drifted"; one digit of the control-handoff pin changed -> "Historical speech control drifted". Both caught.

## Notes (not blockers)
- The pin now relies on hashes, not on git history of the sibling checkout; the sibling worktree `codex-voice-cpu-playback-1` is still required on disk (probe is explicit-only, outside app discovery).
- Page wiring and audio acceptance remain owner-present.

VERDICT: GO at f9041461f693474c871720fa2ed4f1c422bedce6
