# W91-LIVE-VOLUME review — 1cabcbab

- Reviewed: 2026-11-01 16:30:54+07:00 (09:30 UTC)
- Candidate: `cursor/W91-LIVE-VOLUME`, verified worktree HEAD `1cabcbab77c3bbb7967382faa936a294ef47d4d1`.
- Verdict: NO-GO for production-listener acceptance at this SHA. The helper logic is source-ready, but the production call-site is not covered by the candidate's tests and the candidate does not update the embedded app bundle. Runtime remains unverified.

## Evidence

- `git rev-parse HEAD` in `.worktrees/cursor-W91-LIVE-VOLUME` resolves to `1cabcbab77c3bbb7967382faa936a294ef47d4d1`; worktree is clean.
- `node --test app/lib/live-speech-volume.test.mjs` passes 9/9. The new assertions call `applyChatLiveVolumeFromDetail` directly and check the poll predicate; they do not dispatch `vabes-audio-setting` through the production document listener.
- Candidate diff changes `app/owl-chat.js`, `app/owl-dashboard.js`, `app/live-speech-volume-runtime.js` and its generator, but not `app/index.html`. The `app/owl-*.js` modules are source files; the page's bundled script is the served source in this architecture. No evidence from this branch shows the candidate helper and updated dashboard/chat listeners bundled together.
- Existing root `app/index.html` contains volume wiring from a distinct root-integration revision; that does not establish that this branch's READY change is integrated or prove live runtime behavior.

## Bounded next task for K

After safely releasing the current claim and checking the exact shared-file owner, make one W91 acceptance slice: add a focused harness that dispatches the real `vabes-audio-setting` event through the production listener and verifies the same player follows 0.8→0.2→0, zero silences without resynthesis, and an active draft survives a status poll. Regenerate/embed the owned runtime bundle from these exact source modules and assert bundle/source parity. Submit a newer READY SHA. Do not claim browser mid-utterance or native behavior without separate host evidence; no provider call, runtime restart, or deploy.
