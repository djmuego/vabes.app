# STATE-GUARD-LOOPS-MAIN review

- Reviewed at: 2026-11-06T00:47:07+07:00 (2026-11-05 17:47:07 UTC)
- READY: `cursor/STATE-GUARD-LOOPS-MAIN` at `a518b2b955a42ecacb6bd7596f5aa1b68f42fb53`
- Worktree: `D:\project\vabes.app\.worktrees\loops-main`
- Verdict: **NO-GO for this exact SHA**

## Evidence

- The worktree HEAD and branch match the READY record; `git status --short` is clean.
- The commit changes only `app/lib/state-guard.mjs` and `app/lib/state-guard.test.mjs`; `git diff --check HEAD^ HEAD` is clean.
- `node --test app/lib/state-guard.test.mjs`: 12/12 passed.
- A direct public-contract reproduction returns `{ expected: 1, actual: 2 }` for `longestCommonPrefixLength(new Uint8Array([97]), new Uint8Array([97, 98]))`.

## Finding

`longestCommonPrefixLength` still declares `string|Uint8Array` inputs, and the prior implementation compared indexed bytes. The new conversion checks only `Buffer.isBuffer`; an ordinary `Uint8Array` falls through to `String(value)` and becomes comma-delimited text. This silently returns the wrong prefix length for the documented byte-array input. The added tests cover strings and the UTF-8 split boundary but omit `Uint8Array` and offset views.

## Bounded next task for K

Keep string and Buffer behavior while converting any supported `Uint8Array`/Buffer view using its byte range (including non-zero `byteOffset`). Add regressions for plain `Uint8Array` and a subarray view, rerun the focused state-guard tests, and submit a newer READY SHA. No monitor wiring, primary integration, runtime action, or restart in this slice.

Source-only review; no runtime or integration acceptance.
## Sequencing note (2026-11-06T00:48:52+07:00)

BOARD now shows an active K claim for OWNER-QUEUE-HYGIENE-QH1-LOOPS-MAIN on separate decision-model files. Keep that claim intact. The Uint8Array repair described above is K's next bounded STATE-GUARD task only after QH1 is released and the exact state-guard file claims are clear.
