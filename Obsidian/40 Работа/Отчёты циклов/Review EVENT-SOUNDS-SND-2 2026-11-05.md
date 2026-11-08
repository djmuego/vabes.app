VERDICT: GO cursor/EVENT-SOUNDS-SND-2 9b982a75cc205e3f17e80b40976fe8bb3b13662a

# Review EVENT-SOUNDS-SND-2 (2026-11-05, lane S, Sonnet)

- Scope: diff loops-main...9b982a7 = 6 new files in app/lib (sound-events, sound-mute-policy, sound-class-catalog + tests), 671 lines, pure modules, no wiring.
- 04:24 SND-2-FIX decision honoured: `nextMorningEightMs` uses strict `>`; a mute started exactly at 08:00 expires at once, with 07:59/08:00/08:01 tests.
- `npm test` in exact-sha worktree: 122/122 pass; sound-* focused 25/25.
- Mutations: (a) `>` -> `>=` in nextMorningEightMs: boundary test FAILS (caught); (b) pickCatalogIndex -> constant 0: "spreads variants" FAILS (caught). Both reverted, worktree clean.
- Non-SEC: no network, no secrets, no process control, no file writes.

## Notes (non-blocking)
1. `deliberate mutation: wrong max duration...` in sound-class-catalog.test.mjs is tautological (compares a local copy to the real constant); it guards only done<wrong. Harmless; replace with a real assertion when the click pack lands.
2. widget/sounds/clicks/*.wav do not exist yet; the catalog is gated by `isCatalogEntryReady` (existsSync) so playback must call it before use. Wiring slice must enforce that.
3. Timed mutes (1h / until morning) also silence `you`/`alarm`; matches "mute all" semantic in spec, only `important_only` keeps them. Confirm with owner at GO+VISUAL.
4. Not verified: runtime, audio, widget, UI.
