VERDICT: GO cursor/LOOP-GUARD-V2-3 4fcf9429d006ad671b901ad591ac62c1c692fd1c

Slice 3 delta vs 5ab34d8: +8 lines in app/lib/loop-guard-v2.mjs (shouldHoldAfterNoProgressRepeat), +30 test lines. Pure module, no wiring, no SEC area.
- Focused loop-guard 16/16; npm 128/128 in exact-sha worktree.
- Mutation: removing the window check -> "no-progress repeat within window yields HOLD" fails; reverted.
- Nits: non-finite `now` or a future lastStop yields hold:true (fail-closed, acceptable); the test named "mutation: hold without window" is tautological (asserts a local stub) though its null case is real; Red Hub replay test covers decideOwnerWaitPark only.
- Not claimed: no monitor/runner wiring, no runtime.
