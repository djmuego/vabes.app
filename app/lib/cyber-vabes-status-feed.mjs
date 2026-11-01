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

export const CYBER_BOARD_LINE_EVENT = 'vabes-board-line';
