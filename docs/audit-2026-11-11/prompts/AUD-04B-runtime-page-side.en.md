# AUD-04B — Page side of the runtime discipline: renewable token, reload policy, bars (slice 2 of AUD-04)

Priority: P1 · Block 0 · Parent: `AUD-04-runtime-restart-discipline.en.md` (read items 2, 4, 5 and 6 there) · Findings: C-02 · Depends on: the newest BASELINE line on BOARD, which must contain AUD-01 and AUD-04A (status carries `clientBuild`, `restartPending`, `runtime.nodeOutdated`; the route `GET /api/session/token` exists) · Runs in parallel with AUD-03 · Global rules: `00-README.en.md`

## Goal

A restart of the board no longer reloads the page or breaks its calls, and the page tells the owner when a new interface version is available, when a restart is pending and when the runtime is outdated.

## Scope

1. **Renewable token without touching call sites.** The page token is injected at serve time (`__TOKEN__`) into a constant of the main inline script. Declare it with `let` at the same place and under the same name, so that every existing read sees a renewed value. Search for code that copies the token into another constant at load time; list what you find and make it read at call time (`app/owl-chat.js` already does). List every place where the token travels outside the request header (query string, EventSource, WebSocket): cover it or report it.
2. **Renewal on 403** (item 4, page part). One wrapper around `fetch` for same-origin requests to `/api/` that carry the token header: on HTTP 403 call `GET /api/session/token` once (single flight: concurrent failures share one renewal), store the new token, repeat the original request once with the new header. It never loops and never repeats a request whose body cannot be replayed. Source: new module `app/lib/page-session-token.mjs` with a pure factory (`fetchFn`, `getToken`, `setToken`, `renewUrl` injected) and tests on a fake `fetch`.
3. **Reload policy** (item 5). Pure function `decideReload({ startedChanged, buildChanged, busy, draft, terminalFocus, idleMs })` in new `app/lib/page-reload-policy.mjs` with a table test. Replace the unconditional reload in `tick()` (`D.started!==window.__SV.s` → `location.reload()`) and the same rule in the recovery path (`readVabesRecoveryStatus` branch): `started` changed and `clientBuild` equal → silent re-sync (status again, terminals re-attached or a line «сессия завершена перезапуском», chat events resubscribed); `clientBuild` changed → the bar of item 4, and an automatic reload only when no answer is in flight, no compose box has text, no terminal has focus and the last key press is older than 60 s.
4. **One slim bar** with three uses, built from existing bar or toast styles and existing colour tokens: «Доступна новая версия интерфейса — Обновить»; restart pending with the countdown from `restartPending`; runtime outdated (`runtime.nodeOutdated`). Russian and English through the existing pair helpers.
5. **Embedding.** The two new modules go into the page through one small generator of their own with its own markers (the pattern of `tools/build-planning-owl-request.mjs`, with a function replacer). The wrapper must be installed before the first `fetch` of the main script. Everything else in `app/index.html` is changed by exact replacement with an asserted match count. Do not run `tools/build-project-plan-launch.mjs` or `tools/build-chats-hub.mjs`. If `tick()` or the recovery code sits inside one of those two bundles, patch the source module and the embedded copy identically and say so in the report.

## Out of scope

Server code (`app/monitor.mjs` and the launch scripts belong to AUD-04A and AUD-03); the conversation service; a new terminal re-attach protocol (if re-attach is impossible with the present API, show the notice line and report it); visual redesign.

## Mode

IMPLEMENT in a worktree: `git worktree add .worktrees\cursor-AUD-04B -b cursor/AUD-04B <newest baseline branch from BOARD>`. Sign BOARD lines as `Cursor-B`.

## Files

`app/index.html`, `app/lib/page-session-token.mjs` and its test (new), `app/lib/page-reload-policy.mjs` and its test (new), `tools/build-page-runtime-helpers.mjs` (new), `app/owl-chat.js` only if step 1 finds a copied token there.

## Tests

The renewal helper renews once on 403, repeats the request once, shares one renewal between concurrent failures and does not loop when the renewed token is refused too; `decideReload` with the table of cases; `app/lib/index-main-script-parse.test.mjs`; the whole app suite against the control list of the current baseline.

## Acceptance (PASS)

Tests pass. `git diff -U0 <base> -- app/index.html` shows only: the `let` declaration, the generated block, the replacements in `tick()` and in the recovery path, the bar markup and styles. Owner-present after apply: a restart through the script during an open chat does not reload the page; the next request succeeds without «Нет связи с табло»; the terminal re-attaches or shows the notice; after a change of a page file the bar «Доступна новая версия интерфейса» appears and the page does not reload while a draft is in the compose box.

## Stop conditions

The token travels through a channel the wrapper cannot cover; `tick()` or the recovery code is not where the parent task describes it; the silent re-sync would need a server change.
