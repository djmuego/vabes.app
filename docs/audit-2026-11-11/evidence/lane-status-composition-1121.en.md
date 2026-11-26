# Monitor status composition for cycle identity

The scratch overlay wires the previously verified Windows and POSIX folder identity into `buildStatus()` before lane summaries, the activity feed and the project power lamps are calculated. It selects the first trusted definition per project and folder, preserving case-sensitive paths, unknown identities and the order of surviving lanes. No workspace folders are exposed in the status output. The full configuration remains available to the existing detail and control routes. Older explicit links retain their original IDs. The overlay neither changes project registry actions nor canonicalizes control requests.

| Input or output | SHA-256 |
| --- | --- |
| Read-only `app/monitor.mjs` preimage | `1fac89d05a86cd5f3574edb613095d52886d1ba30380b2ff7e5f777f9fe2570e` |
| Scratch overlay `app/monitor.mjs` | `88565a544cfd4fd83c2e5d7f1007cc37e9923dd86b906c78615a8cd24bea8436` |
| Scratch overlay `app/lib/status-lane-definitions.mjs` | `6f076da6f3ec544824e1d3d6fb4a2b69c7b52b2090d4fb4541b73d7e2d92963e` |

The combined targeted suites passed 10/10. The exact monitor source fragments reproduced card, feed and power aggregation in a VM. One foreign project using the same folder and two distinct case-sensitive POSIX folders remained visible. Reverse composition restored the monitor bytes. Both staged files passed syntax checks. A fresh read-only status sample for `a159b5963b7d` still reports Vabes as 2/7. Replaying the isolated selector with trusted definitions gives 1/4. The actual monitor was not changed or started.

The integration owner can compose the two files into an approved release based on the recorded preimage, then run the live-route checks on a disposable build. Recheck that `projectRegistry.status()` consumers and batch controls retain their intended behavior, with no mutation against the installed environment. The independent browser reviewer already has the native handoff. This work does not establish a full release manifest or approve the live deployment.

At 13:35 Singapore time on 2026-11-21, no cycle was executing and no new launch failure was observed. Vabes Cursor K and three Katusha Help lanes were idle. WebMoon SEO remains stopped. The available memory was 4.85 GiB with one free slot. Project UI, browser review, readiness, library, voice and files returned their previous completed snapshots. Sound retains the latest BOARD evidence and its existing release dependency. Cursor and Fable handoffs remain unchanged. Hermes and Krokbot external evidence files are unchanged and present-day process activity is unconfirmed. Katusha Help BOARD changed to `719323eee564a2d0efcd8a2ae50a985bafbffc0c713eaa4ad3cce6d7e4b142e2`, but the added audits did not supply owner acceptance. The read-only score is still 56.7% verified / 92.7% written, with PB6B at 50 and PB9A at 75.
