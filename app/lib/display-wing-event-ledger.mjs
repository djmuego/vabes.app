/** Tracks handled display-wing event IDs so retries do not replay visuals. */

export function createDisplayWingEventLedger() {
  /** @type {Set<string>} */
  const seen = new Set();
  return {
    /**
     * @param {string} eventId
     * @returns {boolean} true when this ID is accepted for the first time
     */
    accept(eventId) {
      const key = String(eventId ?? '').trim();
      if (!key) return false;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    },
    has(eventId) {
      return seen.has(String(eventId ?? '').trim());
    },
  };
}
