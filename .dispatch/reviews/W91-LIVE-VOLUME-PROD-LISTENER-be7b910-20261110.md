# W91-LIVE-VOLUME-PROD-LISTENER — review

Reviewed: 2026-11-10 17:30 +07:00 (10:30 UTC)

## Candidate

- Task: `W91-LIVE-VOLUME-PROD-LISTENER` (`W91-LIVE-VOLUME`)
- Branch: `cursor/W91-LIVE-VOLUME`
- Verified worktree: `D:\project\vabes.app\.worktrees\cursor-W91-LIVE-VOLUME`
- READY SHA and clean branch HEAD: `be7b9108f3ee7bb4a942021c40f4402d0bae1694`
- Verdict: **NO-GO**, source-only. Runtime behavior remains unverified.

## Finding

The candidate updates `app/live-speech-volume-runtime.js` with `applyLiveVolumeFromEvent` and `bindVabesAudioSettingListener`, and changes the standalone `app/owl-chat.js` source to delegate to that new runtime API. The embedded runtime in `app/index.html` is not updated by this candidate: its `VabesLiveSpeechVolume` object at lines 1929–1934 exports only `clampUnitVolume`, `resolveLiveVolumeFromEvent`, `applyLiveSpeechVolume`, and `shouldSilenceLiveSpeech`. The embedded owl-chat copy at lines 2095–2097 still uses its prior direct handler over those four helpers. That old inline handler does not exit; it is simply not the new handler changed by this candidate. The candidate therefore does not demonstrate that its source/runtime changes are synchronized into the application HTML.

The new parity test verifies exports in the generated standalone runtime and checks for handler text in `owl-chat.js` (lines 33–45); it does not compare or exercise the handler embedded in `app/index.html`. The existing inline handler may still update the same player through its older direct code, but the changed production source is not proven to be what the application loads. This is an integration/parity gap, distinct from the earlier helper-only review at `1cabcbab77c3bbb7967382faa936a294ef47d4d1`.

## Evidence and checks

- Exact READY SHA matches clean isolated worktree HEAD; no working-tree changes after review.
- `git diff --check 1cabcbab77c3bbb7967382faa936a294ef47d4d1..be7b9108f3ee7bb4a942021c40f4402d0bae1694` passed.
- `node --test app/lib/live-speech-volume.test.mjs`: 11/11 passed.
- READY reports 90/90 focused checks; that full bundle was not rerun in this review.
- Static source comparison confirms the embedded runtime export list is stale; no browser, renderer, audio, provider, or running-process test was performed.

## Next bounded task for K

After exact claims on `app/index.html` and the live-volume embed/generation path are clear, synchronize the generated inline runtime and owl-chat handler with the updated production sources. Add a regression that compares the required exports and handler implementation in `app/index.html` with the generated sources, then exercises the embedded handler with a fake same-player `0.8 → 0.2 → 0` event sequence; assert no synthesis/replay and immediate zero mute. Preserve unrelated shell markers and stop at a clean full-SHA READY. Source-only; no runtime, provider, restart, deploy, or main actions.
