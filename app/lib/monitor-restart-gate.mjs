import crypto from 'node:crypto';

const DEFAULT_CAP_MS = 180_000;

export function createRestartGate({ getInFlight = () => 0, now = () => Date.now(), capMs = DEFAULT_CAP_MS } = {}) {
  let pending = null;

  function maybeGrant() {
    if (!pending || pending.grantedAt != null) return;
    const elapsed = now() - pending.requestedAt;
    if (getInFlight() <= 0 || elapsed >= capMs) pending.grantedAt = now();
  }

  function requestRestart({ reason = '', by = '' } = {}) {
    maybeGrant();
    if (pending?.grantedAt != null) {
      return { ok: true, granted: true, waitMs: 0, grantId: pending.grantId, reason: pending.reason, by: pending.by };
    }
    const inFlight = getInFlight();
    if (!pending && inFlight <= 0) {
      const grantId = crypto.randomBytes(8).toString('hex');
      pending = { reason, by, requestedAt: now(), grantId, grantedAt: now() };
      return { ok: true, granted: true, waitMs: 0, grantId };
    }
    if (!pending) {
      pending = { reason, by, requestedAt: now(), grantId: crypto.randomBytes(8).toString('hex'), grantedAt: null };
    }
    maybeGrant();
    const waitMs = pending.grantedAt != null ? 0 : Math.max(0, capMs - (now() - pending.requestedAt));
    return {
      ok: true,
      granted: pending.grantedAt != null,
      waitMs,
      grantId: pending.grantId,
      reason: pending.reason,
      by: pending.by,
    };
  }

  function validateShutdown({ grantId } = {}) {
    if (!pending || pending.grantedAt == null) return { ok: false, error: 'restart-not-granted' };
    if (!grantId || grantId !== pending.grantId) return { ok: false, error: 'grant-mismatch' };
    return { ok: true, grantId };
  }

  function consumeShutdown() {
    pending = null;
  }

  function statusSnapshot() {
    maybeGrant();
    if (!pending) return { restartPending: null };
    const waitMs = pending.grantedAt != null ? 0 : Math.max(0, capMs - (now() - pending.requestedAt));
    return {
      restartPending: {
        reason: pending.reason,
        by: pending.by,
        requestedAt: pending.requestedAt,
        granted: pending.grantedAt != null,
        waitMs,
        grantId: pending.grantId,
      },
    };
  }

  return {
    requestRestart,
    validateShutdown,
    consumeShutdown,
    statusSnapshot,
    tick: maybeGrant,
    _state: () => pending,
  };
}