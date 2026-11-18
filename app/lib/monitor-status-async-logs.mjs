/** AUD-15: refresh logs JSON snapshots off the status request path. */
export function createAsyncLogsSnapshot({ read, intervalMs = 5000 }) {
  let snap = read();
  let refreshing = false;
  const refresh = () => {
    if (refreshing) return;
    refreshing = true;
    setImmediate(() => {
      try {
        snap = read();
      } catch {
        /* keep last good snapshot */
      } finally {
        refreshing = false;
      }
    });
  };
  const timer = setInterval(refresh, intervalMs);
  timer.unref?.();
  refresh();
  return { get: () => snap };
}