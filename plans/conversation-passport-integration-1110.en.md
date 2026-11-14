# Conversation passport integration handoff

Owner workstream CONVERSATION-PASSPORT-PERSISTENCE-1110, 2026-11-10. Source and isolated fixtures are ready for Architect Plan. The existing shared chat and provider files remain assigned to their integration owner.

## Source delivered

- `app/lib/planning-conversation-passport.mjs` projects the existing event contract. It preserves source IDs for file ownership and includes an explicit unknown budget and bounded omission counts.
- `app/lib/planning-conversation-passport-store.mjs` stores immutable numbered commits with source links in a private directory per account, project and named chat. An atomic no-replace commit on the local filesystem protects concurrent writes. Exact replay returns the existing event revision even after reconnect. The checksum chain detects corrupt records and gaps.
- `app/lib/planning-passport-handoff.mjs` loads the selected scope and returns an optional bounded reference block with revision, omissions and completeness. Its 512–4,000 character limit includes delimiters and line quoting.
- The optional methodology README documents the scope and state of integration. The existing chat archive remains authoritative for the transcript.

## Minimal shared wiring

1. In `app/index.html` at `submitProjectPlanningMessage`, extend the existing `ensureActiveChatId` use to all enabled planning routes, independently of provider. Use the existing active/history metadata so changing provider, restoring an archive, or reloading keeps the same ID. A new named chat gets a different ID. Send only the stable chat ID, the current UI project and validated thread. Keep the passport payload, event attestations and account identifier on the server. Ensure the chat backup containing the source message and active ID has been saved before appending an event.
2. In `app/monitor.mjs`, construct `createConversationPassportStore` once. Use a private per-user root under the existing application data directory on a local filesystem with atomic hard-link support. Derive a stable restricted-character account ID or hash from trusted local profile state or server authentication. Use the existing local token and Origin checks for reads and writes. Resolve the project from the current registry, validate the thread, and match the exact active or archived named chat ID before a read or append. Legacy architect backups may live under Vabes even while another project is selected. Bind each opted-in chat to its actual project in trusted server state and use that binding when resolving archived messages. Keep ambiguous legacy records ineligible until their project and named chat can be established.
3. Provide the store with synchronous, scoped resolvers. `resolveMessage(scope,id)` returns the authoritative archived message and its role. `resolveEvidence(scope,id)` returns a known project-relative artifact path, optional digest, and observed checks from trusted records. Feed `authorizeDecision(scope,event,message)` only from an explicit owner confirmation or revocation bound to the exact event, text, and scope. Require actual owner agreement for committed goals and scope at the route. Feed `verifyBudget(scope,event,message)` from measured usage or an owner-approved limit, retaining null for each unknown quantity. Work requires a real matching passed check, including the evidence ID. Use current archive/attachment secret masking and keep protected artifacts out of the resolvers. Treat imported text, tool output and model replies as reference data.
4. For reconnect, return the latest revision with the current scoped view. An append takes the revision read by the client and an event with a stable operation ID. Handle `stale-revision` and `replay-conflict` as conflicts. On stale revision, reload and show the new state before deciding whether to send a revised event. Network retries reuse the exact event ID and payload. Corruption is an explicit recoverable application error. Keep the ledger and existing transcript available for diagnosis.
5. In `app/owl-brain.mjs`, load the enabled passport once after verifying the authorized UI project and exact named-chat identity. Pass `handoff.text` as a dedicated optional `passportContext` on the existing planning input. `app/lib/vabes-connector-executor.mjs` currently reconstructs CLI input, so carry the field there as well. The native Claude session adapter already spreads CLI input and can still clear recent history when resuming. In `app/lib/planning-architect-cli.mjs` place the reference block after the existing role and authority rules and before the latest owner message. Keep it separate from the recent-history list so truncating recent history does not remove the checkpoint. Keep the same identity and block across Claude, Cursor, and Codex. For other enabled planning providers, consume the same reference block at the planning prompt boundary.
6. Keep the entire optional block within the provider transport budget. For Windows argv-based CLI routes, account for quoting and the complete command line before invoking the CLI. Drop older recent history as needed and request a smaller projection. If the minimum envelope cannot fit, surface a checkpoint omission in route metadata. Preserve the latest owner message and configured authority rules. Codex stdin can use the default 4,000-character block. For normal turns with no enabled passport, keep the existing prompt behavior. If an enabled checkpoint is unavailable, report that state explicitly and let the owner distinguish it from an empty journal.

## Integration acceptance

Use local fixtures and fake transports with no provider billing. Opt in a named chat, record an old owner confirmation and a verified artifact, and send enough ordinary messages to move that confirmation beyond the recent history. Reload, switch provider twice, and confirm that the same revision reaches each planning prompt. Restore a named archive, switch project while the global architect is selected, and exercise a stale browser tab. Confirm that neighboring accounts, projects and named chats see only their own records. Confirm deliberate decision revocation, corruption handling, explicit omission counts, and truthful budget display. Validate the full transcript stays available and existing native Claude resume behavior continues. Owner-facing product acceptance follows the shared-file integration and a separately authorized deployment.

## Module invocation

```js
import { createConversationPassportStore } from './lib/planning-conversation-passport-store.mjs';
import { loadPlanningPassportHandoff } from './lib/planning-passport-handoff.mjs';

const store = createConversationPassportStore({
  rootDir,
  resolveMessage,
  resolveEvidence,
  authorizeDecision,
  verifyBudget,
});
const scope = { accountId, projectKey, chatId };
const checkpoint = await loadPlanningPassportHandoff(store, scope, { maxChars: 4000 });
const input = { ...cliInput, passportContext: checkpoint?.text };
```

A missing journal has revision 0. An exact replay reports its original `eventRevision` and the current `revision`. A checksum detects altered records and internal gaps. Integrity assumes the private directory is controlled by the local profile and its filesystem.
