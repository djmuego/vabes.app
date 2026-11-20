# Project logs: recent cycle event projection

This isolated candidate projects the existing monitor snapshot into one project's event list. The current monitor supplies at most 60 recent cross-project rows, so this is a recent view. The list omits raw bodies, free text and file paths. Explicit project scope plus live cycle membership determines attribution. Two registrations pointing to the same Windows folder are deduplicated in the project view, and either registration remains filterable.

Run `node --test docs/audit-2026-11-11/evidence/project-log-feed-1120/project-log-feed.test.mjs`. The focused checks cover missing vs connected empty data, project attribution, duplicate registration, omission of raw fields, timestamp order and severity.

Next integration belongs to the Work section owner after the current release composition: wire the existing project and cycle selectors to this view and retain the existing detailed log viewer for an explicitly selected cycle. Board decisions, reviews/releases and Hermes/Grok result records need dedicated authorized adapters with distinct source and connection state. The work here neither mounts the navigation nor adds storage or reads from those sources.
