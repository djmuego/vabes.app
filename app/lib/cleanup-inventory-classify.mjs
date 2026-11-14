import fs from 'node:fs';

/**
 * Pure classification for cleanup inventory rows.
 * @typedef {'removable'|'review'|'keep'} WorktreeClass
 */

/**
 * @param {{
 *   dirty?: boolean,
 *   tipPreserved?: boolean,
 *   recentBoardMention?: boolean,
 *   openClaim?: boolean,
 *   runningLane?: boolean,
 *   undecided?: boolean,
 * }} row
 * @returns {WorktreeClass}
 */
export function classifyWorktree(row) {
  if (row.runningLane || row.openClaim || row.recentBoardMention) return 'keep';
  if (row.undecided || row.dirty || row.tipPreserved === false) return 'review';
  if (!row.dirty && row.tipPreserved === true) return 'removable';
  return 'review';
}

const BOARD_LINE = /^[-\u2013]?\s*(\d{4}-\d{2}-\d{2}T[\d:+-]+|\d{4}-\d{2}-\d{2} \d{2}:\d{2})/;

/**
 * Collect branch or folder tokens mentioned on BOARD since `sinceMs`.
 * @param {string} boardText
 * @param {number} sinceMs
 * @returns {Set<string>}
 */
export function boardMentionTokens(boardText, sinceMs) {
  const tokens = new Set();
  const lines = boardText.split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(BOARD_LINE);
    if (!m) continue;
    const at = Date.parse(m[1].replace(' ', 'T'));
    if (!Number.isFinite(at) || at < sinceMs) continue;
    for (const tok of line.match(/\b(?:cursor\/|codex\/|sonnet\/)[\w./-]+|\b[\w.-]*AUD-[\w-]+|\.worktrees[\\/][\w.-]+/gi) || []) {
      tokens.add(tok.toLowerCase());
    }
    const claimWt = line.match(/\.worktrees[\\/]([\w.-]+)/i);
    if (claimWt) tokens.add(claimWt[1].toLowerCase());
  }
  return tokens;
}

export function hasRecentBoardMention(tokens, { branch, folder, path: wtPath }) {
  const hay = new Set([
    String(branch || '').toLowerCase(),
    String(folder || '').toLowerCase(),
    String(wtPath || '').toLowerCase().replace(/\\/g, '/'),
  ]);
  for (const t of tokens) {
    for (const h of hay) {
      if (!h) continue;
      if (h.includes(t) || t.includes(h)) return true;
    }
  }
  return false;
}

/** @param {string} who @param {string} item */
function claimKey(who, item) {
  return `${who}|${item}`;
}

/**
 * Open claims and worktree folders tied to still-open CLAIM lines only.
 * @param {string} boardText
 * @returns {{ worktreeFolders: Set<string>, laneWorktreeFolders: Set<string> }}
 */
export function parseOpenClaims(boardText) {
  const lines = boardText.split(/\r?\n/);
  /** @type {Map<string, boolean>} */
  const openByKey = new Map();

  for (const line of lines) {
    const claimM = line.match(/CLAIM\s+(\S+)\s+(\S+)/);
    if (claimM) {
      openByKey.set(claimKey(claimM[1], claimM[2]), true);
    }
    const doneM = line.match(/DONE\s+(\S+)\s+(\S+)/);
    if (doneM) {
      openByKey.set(claimKey(doneM[1], doneM[2]), false);
    }
    const readyM = line.match(/READY\s+AUD-(\S+)/);
    if (readyM) {
      const audItem = `AUD-${readyM[1]}`;
      for (const key of openByKey.keys()) {
        if (key.endsWith(`|${audItem}`)) openByKey.set(key, false);
      }
    }
    if (/claim released/i.test(line) && doneM) {
      openByKey.set(claimKey(doneM[1], doneM[2]), false);
    }
  }

  const worktreeFolders = new Set();
  const laneWorktreeFolders = new Set();
  for (const line of lines) {
    const claimM = line.match(/CLAIM\s+(\S+)\s+(\S+)/);
    if (!claimM) continue;
    const key = claimKey(claimM[1], claimM[2]);
    if (openByKey.get(key) !== true) continue;
    const wtM = line.match(/\.worktrees[\\/]([\w.-]+)/i);
    if (!wtM) continue;
    const folder = wtM[1].toLowerCase();
    worktreeFolders.add(folder);
    if (/\blane\s+\w/i.test(line)) laneWorktreeFolders.add(folder);
  }
  return { worktreeFolders, laneWorktreeFolders };
}

/**
 * @param {{ boardText?: string, boardPath?: string, sinceMs: number, rows: unknown[] }} input
 * @returns {Array<{ class: WorktreeClass|'primary', keepReason: string|null, reviewSub: string|null }>}
 */
export function classifyInventoryBatch(input) {
  let boardText = String(input.boardText || '');
  if (!boardText && input.boardPath) {
    try {
      boardText = fs.readFileSync(input.boardPath, 'utf8');
    } catch {
      boardText = '';
    }
  }
  const tokens = boardMentionTokens(boardText, input.sinceMs);
  const { worktreeFolders, laneWorktreeFolders } = parseOpenClaims(boardText);
  return input.rows.map((row) => {
    if (row.isPrimary) {
      return { class: 'primary', keepReason: null, reviewSub: null };
    }
    const folder = String(row.folder || '').toLowerCase();
    const recent = hasRecentBoardMention(tokens, row);
    const openClaim = worktreeFolders.has(folder);
    const runningLane = laneWorktreeFolders.has(folder);
    const cls = classifyWorktree({
      dirty: !!row.dirty,
      tipPreserved: row.tipPreserved,
      recentBoardMention: recent,
      openClaim,
      runningLane,
      undecided: !!row.undecided,
    });
    /** @type {string|null} */
    let keepReason = null;
    if (cls === 'keep') {
      if (openClaim) keepReason = 'open claim';
      else if (runningLane) keepReason = 'running lane';
      else if (recent) keepReason = 'recent BOARD mention';
    }
    /** @type {string|null} */
    let reviewSub = null;
    if (cls === 'review') {
      reviewSub = row.dirty ? 'dirty' : 'clean, tip not preserved elsewhere';
    }
    return { class: cls, keepReason, reviewSub };
  });
}