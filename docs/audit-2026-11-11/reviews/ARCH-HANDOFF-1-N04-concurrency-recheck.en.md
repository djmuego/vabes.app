# ARCH-HANDOFF-1 — N04 Windows concurrency recheck

**Six of six isolated cases passed.** The current delivered working copy no longer allows the old slow-writer duplicate. BOARD pins `0e472374c531f21fa3b815fef377696ee8facd76`; this run establishes behavior for the files below. It does not attach a formal verdict to the Git commit because exact revision and base were not inspected on this heartbeat.

## Source and method

Reviewed `app/lib/assignment-proposals.mjs` in the `fable-ARCH-HANDOFF-1` worktree. `storeOnce` publishes one ledger entry with a create-once link; after publication `owned` validates project and payload digest against that entry before `projectRecord` creates or returns the proposal. A proposal whose projection is not yet written can be recovered only with the same request. Recovery uses the ledger's original creation time. These are proposal receipts with owner approval pending. There is no task dispatch in this unit.

The independent probe launched two separate local Node processes on Windows against the same temporary ledger and two disposable project directories. A barrier immediately before the selected real filesystem hard link kept the first process suspended until the second returned. Each case checked the final ledger and projection, digest and creation time, no projection in the other project, and unchanged synthetic status files. `findMessage` was a fixture seam. The probe suppressed temporary-file unlinking in the injected IO, so the source and workspace were untouched and the synthetic directory remains at `C:/Users/alex/AppData/Local/Temp/vabes-n04-proof-bjIBRr`.

| Case | Observed |
| --- | --- |
| First writer delayed before ledger publication, second targets another project | Second wins; first returns request-ID conflict |
| First writer delayed after publishing the ledger, second targets another project | First keeps ownership; second returns request-ID conflict |
| Changed payload arrives before the winning projection exists | Conflict; one projection |
| Identical retry arrives before the winning projection exists | Both calls return the same receipt time; only one new receipt |
| Injected filesystem failure before ledger publication | No final entry or projection; a later process creates both |
| Injected filesystem failure after ledger publication | No projection yet; a later identical call recovers it and returns the prior receipt |

`node --check` passed. Reviewed file SHA-256 values:

```text
assignment-proposals.mjs      3f031632eca4f6cf975ddeedf71afd4d54a59d0e8b66431de89aad6cc06682ef
assignment-proposals.test.mjs b898b459b8c3e037c5766fbacc7c20a8ae9a366968b22e8d71b04976b270e608
```

For integration, verify the pinned revision and base, preserve one stable ledger directory shared by all writers, require a filesystem with exclusive hard-link support, and retain owner acceptance before any task can be enqueued. The probe covers process overlap and I/O recovery; it did not exercise a power loss, provider, live chat, or queue wiring.
