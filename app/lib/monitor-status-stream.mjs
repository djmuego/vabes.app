/** AUD-15: SSE change notices for /api/status section versions. */

export function createStatusVersionStream({
  heartbeatMs = 15_000,
  minIntervalMs = 500,
  onHeartbeat,
} = {}) {
  const clients = new Set();
  let lastPayload = '';
  let lastEmitAt = 0;
  let heartbeatTimer = null;

  function formatEvent(data) {
    return `data: ${JSON.stringify(data)}\n\n`;
  }

  function broadcast(versions) {
    const payload = JSON.stringify({ versions });
    if (payload === lastPayload) return;
    const now = Date.now();
    if (now - lastEmitAt < minIntervalMs) return;
    lastPayload = payload;
    lastEmitAt = now;
    const chunk = formatEvent({ versions });
    for (const res of clients) {
      try {
        res.write(chunk);
      } catch {
        clients.delete(res);
      }
    }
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
      res.on('close', () => clients.delete(res));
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
    },
    clientCount() {
      return clients.size;
    },
  };
}