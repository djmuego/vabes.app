/** Fake-friendly playback queue for W89-LIVE (mirrors Luna flush semantics). */

export function createVoiceLivePlaybackQueue() {
  /** @type {{ id: number, cancel: () => void }[]} */
  let scheduled = [];
  let nextId = 0;

  return {
    enqueue(entry) {
      const id = ++nextId;
      scheduled.push({ id, cancel: entry.cancel });
      return id;
    },
    flush() {
      const dropped = scheduled.length;
      for (const chunk of scheduled.splice(0)) {
        try {
          chunk.cancel();
        } catch {
          /* ignore fake cancel errors */
        }
      }
      return dropped;
    },
    get pendingCount() {
      return scheduled.length;
    },
  };
}
