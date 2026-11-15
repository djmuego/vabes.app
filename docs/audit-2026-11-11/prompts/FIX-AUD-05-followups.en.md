# FIX-AUD-05 — the two follow-ups of the AUD-05 review

Priority: P1 · Executor: chat 2 (`Cursor-B`, implementer of AUD-05) · Reviewer: another chat, by `REVIEWER.en.md` · Source: `..\reviews\AUD-05-review-2.en.md`, FIX 1 and FIX 2 · Parent task: `AUD-05-request-checks-architect-authority.en.md`, section A · Global rules: `00-README.en.md`

## Base and branch

`cursor/AUD-05` at `ff8976100ec1bb81c3879d4d173e62aa750765bc` has its GO and is being integrated right now. **Do not add a commit to that branch.** Work on a new branch that starts at that commit, inside the existing worktree (no new worktree): `git -C D:\project\vabes.app\.worktrees\cursor-AUD-05 switch -c cursor/AUD-05-FIX`. The base in your READY line is `ff8976100ec1bb81c3879d4d173e62aa750765bc`. Control list: `D:\project\vabes.app\.tmp\audit\probe-app-2153-fail.txt`.

## Scope

1. **Host tests on the real handler (FIX 1).** Tests that send a request through the server's request handler, the way the existing API tests of the project do it (no live board, an injected or throw-away server). For `/`, `/api/status` and one token route: `Host: evil.example:<port>`, a missing Host and a wrong port are answered 403 before any body is produced; `127.0.0.1:<port>`, `localhost:<port>` and `[::1]:<port>` pass. The test names contain the route.
2. **One request check for the MCP API, the library and the stack library (FIX 2).** These three still carry their own `LOCAL_ORIGIN_RX` check in front of `chatRequestAuthorized`. Replace it with `authorizeLocalRequest`, as in the other modules. Rule for this item: **no route changes who may call it.** For every route of the three modules write one row into the report: method and path → may be called from a Luna read-only origin on the base (yes or no) → the same after your change. Give `allowReadOnlyCors` only to a route that answered those origins on the base. If the base refused all of them, the Luna allowance is not added anywhere here, and the row says so.
3. **Evidence.** `docs/audit-2026-11-11/evidence/AUD-05-request-matrix.en.md`: the table of item 2 and, for `/`, `/api/status` and the token route, which Host, Origin, `Sec-Fetch-Site` and token each accepts.

## Out of scope

Architect modes, process hygiene, the registry rule; `app/index.html`; any new behaviour; the owner-present probe of AUD-05 (it belongs to the apply of `rc-aud-2`).

## Tests

- Item 1 as written.
- Item 2, per module: valid Host with token → the answer of the base; foreign Host → 403; foreign Origin → 403; a Luna origin → the answer of the base (assert equality with a fixture recorded from the base behaviour, not a new expectation).
- Whole app suite on Node 24: no failing test outside the control list.

## Acceptance (PASS)

Tests pass; the matrix exists; `git diff --name-only ff89761 HEAD` shows the three modules, tests and the evidence file only. `READY FIX-AUD-05 cursor/AUD-05-FIX <sha> reviewer: cross-review. Base ff8976100ec1bb81c3879d4d173e62aa750765bc`.

## Stop conditions

A route would become wider or narrower for a legitimate caller (the page, the widget, the companion, the launch scripts, the Vabes MCP tool, Luna): stop and report the route with the evidence.
