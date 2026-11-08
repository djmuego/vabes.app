VERDICT: GO cursor/NO-POPUP-2-SHIM 17768d62fe7798756f1242e2c54ccad978f1611f

Scope: 4 loop runner ps1 shims (+ test), 40 lines. Diff taken vs parent 17768d6^ (diff vs loops-main is 2533 files, stale base).
- Change: PS1 shim now launched with -WindowStyle Hidden -NonInteractive in cursor/codex/claude-sonnet/hermes runners. Correct, no secrets/network/process-kill touched.
- Tests: focused 2/2; npm 611/635 (24 fails, same count as the earlier STATUS-COLOR review of a sibling cursor branch; unrelated to ps1 shims).
- Mutation: removed 'Hidden' from tools/hermes-loop/cursor-loop.ps1 in the worktree -> focused test failed (1 fail); reverted.
- Notes (non-blocking): the in-test "mutation" test is tautological (string replace on a sample); the main test slices from the shim line to EOF, so /Hidden/ may match unrelated later text. Real hidden-ness at runtime unverified; loops need restart to pick up. The edited files live in the running loop folders: Lane C/architect should confirm that is authorised.
