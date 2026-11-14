const CLOCK_TOLERANCE_MS = 1000;

function coreStatus(status, now) {
  if (typeof status?.version !== 'string'
    || !/^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(status.version)
    || !Number.isSafeInteger(status.started) || status.started <= 0
    || status.started > now + CLOCK_TOLERANCE_MS
    || !Array.isArray(status.projects) || !Array.isArray(status.lanes)) {
    return null;
  }
  return { version: status.version, started: status.started };
}

const failed = reason => ({ ok: false, status: 'failed', reason });
const busy = reason => ({ ok: false, status: 'busy', reason });

/**
 * Coordinates a fixed local core launch. The caller owns the platform adapters.
 * tryLock returns a release function, or null if another process holds the shared
 * recovery lock. inspect returns { state, owner? }. It reports "free" only
 * after exact-process and exclusive-port checks, "core" with an opaque owner
 * identity for an existing verified core, "occupied" for a foreign listener,
 * and "unknown" if safety cannot be established. readStatus(owner) returns a
 * bounded local status observation only when the listener still matches owner.
 * spawn returns the original process handle with pid and startedAt (epoch ms).
 * waitForReady is bounded and returns exited, timeout, owner-mismatch, or ready
 * with a live, verified listenerPid and its corresponding status snapshot.
 * stop confirms termination using the original handle, without reopening a PID.
 */
export function createCoreStartup({ tryLock, readStatus, inspect, spawn, waitForReady, stop, now = Date.now }) {
  let inFlight = false;

  async function run() {
    let phase = 'occupancy-check-failed';
    let child;
    let outcome;
    try {
      const occupancy = await inspect();
      if (occupancy?.state === 'core' && occupancy.owner != null) {
        phase = 'status-probe-failed';
        const existing = coreStatus(await readStatus(occupancy.owner), now());
        return existing
          ? { ok: true, status: 'already-running', ...existing }
          : busy('core-present');
      }
      if (occupancy?.state === 'occupied') return failed('port-occupied');
      if (occupancy?.state !== 'free') return failed('occupancy-unverified');

      phase = 'spawn-failed';
      child = await spawn();
      if (!child || !Number.isSafeInteger(child.pid) || child.pid <= 0
        || !Number.isSafeInteger(child.startedAt) || child.startedAt <= 0) {
        throw new Error('Invalid child identity');
      }

      phase = 'readiness-check-failed';
      const readiness = await waitForReady(child);
      if (readiness?.state === 'exited') return failed('child-exited');
      const status = readiness?.state === 'ready' ? coreStatus(readiness.status, now()) : null;
      if (status && readiness.listenerPid === child.pid
        && status.started >= child.startedAt - CLOCK_TOLERANCE_MS) {
        return { ok: true, status: 'started', pid: child.pid, ...status };
      }
      const reason = readiness?.state === 'timeout' ? 'readiness-timeout'
        : readiness?.state === 'owner-mismatch' || (readiness?.state === 'ready' && readiness.listenerPid !== child.pid)
          ? 'listener-mismatch'
          : 'readiness-unverified';
      outcome = failed(reason);
    } catch {
      outcome = failed(phase);
    }

    if (child) {
      try {
        await stop(child);
      } catch {
        return { ...outcome, cleanupFailed: true };
      }
    }
    return outcome;
  }

  return async function startCore() {
    if (inFlight) return busy('startup-in-progress');
    inFlight = true;
    try {
      let release;
      try {
        release = await tryLock();
      } catch {
        return failed('lock-unavailable');
      }
      if (release === null) return busy('startup-in-progress');
      if (typeof release !== 'function') return failed('lock-unavailable');

      let outcome;
      let lockReleaseFailed = false;
      try {
        outcome = await run();
      } finally {
        try {
          await release();
        } catch {
          lockReleaseFailed = true;
        }
      }
      return lockReleaseFailed ? { ...outcome, lockReleaseFailed } : outcome;
    } finally {
      inFlight = false;
    }
  };
}

