# Methodology package 1.0.0 — implementation note

Entry point: `library/method/vibe/README.md`; owner handbook and audit are in `.business/`. The bundle preserves the source and project-specific methodology structure. No active project, cycle, evidence engine, registry or runtime state is migrated. The example map has string slice IDs and no evidence or estimates.

The bundle is a curated snapshot, not an installer. `library/method/vibe/manifest.json` records SHA-256 for each content file; the manifest is included in the archive but excluded from its own hash list. Original documents may link outside the archive; these are historic repository references as stated in the package README.

The catalog distinguishes the existing MCP host from the Vabes MCP server. The server card reflects the local MCP 1.2.0 README: eight read/check operations and one idempotent note writer, no cycle commands. Publication and clean-machine installation are not implied.
