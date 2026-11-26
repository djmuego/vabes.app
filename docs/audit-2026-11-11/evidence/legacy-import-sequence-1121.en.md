# Legacy conversation import sequence regression

The existing importer wrote metadata captured before appending messages. In a scratch conversation with one existing event, two legacy messages, and one subsequent live event, sequence numbers were `[1, 2, 3, 2, 3]`. Replay after cursor 3 omitted both the import marker and the subsequent event.

The isolated `import-legacy.mjs` reads current metadata after the imported messages are appended and marks that snapshot as imported. Its focused regression passed with `[1, 2, 3, 4, 5]`, replay `[4, 5]` after cursor 3, an unchanged input fixture, and a no-op second import.

Candidate paths are under `D:/project/vabes.app/.tmp/legacy-import-sequence-1121/`. Importer SHA-256 `22dd8c36f81ee0bee3972eeee5f41c66bca8c118f34ba5560d664cf551986f28`. Focused test SHA-256 `2cf4b0f798b5a5f4eaa65daed0386961f45566e793ad3e00e94b120633ebdc5c`. Store dependency is an unmodified snapshot.

Run `node --test .tmp/legacy-import-sequence-1121/import-legacy.test.mjs` from the project root. Scope is sequential import and replay on synthetic data. This candidate does not repair previously persisted duplicate sequence numbers or serialize simultaneous import and conversation writes. The integration owner must assess that write boundary before promotion. Primary and deployed files were not changed.
