# Cycle status and historical links over fixture HTTP

The exact two-file monitor overlay from `LANE-STATUS-COMPOSITION-1121` passed a disposable loopback HTTP acceptance check. The fixture evaluates the pinned `buildStatus`, detail selector and GET response handlers in a VM with synthetic registries, lane state and inert dependencies. It uses the real status cache. It does not boot the monitor, read cycle logs or call providers.

- `GET /api/status` returns one card, feed row and power count per physical cycle within a project. A different project pointing to the same fixture folder still has its own row. The JSON does not expose folders.
- A conditional status read returns 304 with the existing ETag behavior.
- `GET /api/lane?n=1002` still resolves the original historical ID even though its card is folded. A missing ID returns 404. The disposable server exposes no control handler. This does not change or test production control behavior.

The fixture and prior composition suites passed 6/6. The result closes the synthetic HTTP gate for the assembled overlay. The existing release owner still needs to include the exact two files in an approved release and run the native browser handoff. No additional browser task is required.

At 14:05 Singapore time, live build `a159b5963b7d` showed no executing cycle or new launch failure. Cursor K and Katusha Help design, Telegram and voice were idle. WebMoon SEO and the other stopped or held cycles showed no new transition. Free RAM was 4.66 GiB with one open heavy slot. Coverage for UI, browser, readiness, library, voice, sound and files remains as previously recorded. Cursor and Fable release dependencies and the Hermes and Krokbot evidence are unchanged. Katusha Help readiness source and score remain unchanged, with 56.7% verified and 92.7% written. No provider-backed PB6B or owner PB9A receipt was found.
