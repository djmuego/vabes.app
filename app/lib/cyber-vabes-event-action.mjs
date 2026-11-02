/**
 * Maps real BOARD / lane events to VabesPuppet action names (W107 first pass).
 * Pure only — callers must respect quiet mode and puppet.isBusy().
 */

export const CYBER_VABES_SIGNAL_ACTIONS = Object.freeze([
  'sigTask',
  'sigCode',
  'sigTestRun',
  'sigTestPass',
  'sigTestFail',
  'sigGo',
  'sigNoGo',
  'sigDecision',
  'sigSubAgent',
  'sigLimit',
  'sigHeartbeat',
]);

/** Stable greeting when the owner returns after idle (engine has waveBoth). */
export const CYBER_VABES_OWNER_RETURN_ACTION = 'waveBoth';

/** Subset aligned with the puppet idle picker (see vabes-puppet.js). */
export const CYBER_VABES_IDLE_ACTIONS = Object.freeze([
  'wave',
  'hop',
  'lookAround',
  'shrug',
  'patrol',
  'music',
  'selfie',
]);

const REVIEW_GO_RE = /\b(?:REVIEW|VERDICT|ARCHITECT DECISION).*?\bGO\b/i;
const REVIEW_NO_GO_RE = /\b(?:REVIEW|VERDICT|ARCHITECT DECISION).*?\bNO-GO\b/i;
const DECISION_RE = /\b(?:ARCHITECT ANSWER|ARCHITECT DECISION|OWNER ANSWER|ОТВЕТ АРХИТЕКТОРА|ОТВЕТ ВЛАДЕЛЬЦА)\b/i;
const TEST_RUN_RE = /\b(?:npm test|tests? (?:start|running))\b/i;
const TEST_PASS_RE = /\b(?:tests? pass|pass \d+\/\d+|\d+\/\d+\s+pass(?:ed)?|npm test \d+\/\d+)/i;
const TEST_FAIL_RE = /\b(?:tests? fail|✖|failed)\b/i;
const SUB_AGENT_RE = /\b(?:sub-agent|subagent|Task tool)\b/i;
const LIMIT_RE = /\b(?:quota|provider.?limit|owner-quota|sigLimit|LIMIT)\b/i;
const HEARTBEAT_RE = /\bheartbeat\b/i;

/** BOARD lines and status-feed rows that announce code delivery (not prose mentioning "commit"). */
const CODE_DELIVERY_RECORD_RE =
  /^(?:READY FOR REVIEW|DONE K)\b|^(?:RESULT:)(?:\s|$)/i;

function boardRecordBody(line) {
  return String(line).replace(/^-\s+\S+\s+/, '').trim();
}

function recordBodyForClassification(line) {
  const raw = String(line).trim();
  if (/^-\s+\S+\s+/.test(raw)) return boardRecordBody(raw);
  return raw;
}

function isCodeDeliveryRecord(line) {
  return CODE_DELIVERY_RECORD_RE.test(recordBodyForClassification(line));
}

function isReleaseClaimRecord(line) {
  return /^RELEASE CLAIM\b/i.test(boardRecordBody(line));
}

function isNewClaimRecord(line) {
  const body = boardRecordBody(line);
  if (/^RELEASE CLAIM\b/i.test(body)) return false;
  return /^CLAIM\b/i.test(body);
}

/**
 * @param {{ type?: string, line?: string, quietMode?: boolean, ownerReturned?: boolean, idleTick?: boolean, rng?: () => number }} input
 * @returns {{ action: string|null, reason: string, signal?: boolean }}
 */
export function resolveCyberVabesAction(input = {}) {
  if (input.quietMode) {
    return { action: null, reason: 'quiet-mode' };
  }
  if (input.ownerReturned) {
    return { action: CYBER_VABES_OWNER_RETURN_ACTION, reason: 'owner-return' };
  }
  if (input.idleTick) {
    const list = CYBER_VABES_IDLE_ACTIONS;
    const r = typeof input.rng === 'function' ? input.rng() : 0;
    const idx = Math.min(list.length - 1, Math.max(0, Math.floor(r * list.length)));
    return { action: list[idx], reason: 'idle-random' };
  }

  const line = String(input.line || input.type || '').trim();
  if (!line) return { action: null, reason: 'empty' };

  if (HEARTBEAT_RE.test(line)) return { action: 'sigHeartbeat', reason: 'heartbeat', signal: true };
  if (LIMIT_RE.test(line)) return { action: 'sigLimit', reason: 'quota-warning', signal: true };
  if (SUB_AGENT_RE.test(line)) return { action: 'sigSubAgent', reason: 'sub-agent', signal: true };

  if (isReleaseClaimRecord(line)) {
    return { action: null, reason: 'release-claim', signal: false };
  }

  if (REVIEW_NO_GO_RE.test(line)) return { action: 'sigNoGo', reason: 'review-no-go', signal: true };
  if (REVIEW_GO_RE.test(line)) return { action: 'sigGo', reason: 'review-go', signal: true };

  if (isNewClaimRecord(line)) return { action: 'sigTask', reason: 'claim', signal: true };
  if (isCodeDeliveryRecord(line)) {
    const body = recordBodyForClassification(line);
    const reason = /^READY FOR REVIEW\b/i.test(body)
      ? 'ready-for-review'
      : /^DONE K\b/i.test(body)
        ? 'done-k'
        : 'result-line';
    return { action: 'sigCode', reason, signal: true };
  }

  if (DECISION_RE.test(line)) return { action: 'sigDecision', reason: 'decision', signal: true };
  if (TEST_FAIL_RE.test(line)) return { action: 'sigTestFail', reason: 'test-fail', signal: true };
  if (TEST_PASS_RE.test(line)) return { action: 'sigTestPass', reason: 'test-pass', signal: true };
  if (TEST_RUN_RE.test(line)) return { action: 'sigTestRun', reason: 'test-run', signal: true };

  return { action: null, reason: 'unmapped' };
}
