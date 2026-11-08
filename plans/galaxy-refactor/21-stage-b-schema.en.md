# Galaxy rebuild — Stage B: versioned presentation schema (v1 proposal)

Date: 2026-11-03. Status: proposal for chief-architect review; nothing is implemented. Derived from handoff 11 §Stage B, 02-frontend-contracts and the Stage A inventory (`20-stage-a-inventory.en.md`, cited as "A§n").

## 1. Principles

1. One persisted document per graph: **presentation only**. It stores view ids, placement, ports, edges, attachments, groups, template state and preferences. It references operational entities by id; it never copies jobs, logs, decisions, tokens or credentials.
2. View ids (React Flow node/handle/edge ids) are separate from operational `EntityRef`s. Moving, restyling or deleting a view node never changes or deletes the entity.
3. Topology is the only state axis persisted. Readiness, activity and freshness come from the adapter read model (§4) on every load.
4. Unknown records are preserved verbatim (`inert`/`unknownRecords`); import never routes new data through the legacy restore (A§6.1).
5. Bounded: ≤512 nodes, ≤1024 edges, ≤32 waypoints per edge, ≤64 groups, document ≤1 MB serialized (to benchmark; legacy bounds were 128 nodes/256 links, A§2).
6. Coordinates: one world space in abstract units; legacy stage fractions are converted with recorded parameters and the originals kept (A§6.5).

## 2. TypeScript interfaces

```ts
export type SchemaVersion = 'galaxy.presentation/1';
export type ViewMode = 'full' | 'hub' | 'hybrid';
export type NodeType = 'project' | 'agent' | 'executor' | 'ship' | 'hub' | 'display' | 'eventBadge' | 'unknown';
export type PortDirection = 'in' | 'out';
export type PortDataType = 'work' | 'result' | 'review' | 'knowledge' | 'control' | 'display' | 'decorative';
export type Topology = 'draft' | 'saved' | 'disabled';
export type Origin = 'user' | 'template' | 'auto' | 'migration' | 'fixture';

export interface EntityRef {               // operational identity, owned by functional services
  kind: 'project' | 'lane' | 'provider' | 'agentInstance' | 'castHero' | 'coordination' | 'dataSource' | 'unbound';
  id: string;
  source: 'status' | 'registry' | 'cast' | 'fixture' | 'legacy';
}
export interface ModuleRef { type: string; version: string }
export interface Point { x: number; y: number }
export interface Placement { x: number; y: number; width?: number; height?: number; scale?: number; rotation?: number }

export interface Port {
  id: string;
  name: string;
  direction: PortDirection;
  dataType: PortDataType;
  capacity?: number;
  anchor?: { side: 'top' | 'right' | 'bottom' | 'left'; offset: number };
}

export interface GalaxyNode {
  id: string;                              // view id, stable, never derived from coordinates
  type: NodeType;
  module: ModuleRef;
  entityRef: EntityRef | null;             // null only for pure presentation nodes (e.g. decorative ship)
  label?: string;
  placement: Placement;
  z: number;
  groupId?: string;
  ports: Port[];
  pinned?: boolean;                        // user-pinned; templates must not move it
  hidden?: boolean;                        // visual removal only
  config?: Record<string, unknown>;
  inert?: InertPayload;
  legacy?: Record<string, unknown>;
}
export interface InertPayload { originalType: string; originalVersion?: string; raw: unknown; reason: string }

export interface EdgeEnd { nodeId: string; handleId: string }
export interface GalaxyEdge {
  id: string;
  source: EdgeEnd;                         // direction: source(out) -> target(in)
  target: EdgeEnd;
  channel: PortDataType;
  topology: Topology;
  tombstone?: { at?: string; reason: 'user' | 'legacy' };   // kept disabled edge, survives save/undo
  waypoints: Array<Point & { id: string }>;
  routeTemplate?: 'direct' | 'elbow' | 'step' | 'bypass-low' | 'bypass-high';
  origin: Origin;
  legacy?: Record<string, unknown>;
}
export interface SourceTombstone {         // legacy "{disconnected:true}": no edge may be auto-created from this port
  nodeId: string; handleId?: string; legacySourceId?: string; reason: 'user' | 'legacy';
}
export interface PendingLink {             // legacy link that cannot be mapped losslessly without a decision
  legacySourceId: string;
  intent: 'auto' | 'architect-ambiguous' | 'sphere-legacy' | 'house-legacy' | 'unresolved-target';
  raw: unknown;
  provisional?: { edgeId: string };
}

export interface Group { id: string; title: string; members: string[]; collapsed: boolean; placement?: Placement; z: number }
export interface Attachment {              // seats on ships, detached/attached displays, badge anchors, hub pool
  id: string;
  childId: string;
  parentId: string | null;                 // null = detached (free canvas)
  socket: string;
  localTransform?: Placement;
  detachPolicy: 'keep-position' | 'return-home';
}
export interface TemplateState {
  applied: { id: string; version: string; appliedAt?: string } | null;   // legacy: null (not persisted, A§2.5)
  teamSize?: 1 | 3 | 5 | 8;
  overrides: Record<string, Placement>;
}
export interface Preferences {
  viewport?: { x: number; y: number; zoom: number };
  linesVisible?: boolean;
  ambientAnimation?: boolean;
  crewVisible?: boolean;
  routeVia?: Record<string, string[] | []>;
  quality?: 'minimal' | 'balanced' | 'beautiful' | 'custom';
  reducedMotion?: 'system' | 'on' | 'off';
}
export interface UnknownRecord { store: string; key: string; raw: unknown; reason: string }

export interface GalaxyPresentation {
  schemaVersion: SchemaVersion;
  graphId: string;
  revision: number;                        // monotonic; optimistic concurrency (05 patch envelope baseRevision)
  updatedAt?: string;
  viewMode: ViewMode;                      // full | hub | hybrid are views over the same nodes/edges
  fixture?: boolean;
  nodes: GalaxyNode[];
  edges: GalaxyEdge[];
  sourceTombstones: SourceTombstone[];
  pendingLinks: PendingLink[];
  groups: Group[];
  attachments: Attachment[];
  template: TemplateState;
  preferences: Preferences;
  unknownRecords: UnknownRecord[];
  migration?: { from: string; at: string; backupRef: string; mappingRef?: string };
}
```

## 3. JSON Schema (draft 2020-12)

```json
{
  "$schema":"https://json-schema.org/draft/2020-12/schema",
  "$id":"https://vabes.app/schemas/galaxy.presentation-1.json",
  "type":"object",
  "required":["schemaVersion","graphId","revision","viewMode","nodes","edges","sourceTombstones","pendingLinks","groups","attachments","template","preferences","unknownRecords"],
  "additionalProperties":false,
  "properties":{
    "schemaVersion":{"const":"galaxy.presentation/1"},
    "graphId":{"$ref":"#/$defs/id"},
    "revision":{"type":"integer","minimum":0},
    "updatedAt":{"type":"string","format":"date-time"},
    "viewMode":{"enum":["full","hub","hybrid"]},
    "fixture":{"type":"boolean"},
    "nodes":{"type":"array","maxItems":512,"items":{"$ref":"#/$defs/node"}},
    "edges":{"type":"array","maxItems":1024,"items":{"$ref":"#/$defs/edge"}},
    "sourceTombstones":{"type":"array","maxItems":1024,"items":{"type":"object","required":["nodeId","reason"],"additionalProperties":false,"properties":{"nodeId":{"$ref":"#/$defs/id"},"handleId":{"$ref":"#/$defs/id"},"legacySourceId":{"type":"string","maxLength":160},"reason":{"enum":["user","legacy"]}}}},
    "pendingLinks":{"type":"array","maxItems":1024,"items":{"type":"object","required":["legacySourceId","intent","raw"],"additionalProperties":false,"properties":{"legacySourceId":{"type":"string","maxLength":160},"intent":{"enum":["auto","architect-ambiguous","sphere-legacy","house-legacy","unresolved-target"]},"raw":true,"provisional":{"type":"object","required":["edgeId"],"properties":{"edgeId":{"$ref":"#/$defs/id"}},"additionalProperties":false}}}},
    "groups":{"type":"array","maxItems":64,"items":{"type":"object","required":["id","title","members","collapsed","z"],"additionalProperties":false,"properties":{"id":{"$ref":"#/$defs/id"},"title":{"type":"string","maxLength":80},"members":{"type":"array","maxItems":512,"items":{"$ref":"#/$defs/id"}},"collapsed":{"type":"boolean"},"placement":{"$ref":"#/$defs/placement"},"z":{"type":"integer"}}}},
    "attachments":{"type":"array","maxItems":1024,"items":{"type":"object","required":["id","childId","parentId","socket","detachPolicy"],"additionalProperties":false,"properties":{"id":{"$ref":"#/$defs/id"},"childId":{"$ref":"#/$defs/id"},"parentId":{"oneOf":[{"$ref":"#/$defs/id"},{"type":"null"}]},"socket":{"type":"string","pattern":"^[a-z][a-z0-9:-]{0,40}$"},"localTransform":{"$ref":"#/$defs/placement"},"detachPolicy":{"enum":["keep-position","return-home"]}}}},
    "template":{"type":"object","required":["applied","overrides"],"additionalProperties":false,"properties":{"applied":{"oneOf":[{"type":"null"},{"type":"object","required":["id","version"],"additionalProperties":false,"properties":{"id":{"type":"string","maxLength":64},"version":{"type":"string","maxLength":32},"appliedAt":{"type":"string","format":"date-time"}}}]},"teamSize":{"enum":[1,3,5,8]},"overrides":{"type":"object","maxProperties":512,"additionalProperties":{"$ref":"#/$defs/placement"}}}},
    "preferences":{"type":"object","additionalProperties":false,"properties":{"viewport":{"type":"object","required":["x","y","zoom"],"additionalProperties":false,"properties":{"x":{"$ref":"#/$defs/coord"},"y":{"$ref":"#/$defs/coord"},"zoom":{"type":"number","minimum":0.1,"maximum":4}}},"linesVisible":{"type":"boolean"},"ambientAnimation":{"type":"boolean"},"crewVisible":{"type":"boolean"},"routeVia":{"type":"object","maxProperties":128,"additionalProperties":{"type":"array","maxItems":8,"items":{"type":"string","maxLength":64}}},"quality":{"enum":["minimal","balanced","beautiful","custom"]},"reducedMotion":{"enum":["system","on","off"]}}},
    "unknownRecords":{"type":"array","maxItems":2048,"items":{"type":"object","required":["store","key","raw","reason"],"additionalProperties":false,"properties":{"store":{"type":"string","maxLength":80},"key":{"type":"string","maxLength":200},"raw":true,"reason":{"type":"string","maxLength":200}}}},
    "migration":{"type":"object","required":["from","at","backupRef"],"additionalProperties":false,"properties":{"from":{"type":"string"},"at":{"type":"string","format":"date-time"},"backupRef":{"type":"string"},"mappingRef":{"type":"string"}}}
  },
  "$defs":{
    "id":{"type":"string","pattern":"^[A-Za-z0-9._:|+/@-]{1,160}$"},
    "coord":{"type":"number","minimum":-100000,"maximum":100000},
    "point":{"type":"object","required":["x","y"],"properties":{"x":{"$ref":"#/$defs/coord"},"y":{"$ref":"#/$defs/coord"}}},
    "placement":{"type":"object","required":["x","y"],"additionalProperties":false,"properties":{"x":{"$ref":"#/$defs/coord"},"y":{"$ref":"#/$defs/coord"},"width":{"type":"number","exclusiveMinimum":0,"maximum":10000},"height":{"type":"number","exclusiveMinimum":0,"maximum":10000},"scale":{"type":"number","minimum":0.25,"maximum":4},"rotation":{"type":"number"}}},
    "entityRef":{"type":"object","required":["kind","id","source"],"additionalProperties":false,"properties":{"kind":{"enum":["project","lane","provider","agentInstance","castHero","coordination","dataSource","unbound"]},"id":{"type":"string","minLength":1,"maxLength":200},"source":{"enum":["status","registry","cast","fixture","legacy"]}}},
    "port":{"type":"object","required":["id","name","direction","dataType"],"additionalProperties":false,"properties":{"id":{"$ref":"#/$defs/id"},"name":{"type":"string","maxLength":60},"direction":{"enum":["in","out"]},"dataType":{"enum":["work","result","review","knowledge","control","display","decorative"]},"capacity":{"type":"integer","minimum":1,"maximum":256},"anchor":{"type":"object","required":["side","offset"],"additionalProperties":false,"properties":{"side":{"enum":["top","right","bottom","left"]},"offset":{"type":"number","minimum":0,"maximum":1}}}}},
    "node":{"type":"object","required":["id","type","module","entityRef","placement","z","ports"],"additionalProperties":false,"properties":{"id":{"$ref":"#/$defs/id"},"type":{"enum":["project","agent","executor","ship","hub","display","eventBadge","unknown"]},"module":{"type":"object","required":["type","version"],"additionalProperties":false,"properties":{"type":{"type":"string","pattern":"^[a-z][a-z0-9.-]{1,63}$"},"version":{"type":"string","maxLength":32}}},"entityRef":{"oneOf":[{"$ref":"#/$defs/entityRef"},{"type":"null"}]},"label":{"type":"string","maxLength":120},"placement":{"$ref":"#/$defs/placement"},"z":{"type":"integer"},"groupId":{"$ref":"#/$defs/id"},"ports":{"type":"array","maxItems":32,"items":{"$ref":"#/$defs/port"}},"pinned":{"type":"boolean"},"hidden":{"type":"boolean"},"config":{"type":"object"},"inert":{"type":"object","required":["originalType","raw","reason"],"additionalProperties":false,"properties":{"originalType":{"type":"string"},"originalVersion":{"type":"string"},"raw":true,"reason":{"type":"string"}}},"legacy":{"type":"object"}},"if":{"properties":{"type":{"const":"unknown"}}},"then":{"required":["inert"]}},
    "end":{"type":"object","required":["nodeId","handleId"],"additionalProperties":false,"properties":{"nodeId":{"$ref":"#/$defs/id"},"handleId":{"$ref":"#/$defs/id"}}},
    "edge":{"type":"object","required":["id","source","target","channel","topology","waypoints","origin"],"additionalProperties":false,"properties":{"id":{"$ref":"#/$defs/id"},"source":{"$ref":"#/$defs/end"},"target":{"$ref":"#/$defs/end"},"channel":{"enum":["work","result","review","knowledge","control","display","decorative"]},"topology":{"enum":["draft","saved","disabled"]},"tombstone":{"type":"object","required":["reason"],"additionalProperties":false,"properties":{"at":{"type":"string","format":"date-time"},"reason":{"enum":["user","legacy"]}}},"waypoints":{"type":"array","maxItems":32,"items":{"allOf":[{"$ref":"#/$defs/point"},{"type":"object","required":["id"],"properties":{"id":{"type":"string","pattern":"^[A-Za-z0-9_-]{1,64}$"}}}]}},"routeTemplate":{"enum":["direct","elbow","step","bypass-low","bypass-high"]},"origin":{"enum":["user","template","auto","migration","fixture"]},"legacy":{"type":"object"}},"if":{"required":["tombstone"]},"then":{"properties":{"topology":{"const":"disabled"}}}}
  }
}
```

Cross-field rules not expressible in JSON Schema (validator code): unique node/edge/port ids; edge endpoints exist; source handle `direction:'out'`, target `'in'`; `channel` equals both port `dataType` or the target accepts it per the module manifest; port `capacity`; no self-edge; group members and attachment ids exist; one parent per child; card→card cycles allowed only as `draft`/`disabled` until the functional service validates them (02 §Graph validation).

## 4. Independent state axes (read model, not persisted)

```ts
export type Readiness = 'unbound' | 'ready' | 'unsupported' | 'unknown';
export type Activity = 'queued' | 'running' | 'review' | 'blocked' | 'held' | 'cancelled' | 'completed' | 'failed' | 'unknown';
export interface Freshness { state: 'fresh' | 'stale' | 'unknown'; observedAt: string | null; rule: string; source: string }
export interface ElementStatus {          // keyed by node id or edge id
  readiness: Readiness;                   // from capability adapter; edge: can source actually exchange with target?
  activity: { state: Activity; runId?: string; attemptId?: string; reason?: string; evidenceRef?: string };
  freshness: Freshness;
}
```
- Topology (persisted) × readiness × activity × freshness are orthogonal: a `saved` edge can be `unbound`; a `completed` result can be `stale`. A HOLD is `held`, not `failed`; "cancellation requested" stays `running`/`unknown` until a confirmed `cancelled` (02 §Connection grammar).
- Legacy mapping evidence (A§4): today only `lane.state` and decision flags exist. `working` → running; `idle|pause` → unknown (no queue fact); `cap` → held (quota); `stopped|hold` → held; `stuck` → blocked. Decisions: unanswered → review-pending on the project/lane; escalated → queued. Everything else is `unknown`. These are proposals pending the open questions in §8.

## 5. Module registry manifest (data only; bundled renderers only)

```ts
export interface ModuleManifest {
  type: string;                      // "vabes.project", "vabes.ship", "pack.content.brief" (namespaced)
  version: string;                   // semver
  nodeType: NodeType;
  displayName: { ru: string; en: string };
  renderer: string;                  // id of a renderer compiled into the bundle; never a URL or code string
  ports: Array<Omit<Port, 'id'> & { id: string; required?: boolean }>;
  accepts?: Partial<Record<PortDataType, PortDataType[]>>;   // explicit cross-type compatibility, default exact match
  capabilities: { requires: string[]; optional?: string[] };  // e.g. ["status.lanes"], ["events.transfer"]
  inspectorSchema: object;           // JSON Schema 2020-12 for node.config; secrets forbidden ("writeOnly" not allowed)
  migrations: Array<{ from: string; to: string; transform: string }>;  // transform = id of bundled pure function
  eventAdapter: { id: string; version: string } | null;   // bundled adapter id that maps producer facts to ElementStatus
  unbound: { label: { ru: string; en: string }; readiness: 'unbound' | 'unsupported' };
  dispose: 'required';               // renderer must release timers/listeners/textures on unmount
  limits?: { maxInstances?: number };
}
```
Rules: registry is a static map in the bundle; an imported document naming an unregistered `type` becomes `type:'unknown'` with `inert` and the original payload (round-trips unchanged). No `eval`, dynamic `import()` of URLs, remote assets or credential prompts from manifests or templates. A manifest whose `capabilities.requires` is not reported by the adapter renders the `unbound` fallback and can still be placed, saved and reloaded (handoff 11 acceptance bullet 7).

## 6. Migration: legacy localStorage → v1

Procedure: (1) read the raw strings of the seven `vabes.home.*` keys (A§2) **before the legacy Home mounts** — `home-link-anim.js` `ensureSocialMesh` writes links on mount (A§3) and any later save re-normalizes; (2) store them verbatim as a backup (`migration.backupRef`); (3) parse with a new tolerant reader; (4) never call `VabesHomeConnections.restore/load` or `VabesHomeLayout` on new-format data; (5) write v1 and leave legacy keys untouched until the rollback window ends. Coordinates: `world = fraction × (1000, 590)` with the conversion recorded in `node.legacy.coord = {space:'stage-fraction', x, y, box:'1000x590'}`.

| Legacy (A§2) | v1 target | Lossless rule |
|---|---|---|
| layout `nodes["project:<k>"]` | node `type:'project'`, entityRef `{project,<k>,status}` | x/y→placement; scale→placement.scale; hidden→hidden; `connected`→`legacy.connected` and, if false, outgoing edges `topology:'disabled'` |
| `nodes["provider:<v>|<m>"]` | node `type:'executor'`, entityRef `{provider,"<v>|<m>"}` | flag `legacy.derivedId:true` (id changes with model, A§6.4) |
| `nodes["lane:<n>"]`, `lanes[]` | executor node, entityRef `{lane,"<n>"}` | lanes[] order kept in `legacy.laneOrder` |
| `nodes["hero:<id>"]` | node `type:'agent'`, entityRef `{castHero,<id>,cast}` | `inSphere:true` → attachment `{parentId: hub node, socket:'pool'}` |
| `nodes["ship:<id>"]`, `ships.extras[]` | node `type:'ship'`, entityRef null | variant→config.variant; pilot/seats → attachments `pilot`, `seat:i` |
| `ships.main`, `mainSeats[]` | ship node `ship:main` (main console) | seats→attachments; unknown fleet fields → `legacy` |
| `nodes["group:*"]`, `groups[]` | groups | collapsed placement kept |
| `nodes["more:*"]` or other prefix | `unknownRecords` (`store:'layout.nodes'`) | raw kept |
| connections `{target:{kind:'card'}}` | edge source card → target card | `origin:'migration'`; waypoints converted, ids kept |
| `{kind:'agent'|'ship'}` | edge to agent/ship node | same |
| `{kind:'auto'}` | `pendingLinks` intent `auto` | renderer draws default route; no edge stored |
| `{kind:'architect'}` | edge to **`ship:main` console node** (current rendering, A§3) + `pendingLinks` intent `architect-ambiguous` with `provisional.edgeId` | never to the hub; architect agent role untouched |
| raw `{kind:'sphere'}` / `{kind:'house'}` (only if found un-normalized in raw export) | `pendingLinks` intent `sphere-legacy`/`house-legacy` + provisional console edge | user/architect decides hub vs console; no blanket substitution |
| source `architect:main` | edges from `ship:main`; self-coupled `architect:main→architect` → `legacy.coupled:true`, not an edge | — |
| source `sphere:main` | `pendingLinks` (`unresolved-target`) | never rendered today |
| `{disconnected:true}` | `sourceTombstones` `{reason:'legacy'}` | blocks auto-links; survives undo |
| invalid/overflow/cyclic records | `unknownRecords` | instead of legacy silent drop |
| history `past/future` | not imported into undo stack; kept in backup | new 20-step stack starts empty (decision Q8) |
| routing.v1 | `preferences.routeVia` | `[]` = direct |
| link-anim/assistants/zoom | `ambientAnimation`, `crewVisible`, `viewport.zoom` | — |
| preset/team (not persisted) | `template.applied:null`, `teamSize` inferred only if confirmed | no fabricated template id |

Fixtures required (A§7): each row above, the empty graph, all 8 presets × team sizes, 257-record overflow and an unknown future module type; each must round-trip v1 → export → import byte-stable for `unknownRecords`, `inert`, `pendingLinks` and tombstones.

## 7. First canvas fixture (valid against §3)

1 project, 1 executor reference, 1 ship with 3 seats, 1 hub, 1 detached display, 8 named ports, 1 directional route. Synthetic; `fixture:true`; no live lane or provider.

```json
{
  "schemaVersion":"galaxy.presentation/1",
  "graphId":"fixture-first-canvas",
  "revision":1,
  "viewMode":"full",
  "fixture":true,
  "nodes":[
    {"id":"n-project","type":"project","module":{"type":"vabes.project","version":"1.0.0"},"entityRef":{"kind":"project","id":"fixture-alpha","source":"fixture"},"label":"Fixture project","placement":{"x":100,"y":240,"width":200,"height":72},"z":1,"ports":[{"id":"work-out","name":"Tasks","direction":"out","dataType":"work"},{"id":"result-in","name":"Results","direction":"in","dataType":"result"}]},
    {"id":"n-executor","type":"executor","module":{"type":"vabes.executor","version":"1.0.0"},"entityRef":{"kind":"lane","id":"fixture-lane-1","source":"fixture"},"label":"Fixture executor","placement":{"x":420,"y":240,"width":200,"height":72},"z":1,"ports":[{"id":"work-in","name":"Assigned work","direction":"in","dataType":"work"},{"id":"result-out","name":"Result","direction":"out","dataType":"result"}]},
    {"id":"n-ship","type":"ship","module":{"type":"vabes.ship","version":"1.0.0"},"entityRef":null,"label":"Fixture ship","placement":{"x":420,"y":420,"width":260,"height":170},"z":0,"config":{"variant":"04-honeycomb"},"ports":[{"id":"crew-in","name":"Crew intake","direction":"in","dataType":"work"}]},
    {"id":"n-agent-a","type":"agent","module":{"type":"vabes.agent","version":"1.0.0"},"entityRef":{"kind":"castHero","id":"fixture-a","source":"fixture"},"placement":{"x":0,"y":0},"z":2,"ports":[]},
    {"id":"n-agent-b","type":"agent","module":{"type":"vabes.agent","version":"1.0.0"},"entityRef":{"kind":"castHero","id":"fixture-b","source":"fixture"},"placement":{"x":0,"y":0},"z":2,"ports":[]},
    {"id":"n-agent-c","type":"agent","module":{"type":"vabes.agent","version":"1.0.0"},"entityRef":{"kind":"castHero","id":"fixture-c","source":"fixture"},"placement":{"x":0,"y":0},"z":2,"ports":[]},
    {"id":"n-hub","type":"hub","module":{"type":"vabes.hub","version":"1.0.0"},"entityRef":{"kind":"coordination","id":"fixture-coordination","source":"fixture"},"label":"Hub","placement":{"x":760,"y":240,"width":160,"height":160},"z":1,"ports":[{"id":"ingress","name":"Ingress","direction":"in","dataType":"result"},{"id":"display-out","name":"Display feed","direction":"out","dataType":"display"}]},
    {"id":"n-display","type":"display","module":{"type":"vabes.display","version":"1.0.0"},"entityRef":{"kind":"dataSource","id":"fixture-current-task","source":"fixture"},"label":"Current task","placement":{"x":980,"y":120,"width":220,"height":120},"z":3,"config":{"view":"current-task"},"ports":[{"id":"feed-in","name":"Feed","direction":"in","dataType":"display"}]}
  ],
  "edges":[
    {"id":"e-route-1","source":{"nodeId":"n-project","handleId":"work-out"},"target":{"nodeId":"n-executor","handleId":"work-in"},"channel":"work","topology":"saved","waypoints":[{"id":"wp-1","x":300,"y":200}],"routeTemplate":"direct","origin":"fixture"}
  ],
  "sourceTombstones":[],
  "pendingLinks":[],
  "groups":[],
  "attachments":[
    {"id":"a-pilot","childId":"n-agent-a","parentId":"n-ship","socket":"pilot","detachPolicy":"return-home"},
    {"id":"a-seat-0","childId":"n-agent-b","parentId":"n-ship","socket":"seat:0","detachPolicy":"return-home"},
    {"id":"a-seat-1","childId":"n-agent-c","parentId":"n-ship","socket":"seat:1","detachPolicy":"return-home"},
    {"id":"a-display","childId":"n-display","parentId":null,"socket":"free","detachPolicy":"keep-position"}
  ],
  "template":{"applied":null,"overrides":{}},
  "preferences":{"viewport":{"x":0,"y":0,"zoom":1},"linesVisible":true,"ambientAnimation":false,"reducedMotion":"system"},
  "unknownRecords":[]
}
```
Ports: work-out, result-in, work-in, result-out, crew-in, ingress, display-out, feed-in = 8. Expected read model at load: all elements `readiness:'unbound'` (fixture source), `activity:'unknown'`, `freshness:'unknown'`, with an on-screen "Synthetic fixture" label.

## 8. Open questions for the chief architect (to route to the functional/loop owner)

1. Event source: will the adapter consume only `/api/status` snapshots (A§4) or a new event stream? If snapshots, which fields give a stable event id, stream/epoch and sequence; is `monitor.mjs` `VERSION`/`STARTED` usable as epoch?
2. Task/run/attempt: `laneStatus` exposes `task`, `inIteration`, `recent[]`, `lastResult` (monitor.mjs:251-261). Is there a stable task id and attempt id per iteration, and is `recent[].t` producer time (occurredAt)?
3. State mapping: confirm `working/idle/pause/cap/stopped/hold/stuck` + `power` → Activity (§4); which field distinguishes "cancellation requested" from "cancelled", and HOLD from guard AUTO-STOP?
4. Freshness rule per source: `ageMin`/`logAgeMin` exist; what threshold marks a lane or project status stale?
5. Coordination/hub: is there an operational entity for the hub (architect queue, `decisions` escalation) distinct from the architect lane (`letter 'O'`)? Which id should `entityRef{kind:'coordination'}` carry?
6. Transfer milestones (09): which of report.available, transfer.sent/delivered/received, review.started/completed, result.recorded/accepted any producer emits today; which stay `unknown`?
7. Capability report: which endpoint lists per-lane/provider capabilities so readiness can leave `unknown`? Is `projectRegistry.status().capabilities` (project-registry.mjs:59) the intended source?
8. Undo history: import the 20-step legacy history or start empty after migration?
9. Persistence owner for v1: keep browser localStorage (per profile) or a server-side layout file? Who owns writes and revision conflicts?
10. Entity ids: should executor nodes bind to lane `n` (stable) instead of `provider:<vendor>|<model>` display groups?
11. `index.html` handlers for `vabes-home-add-agent`, `onSettings`, `onAddProject` and `VabesAgentSettings`: confirm none can start a lane without an explicit confirmation (A§5).
12. Is `VabesHomeDefaultMesh` (not staged) writing connections, and must its output be tagged `origin:'auto'` during migration?
