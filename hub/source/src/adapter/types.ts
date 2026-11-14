/**
 * Types for the board's GET /api/status payload (as observed in the 2026-11-03 04:07 snapshot)
 * and for the read-only view model the Galaxy map renders. Every raw field is optional:
 * the adapter must survive partial or future payloads without throwing.
 */

/* ---------- raw payload ---------- */

export interface RawResult {
  t?: number | null;
  type?: string | null;
  label?: string | null;
  item?: string | null;
  text?: string | null;
  ru?: string | null;
  dur?: number | null;
}

export interface RawAlert {
  level?: string | null;
  text?: string | null;
}

export interface RawLane {
  n?: number | null;
  key?: string | null;
  project?: string | null;
  lane?: string | null;
  role?: string | null;
  vendor?: string | null;
  letter?: string | null;
  model?: string | null;
  state?: string | null;
  power?: string | null;
  note?: string | null;
  cap?: number | null;
  capUsed?: number | null;
  doneToday?: number | null;
  byType?: Record<string, number> | null;
  logAgeMin?: number | null;
  iterMin?: number | null;
  inIteration?: boolean | null;
  procAlive?: boolean | null;
  waiting?: string | null;
  alerts?: RawAlert[] | null;
  lastResult?: RawResult | null;
  recent?: RawResult[] | null;
}

export interface RawWhatsNew {
  at?: string | null;
  rc?: string | null;
  text?: string | null;
  where?: string | null;
}

export interface RawProjectStatus {
  updated?: string | null;
  goal?: string | null;
  blocker?: string | null;
  nextStep?: string | null;
  pipeline?: Record<string, number | null> | null;
  queue?: Record<string, number | null> | null;
  whatsNew?: RawWhatsNew[] | null;
  lastConfirmed?: { text?: string | null; evidence?: string | null; at?: string | null } | null;
}

export interface ProjectReadinessDetails {
  computed: number | null;
  accepted: number | null;
  scopeRevision: string | null;
  basis: string | null;
  checkedAt: number | null;
  plannedWeight: number | null;
  missingEvidenceWeight: number | null;
  evidence: string | null;
  validation: string | null;
  ownerAcceptance: string | null;
}

export interface RawProject {
  key?: string | null;
  name?: string | null;
  status?: RawProjectStatus | null;
  /** Legacy board percentage without provenance. */
  readiness?: number | null;
  readinessDetails?: unknown;
}

export interface RawMachine {
  ramFreeGB?: number | null;
  ramTotalGB?: number | null;
  cpu?: number | null;
  release?: string | null;
  stand?: string | null;
  slots?: Array<{ i?: number; busy?: boolean }> | null;
}

export interface RawSummary {
  working?: number | null;
  idle?: number | null;
  cap?: number | null;
  stopped?: number | null;
  stuck?: number | null;
  attention?: number | null;
  warn?: number | null;
  releasesToday?: number | null;
  blockedToday?: number | null;
  unitsToday?: number | null;
}

export interface RawStatus {
  now?: number | null;
  decisions?: unknown;
  systemEvents?: unknown;
  capturedAt?: string | null;
  version?: string | null;
  machine?: RawMachine | null;
  summary?: RawSummary | null;
  bottlenecks?: Array<{ level?: string | null; text?: string | null }> | null;
  attention?: Array<{ level?: string | null; text?: string | null; who?: string | null }> | null;
  projects?: RawProject[] | null;
  lanes?: RawLane[] | null;
}

/* ---------- view model ---------- */

/** The seven owner-facing words. Never shown by colour alone: each has an icon too. */
export type StatusKey = 'working' | 'idle' | 'paused' | 'limit' | 'help' | 'off' | 'nodata';

export interface StatusView {
  key: StatusKey;
  /** Exactly one of: работает, ждёт, пауза, лимит, нужна помощь, выключен, нет данных. */
  label: string;
  /** Plain-Russian reason for tooltips and the inspector. */
  reason: string;
}

export type HeroId = '01-vabes' | '03-ada' | '04-ori' | '05-evi' | '07-pip' | '09-adam';

export interface HeroRef {
  id: HeroId | null;
  name: string;
  initial: string;
}

export type AlertLevel = 'red' | 'orange' | 'gray' | 'info';

export interface AlertView {
  level: AlertLevel;
  text: string;
}

export interface ResultView {
  at: number | null;
  type: string;
  /** Owner-facing short line, e.g. «проверил OR-2-s2» or the board's plain-Russian `ru`. */
  line: string;
  /** Verb + task code from the result type, e.g. «застрял на T03-CH4» (used by the terminal tab). */
  plain: string;
  /** Plain-Russian explanation from the board, if any. */
  ru: string;
  item: string;
  durMin: number | null;
}

export interface LaneView {
  id: string;
  n: number | null;
  /** Node the lane is attached to: 'hub' or a project node id. */
  parentId: string;
  projectName: string;
  title: string;
  laneName: string;
  roleRu: string;
  vendorLabel: string;
  model: string;
  hero: HeroRef;
  status: StatusView;
  /** True only while the board reports state=working (an iteration is running right now). */
  inIteration: boolean;
  iterMin: number | null;
  cap: number | null;
  capUsed: number | null;
  doneToday: number | null;
  last: ResultView | null;
  note: string;
  waiting: string;
  alerts: AlertView[];
  logAgeMin: number | null;
  procAlive: boolean | null;
  recent: ResultView[];
  byType: Array<{ type: string; label: string; count: number }>;
  /** Raw identifiers for the collapsed «Подробнее» block only. */
  details: Array<[string, string]>;
}

export interface WhatsNewView {
  at: number | null;
  rc: string;
  text: string;
  where: string;
}

export interface ProjectView {
  id: string;
  key: string;
  name: string;
  priority: boolean;
  readiness: number | null;
  readinessDetails?: ProjectReadinessDetails | null;
  goal: string;
  blocker: string;
  blockerShort: string;
  nextStep: string;
  whatsNew: WhatsNewView[];
  lastConfirmed: { text: string; at: number | null; evidence: string } | null;
  pipeline: Array<{ label: string; value: number | null }>;
  queue: Array<{ label: string; value: number | null }>;
  updatedAt: number | null;
  laneIds: string[];
  inIterationCount: number;
  release: { rc: string; raw: string } | null;
  /** Text fields that arrived double-encoded and were restored losslessly. */
  repairedFields: string[];
  details: Array<[string, string]>;
}

export interface HubView {
  id: 'hub';
  title: string;
  ramFreeGB: number | null;
  ramTotalGB: number | null;
  ramLow: boolean;
  cpu: number | null;
  /** Straight from the board's summary (board semantics: idle includes the pause between iterations). */
  counts: { working: number | null; idle: number | null; stopped: number | null };
  summary: Array<{ label: string; value: number | null }>;
  /** Counts in the map's own vocabulary, derived from the lanes. */
  byStatus: Array<{ key: StatusKey; label: string; count: number }>;
  bottlenecks: AlertView[];
  attention: Array<AlertView & { who: string }>;
  release: string;
  slots: Array<{ i: number; busy: boolean }>;
  laneIds: string[];
  details: Array<[string, string]>;
}

export interface GalaxyView {
  capturedAt: number | null;
  now: number;
  version: string;
  hub: HubView;
  projects: ProjectView[];
  lanes: LaneView[];
  /** Integrity notes about the payload itself (encoding, contradictions). Never invented events. */
  dataNotes: string[];
}
