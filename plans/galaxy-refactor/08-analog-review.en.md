# Second review of analogous orchestration editors

> **SUPERSEDED 2026-11-03 (chief architect):** React Flow is selected. Implementation input = `11-react-flow-rebuild-handoff.en.md` + `20-stage-a-inventory.en.md` + `21-stage-b-schema.en.md`; the running preview is `D:\project\vabes.app\galaxy-preview\`. Text below about extending the old renderer is history. Review and fix list: `Obsidian/40 Работа/Ревью документации 03.11 — главный архитектор.md`.


Date checked: 2026-11-02. Scope: documented frontend interaction patterns, not product benchmarking or installation. Sources are official documentation. Recommendations below are our design inferences, not claims that Vabes already implements these features. Earlier Node-RED/n8n/ComfyUI/React Flow/Rive references remain in 05.

## Additional direct analogues

### Langflow: compact components and meaningful port inspection

Langflow documents typed component inputs/outputs, a compact component surface with additional inspector detail, and output inspection. This supports checking what a connection carries instead of treating wire color as validation. Sources: [components](https://docs.langflow.org/concepts-components), [data types](https://docs.langflow.org/data-types).

Vabes adaptation: extend the existing inspector, not a second panel system. Selecting a port/edge shows declared channel/type, actual binding, source/target, selected task/run/attempt and supplied evidence. When a backend cannot expose payloads, retain useful metadata and an explicit unavailable reason. Keep safe public summaries; do not expose secrets or private reasoning. The port's semantic compatibility is independent of a customizable lightning color.

### Dify: inspect test values without rewriting past evidence

Dify's Variable Inspector displays node input/output data, allows testing with edited values and preserves the original node's last-run record. Source: [Variable Inspector](https://docs.dify.ai/en/cloud/use-dify/debug/variable-inspect).

Vabes adaptation: the local preview lab separates original fixture values from temporary overrides and offers reset. Clearly distinguish live, recorded and local-demo modes. Preview effects through the existing animation host only. Unlike a functional workflow debugger, this frontend lab cannot rerun downstream services, resume agents or modify real run evidence. This difference prevents a harmless animation audition from consuming subscriptions or modifying projects.

### Dify: reusable blocks need declared dependencies and update rules

Dify snippets group reusable nodes and expose external references as inputs. Inserted snippets are copies rather than automatically updated linked instances. Source: [Snippets](https://docs.dify.ai/en/cloud/use-dify/build/snippet).

Vabes adaptation: a saved visual team block declares slots and entity/executor bindings. On insertion, offer bind-existing or leave-unbound. Record source block/version and label the instance a detached copy in v1. Do not auto-update placed instances when a template changes. A later linked-template feature would need its own migration/diff behavior. Missing model/tools stay visibly unbound; copying a block does not create accounts, permissions or processes.

### LangSmith Studio: expand evidence, avoid confusing playback with rerun

Studio supports graph/chat views, schema-driven or raw input, and history inspection; its execution controls and historical rerun features operate real runs. Sources: [Studio workflows](https://docs.langchain.com/langsmith/use-studio), [time travel](https://docs.langchain.com/oss/python/langgraph/use-time-travel).

Vabes adaptation: use progressive disclosure in the existing inspector/trace: concise status first, selected state/evidence on demand, read-only structured view for technical users. Historical visual playback is explicitly read-only. Do not copy “re-run from here” into this map slice: backend replay may execute model/API calls and requires a separate operational capability. A playback scrubber must never masquerade as a checkpoint rollback.

## Three additions worth doing first

| Addition | Minimal scope | Done when |
|---|---|---|
| Port/run evidence in the existing inspector | Source/type/binding/time and bounded public summary | Selected wire can explain what it represents; absent/empty/redacted/unavailable/stale differ |
| Dependency-aware reusable visual blocks | Declared inputs, binding summary, detached-copy semantics | A team block inserts with no hidden worker creation and one undo |
| Comparable local previews | Original/override/reset and explicit mode | Alex can tune one skin/effect repeatedly without provider calls or changing real evidence |

These refine existing requirements rather than adding three competing engines. Search, bookmarks and a future command palette already cover navigation; a second generic editor is unnecessary.

## Self-critical decisions

- Keep n8n-like clarity, not the whole n8n feature set. Executable routers, schedules and credentials belong to the functional workstream.
- Do not migrate frameworks based only on attractive screenshots. Existing Home is mixed vanilla/SVG plus an embedded React/Three scene; source ownership and actual performance matter.
- Do not expand the art backlog before one complete pack works with real anchors and a low-power fallback.
- Do not use automatic reruns as an inspection convenience. Local event preview and real execution have different effects.
- Prefer a few reliable editing operations and exact evidence over more idle animations. Optional comedy remains valuable after the factual map is clear.

No comparable product was installed, benchmarked or executed against the owner's data during this review. Version-specific behavior is limited to the cited documentation; Vabes acceptance is specified independently in 07.
