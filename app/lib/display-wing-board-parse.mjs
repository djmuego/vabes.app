/** Parse BOARD status-feed lines for display-wing engineer command eligibility. */

/**
 * @param {string} line
 * @returns {{ eventType: string, eventId: string } | null}
 */
export function parseDisplayWingBoardLine(line) {
  if (typeof line !== 'string') return null;
  const trimmed = line.trim();
  if (!trimmed) return null;
  if (trimmed.includes('ARCHITECT DECISION')) {
    return { eventType: 'ARCHITECT DECISION', eventId: trimmed.slice(0, 160) };
  }
  if (/\bHANDOFF\b/i.test(trimmed)) {
    return { eventType: 'HANDOFF', eventId: trimmed.slice(0, 160) };
  }
  return null;
}
