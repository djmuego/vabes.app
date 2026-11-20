# Native Windows regression for lane log synchronization

The current live sync result at 02:29:33 +08 still reports a null path and zero copies. The already prepared LOG-SYNC-NULL-LANES-PATH-1121 patch changes only the foreach iterator and leaves the archive root intact.

- Installed preimage read-only: D:/project/logs/_tools/sync-logs.ps1 SHA-256 32b41ce7b6c81521dcc15e10f6e43d04490af18c9f223b037b0bbc4a0aafb725.
- Existing one-line patch SHA-256 6fb08429e7fc0e8ddf01da8e6d8954f0ada50e313d767979ed0df555fb01b6d4.
- Independently composed scratch candidate .tmp/log-sync-native-1121/candidate/sync-logs.ps1 SHA-256 3c17eb23f5226b6939ebb4e08c8d2c87ad951a7e8ca5712addb10190ed3a22df.
- Replay on Windows PowerShell with .tmp/log-sync-native-1121/native-regression.ps1 (SHA-256 475af865ac1e05aad339513b23b3c5ebbf3c5e3bd82598db2808b65fe7296a25). Only the lane-selection block, actual robocopy args and its two helper functions run. The path guard invokes native robocopy solely for the two synthetic source/destination pairs and refuses destructive switches. No real session files, scheduled job, source/monitor restart or cycle control are involved.

Baseline produced the expected null-path warning and created no archive. The exact candidate counted and copied both synthetic lane files, preserved two pre-existing archive files, excluded both synthetic environment files and both synthetic dependency directories, emitted zero warnings and exited 0. The installed preimage hash still matches. The result does not imply that the scheduled full worker or all archive flows have been exercised.

## Installation handoff

The logs worker owner can apply the existing single-line patch when the installed preimage matches and no sync is active, retaining a copy of the current script for rollback. After the next ordinary scheduled sync, verify that the warning disappears and the lane archive counter or fresh archive file timestamps move as expected. A zero counter alone is valid if nothing new exists. The canonical worker, scheduled sync and logs stayed untouched during this review.

## Coverage snapshot

Live Vabes reports no active iteration backed by a live process at sampling. Katusha 14, 19 and 20 wait; 15 is guard-stopped. Cursor K 16/1002 waits; 8, 17 and 1000 retain stale iteration flags with no live process. 1003 is held. Both slots were free, 3.4 GB RAM. Katusha live readiness 56.7. Fresh 9a two-turn synthetic checks do not supply the missing owner receipt; 6b still needs the approved authenticated provider-backed run. Catalog return has an independent hold and awaits the catalogue owner's correction.

Project UI owns the fresh ACP page claim. Fable owns server Stop link. Browser review has a Materials verdict and awaits an authorized full test package. Readiness has owner evidence and UI copy handoffs; Library has Mac/Ori preflight and awaits a full base; Voice has the isolated Stop attachment; Sound has exact generator drift attribution and the separate prior log-sync patch; Files has the verified single-record adapter and awaits trusted account and project grant callbacks. Hermes fresh read-only MCP scope passes (Katusha allowed, WebMoon denied); direct loopback board project list remains unfiltered. Krokbot supplied no fresh cycle comparison and Grok native Piper remains pending an approved test copy.
