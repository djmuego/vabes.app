# P0-LIMIT-SIGNAL — official Codex CLI reference refresh

- Checked: 2026-11-10 22:27:14 +07:00 / 2026-11-10 15:27:14 UTC.
- Scope: read-only check of the official OpenAI Codex CLI reference. No application edits, tests, provider calls, credentials, runtime actions, or restart.

## Evidence

The official [`codex exec` reference](https://developers.openai.com/codex/cli/reference) describes `--json` / `--experimental-json` as printing newline-delimited JSON events. It does not document event schemas, typed quota-refusal fields or events, reset data, or invocation provenance. This is evidence that the public reference still provides no typed signal contract; it is not proof that undocumented output never contains additional fields.

## Decision

The documented resume condition remains unmet. Keep P0-LIMIT-SIGNAL blocked; retain the existing unknown/HOLD behavior and do not infer a quota refusal from free-form event text. Reopen only when an official typed signal tied to the current invocation is documented.

## Next

No implementation work is authorized by this evidence refresh. K continues with the next independent task in the current absolute manifest.