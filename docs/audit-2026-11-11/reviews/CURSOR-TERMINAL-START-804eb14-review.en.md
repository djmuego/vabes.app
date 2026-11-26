# CURSOR-TERMINAL-START — independent Windows follow-up

Reviewed the source in the isolated worktree named by BOARD for READY `804eb1489284237db5111c676adad65a48b38111`. No live Vabes or owner cycle was used for the checks.

| Check | Evidence |
| --- | --- |
| Focused regression suite | `terminal-cycle-launch`, `terminal-cycle-feed`, `chats-terminal`, `chats-terminal-ui`: 46/46 passed. Node PTY printed two `AttachConsole failed` diagnostics and neither failed an assertion. |
| Ordinary worker lifetime | A disposable worker launched with the actual ordinary-path options wrote a startup marker, its parent exited, and it then wrote the later marker. The original parent-lifetime blocker is closed for that path. |
| Early launcher failure | A disposable launcher wrote a diagnostic to stderr, exited 39 before creating logs, and left the Vabes terminal feed empty. `startLane` had already returned «запущен». The monitor cleared only its pending-launch marker. |

The ordinary path in `app/monitor.mjs:672`–`675` uses `detached: true` with `stdio: 'ignore'`. At `:688`–`:694` both `error` and `exit` only clear the pending state. A failure before the worker opens its own durable log has no terminal diagnostic. Reproduction used the real `startLane` and feed code with a substituted test child, captured the exit code separately, and checked the absence of the stderr marker in the embedded feed. This occurs with an ordinary start and is distinct from the explicit terminal callback path, which still captures streams.

Keep the detached lifetime. Provide a durable startup diagnostic or a bounded launcher log that the terminal can follow, and record a meaningful failed launch if startup aborts before the worker log exists. Add an ordinary-start regression for a nonzero pre-log exit and keep the independent parent-exit fixture green. The owner's live window-count check remains separate.

**VERDICT: NO-GO for merge**. The worker-lifetime regression is fixed, but failed ordinary startup does not report its diagnostic.
