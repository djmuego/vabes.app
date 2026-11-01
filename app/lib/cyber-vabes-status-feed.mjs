/** Stable key for /api/status feed rows (dedupe across polls). */
export function cyberStatusFeedRowKey(row = {}) {
  return `${row.t}|${row.n}|${row.type}|${String(row.text || row.summary || '').trim()}`;
}

/**
 * @param {{ feed?: object[], seenKeys?: Set<string> | string[] }} input
 * @returns {{ emits: { key: string, line: string }[], seenKeys: Set<string> }}
 */
export function diffCyberStatusFeed(input = {}) {
  const seen = input.seenKeys instanceof Set ? input.seenKeys : new Set(input.seenKeys || []);
  const emits = [];
  for (const row of input.feed || []) {
    const key = cyberStatusFeedRowKey(row);
    if (seen.has(key)) continue;
    seen.add(key);
    const line = String(row.text || row.summary || '').trim();
    if (line) emits.push({ key, line });
  }
  return { emits, seenKeys: seen };
}

/**
 * First non-empty feed is a silent baseline (keys only). Later polls emit unseen rows.
 * Empty feeds before baseline do not advance baseline (avoids replay after empty poll).
 *
 * @param {{ feed?: object[], seenKeys?: Set<string> | string[], baselined?: boolean }}
 * @returns {{ emits: { key: string, line: string }[], seenKeys: Set<string>, baselined: boolean }}
 */
export function advanceCyberStatusFeed(input = {}) {
  const seen = input.seenKeys instanceof Set ? input.seenKeys : new Set(input.seenKeys || []);
  const feed = input.feed || [];
  if (!input.baselined) {
    if (feed.length === 0) {
      return { emits: [], seenKeys: seen, baselined: false };
    }
    for (const row of feed) {
      seen.add(cyberStatusFeedRowKey(row));
    }
    return { emits: [], seenKeys: seen, baselined: true };
  }
  const { emits, seenKeys } = diffCyberStatusFeed({ feed, seenKeys: seen });
  return { emits, seenKeys, baselined: true };
}

export const CYBER_BOARD_LINE_EVENT = 'vabes-board-line';
