import { detectGuardRepeatBurst, extractResultEvidenceKey } from './board-incident-evidence.mjs';
import { incidentRecordKey } from './board-incident-ledger.mjs';

export const SLA_DEFAULT_ACK_MS = 5 * 60 * 1000;
export const SLA_CEILING_MS = 70 * 60 * 1000;
export const OWNER_ONLY_KINDS = Object.freeze(['MONEY', 'ACCESS', 'PROD', 'DATA']);

/**
 * L0 classification within one poll tick.
 * @param {{ kind?: string, results?: Array, ownerOnlyKind?: string }} input
 */
export function classifyIncidentL0(input = {}) {
  if (input.ownerOnlyKind && OWNER_ONLY_KINDS.includes(input.ownerOnlyKind)) {
    return { level: 'L0', kind: 'owner-only', ownerOnlyKind: input.ownerOnlyKind };
  }
  if (input.kind === 'provider-quota') return { level: 'L0', kind: 'provider-quota' };
  if (input.kind === 'crash') return { level: 'L0', kind: 'crash' };
  if (input.kind === 'resource-wait') return { level: 'L0', kind: 'resource-wait' };

  const burst = detectGuardRepeatBurst(input.results || [], {
    now: input.now,
    repeatSame: input.repeatSame,
  });
  if (burst.repeat) {
    const keys = (input.results || [])
      .slice(-(input.repeatSame ?? 4))
      .map(extractResultEvidenceKey);
    const distinct = new Set(keys.filter(Boolean));
    if (distinct.size > 1) {
      return { level: 'L0', kind: 'guard-false-positive', distinctEvidence: distinct.size };
    }
    return { level: 'L0', kind: 'true-loop', burst };
  }
  return { level: 'L0', kind: 'none' };
}

/**
 * Advance SLA ladder for one incident key.
 * @param {{ openedAt: number, now: number, ackMs?: number, ceilingMs?: number, acknowledged?: boolean, ownerOnly?: boolean, parked?: boolean }} state
 */
export function nextIncidentSlaAction(state) {
  const now = state.now;
  const openedAt = state.openedAt;
  const ackMs = state.ackMs ?? SLA_DEFAULT_ACK_MS;
  const ceilingMs = state.ceilingMs ?? SLA_CEILING_MS;
  const age = now - openedAt;

  if (state.ownerOnly) {
    return { action: 'park-owner-only', ageMs: age };
  }
  if (state.parked) {
    return { action: 'stay-parked', ageMs: age };
  }
  if (age >= ceilingMs) {
    return { action: 'human-ceiling', ageMs: age };
  }
  if (!state.acknowledged && age >= ackMs) {
    return { action: 'park-cooldown', ageMs: age, cooldownMs: 5 * 60 * 1000 };
  }
  if (!state.acknowledged && age < ackMs) {
    return { action: 'handoff-architect', ageMs: age, remainingAckMs: ackMs - age };
  }
  return { action: 'monitor', ageMs: age };
}

export function openIncidentFromGuard(input, ledger, clock = Date.now) {
  const lane = String(input.lane || '');
  const task = String(input.task || '');
  const evidenceKey = String(input.evidenceKey || '');
  const key = incidentRecordKey(lane, task, evidenceKey);
  const l0 = classifyIncidentL0(input);
  const record = ledger.upsert(key, {
    lane,
    task,
    evidenceKey,
    state: 'open',
    l0Kind: l0.kind,
    openedAt: clock,
    updatedAt: clock,
  });
  return { key, l0, record };
}
