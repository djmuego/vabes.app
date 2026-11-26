# Ori library avatar delivery

The library requests /mascot/art/04-ori.svg. The approved asset exists, but the baseline dispatcher returned 404 for GET and HEAD. The isolated candidate adds one explicit route to brand/agents/cartoon-team-v01/art/04-ori.svg.

## Exact handoff for the library and release owners

- Candidate .tmp/mascot-ori-delivery-1121/mascot-delivery.mjs SHA-256 5c6fc8c9921de6d57692997a07948fe868c274a790eea435dcee96d349a495c8.
- Canonical baseline app/mascot-delivery.mjs SHA-256 612c1b23e3485269bdbc79c90fa5fd9a115508ab10ba0f33dede1b0e9b12a1ff, unchanged. The candidate differs by one allowlist line.
- Approved SVG SHA-256 8f698ad8a46cb581d2cd089679026afa35c6b10473b1ba5f7def4151748a1a67, 7323 bytes.
- Run node --test .tmp/mascot-ori-delivery-1121/ori.test.mjs with Node 24. Baseline 2/4 (GET and HEAD 404), candidate 4/4, syntax check passed. GET returned exact bytes and MIME, HEAD no body, an unmapped neighboring URL remained 404, and POST remained unhandled.
- On the approved full package, check that the SVG is present with the exact case and digest. Apply the single mapped route to the package dispatcher's current preimage, retaining its existing overlays, then verify GET/HEAD and the library card on that instance. Do not replace a composed dispatcher with this isolated source copy. Installed verification is pending the package owner.

## Read-only operational snapshot

Live 7090 returned no active iterations backed by a live UI-reported process at sampling. Katusha 14 woke at 01:12:35 +08, finished fresh audits and entered scheduled waiting at 01:26:05. Katusha 19 and 20 wait, 15 remains guard-stopped. Vabes Cursor K alias 16/1002 waits. WebMoon 8 and Vabes 17/1000 still show stale iteration flags with no live process. Lane 1003 is on hold. Two slots were free with 4.7 GB RAM. The raw board returned five projects, so the Hermes report's description of the raw loopback response as scoped is not supported by this observation; its exact-project MCP checks are separate. Krokbot supplied no fresh independent cycle comparison and Grok's native Piper evidence still awaits the approved test copy. Latest Katusha 6b evidence covers mocked checks and awaits owner acceptance. The 9a audits contain no qualifying owner receipt. Live verified readiness remains 56.7%.

Coverage from the seven Codex chats and exact BOARD handoffs: Project UI waits on the approved full platform base and installation; Browser Review has parked C1B pending the architect decision; Readiness is waiting for 6b/9a acceptance receipts; Library has the Mac recipe and needs the full package; Voice has an ACP Stop fixture and waits for page/voice wiring and separate native Piper evidence; Sound has generator checks and needs integration on the selected base; Files has a reviewed adapter and waits for trusted session and access lookups. Fable ACP has scoped independent GO, with page/voice wiring and installation pending. No new agent work or live state change is implied by these handoffs.
