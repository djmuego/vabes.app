/** Lane file stats for the synchronous status build, fetched off the event loop (libuv thread pool) just before it. */
import fs from 'node:fs';

/**
 * statSync(p) behaves like fs.statSync(p, { throwIfNoEntry: false }) (undefined when missing or unreadable) and records p.
 * prefetch() re-stats every recorded path asynchronously; for maxAgeMs afterwards statSync answers from that snapshot,
 * but only inside use(fn) and only when the path is already in the snapshot. A path the snapshot does not contain
 * is a real stat, never "missing". Callers outside use() always stat synchronously.
 */
export function createStatPrefetch({ maxAgeMs = 1000, now = () => Date.now(), stat = (p) => fs.promises.stat(p), statSync = (p) => fs.statSync(p, { throwIfNoEntry: false }) } = {}) {
  let wanted = new Set(); let snap = new Map(); let at = -Infinity; let pending = null; let active = 0;
  return {
    statSync(p) {
      if (typeof p !== 'string' || !p) return undefined;
      wanted.add(p);
      if (active && now() - at <= maxAgeMs && snap.has(p)) return snap.get(p) ?? undefined;
      try { return statSync(p); } catch { return undefined; }
    },
    prefetch() {
      if (!pending) {
        const paths = [...wanted]; wanted = new Set();
        pending = Promise.all(paths.map((p) => stat(p).then((s) => [p, s], () => [p, null])))
          .then((rows) => { snap = new Map(rows); at = now(); })
          .finally(() => { pending = null; });
      }
      return pending;
    },
    use(fn) { active++; try { return fn(); } finally { active--; } },
  };
}
