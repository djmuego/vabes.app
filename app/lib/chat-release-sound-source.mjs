/** One page-lifetime observer for the global ordinary-release sound source. */
export function createOrdinaryReleaseSoundSource() {
  const highWaterByDay = new Map();
  let latestSnapshotAt = -Infinity;

  function observe(snapshot) {
    const at = snapshot?.now;
    const count = snapshot?.summary?.releasesToday;
    if (!Number.isFinite(at) || !Number.isSafeInteger(count) || count < 0) {
      return { isNew: false, reason: 'invalid-snapshot' };
    }
    const date = new Date(at);
    if (!Number.isFinite(date.getTime())) return { isNew: false, reason: 'invalid-snapshot' };
    const day = date.toDateString();
    const eventId = `release:${day}:${count}`;
    if (at < latestSnapshotAt) return { isNew: false, eventId, reason: 'stale-snapshot' };
    latestSnapshotAt = at;
    const previous = highWaterByDay.get(day);
    if (previous === undefined) {
      highWaterByDay.set(day, count);
      return { isNew: false, eventId, reason: 'baseline' };
    }
    if (count <= previous) return { isNew: false, eventId, reason: 'seen-count' };
    highWaterByDay.set(day, count);
    return { isNew: true, eventId, reason: 'new-release' };
  }

  return Object.freeze({ observe });
}
