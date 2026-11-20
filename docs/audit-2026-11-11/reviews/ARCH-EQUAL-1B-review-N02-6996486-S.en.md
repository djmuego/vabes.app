# ARCH-EQUAL-1B N02 — rework review (short form), Lane-S

Head `6996486b076c84e1344a17b3ed2dede941a3ded6`, base `75124ecd26c2b36fc03cee7b5a6ca4f9a386db8b`, against my NO-GO `ARCH-EQUAL-1B-review-N02-c99808b-S.en.md`. Worktree `.worktrees/_review-B`, HEAD checked.

| Blocker | Closed at |
|---|---|
| B1 real planning route must ask for `VABES_MCP_TOOLSET='read-only'` | `app/lib/planning-architect-cli.test.mjs:263` (assert on the `-c` args of the codex advice row) |
| B1 chat-level tool list equals READ_TOOLS | `app/lib/architect-mcp-codex-contract.test.mjs:175` |

Diff vs c99808b: two test lines, no product change (`git diff --stat`: 2 files, 2 insertions).

Tests: focused (contract, planning-cli, cli-mode, builtin server) 37/37. Mutation M2 (drop `VABES_MCP_TOOLSET` from `planning-architect-cli.mjs:573`): both new asserts fail (2 fail), reverted, status clean. App suite in `app\`, Node 24, machine slot: 1636 tests / 1632 pass / 0 fail / 4 skip = 0 net-new vs empty control.

Carried notes (non-blocking, unchanged): empty per-call `--cd` root not done (architect decides); `--ignore-user-config` drops owner's other Codex defaults for advice calls; owner-present: one real `codex exec -c` call listing tools and refusing a foreign project.

VERDICT: GO
