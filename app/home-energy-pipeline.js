(function (root) {
  'use strict';

  const DURATIONS = {
    transfer: 650,
    processing: 900,
    return: 600,
    acknowledged: 750,
  };
  const RECENT_ID_LIMIT = 256;

  function create(options) {
    const settings = options || {};
    const onStage = typeof settings.onStage === 'function' ? settings.onStage : function () {};
    const onDeliver = typeof settings.onDeliver === 'function' ? settings.onDeliver : function () {};
    const maxQueue = Number.isFinite(settings.maxQueue)
      ? Math.max(0, Math.floor(settings.maxQueue))
      : 6;

    let queue = [];
    let current = null;
    let phase = null;
    let phaseStartedAt = 0;
    let lastNow = -Infinity;
    let seenIds = new Set();
    let seenOrder = [];

    function monotonicNow(now) {
      const value = Number.isFinite(now) ? now : (Number.isFinite(lastNow) ? lastNow : 0);
      lastNow = Math.max(lastNow, value);
      return lastNow;
    }

    function rememberId(id) {
      if (id === undefined || id === null) return;
      if (seenIds.has(id)) return;
      seenIds.add(id);
      seenOrder.push(id);
      while (seenOrder.length > RECENT_ID_LIMIT) {
        seenIds.delete(seenOrder.shift());
      }
    }

    function stageSnapshot() {
      if (!current || !phase) return null;
      const duration = DURATIONS[phase];
      const elapsed = Math.max(0, lastNow - phaseStartedAt);
      return {
        phase,
        event: current,
        progress: Math.min(1, elapsed / duration),
        queued: queue.length,
      };
    }

    function publishStage() {
      onStage(stageSnapshot());
    }

    function startNext(now) {
      if (current || queue.length === 0) return false;
      current = queue.shift();
      phase = current?.enteredSphere===true?'processing':'transfer';
      phaseStartedAt = now;
      publishStage();
      return true;
    }

    function clearWork() {
      const hadWork = !!current || queue.length > 0;
      queue = [];
      current = null;
      phase = null;
      phaseStartedAt = lastNow === -Infinity ? 0 : lastNow;
      if (hadWork) onStage(null);
    }

    function enqueue(event, now) {
      const time = monotonicNow(now);
      if (!event || typeof event !== 'object') return false;
      if (event.id !== undefined && event.id !== null && seenIds.has(event.id)) return false;
      if (!current) {
        rememberId(event.id);
        current = event;
        phase = current?.enteredSphere===true?'processing':'transfer';
        phaseStartedAt = time;
        publishStage();
        return true;
      }
      if (queue.length >= maxQueue) return false;
      rememberId(event.id);
      queue.push(event);
      publishStage();
      return true;
    }

    function tick(now, active) {
      const time = monotonicNow(now);
      if (active === false) {
        clearWork();
        return read();
      }
      if (!current) {
        startNext(time);
        return read();
      }

      const duration = DURATIONS[phase];
      if (time - phaseStartedAt >= duration) {
        // Advance at most one stage per tick so a large time jump cannot drain the queue.
        const boundaryTime = time;
        if (phase === 'transfer') {
          phase = 'processing';
          phaseStartedAt = boundaryTime;
          publishStage();
        } else if (phase === 'processing') {
          phase = 'return';
          phaseStartedAt = boundaryTime;
          publishStage();
        } else if (phase === 'return') {
          phase = 'acknowledged';
          phaseStartedAt = boundaryTime;
          publishStage();
          onDeliver(current, time);
        } else {
          current = null;
          phase = null;
          if (!startNext(boundaryTime)) onStage(null);
        }
      } else {
        publishStage();
      }
      return read();
    }

    function reset() {
      queue = [];
      current = null;
      phase = null;
      phaseStartedAt = lastNow === -Infinity ? 0 : lastNow;
      seenIds = new Set();
      seenOrder = [];
      onStage(null);
      return read();
    }

    function read() {
      const snapshot = stageSnapshot();
      return snapshot
        ? { ...snapshot, queue: queue.slice() }
        : { phase: null, event: null, progress: 0, queued: 0, queue: [] };
    }

    return { enqueue, tick, reset, read };
  }

  root.VabesEnergyPipeline = { create };
})(globalThis);





