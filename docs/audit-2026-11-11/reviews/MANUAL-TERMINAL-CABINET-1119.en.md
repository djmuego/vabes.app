# Targeted review of the manual terminal and cabinet candidates

2026-11-19. Read-only review of the candidate sources and local fixtures. No integration or live acceptance.

## Embedded terminal — review blocker

Reviewed implementation `41afbc8`, with evidence commit `123b10e`, in `cursor/terminal-embedded-start`.

`startLane`, direct restart, and RESTART flag handling now pass ordinary launches through `terminalCycleLaunch`. That helper requests piped stdout and stderr. Only the explicit terminal-start entry supplies a callback that captures those pipes. Ordinary dashboard and grouped launches have no consumer. `unref()` does not drain a stream. A busy process can remain blocked writing stdout before later cycle output or exit. The previous ordinary launch used ignored streams and was detached.

Evidence: the existing launch/feed tests on this head pass 14/14. A Windows Node fixture spawned using the helper's launch options wrote 4 MiB to stdout. It could not finish while the pipe was unread. Resuming both streams allowed it to exit successfully. This demonstrates the missing case without touching an actual cycle or provider.

Required rework: give normal launches a hidden output sink that always consumes data without unbounded buffering, or use a hidden detached route with persistent logs and an attach-only terminal view. Preserve worker lifetime and existing STOP/HOLD behavior. Add a regression that drives the normal dashboard entry without an explicit terminal callback, writes enough on both streams, and reaches completion. Check that hiding Vabes and reopening a tab do not duplicate or stop a running cycle. Test normal and grouped input with fixtures before owner acceptance.

## Cabinet — keep the UI overview review separate from runtime

Overview commit `a7b2a6f`; runtime candidate `6046172b377cb477ad206d296867fd11e10fda07`; report commit `04c85eb`. The report cites 17/17 focused tests. Runtime depends on the pending licence projection and needs reconciliation with the current monitor. This review did not rerun the cabinet tests.

The runtime commit touches `app/monitor.mjs`, account auth and several integration files beyond the isolated overview scope. `app/lib/account-auth.mjs` still enables local email/password auth and `app/account/index.html` still shows the signed-out password form. That is incompatible with making this candidate the WebMoon-first account route. Review the mock overview as a page-only change. Hold runtime integration until the real projection and primary monitor are reconciled and the default signed-out UI and auth endpoints follow the existing AUD-24 requirements. Preserve legacy data and use test identities only.

## Attachments coordination

Owner approved proceeding after diagnosis. The shared `app/index.html` is currently claimed for model-selection rework. Build and verify non-overlapping attachment helpers in isolation. Route the composer integration through the current owner of the file or take the exact claim after it is released. No live apply follows from approval to implement.

## Follow-up — verified candidates and live acceptance

- Terminal `2617706`: independent Windows rerun 46/46. The ordinary launch regression exceeds the pipe buffer on stdout and stderr for two fixture processes and both exit. Owner group launch and window visibility remain to be checked in an owner-present run.
- Cabinet `1ec33a6`: independent page overview rerun 12/12, covering the owner without a key and the ordinary activation-key path with mocked data. The exact page-only delta is the review scope. Live WebMoon entitlement and the account runtime remain separate.
- Attachments `de92a27` plus the current shared `index.html` and `monitor.mjs`: owner accepted live PNG delivery and full-screen opening. Independent focused rerun 43/44. All six inline scripts in current `index.html` parse directly. Running the integration generator on that already wired page duplicates `CHATS_CAPTURE_WORKSPACE` and produces invalid JavaScript. Keep the live acceptance and correct the generator before reuse.

## Terminal follow-up — lifetime regression

Verdict `NO-GO` for `261770648028eea9ba93027bc9dd890bd0aa7a0b`. Focused candidate tests passed 46/46 and cover bounded drains while the parent is alive. An independent Windows fixture started disposable Node workers hidden under three launch configurations. Each worker recorded its PID before the parent exited and attempted a write to stdout 1.5 seconds after starting. Attached/piped, matching the candidate options, yielded no post-write marker and the child was gone. Detached/piped yielded `EPIPE`. Detached/ignored, matching the pre-change ordinary launch properties, completed the write. This verifies a process/pipe lifetime risk and does not claim an observed live cycle failure. The next candidate must preserve lifetime and terminal reattachment across monitor exit, with independently durable output or supervision.
