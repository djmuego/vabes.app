/** AUD-15: refresh logs JSON snapshots off the status request path (async read when provided). */
export function createAsyncLogsSnapshot({ read, readAsync, intervalMs = 5000 }) {
  let snap = read();
  let refreshing = false;
  const refresh = () => {
    if (refreshing) return;
    refreshing = true;
  const finish = (next) => {
    if (next != null) snap = next;
    refreshing = false;
  };
  const run = readAsync
    ? readAsync().then(finish).catch(() => finish(null))
    : new Promise((resolve) => {
      setImmediate(() => {
        try {
          resolve(read());
        } catch {
          resolve(null);
        }
      });
    }).then(finish);
  void run;
  };
  const timer = setInterval(refresh, intervalMs);
  timer.unref?.();
  refresh();
  return { get: () => snap };
}