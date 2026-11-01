# Hermes Agent integration — bounded spec (owner request 2026-11-01)

Owner: "Add Hermes to the carousel near the owl, add an integration to the interface, I have Hermes too — let it take part in the loops."
Status: site carousel DONE (site-v2, chip "Hermes Agent"). Loop lane H prepared, STOPPED. App integration below = TODO for Cursor (implementation) after Codex review of this spec.

## Facts (checked 2026-11-01, https://hermes-agent.nousresearch.com/docs/user-guide/cli)
- Non-interactive run: `hermes chat -q "<text>"` or `hermes chat --query-file <path>` (`-` = stdin). Model/provider: `--model`, `--provider`; defaults in `~/.hermes/config.yaml`.
- Auto-approve flag `--yolo` exists — NOT used. Using it is an owner ACCESS decision (G03 detector must flag it like other bypass flags).
- Sessions: `~/.hermes/state.db` (SQLite: metadata, messages). Exit codes: 1 resume-miss, 2 unsupported gateway option, 3 orphaned queued query.
- Windows: native and WSL2 guides exist; verify `where hermes` on the owner machine before enabling.

## Prepared (this commit)
- `tools/hermes-loop/` — copy of the lane runner with two changes: prompt file `lane-h-prompt.md`; no `-m` prefix when `modelArgsPrefix:false` (Hermes uses its own config). `STOP` present → the lane does not start until the owner starts it.
- Role: research / documentation / public-site QA. No source edits (owner routing: Cursor implements, Codex plans/reviews).

## TODO for Cursor (implementation, owner files rules apply — app/monitor.mjs and app/index.html are chief-architect/lane D files: deliver as new modules + INTEGRATION REQUEST)
1. `app/lib/connectors/hermes.mjs`: detect (`hermes --version` with 5 s timeout, no network), report {installed, version, configPath exists (not contents), sessions db exists}. Never read config values or keys.
2. Provider matrix entry "Hermes Agent" in the connector-readiness view (P0-03): installed / signed-in unknown / can stop (STOP file) / limit evidence (from iteration log text only) / session history (count rows in state.db read-only, opt-in).
3. Board registration: lane record {project:"Vabes", lane:"Hermes H", role:"исследования и QA", vendor:"hermes", dir:"D:\\project\\vabes.app\\tools\\hermes-loop", letter:"H"} through the project registry API, created STOPPED; saving ≠ starting.
4. Token/usage: none in v1 ("нет данных"), no invented numbers.
5. G03: add `--yolo` to the bypass-flag list for Hermes commands.
Acceptance: `node --test` green; board shows Hermes H stopped; start/stop/HOLD work like other lanes; G03 flags a config with `--yolo`; no secrets in logs.

## Owner decisions
- ACCESS: allow `--yolo` for lane H? (default: no).
- MONEY: which Hermes provider/model the lane may use and its daily cap (default 12 iterations/day).
