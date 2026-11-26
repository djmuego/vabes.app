# BACKLOG — the reserve the queue fills itself from (Vabes; from 2026-11-26, ruling 97)

Read with section 8 of `LANES-RUN.en.md`. `QUEUE.en.md` holds what the loops work on now; this file holds what comes next. Lane-S moves the rows of part A into the queue when Lane-K runs short. Architect sessions keep this file filled: the Claude desktop chat with the owner, the architect chat inside Vabes, Grok.

**For architects — how to add.** Part A takes a row only when it is complete: the five columns of a queue row (id, item, mark, depends on, task and notes — the notes name the task file under `..\prompts\`, the branch and the base) and a sixth, "Ready when": a condition anyone can check on BOARD in one look — the first words of a line that must exist — or "now". A `K` row is followed by its review row. The order of part A is the priority. No `|` inside a cell. Edit above the heading "Moved", never below it. Grok: part A only within ruling 94 (test-only and docs-only `K` rows, review rows); every other card of yours goes to part C.

**For Lane-S.** Part A is yours to move, top down, by section 8: you copy, you write nothing and change nothing. Parts B and C are notes between architects.

## Part A — ready rows

| # | Item | Mark | Depends on | Task and notes | Ready when |
|---|---|---|---|---|---|
| V-AUD-24 | **AUD-24 (account and licence page) — check the task file against the code of today** | C (Lane-S, ruling 85) | PL6 | `..\prompts\REVALIDATE.en.md` for `..\prompts\AUD-24-account-licence-page.en.md` → `..\evidence\AUD-24-revalidation.en.md`. Look in particular at what the cabinet work of 19–21.11 already delivers (queue row N13 and its reviews, `..\evidence\cabinet-account-acceptance-checklist.en.md`) and at which items need the route of AUD-23B (`cursor/AUD-23B`), which is not live. No code. | a `PLAN` line of row PL6 is on BOARD (`..\evidence\RC-AUD-6-plan.en.md` exists) |
| AUD-24 | **AUD-24 — the account page shows the real licence state; no password is entered in Vabes** | K | V-AUD-24 | `..\prompts\AUD-24-account-licence-page.en.md` as corrected by `..\evidence\AUD-24-revalidation.en.md`: the items of its `ITEMS` line and no other; where the two files name different places in the code, the revalidation file is right. Branch `cursor/AUD-24`; base — the newest BASELINE on BOARD. Against the mock only: no request leaves the machine, no real account, no real key. | the line `PLAN V-AUD-24` on BOARD says `implementable=yes` or `implementable=partly`, and a BASELINE line newer than the `APPLIED` line of `rc-aud-6` is on BOARD |
| R-AUD-24 | **Review AUD-24** | C/S, STRONG | AUD-24 | Points: with the switch off the password routes answer 404 and the page has no password field; the token string never reaches the page payload, a log line or localStorage; the mock starts only when it is invoked and is in no bundle; requests after the link are signed and go over HTTPS only; a network error is never shown as an invalid key; existing profile rows survive (fixture copy of the database); every state of the link flow in the reducer test. | moves with AUD-24 |
| V-AUD-13 | **AUD-13 (MCP bridge tools and client package) — check the task file against the code of today** | C (Lane-S, ruling 85) | V-AUD-24 | `..\prompts\REVALIDATE.en.md` for `..\prompts\AUD-13-mcp-bridge-tools-client-package.en.md` → `..\evidence\AUD-13-revalidation.en.md`. Look in particular at what MCP-READ-1 and ARCH-EQUAL-1B/1C deliver (queue rows N01R–N03, `..\evidence\MCP-READ-1.en.md`) and at which items need `chat.serviceV2` or the bridge token of AUD-09, which are not on. No code. | the line `PLAN V-AUD-24` is on BOARD |
| AUD-13 | **AUD-13 — an outside agent session reads and posts into a Vabes conversation** | K | V-AUD-13 | `..\prompts\AUD-13-mcp-bridge-tools-client-package.en.md` as corrected by `..\evidence\AUD-13-revalidation.en.md`: the items of its `ITEMS` line and no other. Branch `cursor/AUD-13`; base — the newest BASELINE on BOARD. Behind `chat.serviceV2`; fake transport in every test, no real client configuration is touched. | the line `PLAN V-AUD-13` on BOARD says `implementable=yes` or `implementable=partly`, and a BASELINE line newer than the `APPLIED` line of `rc-aud-6` is on BOARD |
| R-AUD-13 | **Review AUD-13** | C/S, STRONG | AUD-13 | Points: a project outside the allowlist is refused by all three tools; the bounds of the list, the read and the post; a post is idempotent on its request id and starts no job; the server uses the bridge token only, also with the page token in its environment; the nine existing tools answer as before; a posted message reaches a provider only inside the quoted untrusted block. | moves with AUD-13 |
| V-AUD-14 | **AUD-14 (split the page, cache, CSP) — check stage 1 against the code of today** | C (Lane-S, ruling 85) | V-AUD-13 | `..\prompts\REVALIDATE.en.md` for stage 1 (items 1–3) of `..\prompts\AUD-14-split-page-cache-csp.en.md` → `..\evidence\AUD-14-revalidation.en.md`: the composition of the page of today (sizes of its script and style blocks, measured), what `html()` of `app/monitor.mjs` does now, which generators exist for the big data blocks. No code. Its `K` rows are written by the architect (part B). | the line `PLAN V-AUD-13` is on BOARD |

## Part B — being written by an architect (not rows yet; listed so that nobody writes them twice)

- **`rc-aud-6`** — the merge list, the transplants (onto the head of the candidate, as rulings 64 and 68 did) and the candidate row: the Claude desktop chat, from the plan of queue row PL6 (ruling 89). What a candidate contains is decided by an architect, never by a refill.
- **VOICE-PIPER-CALL-1** — the call with the architect speaks through the local engine (stage 1b of ruling 87): the Claude desktop chat, when RPV1 holds a GO.
- **ARCH-CHOICE-1B, written anew** (ruling 93) — after `rc-aud-6` is applied.
- **AUD-14 stages 1–3**, then AUD-20, AUD-21 part 2 and AUD-22 in that order (each depends on the one before) — after `rc-aud-6` is applied, stage by stage, one open claim on `app/index.html` at a time.
- **Not for the loops** (owner-present or behind `chat.serviceV2`): AUD-09 part A and AUD-09B, AUD-10, AUD-11 item 7, AUD-19 — see the queue.

## Part C — cards (a card is not a row: it needs the named thing first)

- `VB-S08-DPAPI-STORE-1126` (BOARD, CARD line of 2026-11-26T11:27:27) — needs the owner's word: it changes how secrets are stored.
- WIDGET-EXIT-1 (BOARD, 2026-11-18, written in the owner's name by another chat) — needs the owner's word to the architect.
- The ten reserve cards asked of Grok (`..\prompts\GROK-1126-inventory-and-cards.en.md`, part 2) — test-only and docs-only ones go to part A by Grok itself; the others wait here for an architect session.

## Moved

Lines are added below by section 8, one per refill. A row whose id stands here is never moved again.
