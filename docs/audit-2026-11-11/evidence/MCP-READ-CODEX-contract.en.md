# MCP-READ — Codex route: read contract and tool fixture (prep for queue row N02)

Manual Fable session, 2026-11-19. Tests and a tool fixture only; no adapter or server file changed; N02 stays with its implementation owner.

## Revision

`fable/MCP-READ-COMPAT` `7ec3ee018888d581a1fe3a862e7744c76f3f88c5` (`9926217`, the fixes of its independent review `930e7bc`, and a merge of the reworked adapter head), a child of `fable/MCP-READ-1-adapter` `ade2f986d5c93b49a76b3974c09ab721e8fcedbc`. New files: `app/lib/fixtures/mcp-read-path/fake-codex.mjs`, `app/lib/architect-mcp-codex-contract.test.mjs`.

## The fixture

`fake-codex.mjs` stands in for `codex exec`. It is an MCP client with no model. It reads the one-call declaration of the plan ARCH-EQUAL-1B from the arguments — `-c mcp_servers.<name>.command='…'`, `-c mcp_servers.<name>.args=['…']`, `-c mcp_servers.<name>.env.<KEY>='…'` — starts only those servers, each with only its declared environment on top of a minimal default one, runs the tool calls listed in the prompt and returns a transcript. Without `--ignore-user-config` it reports the server names of `$CODEX_HOME/config.toml`, so a test sees a user-level server in play. It records `--sandbox` and writes the transcript to `--output-last-message`, where the adapter reads Codex's answer.

Limits: it is not Codex. It shows that a declaration of this shape, once a client honours it, carries the scope to the real server. That the installed Codex honours `-c mcp_servers.*` together with `--ignore-user-config` for a model call is not shown here; the session handoff records only that `codex mcp list --json` under a temporary home accepted a one-call declaration.

## Tests (`architect-mcp-codex-contract.test.mjs`)

Passing, against the real server and the isolated board stand-in, scope from `architectMcpEnv`:

- a project-bound declaration: the summary lists its own project alone, own tasks, cycle and README are read; another project's tasks, another project's cycle and the Vabes files are refused; only the declared server runs, with exactly the declared variables;
- a chief declaration reads across projects and keeps files inside its work scope; control: without `--ignore-user-config` the fixture reports the user-level server; a path containing a single quote is refused by the declaration helper instead of being written as a broken TOML literal.

`todo` — the acceptance N02 still owes; each runs and shows the present behaviour:

1. the Codex chat route starts only the Vabes server for the call, user configuration ignored, sandbox read-only — today the adapter passes no MCP declaration on the Codex channel;
2. a project architect on the Codex route reads its own project and is refused another;
3. the chief architect on the Codex route reads status and tasks across projects;
4. a route without a per-tool allow list is offered the read tools only — today the server lists `vabes_project_note` to every client, and Codex cannot hide a tool; the server needs a read-only toolset switch for such routes.

Results: this file at `930e7bc` 6 tests, 2 pass, 4 todo, 0 fail; whole app suite in the machine slot at `9926217`: 1615 tests, 1607 pass, 0 fail, 4 skip, 4 todo (`930e7bc` changes this one test file only and was not run through the whole suite again).

Independent review (a reviewer that did not write the code, same night): GO for the fixture and tests, with two fixes that `930e7bc` applies — the scope test now runs the fixture with a wider scope in its own environment, so the refusals are a real negative control, and the chat-level todo tests fail on the started servers instead of a TypeError. Its remaining notes: the parser of `-c` values is laxer than TOML (no false pass found); the real Codex flags were not checked; the chat-level todo tests do not cover the failover executor path.

## For the N02 owner

- Scope: `architectMcpEnv({ thread, scopeKeys, projectKey, workdir, repoRoot })` already yields the variables for any route; write them as `mcp_servers.vabes.env.*` overrides.
- Values are TOML literal strings in single quotes, so Windows paths need no escaping; a value with a single quote needs a basic string with escapes or must be refused.
- `--ignore-user-config` is what keeps the owner's own Codex servers out; the fixture makes its absence visible.
- Point 4 is a server change (`app/lib/vabes-mcp-builtin-server.mjs`), outside the adapter.
- When a contract is met, drop its `todo` option.
