# Review: LIBRARY-LOCAL-SEARCH-CONTEXT-1206 (NLSC-1206-4)

Reviewer: claude night lane (NRLSC-1206-5). Head: `codex/night-library-search-1206` @ 39ed42e0, base 128f31bd.

**VERDICT: GO**

## Scope
- Diff vs base is exactly two new files: `app/lib/library-search-context.mjs`, `app/lib/library-search-context.test.mjs`. OK.
- `node app/lib/library-search-context.test.mjs` run in an isolated worktree: 15/15 pass.

## Checklist
- 8,000 / 20,000 limits: `budget()` rejects out-of-range/non-integer values; excerpt cap is applied across fields and records; packet cap includes manifest and JSON escaping (`measure` fixpoint), drops lowest-ranked entries with an explicit `packet-budget` omission, throws RangeError if the query/ledger alone overflow. Tests cover both boundaries, NUL escaping and tiny caps.
- ё/е and Unicode: NFKC + lowercase + ё→е, whitespace collapse; display strings are not rewritten. Covered.
- Stable ties: rank → token count → id → pinnedRef, independent of input order. Covered, including distinct pinned versions.
- No network or disk: module has no imports; test runs it in a capability-free VM with trapping globals (0 attempts).
- Unapproved entries: rows with a non-`approved` status are dropped, and selections cannot add absent/stale pins (`not-in-approved-view`). Only allowlisted string fields are copied.

## Notes (non-blocking)
- Rows without a `status` field are treated as approved; this is documented and relies on the caller passing a `buildLibraryApprovedView` snapshot.
- The entry loop can include an entry with only some fields when the excerpt budget runs out; this is reported via `truncated`.
- Mutation testing was not run.
