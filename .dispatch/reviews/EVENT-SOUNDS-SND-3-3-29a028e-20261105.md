# EVENT-SOUNDS-SND-3-3 review

- Reviewed: 2026-11-05 08:03:46 Asia/Bangkok (2026-11-05 01:03:46 UTC)
- READY SHA / worktree HEAD: `29a028ecbe46cefe0ee96892dd6d06874d17df68`
- Verdict: **NO-GO** for this exact source candidate.
- Scope: read-only review of the new two-file commit. Worktree was clean; `git diff --check HEAD^ HEAD` produced no findings. READY-reported 4/4 hook tests and 22/22 focused sound-stack checks were not rerun. No runtime, provider, or restart checks.

## Blocking findings

1. **The Claude HTTP snippet cannot send the body this builder claims.** The builder returns a handler object with a `body` property containing only `eventType/source/project`. The official [Claude Code Hooks reference](https://code.claude.com/docs/en/hooks) documents HTTP handler fields as `url`, `headers`, `allowedEnvVars`, and `onFailure`; Claude Code sends the hook's full JSON input as the POST body. The unsupported `body` property is ignored. Notification input includes `message` and `title`; Stop input includes `last_assistant_message`; StopFailure input can include `error_details` and `last_assistant_message`. The strict Vabes notify parser accepts only `eventType/source/project`, so the generated Claude hook both violates the identifier-only boundary and is rejected by `/api/notify` due to extra/missing fields. READY's 4/4 tests validate only the returned object and do not exercise Claude's HTTP-hook transport contract.
2. **The generated endpoint is not constrained to loopback.** Both builders accept arbitrary `baseUrl`; the Codex curl command interpolates it inside a double-quoted shell argument without escaping. A copied snippet can target a remote host with the substituted notify token or allow shell injection.

## Bounded next task for K

After this review, implement one source-only SND-3-3 correction on the exact current branch after checking claims:

- Use a Claude `type: "command"` wrapper that reads the full event from stdin locally, discards it without logging, maps only `Notification.permission_prompt/idle_prompt`, `Stop`, and `StopFailure` to fixed event IDs, then sends exactly `{eventType, source, project}` to the existing notify endpoint. Do not forward event text or metadata. Generate complete per-event registration snippets; keep the existing pure `/api/notify` route contract.
- Fix the Codex snippet to use a fixed or strictly validated loopback URL and shell-safe argument handling. Reject remote schemes/hosts and injection-shaped values.
- Add focused offline regressions with fixture event payloads containing `message`, `last_assistant_message`, and `error_details`; assert the outgoing body has exactly the three allowed keys and that remote URL/shell-injection inputs are rejected. Keep provider calls, route/runtime wiring, and restart out of scope.

This is a source-only handoff. The POST route remains subject to the ENGINE-INTEGRATION gate; this review does not claim runtime availability.
## Routing correction (2026-11-05 08:07:33 Asia/Bangkok)

BOARD now records K's active `EVENT-SOUNDS-SND-3-3-FIX-r2` claim on these same source files. Preserve that active writer; do not duplicate or interrupt it. Review its work only after a newer READY SHA is posted. After that claim is released, follow the current absolute manifest: KA-2-FIX after exact file-claim check; keep SND-2 after SND-1 and manifest prerequisites.