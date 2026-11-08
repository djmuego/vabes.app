VERDICT: GO cursor/OWL-NAMES-REGISTRY-SYNC-r2 88adfb56144d2ba03597f6b61d27621155a9f8c3

Scope: fix round after NO-GO 22db71b (registry.js had literal `\n`). Delta 22db71b..88adfb5: 3 files, +31/-1.

- registry.js now has real newline; `node --check` passes; registry-global.js also passes.
- New `formatTeamRegistryJsModule` is a pure template; test asserts byte parity of the published file with the formatter and runs `node --check` on it.
- Mutation: replaced the newline in registry.js with a literal `\n` -> "published registry.js is valid ESM" fails (4 pass / 1 fail); reverted.
- npm test: 197 pass / 6 fail (pdf-report route, owl-wake-names, mascot-delivery, theme-motion, flight sound). None touch files changed in this fix round (delta touches only latin-display + registry.js); consistent with the pre-existing failures noted in earlier reviews on this stack.
- Nits: the second "mutation" test only asserts `notEqual` on strings (tautological); registry.js is still a hand-synced artefact with no generator script wired.
