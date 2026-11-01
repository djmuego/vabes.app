/** Extract stable evidence key from lane RESULT raw line (matches monitor 7.3.1). */

export function extractResultEvidenceKey(result) {
  const m = String((result && result.raw) || '').match(/\b(?=[0-9a-f]*\d)[0-9a-f]{7,40}\b/i);
  return m ? m[0].slice(0, 7).toLowerCase() : '';
}

export function guardTailMatchesRepeatSame(tail, repeatSame = 4) {
  if (!Array.isArray(tail) || tail.length !== repeatSame) return false;
  const first = tail[0];
  const allowed = new Set(['BLOCKED', 'FIX', 'IMPLEMENT', 'REVIEW']);
  if (!allowed.has(first.type)) return false;
  const key0 = extractResultEvidenceKey(first);
  return tail.every(
    (r) =>
      r.type === first.type &&
      r.item &&
      r.item === first.item &&
      extractResultEvidenceKey(r) === key0,
  );
}

/**
 * @param {Array<{type:string,item?:string,raw?:string,t:number}>} results newest last
 * @param {{ repeatSame?: number, now?: number, maxTailAgeMs?: number, maxSpanMs?: number }} [opts]
 */
export function detectGuardRepeatBurst(results, opts = {}) {
  const repeatSame = opts.repeatSame ?? 4;
  const now = opts.now ?? Date.now();
  const maxTailAgeMs = opts.maxTailAgeMs ?? 90 * 60 * 1000;
  const maxSpanMs = opts.maxSpanMs ?? 3 * 3600 * 1000;
  const tail = results.slice(-repeatSame);
  if (!guardTailMatchesRepeatSame(tail, repeatSame)) {
    return { repeat: false, reason: 'tail-mismatch' };
  }
  const span = tail[tail.length - 1].t - tail[0].t;
  const age = now - tail[tail.length - 1].t;
  if (span >= maxSpanMs || age >= maxTailAgeMs) {
    return { repeat: false, reason: 'tail-expired' };
  }
  return {
    repeat: true,
    label: `${repeatSame} раза подряд одно и то же: ${tail[0].label || tail[0].type} ${tail[0].item}`,
    evidenceKey: extractResultEvidenceKey(tail[0]),
    item: tail[0].item,
    type: tail[0].type,
  };
}
