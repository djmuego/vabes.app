/** AUD-15: SSE change notices for /api/status section versions. */

export function createStatusVersionStream({
  heartbeatMs = 15_000,
  minIntervalMs = 500,
  onHeartbeat,
  onClientCount,
} = {}) {
  const clients = new Set();
  let lastPayload = '';
  let lastEmitAt = 0;
  let heartbeatTimer = null;
  let pendingVersions = null;
  let flushTimer = null;

  function formatEvent(data) {
    return `data: ${JSON.stringify(data)}\n\n`;
  }

  function emitNow(versions) {
    const payload = JSON.stringify({ versions });
    if (payload === lastPayload) return;
    lastPayload = payload;
    lastEmitAt = Date.now();
    const chunk = formatEvent({ versions });
    for (const res of clients) {
      try {
        res.write(chunk);
      } catch {
        clients.delete(res);
      }
    }
  }

  function broadcast(versions) {
    const payload = JSON.stringify({ versions });
    if (payload === lastPayload) return;
    const now = Date.now();
    if (now - lastEmitAt < minIntervalMs) {
      pendingVersions = versions;
      if (!flushTimer) {
        const delay = Math.max(0, minIntervalMs - (now - lastEmitAt));
        flushTimer = setTimeout(() => {
          flushTimer = null;
          const pending = pendingVersions;
          pendingVersions = null;
          if (pending) emitNow(pending);
        }, delay);
        if (flushTimer.unref) flushTimer.unref();
      }
      return;
    }
    pendingVersions = null;
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    emitNow(versions);
  }

  function attachHeartbeat() {
    if (heartbeatTimer || !heartbeatMs) return;
    heartbeatTimer = setInterval(() => {
      const chunk = formatEvent({ heartbeat: true, at: Date.now() });
      for (const res of clients) {
        try {
          res.write(chunk);
        } catch {
          clients.delete(res);
        }
      }
      onHeartbeat?.();
    }, heartbeatMs);
    if (heartbeatTimer.unref) heartbeatTimer.unref();
  }

  return {
    subscribe(res) {
      clients.add(res);
      attachHeartbeat();
      onClientCount?.(clients.size);
      res.on('close', () => {
        clients.delete(res);
        onClientCount?.(clients.size);
      });
    },
    notify(versions) {
      broadcast(versions);
    },
  closeAll() {
    for (const res of clients) {
      try {
        res.end();
      } catch {}
    }
      clients.clear();
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      heartbeatTimer = null;
      if (flushTimer) clearTimeout(flushTimer);
      flushTimer = null;
      pendingVersions = null;
    },
    clientCount() {
      return clients.size;
    },
  };
}