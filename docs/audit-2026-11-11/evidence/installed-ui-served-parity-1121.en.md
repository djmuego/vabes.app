# Installed Vabes project-page parity, 21 November 2026

At 09:19 Singapore time, the installed monitor returned 7.3.2 / `a159b5963b7d` before and after a successful `GET /`. The on-disk page matched the nominated `ccd1cb9f…` SHA-256. The served page matched four complete source ranges byte for byte: menu preferences, legacy and current project routes, the project navigation tabs, and the project Test handler. Only section hashes were retained. The existing independent VM suite passed its five checks again against the same source.

Reproduce from the repository root with `node .tmp/installed-ui-served-parity-1121/check.mjs`. The receipt is `.tmp/installed-ui-served-parity-1121/receipt.json`. The browser reads the build from `/api/status`. A separate `GET /api/client-build` returned 404 and should be dropped from the reviewer checklist. The new verifier made three loopback GET requests and no writes. VM Test responses were synthetic. Fresh native Edge interaction remains distinct work.

## Reviewer handoff

The browser reviewer can resume `INSTALLED-UI-INDEPENDENT-a159b596-1121` when a machine slot is available. Pin the build with the verifier above, then use one clean Edge profile and a synthetic project to exercise the default and explicit opt-out for horizontal navigation, open the existing legacy route, and verify Back restores the exact project, module and filter. Intercept the project Test request in the synthetic fixture. Record build, size, focus and route. Keep the ACP switch and real cycles untouched.

## Coverage checked

| Vabes chat | Confirmed handoff or remaining dependency |
|---|---|
| Project pages | Cross-provider scope candidate `139ff1b8`: Edge acceptance and reversible integration delta exist. Release owner still needs to compose it. |
| Browser review | Served-pin gap is closed by this receipt. Native interaction remains with the independent reviewer. |
| Readiness | Slice titles and document links have a six-case isolated browser receipt. The composed project page remains the integration target. |
| Library | Catalog retry and Ori fallback are independent tested proposals. Compose the chosen candidates before full Windows and Mac package acceptance. |
| Voice | Piper Stop fixture and a page-final hunk exist. Chat 1 needs the exact ACP page/server composition before native audio acceptance. |
| Sounds | The selected horizontal package was rehashed and the fixture passed. Native playback is unverified. |
| Files | `12136def` is ready for composition. The exact served page and authorized fixture still need integrated attachment acceptance. |

Cursor had waiting processes and zero current iterations in the live sample. The latest Fable bindings follow-up is source-ready, and the installed status still has no ACP pilot. Hermes's previous scoped MCP allow/deny proof is useful historical evidence. The post-reinstall gateway check has no confirmed endpoint. The local Vabes MCP server remains running. The latest Grok evidence file has no fresh native playback or cycle verdict. The full dashboard registry and the scoped MCP tool's visibility are different interfaces.

Katusha Help remains at 56.7% verified in live status. The new extracted catalog, synthetic Telegram revocation, route and voice UI evidence is local or isolated. It does not supply an accepted site/provider check that changes the verified score.
