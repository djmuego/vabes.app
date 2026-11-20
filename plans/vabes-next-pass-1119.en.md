# Vabes parallel handoff for the next review

Target: reviewable outcomes by the next owner check on November 20. Keep active exact-file claims. Work in isolated checkouts, record the candidate revision, focused tests, and any separate live acceptance or blocker. Treat implementation approval as permission for the isolated assignment. Live deployment, restart, and cycle changes require their own owner direction. Keep agent coordination concise in English and owner documentation in Russian.

## Claude Code, chat 1, MCP — Fable, High

Owner priority: MCP is the first live integration track. Close the scoped Claude read pilot first, then apply the same verified contract to Codex and Cursor separately. Keep the proof for the chief architect and the project architect separate. Require the actual tool trace in each chat, then review task writes as a distinct slice.

Owner requirement: all three Vabes chat routes must support the same read-only MCP tools and project authorization. Claude is the first acceptance route, not the final scope. Current installed-client checks: Claude exposes an explicit isolated MCP config; Codex accepted a one-call stdio server declaration with the Katusha Help scope in `codex mcp list --json` under a temporary home; Cursor ACP initialized successfully at protocol v1 in a clean temporary profile and advertised HTTP/SSE MCP capability. These probes do not demonstrate a model tool call. For Codex, next prove tool discovery and a scoped read in the actual chat adapter. For Cursor, verify a session-scoped ACP MCP declaration and whether it excludes global/nested MCP configuration before using it. Keep server-side read-only tools and project binding the same across providers. The adapter must report unavailable when the runtime cannot enforce that contract.

Read [the current MCP assignment](vabes-fable-mcp-vabes-luna.en.md) and [the handoff review](../docs/audit-2026-11-11/reviews/ARCH-HANDOFF-1-review-manual.en.md). The `0e47237` single-record fix passed 21 focused tests independently, and the connector passed direct scoped reads against the live board. Start with the missing end-to-end proof through the main Vabes architect chat on the Claude route. Use Vabes and Katusha Help in the allowed scope and a project-architect denial case. Test on the isolated fixture first and report the actual tool invocation, selected project and result. Keep task writes and Luna outside this check. If a shared integration file is claimed, provide the exact handoff instead of editing it.

Follow-up after `MCP-READ-1`: the independent rerun of `d1affdb` matched the [fixture report](../docs/audit-2026-11-11/evidence/MCP-READ-1.en.md): 52 pass, 5 expected failures. The real Vabes adapter and MCP server were exercised with a simulated Claude CLI and a stand-in board. The owner confirmed that a project architect reads the status, tasks, cycles and permitted files of its own project only. The chief Vabes architect retains cross-project status and task visibility for its authorized projects. This supersedes the earlier all-chat status scope. Before enabling the full live path, bind project key, registered workspace folder and per-call server configuration consistently. An invalid or stale selection must stay within the authorized project or be refused. Give the current planning adapter owners the exact tests and integration delta. Live Claude, Codex and Cursor chat routes remain unverified.

Independent review of the later adapter `0339aa1` on scope core `1158bd1`: the same 62-test set returned 61/62 twice on Windows and the isolated failing test passed on its own. The failure is the stand-in's `/__served` fetch under the full sequence. In the independent review checkout, the same set passed 62/62 when the fixture's counter request used `Connection: close`. Reproduce and carry the fixture-only adjustment into the candidate, then reconcile the two shared adapter files with their claim owners. Keep the first owner-present live check read-only through Claude, with the actual tool trace and a project-scope denial. The Codex and Cursor adapters are separate follow-ups.

Installed-Claude pilot, synthetic board: one restricted, ephemeral CLI call used the candidate's per-call configuration. The actual MCP trace showed `vabes_project_tasks(pulsatoria)` returning the fixture task and `vabes_project_tasks(webmoon)` being denied. The live Vabes chat was not changed or tested. A read-only apply check of the shared adapter delta against primary rejected both `app/owl-brain.mjs` and `app/lib/planning-architect-cli.mjs` because they have diverged. Integrate on their current source with the claims owners before enabling the live chat path.

Hermes has a parallel [independent compatibility assignment](vabes-hermes-mcp-start.en.md) for the same scoped read contract on a disposable board. Its review does not delay the three in-app routes.

## Claude Code, chat 2, attachments — Sonnet, Medium

Record the exact revision and steps for the owner-accepted image delivery and full-screen viewer. On the isolated test setup, independently verify clipboard image paste, a text file and image visibility after refresh as three cases. The separate Codex chat «Добавить файлы в чат» owns generator idempotency, so exchange evidence and leave that generator to its owner. The current report is in [the follow-up review](../docs/audit-2026-11-11/reviews/MANUAL-TERMINAL-CABINET-1119.en.md#follow-up--verified-candidates-and-live-acceptance).

## Cursor, chat 1, terminal — Composer

Read the updated [terminal assignment](vabes-cursor-terminal-start.en.md#current-action-after-independent-review--preserve-cycle-lifetime). Candidate `2617706` is **NO-GO for merge**. It passed 46/46 focused checks, but a disposable Windows worker with its piped launch configuration did not survive monitor exit and post-exit output. Prove hidden start, durable output and reattachment across monitor shutdown in the next isolated candidate. Keep unrelated monitor hunks and the cabinet outside this candidate.

## Cursor, chat 2, cabinet — Composer

Read [the cabinet assignment](vabes-cursor-cabinet-start.en.md#open-the-cabinet-from-the-vabes-interface). The isolated page candidate `1ec33a6` passed 12/12 independently with mocked account data. Prepare the cabinet entry in the Vabes profile menu and a return path to the original view. Submit the page-only delta and the shared navigation handoff separately from runtime commits. Show the verified-owner and ordinary activation flows with fixtures, then report exactly which WebMoon response fields are still needed for a real owner. Coordinate those fields with the entitlement owner and leave shared runtime, auth, and production identities alone.

## Next checkpoints for the seven Codex chats

### 1. «Добавить файлы в чат»

Checkpoint `152d68d`: standalone generator regression passed 3/3 independently. Keep the clean-page, already-wired and partial/duplicate cases in the integration evidence. Provide the exact generator-only handoff and coordinate live paste/file/refresh evidence with Claude Code chat 2 instead of duplicating its work. Finish when the candidate can be reviewed without replacing live HTML.

### 2. «Добавить разбор контекста чата»

Checkpoint `f3834c3`: complete the independent review of the original microphone-ready, confirmed-send and new-notification cues. Include a listenable demo and evidence of volume/mute, denied microphone, failed send and deduplicated notifications. Leave the narrow event hooks with the current page owner. Finish with the candidate and the integration checklist.

### 3. «Генерация деталей карты»

Checkpoint `2644ccb`: GO for the isolated readiness calculation. The [independent review](../docs/audit-2026-11-11/reviews/VABES-READINESS-1119-review-manual.en.md) holds integration. Specify the smallest versioned contract for explicit module scope and regression coverage for acceptance followed by rejection. Hand the exact index/API work to its owner. Keep this assignment calculation-only.

### 4. «Vabes — локальная озвучка сообщений»

Finish an offline, CPU-only pilot for speaking existing Russian messages. Deliver the local audio sample, exact engine/voice licences and revisions, measured CPU/RAM and latency to first audio, cancellation and zero paid requests with local mode selected, including failure. ElevenLabs remains explicitly selected reserve. Keep call, microphone and UI cues in their own modules.

### 5. «Vabes — проверка встроенного браузера» — Terra, High

Checkpoint: 17/17 focused tests; an isolated, uncommitted annotation candidate plus documented navigation defects. Make the bridge, external annotation and picker fixes a reproducible candidate under the existing claims. For address/reload, use only browser-permitted navigation information, and report honest behavior when the current URL cannot be read. Include desktop/tablet and keyboard checks. Capture transport stays with attachments.

### 6. «Vabes — дизайн библиотеки знаний» — Terra, High

Checkpoint `2384b1c`: isolated prototype and one original artwork; shared page integration blocked. Finish the compact illustration/icon set and sourced starter entries in a separate draft, with desktop and tablet screenshots of search and resources first and professions secondary. Keep production content outside the slice. Hand the exact mount point and checks to the shared-page owner only after coordination.

### 7. «Vabes — интерфейс страниц проекта» — Sol, High

Finish the desktop/tablet project-page audit and its highest-impact unclaimed correction. Then provide internal report navigation from all three existing buttons, with Back returning to the previous view and with report saving, refresh and PDF printing preserved. Use a local fixture and prepare the narrow integration handoff if the shared page is still held. The library, embedded browser and shared settings remain separate assignments.
